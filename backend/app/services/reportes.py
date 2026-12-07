"""Reportes de operación (HU-011)."""
from datetime import date, datetime, time, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Cita, EstadoCita, Especialidad, Medico, Paciente, Usuario
from app.schemas import ReporteMedico, ReporteResumen


def resumen(db: Session, desde: date, hasta: date) -> ReporteResumen:
    ini = datetime.combine(desde, time.min)
    fin = datetime.combine(hasta + timedelta(days=1), time.min)
    en_rango = (Cita.fecha_hora >= ini) & (Cita.fecha_hora < fin)

    por_estado = {e.value: 0 for e in EstadoCita}
    for estado, total in db.execute(select(Cita.estado, func.count()).where(en_rango).group_by(Cita.estado)):
        por_estado[estado] = total

    atendidas = por_estado[EstadoCita.atendida.value]
    no_asistio = por_estado[EstadoCita.no_asistio.value]
    base = atendidas + no_asistio
    tasa = round(no_asistio / base, 4) if base else 0.0

    pacientes = db.scalar(
        select(func.count()).select_from(Paciente).where(Paciente.creado_en >= ini, Paciente.creado_en < fin)
    )

    filas = db.execute(
        select(
            Medico.id,
            Usuario.nombre,
            Especialidad.nombre,
            func.count(Cita.id),
            func.count(Cita.id).filter(Cita.estado == EstadoCita.atendida.value),
            func.count(Cita.id).filter(Cita.estado == EstadoCita.no_asistio.value),
        )
        .join(Usuario, Usuario.id == Medico.usuario_id)
        .join(Especialidad, Especialidad.id == Medico.especialidad_id)
        .outerjoin(Cita, (Cita.medico_id == Medico.id) & en_rango)
        .group_by(Medico.id, Usuario.nombre, Especialidad.nombre)
        .order_by(func.count(Cita.id).desc())
    ).all()

    return ReporteResumen(
        desde=desde,
        hasta=hasta,
        total_citas=sum(por_estado.values()),
        por_estado=por_estado,
        tasa_inasistencia=tasa,
        pacientes_registrados=pacientes or 0,
        por_medico=[
            ReporteMedico(medico_id=f[0], medico=f[1], especialidad=f[2], total=f[3], atendidas=f[4], no_asistio=f[5])
            for f in filas
        ],
    )
