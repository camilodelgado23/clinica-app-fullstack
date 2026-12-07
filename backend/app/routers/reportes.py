"""Reportes de operación (HU-011). Solo administrador."""
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_roles
from app.models import Rol
from app.schemas import ReporteResumen
from app.services import reportes

router = APIRouter(prefix="/reportes", tags=["Reportes"], dependencies=[Depends(require_roles(Rol.admin))])


@router.get("/resumen", response_model=ReporteResumen)
def resumen(
    desde: date = Query(default_factory=lambda: date.today() - timedelta(days=30)),
    hasta: date = Query(default_factory=lambda: date.today() + timedelta(days=30)),
    db: Session = Depends(get_db),
):
    if desde > hasta:
        raise HTTPException(status_code=422, detail="'desde' debe ser anterior o igual a 'hasta'")
    return reportes.resumen(db, desde, hasta)
