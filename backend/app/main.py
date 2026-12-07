"""Punto de entrada de la API de ClinicaApp."""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import Base, engine
from app.routers import auth, citas, medicos, pacientes, reportes, usuarios


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)  # crea las tablas si no existen
    yield


app = FastAPI(
    title=settings.app_name,
    description="Gestión de pacientes, citas e historia clínica de una clínica de consulta externa.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (auth, usuarios, medicos, pacientes, citas, reportes):
    app.include_router(r.router, prefix="/api")


@app.get("/api/health", tags=["Sistema"])
def health():
    return {"status": "ok"}
