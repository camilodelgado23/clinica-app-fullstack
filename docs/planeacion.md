# ClinicaApp – Documento de planeación

Proyecto final, Módulo 12 · Python Senior AI · Camilo José Delgado Bolaños · Diciembre de 2026

## 1. Problema y dominio

ClinicaApp es un sistema web full stack para gestionar los pacientes, las citas y la historia clínica de una clínica de consulta externa. Usa FastAPI, PostgreSQL y React, y tiene un módulo de IA que resume el historial de cada paciente.

**Dominio:** clínica de consulta externa (medicina general y especialistas). Es un dominio de complejidad alta porque el flujo es crítico, se manejan datos sensibles y hay regulación de por medio.

**Problema:** en muchas clínicas pequeñas las citas se agendan por WhatsApp, por teléfono o en un cuaderno. Eso genera tres fallas:

- Dos pacientes quedan agendados con el mismo médico a la misma hora, o se pierden citas.
- La información clínica está dispersa en papel y hojas de cálculo, y antes de cada consulta el médico no tiene el historial a mano.
- Nadie puede medir la operación: cuántas citas se atienden, cuántos pacientes no asisten, qué médico está sobrecargado.

**Solución:** un sistema centralizado con tres roles (administrador, recepcionista y médico) que permite:

1. Registrar pacientes, médicos y especialidades.
2. Agendar, reprogramar y cancelar citas, y que el sistema impida los cruces de horario.
3. Registrar la consulta (diagnóstico, notas y tratamiento) sobre cada cita atendida.
4. Consultar el historial completo de un paciente y generar un resumen con IA.
5. Ver reportes de citas por estado, por médico y la tasa de inasistencia.

**Alcance (MVP):** una sola sede, agenda por médico, historia clínica en texto y reportes básicos.
**Fuera de alcance:** facturación, integración con EPS, telemedicina y envío de recordatorios por SMS o WhatsApp. Estos quedan como extensiones futuras.

**Por qué este dominio:** el problema es claro, los datos de prueba se generan fácilmente con un script de semilla, el alcance se puede terminar en una semana, tiene buen valor para el portafolio y se extiende de forma natural con IA.

## 2. Requisitos funcionales

| ID | Título | Rol | Prioridad |
| --- | --- | --- | --- |
| HU-001 | Inicio de sesión | Todos | Alta |
| HU-002 | Gestión de usuarios | Administrador | Media |
| HU-003 | Registro de pacientes | Recepcionista | Alta |
| HU-004 | Búsqueda y edición de pacientes | Recepcionista | Alta |
| HU-005 | Gestión de médicos y especialidades | Administrador | Alta |
| HU-006 | Agendar cita sin cruces | Recepcionista | Alta |
| HU-007 | Reprogramar o cancelar cita | Recepcionista | Alta |
| HU-008 | Agenda del día del médico | Médico | Alta |
| HU-009 | Registrar consulta | Médico | Alta |
| HU-010 | Historial del paciente | Médico | Media |
| HU-011 | Reportes de operación | Administrador | Media |
| HU-012 | Resumen del historial con IA | Médico | Media |

### HU-001 | Inicio de sesión
- **Como:** usuario del sistema (administrador, recepcionista o médico)
- **Quiero:** iniciar sesión con mi correo y contraseña
- **Para:** acceder solo a las funciones de mi rol
- **Descripción:** el sistema valida las credenciales y devuelve un token JWT que el frontend envía en cada petición.
- **Criterios de aceptación:**
  - Con credenciales válidas se devuelve un token y los datos del usuario
  - Con credenciales inválidas se responde 401 con un mensaje genérico
  - Un usuario inactivo no puede ingresar
  - El menú del frontend se adapta al rol
- **Prioridad:** Alta | **Tipo:** Funcional
- **Dependencias:** tabla usuario, HU-101
- **Notas técnicas:** `POST /api/auth/login` con OAuth2PasswordRequestForm

### HU-002 | Gestión de usuarios
- **Como:** administrador · **Quiero:** crear, listar y desactivar usuarios · **Para:** controlar quién usa el sistema
- **Criterios de aceptación:** el correo es único · la contraseña tiene mínimo 8 caracteres · el rol es admin, recepcionista o medico · un usuario desactivado no puede iniciar sesión
- **Prioridad:** Media | **Tipo:** Funcional | **Dependencias:** HU-001, HU-102

