"""Dependencias de FastAPI: usuario actual y autorización por roles (HU-102)."""
from collections.abc import Callable

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_token
from app.models import Rol, Usuario

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> Usuario:
    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Token inválido o expirado",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_token(token)
    if not payload or "sub" not in payload:
        raise credentials_error
    user = db.get(Usuario, int(payload["sub"]))
    if user is None or not user.activo:
        raise credentials_error
    return user


def require_roles(*roles: Rol) -> Callable[..., Usuario]:
    """Uso: user = Depends(require_roles(Rol.admin, Rol.recepcionista))"""
    allowed = {r.value for r in roles}

    def checker(user: Usuario = Depends(get_current_user)) -> Usuario:
        if user.rol not in allowed:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No tienes permiso para esta acción")
        return user

    return checker
