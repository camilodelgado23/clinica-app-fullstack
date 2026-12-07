from datetime import datetime, timedelta

from tests.conftest import PACIENTE


def manana(hora: int, minuto: int = 0) -> str:
    d = (datetime.now() + timedelta(days=1)).replace(hour=hora, minute=minuto, second=0, microsecond=0)
    return d.isoformat()


def crear_paciente(client, headers, **cambios) -> int:
    r = client.post("/api/pacientes", json={**PACIENTE, **cambios}, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()["id"]


def crear_cita(client, headers, paciente_id, medico_id=1, fecha=None, duracion=30):
    return client.post(
        "/api/citas",
        json={"paciente_id": paciente_id, "medico_id": medico_id, "fecha_hora": fecha or manana(9),
              "duracion_min": duracion, "motivo": "Control general"},
        headers=headers,
    )


# ---------- Autenticación y permisos (HU-001, HU-101, HU-102) ----------
def test_login_ok_y_me(client, admin):
    r = client.get("/api/auth/me", headers=admin)
    assert r.status_code == 200
    assert r.json()["rol"] == "admin"


def test_login_credenciales_invalidas(client):
    r = client.post("/api/auth/login", data={"username": "admin@test.com", "password": "malamala"})
    assert r.status_code == 401


def test_sin_token_401(client):
    assert client.get("/api/pacientes").status_code == 401


def test_token_invalido_401(client):
    assert client.get("/api/pacientes", headers={"Authorization": "Bearer xxx"}).status_code == 401


def test_password_se_guarda_con_hash(db):
    from app.models import Usuario
    u = db.query(Usuario).filter_by(email="admin@test.com").one()
    assert u.password_hash.startswith("$2") and "Clave1234" not in u.password_hash


def test_usuario_inactivo_no_entra(client, admin):
    r = client.post("/api/usuarios", json={"nombre": "Temporal", "email": "tmp@test.com",
                                          "password": "Clave1234", "rol": "recepcionista"}, headers=admin)
    assert r.status_code == 201
    uid = r.json()["id"]
    client.patch(f"/api/usuarios/{uid}", json={"activo": False}, headers=admin)
    r = client.post("/api/auth/login", data={"username": "tmp@test.com", "password": "Clave1234"})
    assert r.status_code == 401


def test_recepcion_no_gestiona_usuarios(client, recep):
    assert client.get("/api/usuarios", headers=recep).status_code == 403


# ---------- Pacientes (HU-003, HU-004) ----------
def test_crear_y_buscar_paciente(client, recep):
    crear_paciente(client, recep)
    r = client.get("/api/pacientes", params={"q": "pérez"}, headers=recep)
    assert r.status_code == 200
    assert r.json()["total"] == 1
    r = client.get("/api/pacientes", params={"q": "1144"}, headers=recep)
    assert r.json()["items"][0]["nombres"] == "Ana"


def test_documento_duplicado_409(client, recep):
    crear_paciente(client, recep)
    r = client.post("/api/pacientes", json=PACIENTE, headers=recep)
    assert r.status_code == 409


def test_fecha_nacimiento_futura_422(client, recep):
    r = client.post("/api/pacientes", json={**PACIENTE, "fecha_nacimiento": "2999-01-01"}, headers=recep)
    assert r.status_code == 422


def test_editar_paciente(client, recep):
    pid = crear_paciente(client, recep)
    r = client.put(f"/api/pacientes/{pid}", json={"telefono": "3110000000"}, headers=recep)
    assert r.status_code == 200 and r.json()["telefono"] == "3110000000"


def test_medico_no_crea_pacientes(client, medico1):
    assert client.post("/api/pacientes", json=PACIENTE, headers=medico1).status_code == 403


# ---------- Médicos (HU-005) ----------
def test_admin_crea_medico_con_usuario(client, admin):
    r = client.post("/api/medicos", json={"nombre": "Dr. Nuevo", "email": "nuevo@test.com", "password": "Clave1234",
                                         "especialidad_id": 1, "registro_medico": "RM-99"}, headers=admin)
    assert r.status_code == 201
    r = client.post("/api/auth/login", data={"username": "nuevo@test.com", "password": "Clave1234"})
    assert r.json()["usuario"]["rol"] == "medico"


# ---------- Citas (HU-006, HU-007, HU-008) ----------
def test_agendar_cita(client, recep):
    pid = crear_paciente(client, recep)
    r = crear_cita(client, recep, pid)
    assert r.status_code == 201
    assert r.json()["estado"] == "programada"


def test_cita_en_el_pasado_422(client, recep):
    pid = crear_paciente(client, recep)
    pasado = (datetime.now() - timedelta(days=1)).isoformat()
    assert crear_cita(client, recep, pid, fecha=pasado).status_code == 422


def test_cruce_de_horario_medico_409(client, recep):
    p1 = crear_paciente(client, recep)
    p2 = crear_paciente(client, recep, documento="2233445566")
    assert crear_cita(client, recep, p1, fecha=manana(9, 0)).status_code == 201
    r = crear_cita(client, recep, p2, fecha=manana(9, 15))
    assert r.status_code == 409
    assert "médico" in r.json()["detail"].lower()
    # justo al terminar la anterior sí se puede
    assert crear_cita(client, recep, p2, fecha=manana(9, 30)).status_code == 201


def test_cruce_de_horario_paciente_409(client, recep):
    pid = crear_paciente(client, recep)
    assert crear_cita(client, recep, pid, medico_id=1, fecha=manana(10)).status_code == 201
    assert crear_cita(client, recep, pid, medico_id=2, fecha=manana(10, 15)).status_code == 409


def test_cancelar_libera_horario(client, recep):
    p1 = crear_paciente(client, recep)
    p2 = crear_paciente(client, recep, documento="2233445566")
    cid = crear_cita(client, recep, p1, fecha=manana(11)).json()["id"]
    assert client.post(f"/api/citas/{cid}/cancelar", headers=recep).json()["estado"] == "cancelada"
    assert crear_cita(client, recep, p2, fecha=manana(11)).status_code == 201
    # una cita cancelada no se puede modificar
    assert client.put(f"/api/citas/{cid}", json={"motivo": "Otro"}, headers=recep).status_code == 409


def test_reprogramar_valida_cruces(client, recep):
    pid = crear_paciente(client, recep)
    p2 = crear_paciente(client, recep, documento="2233445566")
    crear_cita(client, recep, pid, fecha=manana(14))
    cid = crear_cita(client, recep, p2, fecha=manana(15)).json()["id"]
    assert client.put(f"/api/citas/{cid}", json={"fecha_hora": manana(14, 15)}, headers=recep).status_code == 409
    r = client.put(f"/api/citas/{cid}", json={"fecha_hora": manana(16)}, headers=recep)
    assert r.status_code == 200 and r.json()["fecha_hora"].startswith(manana(16)[:16])


def test_medico_solo_ve_su_agenda(client, recep, medico1, medico2):
    pid = crear_paciente(client, recep)
    crear_cita(client, recep, pid, medico_id=1, fecha=manana(8))
    assert len(client.get("/api/citas", headers=medico1).json()) == 1
    assert len(client.get("/api/citas", headers=medico2).json()) == 0
    # aunque pida otro medico_id, se fuerza el suyo
    assert len(client.get("/api/citas", params={"medico_id": 1}, headers=medico2).json()) == 0


# ---------- Consultas, historial e IA (HU-009, HU-010, HU-012) ----------
def test_registrar_consulta_e_historial(client, recep, medico1, medico2):
    pid = crear_paciente(client, recep)
    cid = crear_cita(client, recep, pid, medico_id=1).json()["id"]
    body = {"diagnostico": "Hipertensión arterial", "tratamiento": "Losartán 50 mg", "notas": "Control en 1 mes"}

    assert client.post(f"/api/citas/{cid}/consulta", json=body, headers=medico2).status_code == 403
    assert client.post(f"/api/citas/{cid}/consulta", json=body, headers=recep).status_code == 403
    r = client.post(f"/api/citas/{cid}/consulta", json=body, headers=medico1)
    assert r.status_code == 201
    assert client.get(f"/api/citas/{cid}", headers=medico1).json()["estado"] == "atendida"
    # una sola consulta por cita
    assert client.post(f"/api/citas/{cid}/consulta", json=body, headers=medico1).status_code == 409

    hist = client.get(f"/api/pacientes/{pid}/historial", headers=medico1)
    assert hist.status_code == 200 and hist.json()[0]["diagnostico"] == "Hipertensión arterial"
    # recepción no ve el contenido clínico (HU-107)
    assert client.get(f"/api/pacientes/{pid}/historial", headers=recep).status_code == 403

    resumen = client.get(f"/api/pacientes/{pid}/resumen-ia", headers=medico1).json()
    assert resumen["fuente"] == "reglas"
    assert "Hipertensión" in resumen["resumen"]
    assert "Ana" not in resumen["resumen"] and PACIENTE["documento"] not in resumen["resumen"]


def test_anonimizar_no_incluye_datos_personales():
    from datetime import date
    from app.models import Paciente
    from app.schemas import HistorialItem
    from app.services.ai_summary import anonimizar

    p = Paciente(id=1, nombres="Ana", apellidos="Pérez", documento="1144000111",
                 fecha_nacimiento=date(1990, 5, 10), sexo="F", telefono="3001234567")
    h = [HistorialItem(consulta_id=1, cita_id=1, fecha=datetime(2026, 1, 1), medico="Dr. X",
                       especialidad="General", motivo="Control", diagnostico="Gripa")]
    texto = anonimizar(p, h)
    for dato in ("Ana", "Pérez", "1144000111", "3001234567", "Dr. X"):
        assert dato not in texto


# ---------- Reportes (HU-011) ----------
def test_reporte_solo_admin(client, admin, recep):
    pid = crear_paciente(client, recep)
    crear_cita(client, recep, pid)
    r = client.get("/api/reportes/resumen", headers=admin)
    assert r.status_code == 200
    data = r.json()
    assert data["total_citas"] == 1 and data["por_estado"]["programada"] == 1
    assert client.get("/api/reportes/resumen", headers=recep).status_code == 403