### HU-003 | Registro de pacientes
- **Como:** recepcionista · **Quiero:** registrar un paciente con sus datos básicos · **Para:** poder agendarle citas y llevar su historia
- **Descripción:** tipo y número de documento, nombres, apellidos, fecha de nacimiento, sexo, teléfono, correo, dirección y EPS.
- **Criterios de aceptación:** el documento es único · la fecha de nacimiento no puede ser futura · el correo tiene formato válido · se confirma el registro exitoso
- **Prioridad:** Alta | **Tipo:** Funcional | **Dependencias:** tabla paciente

### HU-004 | Búsqueda y edición de pacientes
- **Como:** recepcionista · **Quiero:** buscar pacientes por documento o nombre y editar sus datos · **Para:** encontrarlos rápido al agendar
- **Criterios de aceptación:** la búsqueda no distingue mayúsculas · resultados paginados · la edición mantiene la unicidad del documento
- **Prioridad:** Alta | **Tipo:** Funcional | **Dependencias:** HU-003

### HU-005 | Gestión de médicos y especialidades
- **Como:** administrador · **Quiero:** registrar especialidades y médicos, cada médico asociado a un usuario y a una especialidad · **Para:** que los médicos tengan agenda y acceso
- **Criterios de aceptación:** nombre de especialidad único · registro médico único · al crear un médico se crea su usuario con rol medico · se puede filtrar médicos por especialidad
- **Prioridad:** Alta | **Tipo:** Funcional | **Dependencias:** HU-002

### HU-006 | Agendar cita sin cruces
- **Como:** recepcionista · **Quiero:** agendar una cita eligiendo paciente, médico, fecha, hora y motivo · **Para:** organizar la atención sin dobles reservas
- **Descripción:** cada cita dura 30 minutos por defecto (configurable entre 15 y 120). El backend verifica que ni el médico ni el paciente tengan otra cita activa que se cruce.
- **Criterios de aceptación:** no se agenda en el pasado · si hay cruce se responde 409 · la cita se crea en estado programada · queda registrado qué usuario la creó
- **Prioridad:** Alta | **Tipo:** Funcional | **Dependencias:** HU-003, HU-005
- **Notas técnicas:** la validación de solapamiento está en `services/citas.py`

### HU-007 | Reprogramar o cancelar cita
- **Como:** recepcionista · **Quiero:** cambiar la fecha de una cita o cancelarla · **Para:** responder a cambios del paciente o del médico
- **Criterios de aceptación:** reprogramar aplica la misma validación de cruces · una cita atendida o cancelada no se modifica · estados válidos: programada, confirmada, atendida, cancelada, no_asistio
- **Prioridad:** Alta | **Tipo:** Funcional | **Dependencias:** HU-006

### HU-008 | Agenda del día del médico
- **Como:** médico · **Quiero:** ver mis citas de un día, ordenadas por hora · **Para:** preparar mi jornada
- **Criterios de aceptación:** un médico solo ve sus propias citas · filtro por fecha · cada cita muestra paciente, hora, motivo y estado
- **Prioridad:** Alta | **Tipo:** Funcional | **Dependencias:** HU-006, HU-102

### HU-009 | Registrar consulta
- **Como:** médico · **Quiero:** registrar diagnóstico, notas y tratamiento de una cita · **Para:** dejar constancia en la historia clínica
- **Criterios de aceptación:** solo el médico asignado registra · máximo una consulta por cita · la cita pasa a atendida · el diagnóstico es obligatorio
- **Prioridad:** Alta | **Tipo:** Funcional | **Dependencias:** HU-008

### HU-010 | Historial del paciente
- **Como:** médico · **Quiero:** ver todas las consultas previas de un paciente · **Para:** tomar decisiones con contexto
- **Criterios de aceptación:** muestra fecha, médico, especialidad, diagnóstico y tratamiento · el recepcionista no accede al contenido clínico
- **Prioridad:** Media | **Tipo:** Funcional | **Dependencias:** HU-009

