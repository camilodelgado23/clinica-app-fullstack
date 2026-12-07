"""Autenticación (HU-001)."""
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.security import create_access_token, verify_password
from app.models import Usuario
from app.schemas import Token, UsuarioOut

router = APIRouter(prefix="/auth", tags=["Autenticación"])


def usuario_out(u: Usuario) -> UsuarioOut:
    return UsuarioOut(
        id=u.id, nombre=u.nombre, email=u.email, rol=u.rol, activo=u.activo,
        medico_id=u.medico.id if u.medico else None,
    )


@router.post("/login", response_model=Token)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """El campo `username` del formulario es el correo del usuario."""
    user = db.scalar(select(Usuario).where(Usuario.email == form.username.lower().strip()))
    if user is None or not verify_password(form.password, user.password_hash) or not user.activo:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Correo o contraseña incorrectos")
    return Token(access_token=create_access_token(user.id, user.rol), usuario=usuario_out(user))


@router.get("/me", response_model=UsuarioOut)
def me(user: Usuario = Depends(get_current_user)):
    return usuario_out(user)
