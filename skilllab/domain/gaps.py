"""Detecta vacíos, pendientes, contradicciones y supuestos mediante reglas fijas. Nunca rellena respuestas
(portado de src/domain/gaps.js)."""
import re

from .questions import visible_questions, is_answered, effective
from .text import derive_name


def analyze(raw: dict, pending: dict | None = None) -> dict:
    pending = pending or {}
    a = effective(raw)
    gaps: list[dict] = []
    conflicts: list[dict] = []
    assumptions: list[str] = []
    pendientes: list[str] = []

    if not is_answered(a.get("purpose")):
        gaps.append({"id": None, "msg": "Falta la descripción de la skill."})

    for q in visible_questions(a):
        if not q.get("required") or is_answered(a.get(q["id"])):
            continue
        if q["id"] in pending:
            pendientes.append(q.get("short", q.get("label", "")))
        else:
            gaps.append({"id": q["id"], "msg": f"Falta responder: {q.get('label', '')}"})

    all_text = "\n".join(str(v) for v in a.values())

    if a.get("target") == "portable" and re.search(r"claude code|allowed-tools|subagente", all_text, re.IGNORECASE):
        conflicts.append({
            "id": "target",
            "msg": "Pides formato portable pero mencionas Claude Code, allowed-tools o subagentes. ¿Priorizas portabilidad o Claude Code?",
        })

    if a.get("hasScript") == "yes" and a.get("target") == "claude":
        conflicts.append({
            "id": "hasScript",
            "msg": "Incluyes un script, pero \"Claude en general\" puede no poder ejecutarlo. Confirma el entorno.",
        })

    if is_answered(a.get("activate")) and is_answered(a.get("notActivate")):
        if str(a.get("activate")).strip().lower() == str(a.get("notActivate")).strip().lower():
            conflicts.append({
                "id": "notActivate",
                "msg": "Los casos de activación y de no activación son idénticos.",
            })

    if a.get("target") == "unsure" or not is_answered(a.get("target")):
        assumptions.append("Entorno sin definir: se genera formato portable (solo name y description).")

    if not is_answered(a.get("skillName")):
        assumptions.append(f"Nombre derivado de la descripción: {derive_name('', a.get('purpose', ''))}.")

    if not is_answered(a.get("userDecisions")):
        assumptions.append(
            "Sin decisiones reservadas a la persona: se añade una línea genérica de preguntar ante ambigüedad."
        )

    if not is_answered(a.get("language")):
        assumptions.append("Idioma de los archivos sin elegir: se usa español.")

    return {
        "gaps": gaps,
        "conflicts": conflicts,
        "assumptions": assumptions,
        "pendientes": pendientes,
        "ready": len(gaps) == 0,
    }
