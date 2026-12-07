"""Gestión de usuarios (HU-002). Solo administrador."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_roles
from app.core.security import hash_password
from app.models import Rol, Usuario
from app.routers.auth import usuario_out
from app.schemas import UsuarioCreate, UsuarioOut, UsuarioUpdate

router = APIRouter(prefix="/usuarios", tags=["Usuarios"], dependencies=[Depends(require_roles(Rol.admin))])


@router.get("", response_model=list[UsuarioOut])
def listar(db: Session = Depends(get_db)):
    return [usuario_out(u) for u in db.scalars(select(Usuario).order_by(Usuario.nombre))]


@router.post("", response_model=UsuarioOut, status_code=status.HTTP_201_CREATED)
def crear(data: UsuarioCreate, db: Session = Depends(get_db)):
    if data.rol == Rol.medico:
        raise HTTPException(status_code=400, detail="Los médicos se crean desde /api/medicos")
    email = data.email.lower()
    if db.scalar(select(Usuario).where(Usuario.email == email)):
        raise HTTPException(status_code=409, detail="Ya existe un usuario con ese correo")
    user = Usuario(nombre=data.nombre, email=email, password_hash=hash_password(data.password), rol=data.rol.value)
    db.add(user)
    db.commit()
    db.refresh(user)
    return usuario_out(user)


@router.patch("/{usuario_id}", response_model=UsuarioOut)
def actualizar(usuario_id: int, data: UsuarioUpdate, db: Session = Depends(get_db)):
    user = db.get(Usuario, usuario_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    for campo, valor in data.model_dump(exclude_unset=True).items():
        setattr(user, campo, valor)
    db.commit()
    db.refresh(user)
    return usuario_out(user)
