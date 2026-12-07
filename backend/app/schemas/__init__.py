"""Esquemas Pydantic: validación de entrada y forma de las respuestas (HU-103)."""
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models import EstadoCita, Rol


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------- Usuarios y autenticación ----------
class UsuarioOut(ORM):
    id: int
    nombre: str
    email: EmailStr
    rol: Rol
    activo: bool
    medico_id: int | None = None


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    usuario: UsuarioOut


class UsuarioCreate(BaseModel):
    nombre: str = Field(min_length=3, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    rol: Rol


class UsuarioUpdate(BaseModel):
    nombre: str | None = Field(default=None, min_length=3, max_length=120)
    activo: bool | None = None


# ---------- Especialidades y médicos ----------
class EspecialidadCreate(BaseModel):
    nombre: str = Field(min_length=3, max_length=100)
    descripcion: str | None = Field(default=None, max_length=255)


class EspecialidadOut(ORM):
    id: int
    nombre: str
    descripcion: str | None = None


class MedicoCreate(BaseModel):
    nombre: str = Field(min_length=3, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    especialidad_id: int
    registro_medico: str = Field(min_length=3, max_length=40)
    telefono: str | None = Field(default=None, max_length=30)


class MedicoOut(BaseModel):
    id: int
    usuario_id: int
    nombre: str
    email: str
    especialidad_id: int
    especialidad: str
    registro_medico: str
    telefono: str | None = None


# ---------- Pacientes ----------
class PacienteBase(BaseModel):
    tipo_documento: Literal["CC", "TI", "CE", "PA", "RC"] = "CC"
    documento: str = Field(min_length=5, max_length=20, pattern=r"^[A-Za-z0-9]+$")
    nombres: str = Field(min_length=2, max_length=100)
    apellidos: str = Field(min_length=2, max_length=100)
    fecha_nacimiento: date
    sexo: Literal["F", "M", "O"]
    telefono: str | None = Field(default=None, max_length=30)
    email: EmailStr | None = None
    direccion: str | None = Field(default=None, max_length=200)
    eps: str | None = Field(default=None, max_length=100)

    @field_validator("fecha_nacimiento")
    @classmethod
    def no_futura(cls, v: date) -> date:
        if v > date.today():
            raise ValueError("La fecha de nacimiento no puede ser futura")
        return v


class PacienteCreate(PacienteBase):
    pass


class PacienteUpdate(BaseModel):
    tipo_documento: Literal["CC", "TI", "CE", "PA", "RC"] | None = None
    documento: str | None = Field(default=None, min_length=5, max_length=20, pattern=r"^[A-Za-z0-9]+$")
    nombres: str | None = Field(default=None, min_length=2, max_length=100)
    apellidos: str | None = Field(default=None, min_length=2, max_length=100)
    fecha_nacimiento: date | None = None
    sexo: Literal["F", "M", "O"] | None = None
    telefono: str | None = None
    email: EmailStr | None = None
    direccion: str | None = None
    eps: str | None = None

    @field_validator("fecha_nacimiento")
    @classmethod
    def no_futura(cls, v: date | None) -> date | None:
        if v and v > date.today():
            raise ValueError("La fecha de nacimiento no puede ser futura")
        return v


class PacienteOut(ORM, PacienteBase):
    id: int
    email: str | None = None


class PacientePage(BaseModel):
    items: list[PacienteOut]
    total: int
    page: int
    size: int


# ---------- Citas ----------
class CitaCreate(BaseModel):
    paciente_id: int
    medico_id: int
    fecha_hora: datetime
    duracion_min: int = Field(default=30, ge=15, le=120)
    motivo: str = Field(min_length=3, max_length=255)


class CitaUpdate(BaseModel):
    fecha_hora: datetime | None = None
    duracion_min: int | None = Field(default=None, ge=15, le=120)
    motivo: str | None = Field(default=None, min_length=3, max_length=255)
    estado: Literal["programada", "confirmada", "no_asistio"] | None = None


class CitaOut(BaseModel):
    id: int
    paciente_id: int
    paciente: str
    paciente_documento: str
    medico_id: int
    medico: str
    especialidad: str
    fecha_hora: datetime
    duracion_min: int
    motivo: str
    estado: EstadoCita
    tiene_consulta: bool


# ---------- Consultas e historial ----------
class ConsultaCreate(BaseModel):
    diagnostico: str = Field(min_length=3, max_length=255)
    notas: str | None = Field(default=None, max_length=5000)
    tratamiento: str | None = Field(default=None, max_length=5000)


class ConsultaOut(ORM):
    id: int
    cita_id: int
    diagnostico: str
    notas: str | None = None
    tratamiento: str | None = None
    creado_en: datetime


class HistorialItem(BaseModel):
    consulta_id: int
    cita_id: int
    fecha: datetime
    medico: str
    especialidad: str
    motivo: str
    diagnostico: str
    notas: str | None = None
    tratamiento: str | None = None


class ResumenIA(BaseModel):
    paciente_id: int
    fuente: Literal["llm", "reglas"]
    resumen: str
    total_consultas: int
    generado_en: datetime


# ---------- Reportes ----------
class ReporteMedico(BaseModel):
    medico_id: int
    medico: str
    especialidad: str
    total: int
    atendidas: int
    no_asistio: int


class ReporteResumen(BaseModel):
    desde: date
    hasta: date
    total_citas: int
    por_estado: dict[str, int]
    tasa_inasistencia: float
    pacientes_registrados: int
    por_medico: list[ReporteMedico]
