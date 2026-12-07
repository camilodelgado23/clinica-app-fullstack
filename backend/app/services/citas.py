"""Reglas de negocio de las citas (HU-006, HU-007)."""
from datetime import datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Cita, EstadoCita, Medico
from app.schemas import CitaOut

ESTADOS_FINALES = {EstadoCita.atendida.value, EstadoCita.cancelada.value}
MAX_DURACION = timedelta(minutes=120)


def se_cruzan(inicio_a: datetime, dur_a: int, inicio_b: datetime, dur_b: int) -> bool:
    """Dos intervalos [inicio, fin) se cruzan si a.inicio < b.fin y a.fin > b.inicio."""
    fin_a = inicio_a + timedelta(minutes=dur_a)
    fin_b = inicio_b + timedelta(minutes=dur_b)
    return inicio_a < fin_b and fin_a > inicio_b


def validar_disponibilidad(
    db: Session,
    *,
    medico_id: int,
    paciente_id: int,
    fecha_hora: datetime,
    duracion_min: int,
    excluir_cita_id: int | None = None,
) -> None:
    """Lanza 409 si el médico o el paciente ya tienen una cita activa en ese horario."""
    ventana_ini = fecha_hora - MAX_DURACION
    ventana_fin = fecha_hora + timedelta(minutes=duracion_min)
    stmt = select(Cita).where(
        Cita.estado != EstadoCita.cancelada.value,
        Cita.fecha_hora >= ventana_ini,
        Cita.fecha_hora < ventana_fin,
        (Cita.medico_id == medico_id) | (Cita.paciente_id == paciente_id),
    )
    if excluir_cita_id is not None:
        stmt = stmt.where(Cita.id != excluir_cita_id)

    for otra in db.scalars(stmt):
        if se_cruzan(fecha_hora, duracion_min, otra.fecha_hora, otra.duracion_min):
            quien = "El médico" if otra.medico_id == medico_id else "El paciente"
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"{quien} ya tiene una cita entre "
                f"{otra.fecha_hora:%Y-%m-%d %H:%M} y "
                f"{otra.fecha_hora + timedelta(minutes=otra.duracion_min):%H:%M}",
            )


def validar_fecha_futura(fecha_hora: datetime) -> None:
    if fecha_hora <= datetime.now():
        raise HTTPException(status_code=422, detail="No se puede agendar una cita en el pasado")


def obtener_medico(db: Session, medico_id: int) -> Medico:
    medico = db.get(Medico, medico_id)
    if medico is None:
        raise HTTPException(status_code=404, detail="Médico no encontrado")
    return medico


def to_out(cita: Cita) -> CitaOut:
    return CitaOut(
        id=cita.id,
        paciente_id=cita.paciente_id,
        paciente=cita.paciente.nombre_completo,
        paciente_documento=cita.paciente.documento,
        medico_id=cita.medico_id,
        medico=cita.medico.nombre,
        especialidad=cita.medico.especialidad.nombre,
        fecha_hora=cita.fecha_hora,
        duracion_min=cita.duracion_min,
        motivo=cita.motivo,
        estado=cita.estado,
        tiene_consulta=cita.consulta is not None,
    )
