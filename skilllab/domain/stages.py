"""Estado de las seis etapas: qué está completo y qué puerta bloquea el avance.
Funciones puras (portado de src/domain/stages.js)."""
from .resolve import resolve, summary_text
from .gaps import analyze
from .intake import check_description
from .approval import is_summary_accepted, is_approved
from .generate import build_files, skill_name

STAGE_LIST = [
    ("intake", "Descripción", "Qué skill quieres"),
    ("summary", "Resumen", "Revisa y acepta"),
    ("questions", "Preguntas", "Aclara lo necesario"),
    ("proposal", "Propuesta", "Archivos y contenido"),
    ("examples", "Ejemplos", "Cómo se usaría"),
    ("review", "Revisión", "Aprobar y descargar"),
]


def stage_status(project: dict) -> dict:
    a = resolve(project)
    desc = check_description(project.get("answers", {}).get("description", ""))
    summary_ok = desc["ok"] and is_summary_accepted(project, summary_text(project))
    r = analyze(a, project.get("pending", {}))
    q_ok = summary_ok and r["ready"]
    files = build_files(project) if q_ok else None
    approved = q_ok and is_approved(project, skill_name(a), files or {})
    seen = project.get("seen", {})
    done = {
        "intake": desc["ok"],
        "summary": summary_ok,
        "questions": q_ok,
        "proposal": q_ok and bool(seen.get("proposal")),
        "examples": q_ok and bool(seen.get("examples")),
        "review": approved,
    }
    lock = {
        "intake": None,
        "summary": None if desc["ok"] else "Completa la descripción para continuar.",
        "questions": None if (desc["ok"] and summary_ok) else (
            "Completa la descripción para continuar." if not desc["ok"] else "Acepta el resumen para continuar."
        ),
        "proposal": None if q_ok else (
            "Completa la descripción para continuar." if not desc["ok"] else
            ("Acepta el resumen para continuar." if not summary_ok else
             "Responde las preguntas obligatorias o márcalas como pendientes.")
        ),
    }
    lock["examples"] = lock["proposal"]
    lock["review"] = lock["proposal"]
    count = sum(1 for v in done.values() if v)
    return {"done": done, "lock": lock, "pct": round((count / len(STAGE_LIST)) * 100), "analysis": r, "approved": approved}
