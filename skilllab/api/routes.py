"""Rutas de la API local de SkillLab.

Expone la lógica de dominio como endpoints JSON bajo /api.
Sirve para que el frontend JavaScript delegue las reglas de negocio al servicio Python.
"""
from __future__ import annotations

from fastapi import APIRouter, Request, UploadFile, File
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel
from typing import Any
import shutil

from skilllab.domain.project import (
    create_project,
    parse_import,
    serialize_export,
    new_id,
    SCHEMA_VERSION,
)
from skilllab.domain.resolve import resolve as resolve_project, summary_text
from skilllab.domain.intake import check_description, has_audience_cue
from skilllab.domain.questions import visible_questions, effective, is_answered
from skilllab.domain.gaps import analyze
from skilllab.domain.architecture import recommend
from skilllab.domain.generate import (
    skill_name,
    describe,
    generate_skill_md,
    build_files,
)
from skilllab.domain.validate import validate_skill, check_path
from skilllab.domain.scope import check_scope
from skilllab.domain.coherence import check_coherence
from skilllab.domain.examples import current_examples, default_examples
from skilllab.domain.approval import files_fingerprint, is_approved, is_summary_accepted
from skilllab.repository.database import connect, db_path
from skilllab.repository.project_repo import ProjectRepository, ProjectNotFoundError

router = APIRouter()


# ------------------------------------------------------------------
# Modelos de solicitud/respuesta
# ------------------------------------------------------------------
class ProjectIn(BaseModel):
    project: dict


class ProjectIdIn(BaseModel):
    id: str


class StageStatusIn(BaseModel):
    project: dict


class CheckDescriptionIn(BaseModel):
    text: str


class VisibleQuestionsIn(BaseModel):
    answers: dict


class AnalyzeIn(BaseModel):
    answers: dict
    pending: dict | None = None


class BuildFilesIn(BaseModel):
    project: dict


class ValidateSkillIn(BaseModel):
    name: str
    files: dict[str, str]


class CheckScopeIn(BaseModel):
    answers: dict
    files: dict[str, str] | None = None
    resolutions: dict | None = None


class CheckCoherenceIn(BaseModel):
    answers: dict


class CurrentExamplesIn(BaseModel):
    project: dict
    answers: dict
    name: str


class FilesFingerprintIn(BaseModel):
    name: str
    files: dict[str, str]


class IsApprovedIn(BaseModel):
    project: dict
    name: str
    files: dict[str, str]


# ------------------------------------------------------------------
# Proyectos (CRUD sobre SQLite)
# ------------------------------------------------------------------
@router.get("/api/projects")
def list_projects() -> dict:
    with ProjectRepository(connect()) as repo:
        items = repo.list_projects()
    return {"ok": True, "items": items}


@router.post("/api/projects")
def create_project_endpoint(body: ProjectIn) -> dict:
    p = body.project
    pid = p.get("id") or new_id()
    name = p.get("name") or "Proyecto sin nombre"
    project = create_project(name=name, pid=pid)
    # Aplicar answers si vienen
    if "answers" in p and isinstance(p["answers"], dict):
        project["answers"] = {**project["answers"], **p["answers"]}
    with ProjectRepository(connect()) as repo:
        saved = repo.save(project)
    return {"ok": True, "project": saved}


@router.get("/api/projects/last")
def last_project() -> dict:
    with ProjectRepository(connect()) as repo:
        items = repo.list_projects()
    if not items:
        return {"ok": True, "id": None}
    return {"ok": True, "id": items[0]["id"]}


@router.get("/api/projects/{project_id}")
def get_project(project_id: str) -> dict:
    try:
        with ProjectRepository(connect()) as repo:
            data = repo.get(project_id)
        return {"ok": True, **data}
    except ProjectNotFoundError:
        return JSONResponse(status_code=404, content={"ok": False, "error": "Proyecto no encontrado"})


@router.delete("/api/projects/{project_id}")
def delete_project(project_id: str) -> dict:
    with ProjectRepository(connect()) as repo:
        deleted = repo.delete(project_id)
    if not deleted:
        return JSONResponse(status_code=404, content={"ok": False, "error": "Proyecto no encontrado"})
    return {"ok": True}


@router.post("/api/projects/save")
def save_project_endpoint(body: ProjectIn) -> dict:
    p = body.project
    pid = p.get("id")
    if not pid:
        return JSONResponse(status_code=400, content={"ok": False, "error": "ID de proyecto requerido"})
    with ProjectRepository(connect()) as repo:
        existing = repo.get(pid) if repo.exists(pid) else None
        if existing:
            # Mantener createdAt del existente
            p["createdAt"] = existing["project"].get("createdAt", p.get("createdAt"))
        saved = repo.save(p)
    return {"ok": True, "project": saved}


@router.post("/api/projects/import")
def import_project(body: ProjectIn) -> dict:
    result = parse_import(serialize_export(body.project))
    if not result["ok"]:
        return JSONResponse(status_code=400, content={"ok": False, "error": result["error"]})
    return {"ok": True, "project": result["project"]}


# ------------------------------------------------------------------
# Dominio: reglas de negocio
# ------------------------------------------------------------------
@router.post("/api/stage-status")
def stage_status(body: StageStatusIn) -> dict:
    from skilllab.domain.stages import stage_status as _stage_status

    s = _stage_status(body.project)
    return {"ok": True, "status": s}


@router.post("/api/check-description")
def check_description_endpoint(body: CheckDescriptionIn) -> dict:
    return {"ok": True, "result": check_description(body.text)}