### HU-011 | Reportes de operación
- **Como:** administrador · **Quiero:** ver citas por estado, citas por médico y tasa de inasistencia en un rango de fechas · **Para:** tomar decisiones de gestión
- **Criterios de aceptación:** rango configurable · tasa de inasistencia = no_asistio ÷ (atendida + no_asistio) · el dashboard muestra tarjetas y una tabla
- **Prioridad:** Media | **Tipo:** Funcional | **Dependencias:** HU-006

### HU-012 | Resumen del historial con IA
- **Como:** médico · **Quiero:** generar un resumen breve del historial de un paciente · **Para:** ponerme en contexto en segundos
- **Descripción:** si hay una API key de un LLM, se envía el historial anonimizado y se pide un resumen. Si no hay key, el sistema genera un resumen por reglas.
- **Criterios de aceptación:** el resumen nunca incluye nombre ni documento · la respuesta indica la fuente (llm o reglas) · si el LLM falla se usa el resumen por reglas
- **Prioridad:** Media | **Tipo:** Funcional | **Dependencias:** HU-010
- **Notas técnicas:** `services/ai_summary.py`, proveedor configurable por variables de entorno

## 3. Requisitos no funcionales

| ID | Título | Criterios de aceptación | Prioridad |
| --- | --- | --- | --- |
| HU-101 | Seguridad de autenticación | Contraseñas con hash bcrypt, nunca en texto plano · JWT firmado HS256 · expira a los 60 min · clave secreta en variable de entorno | Alta |
| HU-102 | Autorización por roles | 403 si el rol no tiene permiso · recepción no ve contenido clínico · el médico solo modifica sus propias consultas (`require_roles`) | Alta |
| HU-103 | Validación de datos | Esquemas Pydantic; datos inválidos → 422 con detalle por campo · la BD aplica UNIQUE, FK y CHECK | Alta |
| HU-104 | Rendimiento | Listados paginados · índices en paciente.documento, cita.fecha_hora y (cita.medico_id, fecha_hora) · respuesta < 500 ms con datos de prueba | Media |
| HU-105 | Despliegue reproducible | `docker compose up` levanta BD, backend y frontend · `.env.example` documentado · script de semilla | Alta |
| HU-106 | Pruebas automatizadas | pytest cubre autenticación, permisos, pacientes, cruces de citas y consultas · todas en verde | Alta |
| HU-107 | Protección de datos personales | Ley 1581 de 2012 · datos clínicos solo para médicos y administradores · la IA no recibe nombre ni documento · sin secretos en logs | Alta |

## 4. Modelo entidad-relación

La cita es la entidad central: une al paciente, al médico y a la consulta.

```mermaid
erDiagram
    USUARIO ||--o| MEDICO : "es"
    ESPECIALIDAD ||--o{ MEDICO : "agrupa"
    MEDICO ||--o{ CITA : "atiende"
    PACIENTE ||--o{ CITA : "tiene"
    USUARIO ||--o{ CITA : "crea"
    CITA ||--o| CONSULTA : "genera"

    USUARIO {
        int id PK
        string nombre
        string email UK
        string password_hash
        string rol
        bool activo
    }
    ESPECIALIDAD {
        int id PK
        string nombre UK
        string descripcion
    }
    MEDICO {
        int id PK
        int usuario_id FK
        int especialidad_id FK
        string registro_medico UK
        string telefono
    }
    PACIENTE {
        int id PK
        string tipo_documento
        string documento UK
        string nombres
        string apellidos
        date fecha_nacimiento
        string sexo
        string eps
    }
    CITA {
        int id PK
        int paciente_id FK
        int medico_id FK
        int creado_por FK
        datetime fecha_hora
        int duracion_min
        string motivo
        string estado
    }
    CONSULTA {
        int id PK
        int cita_id FK
        string diagnostico
        text notas
        text tratamiento
    }
```

## 5. Modelo relacional

