"""Datos del resumen estructurado: faltantes, supuestos e incertidumbres, cada uno por separado
(portado de src/domain/summary.js)."""
from .questions import visible_questions, is_answered, effective, LANGS
from .intake import check_description, type_label
from .text import derive_name
from .gaps import analyze


def summary_info(project: dict) -> dict:
    a = effective(project.get("answers", {}))
    pending = project.get("pending") or {}
    missing = [
        q["short"]
        for q in visible_questions(a)
        if q["required"] and not is_answered(a.get(q["id"])) and q["id"] not in pending
    ]
    r = analyze({**a, "purpose": a.get("description", "")}, pending)
    uncertain = (
        list(check_description(a.get("description", "")).get("hints", []))
        + [c["msg"] for c in r.get("conflicts", [])]
        + [f"Pendiente: {p}" for p in r.get("pendientes", [])]
    )
    return {
        "fields": [
            ["Nombre propuesto", derive_name(a.get("skillName", ""), a.get("description", ""))],
            ["Tipo de trabajo", type_label(a.get("projectType", ""))],
            ["Idioma de los archivos", next((l["label"] for l in LANGS if l["value"] == a.get("language")), "Español")],
        ],
        "missing": missing,
        "assumptions": r.get("assumptions", []),
        "uncertain": uncertain,
    }