@router.post("/api/has-audience-cue")
def has_audience_cue_endpoint(body: CheckDescriptionIn) -> dict:
    return {"ok": True, "result": has_audience_cue(body.text)}


@router.post("/api/visible-questions")
def visible_questions_endpoint(body: VisibleQuestionsIn) -> dict:
    qs = visible_questions(body.answers)
    return {"ok": True, "questions": qs}


@router.post("/api/effective")
def effective_endpoint(body: VisibleQuestionsIn) -> dict:
    return {"ok": True, "answers": effective(body.answers)}


@router.post("/api/analyze")
def analyze_endpoint(body: AnalyzeIn) -> dict:
    return {"ok": True, "result": analyze(body.answers, body.pending or {})}


@router.post("/api/recommend")
def recommend_endpoint(body: VisibleQuestionsIn) -> dict:
    return {"ok": True, "result": recommend(body.answers)}


@router.post("/api/build-files")
def build_files_endpoint(body: BuildFilesIn) -> dict:
    files = build_files(body.project)
    return {"ok": True, "files": files}


@router.post("/api/validate-skill")
def validate_skill_endpoint(body: ValidateSkillIn) -> dict:
    return {"ok": True, "result": validate_skill(body.name, body.files)}


@router.post("/api/check-scope")
def check_scope_endpoint(body: CheckScopeIn) -> dict:
    return {"ok": True, "result": check_scope(body.answers, body.files or {}, body.resolutions or {})}


@router.post("/api/check-coherence")
def check_coherence_endpoint(body: CheckCoherenceIn) -> dict:
    return {"ok": True, "result": check_coherence(body.answers)}


@router.post("/api/current-examples")
def current_examples_endpoint(body: CurrentExamplesIn) -> dict:
    return {"ok": True, "result": current_examples(body.project, body.answers, body.name)}


@router.post("/api/default-examples")
def default_examples_endpoint(body: CurrentExamplesIn) -> dict:
    return {"ok": True, "result": default_examples(body.answers, body.name)}


@router.post("/api/files-fingerprint")
def files_fingerprint_endpoint(body: FilesFingerprintIn) -> dict:
    return {"ok": True, "hash": files_fingerprint(body.name, body.files)}


@router.post("/api/is-approved")
def is_approved_endpoint(body: IsApprovedIn) -> dict:
    return {"ok": True, "approved": is_approved(body.project, body.name, body.files)}


@router.post("/api/is-summary-accepted")
def is_summary_accepted_endpoint(body: IsApprovedIn) -> dict:
    # body.files se reusa como texto del resumen
    text = body.files.get("text", "") if isinstance(body.files, dict) else str(body.files)
    return {"ok": True, "accepted": is_summary_accepted(body.project, text)}


@router.post("/api/check-path")
def check_path_endpoint(body: ProjectIdIn) -> dict:
    # body.id se reusa como ruta a verificar
    return {"ok": True, "error": check_path(body.id)}


@router.get("/api/health")
def health() -> dict:
    return {"ok": True, "service": "skilllab", "db": str(db_path())}


@router.get("/api/backup")
def backup_database():
    """Devuelve el archivo de la base de datos SQLite para descarga/backup."""
    import os
    import sqlite3
    from fastapi.responses import Response

    path = str(db_path())
    if not os.path.exists(path):
        # Crear una base válida si no existe aún
        os.makedirs(os.path.dirname(path), exist_ok=True)
        conn = sqlite3.connect(path)
        try:
            conn.executescript("""
                CREATE TABLE IF NOT EXISTS schema_version (
                    version INTEGER PRIMARY KEY,
                    applied_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS projects (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    created_at INTEGER NOT NULL,
                    updated_at INTEGER NOT NULL,
                    payload_version INTEGER NOT NULL,
                    payload TEXT NOT NULL,
                    checksum TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_projects_updated_at ON projects(updated_at);
            """)
            conn.execute(
                "INSERT OR REPLACE INTO schema_version (version, applied_at) VALUES (?, ?)",
                (1, __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat() + "Z"),
            )
            conn.commit()
        finally:
            conn.close()

    with open(path, "rb") as f:
        content = f.read()
    return Response(content=content, media_type="application/x-sqlite3", headers={"Content-Disposition": 'attachment; filename="skilllab-backup.sqlite"'})


@router.post("/api/restore")
async def restore_database(file: UploadFile = File(...)) -> dict:
    """Restaura la base de datos desde un archivo de backup subido."""
    import os
    import tempfile
    target = str(db_path())
    target_dir = os.path.dirname(target)
    os.makedirs(target_dir, exist_ok=True)

    # Escribir el archivo subido a un temporal, luego reemplazar.
    suffix = os.path.splitext(file.filename or "backup")[1] or ".sqlite"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name

    try:
        import sqlite3
        # Validar que sea un archivo SQLite válido (cerrar conexión antes de borrar en Windows)
        test_conn = sqlite3.connect(tmp_path)
        try:
            test_conn.execute("SELECT count(*) FROM sqlite_master")
        except sqlite3.Error:
            test_conn.close()
            return {"ok": False, "error": "El archivo no es una base de datos SQLite válida."}
        test_conn.close()

        # Reemplazar la base actual
        if os.path.exists(target):
            os.unlink(target)
        shutil.move(tmp_path, target)
        return {"ok": True, "message": "Base de datos restaurada desde backup."}
    except Exception as exc:
        try:
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)
        except PermissionError:
            pass
        return {"ok": False, "error": f"No se pudo restaurar: {exc}"}
