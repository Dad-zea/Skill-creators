"""Recomendación de arquitectura explicable: cada archivo trae su razón y su origen
(portado de src/domain/architecture.js)."""
from .questions import is_answered
from .text import lines, strip_bullet, clean


def recommend(a: dict) -> dict:
    files = [
        {
            "path": "SKILL.md",
            "required": True,
            "origin": "respuestas",
            "reason": "Obligatorio: contiene el nombre, la descripción que activa la skill y los pasos.",
        }
    ]
    if a.get("hasKnowledge") == "yes":
        files.append({
            "path": "references/consulta.md",
            "required": False,
            "origin": "respuestas",
            "reason": "Dijiste que necesita conocimiento largo de consulta; así SKILL.md se mantiene corto y se carga solo cuando hace falta.",
        })
    if a.get("hasTemplates") == "yes":
        files.append({
            "path": "assets/plantilla.md",
            "required": False,
            "origin": "respuestas",
            "reason": "La salida parte de una plantilla o archivo base; vive aparte para reutilizarla sin copiarla en las instrucciones.",
        })
    if a.get("hasScript") == "yes":
        files.append({
            "path": "scripts/procesar.py",
            "required": False,
            "origin": "respuestas",
            "reason": "Hay una tarea exacta y repetible; un script evita que el modelo la improvise. Solo se genera un esqueleto: no se ejecuta aquí.",
        })

    parts = []
    if a.get("independent") == "yes":
        parts = [clean(strip_bullet(l)) for l in lines(a.get("independentDesc", ""))]
    split = len(parts) >= 2

    return {
        "mode": "split-advice" if split else "single",
        "headline": "Conviene separar en varias skills" if split else "Una sola skill",
        "summary": (
            f"Indicaste {len(parts)} tareas con activadores distintos: {', '.join(parts)}. "
            f"Esta versión genera solo la skill principal; crea las demás por separado."
        ) if split else (
            "No hay responsabilidades independientes declaradas; separar solo añadiría complejidad."
        ),
        "parts": parts,
        "files": files,
        "notRecommended": [
            {"dir": d, "why": "Tus respuestas no lo justifican; se omite."}
            for d in ["references/", "scripts/", "assets/"]
            if not any(f["path"].startswith(d) for f in files)
        ],
    }


has_text = is_answered
