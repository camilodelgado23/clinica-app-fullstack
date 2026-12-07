"""Citas (HU-006, HU-007, HU-008) y registro de consulta (HU-009)."""
from datetime import date, datetime, time, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.models import Cita, Consulta, EstadoCita, Medico, Paciente, Rol, Usuario
from app.schemas import CitaCreate, CitaOut, CitaUpdate, ConsultaCreate, ConsultaOut
from app.services.citas import (
    ESTADOS_FINALES,
    obtener_medico,
    to_out,
    validar_disponibilidad,
    validar_fecha_futura,
)

router = APIRouter(prefix="/citas", tags=["Citas"])

gestion = require_roles(Rol.admin, Rol.recepcionista)


def cargar_cita(db: Session, cita_id: int) -> Cita:
    cita = db.scalar(
        select(Cita)
        .where(Cita.id == cita_id)
        .options(
            joinedload(Cita.paciente),
            joinedload(Cita.medico).joinedload(Medico.usuario),
            joinedload(Cita.medico).joinedload(Medico.especialidad),
            joinedload(Cita.consulta),
        )
    )
    if cita is None:
        raise HTTPException(status_code=404, detail="Cita no encontrada")
    return cita


def verificar_acceso(user: Usuario, cita: Cita) -> None:
    """Un médico solo accede a sus propias citas (HU-008, HU-102)."""
    if user.rol == Rol.medico.value and (user.medico is None or user.medico.id != cita.medico_id):
        raise HTTPException(status_code=403, detail="Esta cita no es tuya")


@router.get("", response_model=list[CitaOut])
def listar(
    fecha: date | None = Query(default=None, description="Un día concreto"),
    desde: date | None = None,
    hasta: date | None = None,
    medico_id: int | None = None,
    paciente_id: int | None = None,
    estado: EstadoCita | None = None,
    user: Usuario = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Cita).options(
        joinedload(Cita.paciente),
        joinedload(Cita.medico).joinedload(Medico.usuario),
        joinedload(Cita.medico).joinedload(Medico.especialidad),
        joinedload(Cita.consulta),
    )
    if user.rol == Rol.medico.value:  # el médico solo ve su agenda
        if user.medico is None:
            return []
        medico_id = user.medico.id
    if fecha:
        desde = hasta = fecha
    if desde:
        stmt = stmt.where(Cita.fecha_hora >= datetime.combine(desde, time.min))
    if hasta:
        stmt = stmt.where(Cita.fecha_hora < datetime.combine(hasta + timedelta(days=1), time.min))
    if medico_id is not None:
        stmt = stmt.where(Cita.medico_id == medico_id)
    if paciente_id is not None:
        stmt = stmt.where(Cita.paciente_id == paciente_id)
    if estado is not None:
        stmt = stmt.where(Cita.estado == estado.value)
    citas = db.scalars(stmt.order_by(Cita.fecha_hora).limit(500)).unique().all()
    return [to_out(c) for c in citas]


@router.post("", response_model=CitaOut, status_code=status.HTTP_201_CREATED)
def crear(data: CitaCreate, user: Usuario = Depends(gestion), db: Session = Depends(get_db)):
    if db.get(Paciente, data.paciente_id) is None:
        raise HTTPException(status_code=404, detail="Paciente no encontrado")
    obtener_medico(db, data.medico_id)
    fecha_hora = data.fecha_hora.replace(tzinfo=None, second=0, microsecond=0)
    validar_fecha_futura(fecha_hora)
    validar_disponibilidad(
        db, medico_id=data.medico_id, paciente_id=data.paciente_id,
        fecha_hora=fecha_hora, duracion_min=data.duracion_min,
    )
    cita = Cita(
        paciente_id=data.paciente_id, medico_id=data.medico_id, fecha_hora=fecha_hora,
        duracion_min=data.duracion_min, motivo=data.motivo, estado=EstadoCita.programada.value,
        creado_por=user.id,
    )
    db.add(cita)
    db.commit()
    return to_out(cargar_cita(db, cita.id))


