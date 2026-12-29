# Arquitectura Python — SkillLab

Documenta la arquitectura real implementada tras la migración de la lógica de dominio de JavaScript a Python. No describe planes futuros ni suposiciones; solo lo que está en código.

---

## 1. Principios

- La interfaz visual y sus interacciones permanecen en **JavaScript + Bootstrap** (sin reescritura del frontend).
- La lógica de dominio y negocio se ejecuta en **Python** a través de una API local.
- La generación y descarga del ZIP permanecen en el **navegador** (escritor ZIP propio, sin compresión).
- La persistencia final de proyectos usa **SQLite**, fuera del repositorio.
- La aplicación es local, sin modelos de IA, cuentas ni servicios externos.
- El servidor escucha solo en `127.0.0.1:5173` (loopback). Nunca en `0.0.0.0`.

---

## 2. Capas y responsabilidades

```
UI (JavaScript + Bootstrap)
    │ fetch /api
    ▼
API (FastAPI, Python)
    │ dominio
    ▼
Dominio (Python, reglas puras)
    │ repositorio
    ▼
SQLite (almacenamiento final, %LOCALAPPDATA%\SkillLab\skilllab.db)
```

### 2.1 Interfaz (JavaScript)

- `src/ui/` — DOM, vistas de cada etapa, navegación, adaptador API (`src/ui/api.js`).
- `src/export/zip.js` — escritor ZIP en el navegador (permanece en JS).
- `src/domain/` — lógica pura de JavaScript conservada únicamente para pruebas de paridad (no se usa como motor en producción).
- No contiene SQL ni duplica reglas de negocio migradas.

### 2.2 API (FastAPI, Python)

Ubicada en `skilllab/api/routes.py`. Expone endpoints JSON bajo `/api` en el mismo origen que la UI (`http://127.0.0.1:5173`).

Endpoints principales:

| Endpoint | Método | Qué hace |
|----------|--------|----------|
| `/api/health` | GET | Comprobación de salud sin datos privados |
| `/api/projects` | GET | Listar proyectos |
| `/api/projects/{id}` | GET | Obtener un proyecto |
| `/api/projects/{id}` | DELETE | Eliminar un proyecto |
| `/api/projects/save` | POST | Guardar o actualizar proyecto (mantiene `createdAt` si ya existe) |
| `/api/projects/import` | POST | Importar proyecto validado (esquema 2) |
| `/api/projects/last` | GET | Último proyecto abierto |
| `/api/stage-status` | POST | Estado de las 6 etapas y puertas de bloqueo |
| `/api/check-description` | POST | Validar descripción inicial |
| `/api/visible-questions` | POST | Preguntas visibles según respuestas |
| `/api/effective` | POST | Respuestas vigentes (descarta ocultas) |
| `/api/analyze` | POST | Vacíos, pendientes, contradicciones, supuestos |
| `/api/recommend` | POST | Recomendación de archivos y arquitectura |
| `/api/build-files` | POST | Generar archivos propuestos (SKILL.md + auxiliares) |
| `/api/validate-skill` | POST | Validar nombre, estructura, rutas, enlaces |
| `/api/check-scope` | POST | Detectar contradicciones de alcance y contenido ofensivo |
| `/api/check-coherence` | POST | Avisos de coherencia (no bloquean) |
| `/api/current-examples` | POST | Ejemplos ilustrativos actuales |
| `/api/default-examples` | POST | Ejemplos por defecto |
| `/api/files-fingerprint` | POST | Huella de contenido aprobado |
| `/api/is-approved` | POST | Comprobar si está aprobado |
| `/api/is-summary-accepted` | POST | Comprobar si el resumen está aceptado |
| `/api/check-path` | POST | Validar que una ruta sea segura |
| `/api/backup` | GET | Descargar backup de SQLite |
| `/api/restore` | POST | Restaurar SQLite desde archivo subido |

### 2.3 Dominio (Python)

Ubicado en `skilllab/domain/`. Funciones puras, entradas y salidas explícitas, sin depender de HTTP ni del DOM.

