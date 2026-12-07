"""Pacientes (HU-003, HU-004), historial (HU-010) y resumen IA (HU-012)."""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.deps import require_roles
from app.models import Cita, Consulta, Medico, Paciente, Rol
from app.schemas import HistorialItem, PacienteCreate, PacienteOut, PacientePage, PacienteUpdate, ResumenIA
from app.services.ai_summary import generar_resumen

router = APIRouter(prefix="/pacientes", tags=["Pacientes"])

todos = require_roles(Rol.admin, Rol.recepcionista, Rol.medico)
gestion = require_roles(Rol.admin, Rol.recepcionista)
clinico = require_roles(Rol.admin, Rol.medico)  # HU-107: recepción no ve contenido clínico


def obtener_paciente(db: Session, paciente_id: int) -> Paciente:
    paciente = db.get(Paciente, paciente_id)
    if paciente is None:
        raise HTTPException(status_code=404, detail="Paciente no encontrado")
    return paciente


def documento_disponible(db: Session, documento: str, excluir_id: int | None = None) -> None:
    stmt = select(Paciente.id).where(Paciente.documento == documento)
    if excluir_id is not None:
        stmt = stmt.where(Paciente.id != excluir_id)
    if db.scalar(stmt):
        raise HTTPException(status_code=409, detail="Ya existe un paciente con ese documento")


@router.get("", response_model=PacientePage, dependencies=[Depends(todos)])
def listar(
    q: str | None = Query(default=None, description="Documento, nombres o apellidos"),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    stmt = select(Paciente)
    if q:
        patron = f"%{q.strip()}%"
        nombre_completo = Paciente.nombres + " " + Paciente.apellidos
        stmt = stmt.where(
            or_(Paciente.documento.ilike(patron), nombre_completo.ilike(patron), Paciente.apellidos.ilike(patron))
        )
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    items = db.scalars(
        stmt.order_by(Paciente.apellidos, Paciente.nombres).offset((page - 1) * size).limit(size)
    ).all()
    return PacientePage(items=items, total=total or 0, page=page, size=size)


@router.post("", response_model=PacienteOut, status_code=status.HTTP_201_CREATED, dependencies=[Depends(gestion)])
def crear(data: PacienteCreate, db: Session = Depends(get_db)):
    documento_disponible(db, data.documento)
    paciente = Paciente(**data.model_dump())
    db.add(paciente)
    db.commit()
    db.refresh(paciente)
    return paciente


@router.get("/{paciente_id}", response_model=PacienteOut, dependencies=[Depends(todos)])
def detalle(paciente_id: int, db: Session = Depends(get_db)):
    return obtener_paciente(db, paciente_id)


@router.put("/{paciente_id}", response_model=PacienteOut, dependencies=[Depends(gestion)])
def actualizar(paciente_id: int, data: PacienteUpdate, db: Session = Depends(get_db)):
    paciente = obtener_paciente(db, paciente_id)
    cambios = data.model_dump(exclude_unset=True)
    if "documento" in cambios:
        documento_disponible(db, cambios["documento"], excluir_id=paciente_id)
    for campo, valor in cambios.items():
        setattr(paciente, campo, valor)
    db.commit()
    db.refresh(paciente)
    return paciente


def construir_historial(db: Session, paciente_id: int) -> list[HistorialItem]:
    consultas = db.scalars(
        select(Consulta)
        .join(Consulta.cita)
        .where(Cita.paciente_id == paciente_id)
        .options(joinedload(Consulta.cita).joinedload(Cita.medico).joinedload(Medico.especialidad))
        .options(joinedload(Consulta.cita).joinedload(Cita.medico).joinedload(Medico.usuario))
        .order_by(Cita.fecha_hora.desc())
    ).unique().all()
    return [
        HistorialItem(
            consulta_id=c.id, cita_id=c.cita_id, fecha=c.cita.fecha_hora,
            medico=c.cita.medico.nombre, especialidad=c.cita.medico.especialidad.nombre,
            motivo=c.cita.motivo, diagnostico=c.diagnostico, notas=c.notas, tratamiento=c.tratamiento,
        )
        for c in consultas
    ]


@router.get("/{paciente_id}/historial", response_model=list[HistorialItem], dependencies=[Depends(clinico)])
def historial(paciente_id: int, db: Session = Depends(get_db)):
    obtener_paciente(db, paciente_id)
    return construir_historial(db, paciente_id)


@router.get("/{paciente_id}/resumen-ia", response_model=ResumenIA, dependencies=[Depends(clinico)])
def resumen_ia(paciente_id: int, db: Session = Depends(get_db)):
    paciente = obtener_paciente(db, paciente_id)
    return generar_resumen(paciente, construir_historial(db, paciente_id))
