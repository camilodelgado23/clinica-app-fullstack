"""Resumen del historial clínico con IA (HU-012).

- Si hay LLM_API_KEY, envía el historial ANONIMIZADO (sin nombre ni documento)
  a un endpoint compatible con la API de OpenAI (/chat/completions).
- Si no hay key o el LLM falla, genera un resumen por reglas.
"""
import logging
from collections import Counter
from datetime import date, datetime

import httpx

from app.core.config import settings
from app.models import Paciente
from app.schemas import HistorialItem, ResumenIA

logger = logging.getLogger(__name__)


def calcular_edad(nacimiento: date, hoy: date | None = None) -> int:
    hoy = hoy or date.today()
    return hoy.year - nacimiento.year - ((hoy.month, hoy.day) < (nacimiento.month, nacimiento.day))


def anonimizar(paciente: Paciente, historial: list[HistorialItem]) -> str:
    """Texto plano del historial SIN nombre, documento, teléfono, correo ni dirección (HU-107)."""
    sexo = {"F": "femenino", "M": "masculino"}.get(paciente.sexo, "otro")
    lineas = [f"Paciente de {calcular_edad(paciente.fecha_nacimiento)} años, sexo {sexo}."]
    for h in historial:
        lineas.append(
            f"- {h.fecha:%Y-%m-%d} | {h.especialidad} | motivo: {h.motivo} | "
            f"diagnóstico: {h.diagnostico} | tratamiento: {h.tratamiento or 'ninguno'} | notas: {h.notas or '-'}"
        )
    return "\n".join(lineas)


def resumen_por_reglas(paciente: Paciente, historial: list[HistorialItem]) -> str:
    edad = calcular_edad(paciente.fecha_nacimiento)
    if not historial:
        return f"Paciente de {edad} años sin consultas registradas."

    diagnosticos = Counter(h.diagnostico.strip().capitalize() for h in historial)
    frecuentes = ", ".join(f"{d} ({n})" for d, n in diagnosticos.most_common(3))
    especialidades = sorted({h.especialidad for h in historial})
    ultima = historial[0]  # el historial viene ordenado del más reciente al más antiguo

    partes = [
        f"Paciente de {edad} años con {len(historial)} consulta(s) registrada(s) "
        f"en {', '.join(especialidades)}.",
        f"Diagnósticos más frecuentes: {frecuentes}.",
        f"Última consulta: {ultima.fecha:%Y-%m-%d} ({ultima.especialidad}), "
        f"diagnóstico «{ultima.diagnostico}».",
    ]
    if ultima.tratamiento:
        partes.append(f"Tratamiento indicado en la última consulta: {ultima.tratamiento}.")
    return " ".join(partes)


def resumen_con_llm(texto_anonimo: str) -> str:
    prompt = (
        "Eres un asistente clínico. Resume en máximo 5 frases, en español, el siguiente historial "
        "para que un médico se ponga en contexto antes de la consulta. Señala diagnósticos recurrentes, "
        "tratamientos vigentes y alertas. No inventes datos que no estén en el texto.\n\n" + texto_anonimo
    )
    resp = httpx.post(
        f"{settings.llm_base_url.rstrip('/')}/chat/completions",
        headers={"Authorization": f"Bearer {settings.llm_api_key}"},
        json={
            "model": settings.llm_model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.2,
        },
        timeout=settings.llm_timeout_seconds,
    )
    resp.raise_for_status()
    return resp.json()["choices"][0]["message"]["content"].strip()


def generar_resumen(paciente: Paciente, historial: list[HistorialItem]) -> ResumenIA:
    fuente = "reglas"
    texto = resumen_por_reglas(paciente, historial)
    if settings.llm_api_key and historial:
        try:
            texto = resumen_con_llm(anonimizar(paciente, historial))
            fuente = "llm"
        except Exception as exc:  # noqa: BLE001 - cualquier fallo del LLM usa el respaldo
            logger.warning("Fallo el LLM, se usa el resumen por reglas: %s", type(exc).__name__)
    return ResumenIA(
        paciente_id=paciente.id,
        fuente=fuente,
        resumen=texto,
        total_consultas=len(historial),
        generado_en=datetime.now(),
    )
