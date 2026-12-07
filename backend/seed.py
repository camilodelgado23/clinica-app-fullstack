"""Datos de demostración. Uso: python seed.py

Crea usuarios de prueba, especialidades, médicos, pacientes, citas pasadas
(atendidas, inasistencias, canceladas) y citas futuras. Si ya hay datos, no hace nada.
"""
import random
from datetime import date, datetime, timedelta

from sqlalchemy import select

from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.models import Cita, Consulta, Especialidad, EstadoCita, Medico, Paciente, Rol, Usuario

random.seed(42)

USUARIOS_DEMO = [
    ("Administrador General", "admin@clinica.com", "Admin123!", Rol.admin),
    ("Laura Recepción", "recepcion@clinica.com", "Recep123!", Rol.recepcionista),
]
ESPECIALIDADES = [
    ("Medicina General", "Atención primaria"),
    ("Pediatría", "Atención de niños y adolescentes"),
    ("Cardiología", "Enfermedades del corazón"),
    ("Dermatología", "Enfermedades de la piel"),
]
MEDICOS = [
    ("Dra. Ana Martínez", "medico1@clinica.com", "Medicina General", "RM-10021"),
    ("Dr. Carlos Rojas", "medico2@clinica.com", "Pediatría", "RM-10022"),
    ("Dra. Sofía Herrera", "medico3@clinica.com", "Cardiología", "RM-10023"),
    ("Dr. Andrés Gómez", "medico4@clinica.com", "Dermatología", "RM-10024"),
]
NOMBRES = ["Juan", "María", "Pedro", "Valentina", "Santiago", "Camila", "Diego", "Isabella",
           "Mateo", "Daniela", "Sebastián", "Mariana", "Nicolás", "Gabriela", "Samuel"]
APELLIDOS = ["García López", "Rodríguez Pérez", "Martínez Gómez", "Hernández Díaz", "López Torres",
             "González Ruiz", "Sánchez Castro", "Ramírez Vargas", "Moreno Ortiz", "Jiménez Rojas",
             "Muñoz Silva", "Castillo Mejía", "Álvarez Ríos", "Romero Cruz", "Vargas Pardo"]
EPS = ["Sura", "Sanitas", "Nueva EPS", "Coomeva", "Salud Total"]
CASOS = [
    ("Control de presión arterial", "Hipertensión arterial", "Losartán 50 mg cada 12 horas"),
    ("Dolor de cabeza frecuente", "Cefalea tensional", "Acetaminofén 500 mg si hay dolor"),
    ("Tos y fiebre", "Infección respiratoria aguda", "Hidratación y reposo por 3 días"),
    ("Brote en la piel", "Dermatitis de contacto", "Crema de hidrocortisona al 1%"),
    ("Chequeo general", "Paciente sano", "Ninguno"),
    ("Dolor en el pecho al hacer ejercicio", "Angina estable", "Remisión a prueba de esfuerzo"),
    ("Control de crecimiento", "Desarrollo normal para la edad", "Ninguno"),
]
DEMO_PASSWORD_MEDICO = "Medico123!"


def run() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.scalar(select(Usuario).where(Usuario.email == "admin@clinica.com")):
            print("La base ya tiene datos de demostración. No se hizo nada.")
            return

        usuarios = [Usuario(nombre=n, email=e, password_hash=hash_password(p), rol=r.value)
                    for n, e, p, r in USUARIOS_DEMO]
        db.add_all(usuarios)
        recepcion = usuarios[1]

        especialidades = {n: Especialidad(nombre=n, descripcion=d) for n, d in ESPECIALIDADES}
        db.add_all(especialidades.values())

        medicos = []
        for nombre, email, esp, registro in MEDICOS:
            u = Usuario(nombre=nombre, email=email, password_hash=hash_password(DEMO_PASSWORD_MEDICO),
                        rol=Rol.medico.value)
            medicos.append(Medico(usuario=u, especialidad=especialidades[esp], registro_medico=registro,
                                  telefono=f"310{random.randint(1000000, 9999999)}"))
        db.add_all(medicos)

        pacientes = []
        for i, (nombre, apellido) in enumerate(zip(NOMBRES, APELLIDOS)):
            pacientes.append(Paciente(
                tipo_documento="CC" if i % 5 else "TI",
                documento=str(1_000_000_000 + i * 7919),
                nombres=nombre, apellidos=apellido,
                fecha_nacimiento=date(1950 + (i * 5) % 60, 1 + i % 12, 1 + (i * 3) % 28),
                sexo="F" if i % 2 else "M",
                telefono=f"300{random.randint(1000000, 9999999)}",
                email=f"{nombre.lower()}.{i}@correo.com",
                direccion=f"Calle {10 + i} # {i + 2}-{i + 15}, Cali",
                eps=random.choice(EPS),
            ))
        db.add_all(pacientes)
        db.flush()

        hoy = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
        ocupados: set[tuple[int, datetime]] = set()

        def hueco(medico: Medico, dia_offset: int, horas: tuple[int, int] = (8, 16)) -> datetime:
            while True:
                inicio = hoy + timedelta(days=dia_offset, hours=random.randint(*horas),
                                         minutes=random.choice([0, 30]))
                if (medico.id, inicio) not in ocupados:
                    ocupados.add((medico.id, inicio))
                    return inicio

        # Citas pasadas (últimos 30 días)
        for _ in range(45):
            medico = random.choice(medicos)
            paciente = random.choice(pacientes)
            motivo, diagnostico, tratamiento = random.choice(CASOS)
            estado = random.choices(
                [EstadoCita.atendida, EstadoCita.no_asistio, EstadoCita.cancelada], weights=[75, 15, 10]
            )[0]
            cita = Cita(paciente=paciente, medico=medico, fecha_hora=hueco(medico, -random.randint(1, 30)),
                        duracion_min=30, motivo=motivo, estado=estado.value, creado_por=recepcion.id)
            db.add(cita)
            if estado == EstadoCita.atendida:
                db.add(Consulta(cita=cita, diagnostico=diagnostico, tratamiento=tratamiento,
                                notas="Paciente estable. Se explican signos de alarma."))

        # Agenda de hoy (horario de la tarde), para que el panel del día no se vea vacío
        for medico in medicos:
            for _ in range(random.randint(2, 4)):
                motivo = random.choice(CASOS)[0]
                cita = Cita(paciente=random.choice(pacientes), medico=medico,
                            fecha_hora=hueco(medico, 0, horas=(13, 17)),
                            duracion_min=30, motivo=motivo,
                            estado=random.choice([EstadoCita.programada, EstadoCita.confirmada]).value,
                            creado_por=recepcion.id)
                db.add(cita)

        # Citas futuras (próximos 13 días)
        for _ in range(35):
            medico = random.choice(medicos)
            motivo = random.choice(CASOS)[0]
            cita = Cita(paciente=random.choice(pacientes), medico=medico, fecha_hora=hueco(medico, random.randint(1, 13)),
                        duracion_min=30, motivo=motivo,
                        estado=random.choice([EstadoCita.programada, EstadoCita.confirmada]).value,
                        creado_por=recepcion.id)
            db.add(cita)

        db.commit()
        print("Datos de demostración creados:")
        for _, email, pwd, rol in USUARIOS_DEMO:
            print(f"  {rol.value:<14} {email:<26} {pwd}")
        for _, email, _, _ in MEDICOS:
            print(f"  {'medico':<14} {email:<26} {DEMO_PASSWORD_MEDICO}")
    finally:
        db.close()


if __name__ == "__main__":
    run()
