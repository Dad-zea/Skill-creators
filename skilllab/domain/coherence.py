"""Reglas de coherencia entre campos. Son avisos informativos: no bloquean
la aprobación ni la descarga, solo sugieren revisar el texto
(portado de src/domain/coherence.js)."""


def check_coherence(a: dict) -> dict:
    info: list[dict] = []
    description = str(a.get("purpose") or a.get("description") or "")
    activate = str(a.get("activate") or "")
    not_activate = str(a.get("notActivate") or "")
    steps = str(a.get("steps") or "")

    def trim(s: str) -> str:
        return str(s or "").strip()

    # La descripción del frontmatter debe ser breve: no copiar ejemplos completos.
    if trim(activate) and trim(activate) in trim(description):
        info.append({
            "id": "desc-copies-activate",
            "field": "description",
            "msg": "La descripción repite el ejemplo de activación casi íntegro. Escríbela más breve, sin los ejemplos completos.",
            "phrase": (
                f'Descripción: "{trim(description)[:120]}..." · '
                f'Activación: "{trim(activate)[:120]}..."'
            ),
        })
    if trim(not_activate) and trim(not_activate) in trim(description):
        info.append({
            "id": "desc-copies-notActivate",
            "field": "description",
            "msg": "La descripción repite el ejemplo de no activación.",
            "phrase": (
                f'Descripción: "{trim(description)[:120]}..." · '
                f'No activación: "{trim(not_activate)[:120]}..."'
            ),
        })

    # Los pasos no deben repetir el propósito; deben ser acciones concretas.
    if trim(steps) and trim(description) and trim(steps) == trim(description):
        info.append({
            "id": "steps-duplicate-purpose",
            "field": "steps",
            "msg": "Los pasos duplican el propósito. Escribe acciones concretas paso a paso, sin repetir la descripción.",
            "phrase": (
                f'Propósito: "{trim(description)[:120]}" · '
                f'Pasos: "{trim(steps)[:120]}"'
            ),
        })

    return {"info": info}
