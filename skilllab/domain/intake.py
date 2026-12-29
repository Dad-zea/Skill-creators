"""Etapa 1: tipos de trabajo y comprobación de la descripción inicial (portado de src/domain/intake.js)."""
import re

PROJECT_TYPES = [
    {"value": "software", "label": "Software o producto digital"},
    {"value": "community", "label": "Iniciativa comunitaria"},
    {"value": "academic", "label": "Proyecto académico"},
    {"value": "lab", "label": "Laboratorio técnico"},
    {"value": "ciberseguridad", "label": "Ciberseguridad"},
    {"value": "mixed", "label": "Varios tipos o cualquiera"},
    {"value": "none", "label": "No aplica / otro"},
]


def type_label(v: str) -> str:
    for t in PROJECT_TYPES:
        if t["value"] == v:
            return t["label"]
    return "Sin indicar"


_AUDIENCE = re.compile(
    r"usuari|cliente|estudiante|alumno|profesor|docente|equipo|grupo|voluntari|"
    r"investigador|coordinador|l[ií]der|personas|gestor|dirigid|lo usar|la usar|"
    r"quienes? (lo|la) use",
    re.IGNORECASE,
)
_PROBLEM = re.compile(
    r"problema|dificult|necesit|falta|desorden|cuesta|resolver|ayud|evitar|ordenar|organizar",
    re.IGNORECASE,
)


def has_audience_cue(text: str) -> bool:
    return bool(_AUDIENCE.search(str(text or "")))


def check_description(text: str) -> dict:
    t = str(text or "").strip()
    words = len(t.split()) if t else 0
    missing: list[str] = []
    hints: list[str] = []
    if words < 8 or len(t) < 40:
        missing.append(
            f"Describe la skill con al menos una o dos frases (mínimo 8 palabras; llevas {words})."
        )
    if t:
        if not _PROBLEM.search(t):
            hints.append(
                "No encontré palabras que indiquen el problema que resuelve. "
                "Si ya lo escribiste de otra forma, ignora este aviso."
            )
        if not _AUDIENCE.search(t):
            hints.append(
                "No encontré a quién va dirigida; te lo preguntaremos en la etapa de preguntas."
            )
    return {"ok": len(missing) == 0, "missing": missing, "hints": hints, "words": words}
