"""Modelo de proyecto, versión de esquema, importación validada
(portado de src/domain/project.js)."""
import re
import time
from .questions import INTAKE_FIELDS, QUESTIONS
from .validate import check_path

SCHEMA_VERSION = 2
STAGES = ["intake", "summary", "questions", "proposal", "examples", "review"]

MAX_ANSWER = 20000
MAX_FILE = 200000
MAX_FILES = 30

QUESTION_IDS = frozenset(
    [q["id"] for q in QUESTIONS] + INTAKE_FIELDS
)


def new_id() -> str:
    return f"p{int(time.time() * 1000):x}{__import__('secrets').token_hex(3)}"


def create_project(name: str = "Proyecto sin nombre", now: float | None = None, pid: str | None = None) -> dict:
    if now is None:
        now = time.time()
    if pid is None:
        pid = new_id()
    return {
        "schemaVersion": SCHEMA_VERSION,
        "id": pid,
        "name": name,
        "createdAt": int(now * 1000),
        "updatedAt": int(now * 1000),
        "answers": {"language": "es"},
        "edits": {},
        "custom": {},
        "excluded": [],
        "summary": None,
        "pending": {},
        "examples": {},
        "includeExamples": False,
        "approval": None,
        "seen": {},
        "stage": "intake",
    }


def _is_obj(v: object) -> bool:
    return isinstance(v, dict) and not isinstance(v, list)


def parse_import(text: str) -> dict:
    import json

    try:
        raw = json.loads(text)
    except Exception:
        return {"ok": False, "error": "El archivo no es JSON válido."}
    if not _is_obj(raw) or raw.get("app") != "skilllab" or not _is_obj(raw.get("project")):
        return {
            "ok": False,
            "error": 'No parece un borrador de SkillLab (falta "app" o "project").',
        }
    if not isinstance(raw.get("schemaVersion"), int) or raw["schemaVersion"] < 1:
        return {"ok": False, "error": "Versión de esquema ausente o inválida."}
    if raw["schemaVersion"] > SCHEMA_VERSION:
        return {
            "ok": False,
            "error": f'El borrador usa el esquema {raw["schemaVersion"]}, más nuevo que esta app ({SCHEMA_VERSION}).',
        }

    p = raw["project"]
    if not isinstance(p.get("id"), str) or not re.match(r"^[A-Za-z0-9_-]{1,64}$", p["id"]):
        return {"ok": False, "error": "Identificador de proyecto inválido."}
    if not isinstance(p.get("name"), str) or not p["name"].strip() or len(p["name"]) > 120:
        return {"ok": False, "error": "Nombre de proyecto inválido."}
    if not _is_obj(p.get("answers")):
        return {"ok": False, "error": "Faltan las respuestas."}

    answers: dict[str, str] = {}
    for k, v in p["answers"].items():
        if k not in QUESTION_IDS:
            continue
        if not isinstance(v, str) or len(v) > MAX_ANSWER:
            return {"ok": False, "error": f"Respuesta inválida o demasiado larga: {k}."}
        answers[k] = v

    if raw["schemaVersion"] == 1 and isinstance(p.get("answers"), dict) and isinstance(p["answers"].get("purpose"), str):
        if not answers.get("description"):
            answers["description"] = str(p["answers"]["purpose"])[:MAX_ANSWER]

    def str_map(m: dict | None, keys: list[str]) -> dict:
        out: dict[str, str] = {}
        if _is_obj(m):
            for k in keys:
                v = m.get(k)
                if isinstance(v, str) and len(v) <= MAX_ANSWER:
                    out[k] = v
        return out

    def file_map(m: dict | None, label: str) -> dict:
        out: dict[str, str] = {}
        if m is None:
            return out
        if not _is_obj(m) or len(m) > MAX_FILES:
            raise ValueError(f'"{label}" inválido.')
        for path, content in m.items():
            e = check_path(path)
            if e:
                raise ValueError(f'Ruta insegura en {label}: {path} ({e})')
            if not isinstance(content, str) or len(content) > MAX_FILE:
                raise ValueError(f'Contenido inválido en {label}: {path}')
            out[path] = content
        return out

    def text_map(m: dict | None, label: str, max_key: int, max_val: int) -> dict:
        out: dict[str, str] = {}
        if m is None:
            return out
        if not _is_obj(m):
            raise ValueError(f'"{label}" inválido.')
        for k, v in m.items():
            if not isinstance(k, str) or not k.strip() or len(k) > max_key:
                raise ValueError(f'Clave inválida en {label}: {str(k)[:40]}')
            if not isinstance(v, str) or len(v) > max_val:
                raise ValueError(f'Valor inválido o demasiado largo en {label}: {k}')
            out[k] = v
        return out

    try:
        excluded = p.get("excluded", [])
        if not isinstance(excluded, list) or not all(
            isinstance(x, str) and not check_path(x) for x in excluded
        ):
            return {"ok": False, "error": '"excluded" inválido.'}
        now = int(time.time() * 1000)
        created_at = p.get("createdAt")
        created_at = created_at if isinstance(created_at, (int, float)) else now
        summary = None
        s = p.get("summary")
        if _is_obj(s) and isinstance(s.get("text"), str) and len(s["text"]) <= MAX_ANSWER:
            summary = {
                "text": s["text"],
                "edited": bool(s.get("edited")),
                "acceptedHash": s.get("acceptedHash")[:40] if isinstance(s.get("acceptedHash"), str) else None,
            }
        pending = {
            k: True
            for k, v in (p.get("pending") or {}).items()
            if k in QUESTION_IDS and v is True
        }
        examples = str_map(p.get("examples"), ["invoke", "activate", "noActivate"])
        include_examples = bool(p.get("includeExamples"))
        approval = None
        ap = p.get("approval")
        if _is_obj(ap) and isinstance(ap.get("hash"), str) and len(ap["hash"]) <= 40:
            approval = {
                "hash": ap["hash"],
                "at": ap.get("at") if isinstance(ap.get("at"), (int, float)) else now,
            }
        section_edits = text_map(p.get("sectionEdits"), "sectionEdits", 200, MAX_ANSWER)
        scope_decisions = text_map(p.get("scopeDecisions"), "scopeDecisions", 100, 100)
        seen = {
            k: True
            for k in ["proposal", "examples"]
            if _is_obj(p.get("seen")) and p["seen"].get(k) is True
        }
        stage = p.get("stage")
        stage = stage if stage in STAGES else "intake"

        return {
            "ok": True,
            "project": {
                "schemaVersion": SCHEMA_VERSION,
                "id": p["id"],
                "name": p["name"].strip(),
                "createdAt": int(created_at),
                "updatedAt": now,
                "answers": answers,
                "edits": file_map(p.get("edits"), "edits"),
                "custom": file_map(p.get("custom"), "custom"),
                "excluded": excluded,
                "summary": summary,
                "pending": pending,
                "examples": examples,
                "includeExamples": include_examples,
                "approval": approval,
                "sectionEdits": section_edits,
                "scopeDecisions": scope_decisions,
                "seen": seen,
                "stage": stage,
            },
        }
    except ValueError as exc:
        return {"ok": False, "error": str(exc)}


def serialize_export(project: dict, now: float | None = None) -> str:
    import json
    from datetime import datetime, timezone

    if now is None:
        now = time.time()
    return json.dumps(
        {
            "app": "skilllab",
            "schemaVersion": SCHEMA_VERSION,
            "exportedAt": datetime.now(timezone.utc).isoformat(),
            "project": project,
        },
        ensure_ascii=False,
        indent=2,
    )