| Tabla | Columnas | Claves y restricciones |
| --- | --- | --- |
| usuario | id, nombre, email, password_hash, rol, activo, creado_en | PK id · UNIQUE email · CHECK rol IN (admin, recepcionista, medico) |
| especialidad | id, nombre, descripcion | PK id · UNIQUE nombre |
| medico | id, usuario_id, especialidad_id, registro_medico, telefono | PK id · FK usuario_id → usuario (UNIQUE, 1:1) · FK especialidad_id → especialidad · UNIQUE registro_medico |
| paciente | id, tipo_documento, documento, nombres, apellidos, fecha_nacimiento, sexo, telefono, email, direccion, eps, creado_en | PK id · UNIQUE documento · INDEX (apellidos, nombres) |
| cita | id, paciente_id, medico_id, fecha_hora, duracion_min, motivo, estado, creado_por, creado_en | PK id · FK paciente_id, medico_id, creado_por · CHECK estado · CHECK duracion_min 15–120 · INDEX (medico_id, fecha_hora) |
| consulta | id, cita_id, diagnostico, notas, tratamiento, creado_en | PK id · FK cita_id → cita (UNIQUE, 1:0..1) |

La tabla consulta no guarda paciente_id ni medico_id: se obtienen por medio de su cita, así se evita redundancia (3FN).

Regla de no cruce (HU-006): existe otra cita del mismo médico (o del mismo paciente), con estado distinto de cancelada, donde `inicio_nueva < fin_existente` y `fin_nueva > inicio_existente`.

## 6. Arquitectura full stack

```mermaid
flowchart TB
    FE["Frontend · React + Vite + Tailwind CSS<br/>páginas, cliente API con JWT, menú por rol"]
    BE["Backend · FastAPI<br/>routers · schemas (Pydantic) · services · core (JWT, bcrypt, roles) · models (SQLAlchemy)"]
    DB[("PostgreSQL 16<br/>6 tablas, UNIQUE, FK, CHECK, índices")]
    IA["Servicio de IA (opcional)<br/>LLM compatible OpenAI · historial anonimizado<br/>sin key → resumen por reglas"]
    FE -- "HTTP JSON + Authorization: Bearer JWT" --> BE
    BE -- "SQLAlchemy ORM" --> DB
    BE -. "HU-012" .-> IA
```

**Flujo completo:** acción en React → llamada a la API con el JWT → FastAPI valida token, rol y datos → el servicio aplica reglas y consulta PostgreSQL → JSON de respuesta → React muestra el resultado.

| Capa | Tecnología | Responsabilidad |
| --- | --- | --- |
| Frontend | React 19, Vite, Tailwind CSS, React Router | Interfaz y consumo de la API |
| Backend | FastAPI, Pydantic v2, SQLAlchemy 2, python-jose, bcrypt | Lógica de negocio, API REST, validaciones y seguridad |
| Base de datos | PostgreSQL 16 | Persistencia e integridad |
| Pruebas | pytest, TestClient, SQLite en memoria | Pruebas automáticas de la API |
| Despliegue | Docker, Docker Compose, Nginx | Levantar todo con un solo comando |

## 7. Planificación por etapas

1. **Fase 1 – Diseño (7 dic):** dominio, requisitos, modelo E-R y relacional, arquitectura, repositorio inicial.
2. **Fase 2 – Backend (8 dic):** modelos, JWT, roles, CRUD, citas, consultas, reportes, resumen IA. API documentada en `/docs`.
3. **Fase 3 – Frontend (9–10 dic):** login, inicio, pacientes, citas, agenda, consulta e historial, reportes.
4. **Fase 4 – Pruebas (11 dic):** pytest, pruebas manuales por rol, corrección de errores.
5. **Fase 5 – Despliegue (11–12 dic):** Docker Compose; opcional Render (API + BD) y Vercel (frontend). Entrega del repositorio y defensa técnica.

## 8. Uso de IA y entregables

**IA en el desarrollo:** apoyo para proponer el modelo de datos inicial, generar código base y redactar documentación. Las decisiones de arquitectura, las reglas de negocio y las pruebas se revisan y validan manualmente.

**IA dentro del producto (HU-012):** resumen del historial clínico con un LLM configurable, con respaldo por reglas y anonimización previa.

**Entregables:** documento de planeación · repositorio con la estructura `backend/`, `frontend/`, `docs/`, `README.md` · README con descripción, tecnologías y cómo ejecutar · sistema funcional con Docker Compose · defensa técnica.
