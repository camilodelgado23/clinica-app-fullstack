# ClinicaApp 🏥

Sistema web full stack para gestionar **pacientes, citas e historia clínica** de una clínica de consulta externa, con un **resumen del historial generado con IA**.

Proyecto final del Módulo 12 · Python Senior AI · Camilo José Delgado Bolaños

- **Problema:** citas agendadas por WhatsApp o en cuaderno → dobles reservas, historia clínica dispersa y ninguna métrica.
- **Solución:** agenda centralizada que impide cruces de horario, historia clínica por paciente, reportes de operación y un asistente de IA que resume el historial antes de cada consulta.

La planeación completa (requisitos, historias de usuario, modelo E-R, arquitectura) está en [`docs/planeacion.md`](docs/planeacion.md).

## Funcionalidades por rol

| Rol | Puede |
| --- | --- |
| **Recepción** | Registrar, buscar y editar pacientes · agendar, confirmar, reprogramar y cancelar citas · marcar inasistencias |
| **Médico** | Ver su agenda del día · registrar la consulta (diagnóstico, tratamiento, notas) · ver el historial del paciente · generar el resumen con IA |
| **Administrador** | Todo lo anterior (menos registrar consultas) · gestionar usuarios, médicos y especialidades · ver reportes |

Reglas de negocio clave:

- Un médico **no puede tener dos citas que se crucen**, y un paciente tampoco (respuesta `409`).
- No se agendan citas en el pasado; una cita atendida o cancelada no se modifica.
- Solo el médico asignado registra la consulta, una por cita, y la cita pasa a *atendida*.
- Recepción **no ve contenido clínico**; la IA **nunca recibe nombre ni documento** del paciente.

## Tecnologías

| Capa | Tecnología |
| --- | --- |
| Backend | Python 3.12 · FastAPI · SQLAlchemy 2 · Pydantic v2 · JWT (python-jose) · bcrypt |
| Base de datos | PostgreSQL 16 |
| Frontend | React 19 · Vite · Tailwind CSS 4 · React Router |
| IA | Cualquier LLM con API compatible con OpenAI (OpenAI, Groq, Ollama…) · respaldo por reglas |
| Pruebas | pytest · TestClient (SQLite en memoria) |
| Despliegue | Docker · Docker Compose · Nginx |

## Cómo ejecutar

### Opción 1: Docker (recomendada)

```bash
git clone <url-del-repo> clinica-app
cd clinica-app
cp .env.example .env        # opcional: agrega LLM_API_KEY para usar un LLM real
docker compose up --build
```

| Servicio | URL |
| --- | --- |
| Aplicación web | http://localhost:8080 |
| API + Swagger | http://localhost:8000/docs |

El backend crea las tablas y carga los **datos de demostración** la primera vez.

### Opción 2: Local, sin Docker

Requisitos: Python 3.11+, Node 20+ y PostgreSQL.

```bash
# Base de datos
createdb clinica          # o créala desde pgAdmin

# Backend
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
export DATABASE_URL=postgresql+psycopg://USUARIO:CLAVE@localhost:5432/clinica   # Windows: set DATABASE_URL=...
python seed.py
uvicorn app.main:app --reload       # http://localhost:8000/docs

# Frontend (otra terminal)
cd frontend
npm install
npm run dev                         # http://localhost:5173
```

> ¿No tienes PostgreSQL a mano? Para probar rápido puedes usar SQLite:
> `DATABASE_URL=sqlite:///./clinica.db`

### Usuarios de demostración

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Administrador | admin@clinica.com | Admin123! |
| Recepción | recepcion@clinica.com | Recep123! |
| Médico (Medicina General) | medico1@clinica.com | Medico123! |
| Médicos 2–4 | medico2@ … medico4@clinica.com | Medico123! |

### Pruebas

```bash
cd backend
pytest -q
```

Hay 23 pruebas que cubren autenticación, permisos por rol, pacientes, cruces de citas, reprogramación, consultas, historial, anonimización para la IA y reportes.

## API

Documentación interactiva en `/docs` (Swagger). Resumen:

| Método | Ruta | Rol | Descripción |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | — | Inicia sesión y devuelve el JWT |
| GET | `/api/auth/me` | todos | Usuario actual |
| GET/POST/PATCH | `/api/usuarios` | admin | Gestión de usuarios |
| GET/POST | `/api/especialidades` | todos / admin | Especialidades |
| GET/POST | `/api/medicos` | todos / admin | Médicos (crear incluye su usuario) |
| GET/POST | `/api/pacientes` | todos / admin, recepción | Listar con búsqueda y paginación, crear |
| GET/PUT | `/api/pacientes/{id}` | todos / admin, recepción | Detalle y edición |
| GET | `/api/pacientes/{id}/historial` | admin, médico | Historia clínica |
| GET | `/api/pacientes/{id}/resumen-ia` | admin, médico | Resumen con IA |
| GET/POST | `/api/citas` | todos / admin, recepción | Listar con filtros, agendar |
| PUT | `/api/citas/{id}` | admin, recepción | Reprogramar o cambiar estado |
| POST | `/api/citas/{id}/cancelar` | admin, recepción | Cancelar |
| POST | `/api/citas/{id}/consulta` | médico asignado | Registrar consulta |
| GET | `/api/reportes/resumen` | admin | Citas por estado y por médico, tasa de inasistencia |

## Estructura del repositorio

```
clinica-app/
├── backend/
│   ├── app/
│   │   ├── core/        # config, base de datos, seguridad (JWT, bcrypt), roles
│   │   ├── models/      # tablas SQLAlchemy
│   │   ├── schemas/     # validación Pydantic
│   │   ├── routers/     # endpoints REST
│   │   ├── services/    # reglas de negocio: cruces, reportes, IA
│   │   └── main.py
│   ├── tests/
│   ├── seed.py          # datos de demostración
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── pages/       # Login, Inicio, Pacientes, Citas, Agenda, Atender, Reportes…
│   │   ├── components/  # Layout, Historial, componentes de UI
│   │   ├── api.js       # cliente HTTP con JWT
│   │   └── auth.jsx     # contexto de sesión
│   ├── nginx.conf
│   └── Dockerfile
├── docs/planeacion.md
├── docker-compose.yml
└── .env.example
```

## Decisiones de arquitectura

- **Capa de servicios separada de los routers:** las reglas de negocio (cruces, estados) viven en `services/` y se pueden probar sin HTTP.
- **El cruce de horarios se valida en el backend**, no en el frontend: el frontend solo muestra los horarios ocupados como ayuda.
- **Médico = usuario + datos profesionales (1:1):** evita duplicar nombre y correo; al crear un médico se crea su usuario en la misma transacción.
- **Consulta 1:0..1 con cita:** el historial se obtiene con JOIN y no se guarda `paciente_id` en la consulta (3FN).
- **IA con respaldo:** si no hay LLM configurado o falla, el sistema sigue funcionando con un resumen por reglas.
- **Nginx como proxy** en Docker: el frontend llama a `/api` en el mismo origen, sin problemas de CORS.

## Mejoras futuras

Recordatorios por WhatsApp o correo · migraciones con Alembic · horarios de atención por médico · auditoría de accesos a la historia clínica · despliegue en la nube con CI/CD.