@router.get("/{cita_id}", response_model=CitaOut)
def detalle(cita_id: int, user: Usuario = Depends(get_current_user), db: Session = Depends(get_db)):
    cita = cargar_cita(db, cita_id)
    verificar_acceso(user, cita)
    return to_out(cita)


@router.put("/{cita_id}", response_model=CitaOut, dependencies=[Depends(gestion)])
def actualizar(cita_id: int, data: CitaUpdate, db: Session = Depends(get_db)):
    """Reprogramar, cambiar motivo o marcar confirmada / no_asistio (HU-007)."""
    cita = cargar_cita(db, cita_id)
    if cita.estado in ESTADOS_FINALES:
        raise HTTPException(status_code=409, detail=f"Una cita {cita.estado} no se puede modificar")

    cambios = data.model_dump(exclude_unset=True)
    nueva_fecha = cambios.get("fecha_hora")
    if nueva_fecha is not None:
        nueva_fecha = nueva_fecha.replace(tzinfo=None, second=0, microsecond=0)
        cambios["fecha_hora"] = nueva_fecha
    if nueva_fecha is not None or "duracion_min" in cambios:
        fecha = nueva_fecha or cita.fecha_hora
        if nueva_fecha is not None:
            validar_fecha_futura(fecha)
        validar_disponibilidad(
            db, medico_id=cita.medico_id, paciente_id=cita.paciente_id, fecha_hora=fecha,
            duracion_min=cambios.get("duracion_min", cita.duracion_min), excluir_cita_id=cita.id,
        )
    if cambios.get("estado") == EstadoCita.no_asistio.value and cita.fecha_hora > datetime.now():
        raise HTTPException(status_code=409, detail="No se puede marcar inasistencia de una cita futura")

    for campo, valor in cambios.items():
        setattr(cita, campo, valor)
    db.commit()
    return to_out(cargar_cita(db, cita_id))


@router.post("/{cita_id}/cancelar", response_model=CitaOut, dependencies=[Depends(gestion)])
def cancelar(cita_id: int, db: Session = Depends(get_db)):
    cita = cargar_cita(db, cita_id)
    if cita.estado in ESTADOS_FINALES:
        raise HTTPException(status_code=409, detail=f"Una cita {cita.estado} no se puede cancelar")
    cita.estado = EstadoCita.cancelada.value
    db.commit()
    return to_out(cargar_cita(db, cita_id))


@router.post("/{cita_id}/consulta", response_model=ConsultaOut, status_code=status.HTTP_201_CREATED)
def registrar_consulta(
    cita_id: int,
    data: ConsultaCreate,
    user: Usuario = Depends(require_roles(Rol.medico)),
    db: Session = Depends(get_db),
):
    """Solo el médico asignado registra la consulta; la cita pasa a 'atendida' (HU-009)."""
    cita = cargar_cita(db, cita_id)
    verificar_acceso(user, cita)
    if cita.consulta is not None:
        raise HTTPException(status_code=409, detail="La cita ya tiene una consulta registrada")
    if cita.estado in (EstadoCita.cancelada.value, EstadoCita.no_asistio.value):
        raise HTTPException(status_code=409, detail=f"No se puede atender una cita {cita.estado}")
    consulta = Consulta(cita_id=cita.id, **data.model_dump())
    cita.estado = EstadoCita.atendida.value
    db.add(consulta)
    db.commit()
    db.refresh(consulta)
    return consulta


@router.get("/{cita_id}/consulta", response_model=ConsultaOut,
            dependencies=[Depends(require_roles(Rol.admin, Rol.medico))])
def ver_consulta(cita_id: int, db: Session = Depends(get_db)):
    consulta = db.scalar(select(Consulta).where(Consulta.cita_id == cita_id))
    if consulta is None:
        raise HTTPException(status_code=404, detail="La cita no tiene consulta registrada")
    return consulta
