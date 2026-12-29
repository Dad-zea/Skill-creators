"""Ejemplos ilustrativos: plantilla editable armada con las respuestas. No se prueba ninguna activación
(portado de src/domain/examples.js)."""
from .text import lines, strip_bullet, clean, first_sentence


def default_examples(a: dict, name: str) -> dict:
    def first(t: str) -> str:
        return clean(strip_bullet(lines(t)[0] if lines(t) else ""))

    goal = clean(first_sentence(a.get("purpose", "")))
    return {
        "invoke": f"Usa la skill «{name}» con este contexto: {goal}." if goal else "",
        "activate": first(a.get("activate", "")),
        "noActivate": first(a.get("notActivate", "")),
    }


def current_examples(project: dict, a: dict, name: str) -> dict:
    d = default_examples(a, name)
    o = project.get("examples") or {}
    return {
        "invoke": o.get("invoke", d["invoke"]),
        "activate": o.get("activate", d["activate"]),
        "noActivate": o.get("noActivate", d["noActivate"]),
    }