| Módulo | Responsabilidad |
|--------|-----------------|
| `text.py` | slugify, deriveName, líneas, limpieza de texto |
| `intake.js` → `intake.py` | Tipos de trabajo, comprobación de descripción |
| `questions.js` → `questions.py` | Preguntas declarativas, visibilidad, respuestas vigentes |
| `resolve.py` | Respuestas vigentes, texto del resumen |
| `summary.py` | Resumen estructurado, faltantes, supuestos |
| `gaps.py` | Vacíos, pendientes, contradicciones, supuestos |
| `architecture.py` | Recomendación de archivos |
| `generate.py` | Generación de SKILL.md y archivos auxiliares |
| `examples.py` | Ejemplos ilustrativos |
| `coherence.py` | Reglas de coherencia (avisos, no bloquean) |
| `scope.py` | Contradicciones de alcance, contenido ofensivo fuera de alcance |
| `validate.py` | checkPath, parseFrontmatter, validateSkill |
| `approval.py` | Huella de aprobación, isApproved, isSummaryAccepted |
| `project.py` | Modelo, parseImport, serializeExport, SCHEMA_VERSION |
| `stages.py` | Estado de las 6 etapas, puertas de bloqueo |

**Corrección aplicada en `scope.py`:** las acciones mencionadas en `notActivate` (campo de exclusión “cuando NO activarse”) no alimentan el lado de acción positiva del detector de conflictos de alcance, evitando falsos positivos en skills de solo lectura. Las contradicciones positivas reales en `steps`, `activate`, `limits`, etc., siguen bloqueando.

### 2.4 Repositorio (SQLite, Python)

Ubicado en `skilllab/repository/`.

| Módulo | Responsabilidad |
|--------|-----------------|
| `database.py` | Conexión SQLite, migraciones versionadas, checksum de integridad |
| `project_repo.py` | CRUD de proyectos, consultas parametrizadas, transacciones |

- La base se crea en `%LOCALAPPDATA%\SkillLab\skilllab.db` (fuera del repositorio).
- Todas las consultas son parametrizadas.
- Las operaciones de escritura usan transacciones (`with self._conn:`).
- Existe versionado de esquema y migraciones pequeñas y repetibles.
- El payload completo del proyecto se guarda como JSON en una fila, junto con ID, nombre, fechas, versión del payload y checksum.
- Manejo de base inexistente, migración, corrupción y errores de escritura sin exponer stack traces.

---

## 3. Flujo de datos

1. El usuario interactúa con la UI en JavaScript.
2. `src/ui/api.js` envía `fetch` a `http://127.0.0.1:5173/api/...`.
3. FastAPI recibe la petición, valida el cuerpo (máximo 1 MB), y llama al módulo de dominio correspondiente.
4. El dominio Python procesa las reglas y devuelve un resultado explícito.
5. Si hay persistencia, `ProjectRepository` guarda/lee de SQLite con consultas parametrizadas.
6. La API responde JSON a la UI.
7. La ZIP se genera en el navegador con el contenido aprobado, nunca se envía al servidor.

---

## 4. Seguridad

- Servidor solo en `127.0.0.1` (loopback).
- Middleware limita el cuerpo de solicitudes con cuerpo (POST/PUT/PATCH/DELETE) a 1 MB.
- Validación de rutas (`check_path`): bloquea rutas absolutas, `..`, barras invertidas, secuencias codificadas, nombres reservados de Windows, extensiones ejecutables.
- Validación de frontmatter y enlaces en SKILL.md.
- Endpoint `/api/restore` valida que el archivo subido sea SQLite legible antes de reemplazar la base actual.
- No hay CORS permisivo ni acceso a rutas arbitrarias del disco.

---

## 5. Pruebas

| Suite | Archivo | Pruebas | Qué cubre |
|-------|---------|---------|-----------|
| Dominio | `skilllab/domain/test_domain.py` | 48 | Todas las reglas de dominio migradas |
| Repositorio | `skilllab/repository/test_repository.py` | 8 | SQLite CRUD, checksum, migraciones, persistencia |
| Paridad | `skilllab/domain/test_parity.py` | 27 | Comparación JS vs Python con fixtures |
| API | `skilllab/api/test_api.py` | 15 | Integración FastAPI/SQLite, backup, restore con archivo inválido |
| **Total** | | **98** | **0 fallidas** |

---

## 6. ¿Qué NO es parte de esta arquitectura

- No hay ORM (se usa `sqlite3` de la biblioteca estándar).
- No hay backend remoto ni servicios externos.
- No hay sincronización en la nube.
- No hay modelos de IA.
- El escritor ZIP permanece en el navegador (no se migra a Python).
- El servidor Node original (`scripts/serve.mjs`) se conserva pero no se usa en producción Python.
