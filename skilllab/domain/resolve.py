"""Une los datos del proyecto en las "respuestas vigentes" que consumen generador y validador
(portado de src/domain/resolve.js)."""
import re

from .questions import effective


def tidy(t: str | None) -> str:
    s = str(t or "").strip()
    s = re.sub(r"[ \t]+", " ", s)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s


def summary_text(project: dict) -> str:
    summary = project.get("summary")
    if summary and summary.get("edited"):
        return summary.get("text", "")
    answers = project.get("answers", {})
    description = answers.get("description") or ""
    return tidy(description)


def resolve(project: dict) -> dict:
    a = dict(project.get("answers", {}))
    a["purpose"] = summary_text(project) or a.get("purpose") or ""
    return effective(a)
