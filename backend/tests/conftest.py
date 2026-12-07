"""Pruebas con SQLite en memoria: no necesitan PostgreSQL."""
import os

os.environ["DATABASE_URL"] = "sqlite://"
os.environ["LLM_API_KEY"] = ""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.core.security import hash_password
from app.main import app
from app.models import Especialidad, Medico, Rol, Usuario

engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestingSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def override_get_db():
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db

PASSWORD = "Clave1234"


@pytest.fixture()
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = TestingSession()
    usuarios = {
        "admin": Usuario(nombre="Admin", email="admin@test.com", password_hash=hash_password(PASSWORD), rol=Rol.admin.value),
        "recepcion": Usuario(nombre="Recepción", email="recep@test.com", password_hash=hash_password(PASSWORD),
                             rol=Rol.recepcionista.value),
    }
    session.add_all(usuarios.values())
    esp = Especialidad(nombre="Medicina General")
    for i in (1, 2):
        u = Usuario(nombre=f"Médico {i}", email=f"medico{i}@test.com", password_hash=hash_password(PASSWORD),
                    rol=Rol.medico.value)
        session.add(Medico(usuario=u, especialidad=esp, registro_medico=f"RM-{i}"))
    session.commit()
    yield session
    session.close()


@pytest.fixture()
def client(db):
    with TestClient(app) as c:
        yield c


def token(client: TestClient, email: str) -> dict[str, str]:
    r = client.post("/api/auth/login", data={"username": email, "password": PASSWORD})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture()
def admin(client):
    return token(client, "admin@test.com")


@pytest.fixture()
def recep(client):
    return token(client, "recep@test.com")


@pytest.fixture()
def medico1(client):
    return token(client, "medico1@test.com")


@pytest.fixture()
def medico2(client):
    return token(client, "medico2@test.com")


PACIENTE = {
    "tipo_documento": "CC",
    "documento": "1144000111",
    "nombres": "Ana",
    "apellidos": "Pérez",
    "fecha_nacimiento": "1990-05-10",
    "sexo": "F",
    "telefono": "3001234567",
    "email": "ana@correo.com",
    "eps": "Sura",
}
