"""Especialidades y médicos (HU-005)."""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.core.security import hash_password
from app.models import Especialidad, Medico, Rol, Usuario
from app.schemas import EspecialidadCreate, EspecialidadOut, MedicoCreate, MedicoOut

router = APIRouter(tags=["Médicos y especialidades"])


def medico_out(m: Medico) -> MedicoOut:
    return MedicoOut(
        id=m.id, usuario_id=m.usuario_id, nombre=m.usuario.nombre, email=m.usuario.email,
        especialidad_id=m.especialidad_id, especialidad=m.especialidad.nombre,
        registro_medico=m.registro_medico, telefono=m.telefono,
    )


@router.get("/especialidades", response_model=list[EspecialidadOut], dependencies=[Depends(get_current_user)])
def listar_especialidades(db: Session = Depends(get_db)):
    return db.scalars(select(Especialidad).order_by(Especialidad.nombre)).all()


@router.post(
    "/especialidades", response_model=EspecialidadOut, status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_roles(Rol.admin))],
)
def crear_especialidad(data: EspecialidadCreate, db: Session = Depends(get_db)):
    nombre = data.nombre.strip()
    if db.scalar(select(Especialidad).where(Especialidad.nombre.ilike(nombre))):
        raise HTTPException(status_code=409, detail="La especialidad ya existe")
    esp = Especialidad(nombre=nombre, descripcion=data.descripcion)
    db.add(esp)
    db.commit()
    db.refresh(esp)
    return esp


@router.get("/medicos", response_model=list[MedicoOut], dependencies=[Depends(get_current_user)])
def listar_medicos(especialidad_id: int | None = Query(default=None), db: Session = Depends(get_db)):
    stmt = (
        select(Medico)
        .join(Medico.usuario)
        .options(joinedload(Medico.usuario), joinedload(Medico.especialidad))
        .where(Usuario.activo.is_(True))
        .order_by(Usuario.nombre)
    )
    if especialidad_id is not None:
        stmt = stmt.where(Medico.especialidad_id == especialidad_id)
    return [medico_out(m) for m in db.scalars(stmt)]


@router.post(
    "/medicos", response_model=MedicoOut, status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_roles(Rol.admin))],
)
def crear_medico(data: MedicoCreate, db: Session = Depends(get_db)):
    """Crea el usuario (rol medico) y su registro profesional en una sola transacción."""
    email = data.email.lower()
    if db.scalar(select(Usuario).where(Usuario.email == email)):
        raise HTTPException(status_code=409, detail="Ya existe un usuario con ese correo")
    if db.scalar(select(Medico).where(Medico.registro_medico == data.registro_medico)):
        raise HTTPException(status_code=409, detail="El registro médico ya existe")
    if db.get(Especialidad, data.especialidad_id) is None:
        raise HTTPException(status_code=404, detail="Especialidad no encontrada")

    user = Usuario(nombre=data.nombre, email=email, password_hash=hash_password(data.password), rol=Rol.medico.value)
    medico = Medico(
        usuario=user, especialidad_id=data.especialidad_id,
        registro_medico=data.registro_medico, telefono=data.telefono,
    )
    db.add(medico)
    db.commit()
    db.refresh(medico)
    return medico_out(medico)
