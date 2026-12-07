"""Modelos SQLAlchemy: 6 tablas del modelo relacional (ver docs/planeacion.md)."""
import enum
from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Rol(str, enum.Enum):
    admin = "admin"
    recepcionista = "recepcionista"
    medico = "medico"


class EstadoCita(str, enum.Enum):
    programada = "programada"
    confirmada = "confirmada"
    atendida = "atendida"
    cancelada = "cancelada"
    no_asistio = "no_asistio"


ROLES_SQL = ", ".join(f"'{r.value}'" for r in Rol)
ESTADOS_SQL = ", ".join(f"'{e.value}'" for e in EstadoCita)


class Usuario(Base):
    __tablename__ = "usuario"
    __table_args__ = (CheckConstraint(f"rol IN ({ROLES_SQL})", name="ck_usuario_rol"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    nombre: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(160), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    rol: Mapped[str] = mapped_column(String(20))
    activo: Mapped[bool] = mapped_column(Boolean, default=True)
    creado_en: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    medico: Mapped["Medico | None"] = relationship(back_populates="usuario", uselist=False)


class Especialidad(Base):
    __tablename__ = "especialidad"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    nombre: Mapped[str] = mapped_column(String(100), unique=True)
    descripcion: Mapped[str | None] = mapped_column(String(255))

    medicos: Mapped[list["Medico"]] = relationship(back_populates="especialidad")


class Medico(Base):
    __tablename__ = "medico"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuario.id"), unique=True)
    especialidad_id: Mapped[int] = mapped_column(ForeignKey("especialidad.id"))
    registro_medico: Mapped[str] = mapped_column(String(40), unique=True)
    telefono: Mapped[str | None] = mapped_column(String(30))

    usuario: Mapped[Usuario] = relationship(back_populates="medico")
    especialidad: Mapped[Especialidad] = relationship(back_populates="medicos")
    citas: Mapped[list["Cita"]] = relationship(back_populates="medico")

    @property
    def nombre(self) -> str:
        return self.usuario.nombre


class Paciente(Base):
    __tablename__ = "paciente"
    __table_args__ = (Index("ix_paciente_apellidos_nombres", "apellidos", "nombres"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tipo_documento: Mapped[str] = mapped_column(String(5), default="CC")
    documento: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    nombres: Mapped[str] = mapped_column(String(100))
    apellidos: Mapped[str] = mapped_column(String(100))
    fecha_nacimiento: Mapped[date] = mapped_column(Date)
    sexo: Mapped[str] = mapped_column(String(1))
    telefono: Mapped[str | None] = mapped_column(String(30))
    email: Mapped[str | None] = mapped_column(String(160))
    direccion: Mapped[str | None] = mapped_column(String(200))
    eps: Mapped[str | None] = mapped_column(String(100))
    creado_en: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    citas: Mapped[list["Cita"]] = relationship(back_populates="paciente")

    @property
    def nombre_completo(self) -> str:
        return f"{self.nombres} {self.apellidos}"


class Cita(Base):
    __tablename__ = "cita"
    __table_args__ = (
        CheckConstraint(f"estado IN ({ESTADOS_SQL})", name="ck_cita_estado"),
        CheckConstraint("duracion_min BETWEEN 15 AND 120", name="ck_cita_duracion"),
        Index("ix_cita_medico_fecha", "medico_id", "fecha_hora"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    paciente_id: Mapped[int] = mapped_column(ForeignKey("paciente.id"), index=True)
    medico_id: Mapped[int] = mapped_column(ForeignKey("medico.id"))
    fecha_hora: Mapped[datetime] = mapped_column(DateTime, index=True)
    duracion_min: Mapped[int] = mapped_column(Integer, default=30)
    motivo: Mapped[str] = mapped_column(String(255))
    estado: Mapped[str] = mapped_column(String(20), default=EstadoCita.programada.value)
    creado_por: Mapped[int | None] = mapped_column(ForeignKey("usuario.id"))
    creado_en: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    paciente: Mapped[Paciente] = relationship(back_populates="citas")
    medico: Mapped[Medico] = relationship(back_populates="citas")
    consulta: Mapped["Consulta | None"] = relationship(back_populates="cita", uselist=False)


class Consulta(Base):
    __tablename__ = "consulta"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    cita_id: Mapped[int] = mapped_column(ForeignKey("cita.id"), unique=True)
    diagnostico: Mapped[str] = mapped_column(String(255))
    notas: Mapped[str | None] = mapped_column(Text)
    tratamiento: Mapped[str | None] = mapped_column(Text)
    creado_en: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    cita: Mapped[Cita] = relationship(back_populates="consulta")


__all__ = ["Rol", "EstadoCita", "Usuario", "Especialidad", "Medico", "Paciente", "Cita", "Consulta"]
