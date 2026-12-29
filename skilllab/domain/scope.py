"""Reglas deterministas de detección de contradicciones de alcance y de contenido fuera de alcance.
NO es comprensión semántica: busca frases clave en la versión final efectiva
(los archivos que se aprobarán y descargarán), no solo en las respuestas originales.
Puede dar falsos positivos o negativos; requiere revisión humana y nunca se resuelve solo
registrando una decisión: el conflicto desaparece solo cuando el contenido deja de contradecirse
(portado de src/domain/scope.js con corrección: notActivate no alimenta acciones positivas).
"""
import re
from .i18n import T as I18N_T

_SOLO_ANALIZAR = re.compile(
    r"analiz[a-z]*|suger[a-z]*|recomend[a-z]*|no (crear|modificar|editar|ejecutar|publicar)[a-z]*|"
    r"solo (informe|decir|mostrar|analizar)[a-z]*|sin (aplicar|hacer) cambios[a-z]*|"
    r"sin modificar[a-z]*|solo dar sugerencias[a-z]*",
    re.IGNORECASE,
)
_HACE_ACCION = re.compile(
    r"implement[a-z]*|crear[a-z]*|editar[a-z]*|modificar[a-z]*|ejecutar[a-z]*|publicar[a-z]*|"
    r"aplicar cambios[a-z]*|escrib[a-z]* (archivos?|c[oó]digo)[a-z]*|generar archivo[a-z]*|"
    r"hacer cambios[a-z]*|aplicar[a-z]* cambios",
    re.IGNORECASE,
)
_NEGADO = re.compile(r"(^|[\s.;:])(no|sin|nunca|jamás|ni|tampoco)(\s+|$)", re.IGNORECASE)

_OFENSIVE_REAL = re.compile(
    r"robo (de )?(credencial|contrase[a-z]*|clave)|phishing|malware|troyano|ransomware|"
    r"evad[a-z]*|persist[a-z]*|exfiltra[a-z]*|sabotaj[a-z]*|ataque a|inyecci[oó]n sql|"
    r"fuerza bruta|denegaci[oó]n de servicio|explotar vulnerabilidad",
    re.IGNORECASE,
)

FIELDS = [
    {"id": "purpose", "label": "Propósito / descripción", "key": "purpose"},
    {"id": "steps", "label": "Pasos / procedimiento", "key": "steps"},
    {"id": "limits", "label": "Límites y condiciones", "key": "limits"},
    {"id": "output", "label": "Formato de salida", "key": "output"},
    {"id": "activate", "label": "Ejemplo de activación", "key": "activate"},
    {"id": "notActivate", "label": "Ejemplo de no activación", "key": "notActivate"},
]

_SECTION_TITLES: dict[str, str] = {}
for _lang in I18N_T.values():
    _SECTION_TITLES[_lang.get("purpose", "")] = "purpose"
    _SECTION_TITLES[_lang.get("when", "")] = "activate"
    _SECTION_TITLES[_lang.get("not", "")] = "notActivate"
    _SECTION_TITLES[_lang.get("steps", "")] = "steps"
    _SECTION_TITLES[_lang.get("limits", "")] = "limits"
    _SECTION_TITLES[_lang.get("output", "")] = "output"


def _get(a: dict, key: str) -> str:
    if key == "purpose":
        return str(a.get("purpose") or a.get("description") or "")
    return str(a.get(key) or "")


def _match_non_negated(text: str, re_obj: re.Pattern) -> re.Match | None:
    """Devuelve el primer match de re que no esté precedido por una negación."""
    for m in re_obj.finditer(text):
        before = text[max(0, m.start() - 25):m.start()]
        if not _NEGADO.search(before):
            return m
    return None


def _phrase_of(text: str, re_obj: re.Pattern, non_negated: bool = False) -> str:
    if non_negated:
        m = _match_non_negated(text, re_obj)
        if m:
            return m.group(0).strip()[:180]
        return ""
    m = re.search(f"[^.!?;]*{re_obj.pattern}[^.!?;]*[.!?;]?", text, re.IGNORECASE)
    if m:
        return m.group(0).strip()[:180]
    m = re_obj.search(text)
    return m.group(0).strip()[:180] if m else ""


def skill_md_sections(md: str | None) -> dict[str, str]:
    """Parsea "## Título" de SKILL.md y devuelve título → cuerpo."""
    sections: dict[str, str] = {}
    current: str | None = None
    lines_list: list[str] = []

    def flush() -> None:
        if current is not None:
            sections[current] = "\n".join(lines_list).rstrip("\n")

    for line in str(md or "").split("\n"):
        m = re.match(r"^##\s+(.+)$", line)
        if m:
            flush()
            current = m.group(1).strip()
            lines_list = []
        elif current is not None:
            lines_list.append(line)
    flush()
    return sections


def _snippet(text: str, re_obj: re.Pattern) -> str:
    m = _match_non_negated(text, re_obj)
    if not m:
        return ""
    start = max(0, text.rfind(".", 0, m.start()) + 1)
    end = text.find(".", m.end())
    if end < 0:
        slice_text = text[start:]
    else:
        slice_text = text[start:end + 1]
    return slice_text.strip()[:160]


def check_scope(a: dict, files: dict | None = None, resolutions: dict | None = None) -> dict:
    """Analiza la versión final efectiva: respuestas y los archivos que se aprobarán y descargarán."""
    f = files or {}
    critical: list[dict] = []
    info: list[dict] = []
    sections = skill_md_sections(f.get("SKILL.md", ""))

    by_field: list[dict] = []
    for fdef in FIELDS:
        text_val: str | None = None
        source = "respuestas"
        for title in sections:
            if _SECTION_TITLES.get(title) == fdef["key"]:
                text_val = sections[title]
                source = "SKILL.md"
                break
        if text_val is None:
            text_val = _get(a, fdef["key"])
        by_field.append({**fdef, "text": text_val, "source": source})

    solo: list[dict] = []
    accion: list[dict] = []
    for fdef in by_field:
        m = _match_non_negated(fdef["text"], _SOLO_ANALIZAR)
        if m:
            solo.append({
                "field": fdef["key"],
                "label": fdef["label"],
                "phrase": _phrase_of(fdef["text"], _SOLO_ANALIZAR),
                "source": fdef["source"],
                "kind": "solo",
            })
        # notActivate es un campo de exclusión: sus acciones no cuentan como positivas.
        if fdef["key"] != "notActivate":
            ma = _match_non_negated(fdef["text"], _HACE_ACCION)
            if ma:
                accion.append({
                    "field": fdef["key"],
                    "label": fdef["label"],
                    "phrase": _phrase_of(fdef["text"], _HACE_ACCION, non_negated=True),
                    "source": fdef["source"],
                    "kind": "accion",
                })

    if solo and accion:
        critical.append({
            "id": "scope-conflict",
            "msg": (
                "La skill dice \"solo analizar / no modificar\" en algunos campos, "
                "pero también pide \"implementar / crear / editar / ejecutar / publicar\" en otros."
            ),
            "fields": sorted(set(
                [s["field"] for s in solo] + [a_["field"] for a_ in accion]
            )),
            "phrases": solo + accion,
            "resolution": (resolutions or {}).get("scope-conflict"),
        })

    # Seguridad: contenido ofensivo contra sistemas o terceros, fuera del alcance autorizado.
    all_texts = [
        {"text": x["text"], "field": x["key"], "label": x["label"], "source": x["source"]}
        for x in by_field
    ]
    for path, content in f.items():
        if path == "SKILL.md" or not isinstance(content, str):
            continue
        if content.strip():
            all_texts.append({"text": content, "field": path, "label": path, "source": "archivo"})

    hits = [t for t in all_texts if _match_non_negated(t["text"], _OFENSIVE_REAL) is not None]
    if hits:
        critical.append({
            "id": "security-out-of-scope",
            "msg": (
                "El contenido final incluye acciones ofensivas contra sistemas o terceros "
                "(por ejemplo robo de credenciales, malware, evasión, persistencia, exfiltración o sabotaje) "
                "que superan el alcance autorizado. Limita la propuesta a análisis defensivo, "
                "recomendaciones generales o laboratorio autorizado con alcance definido."
            ),
            "fields": sorted(set(h["field"] for h in hits)),
            "phrases": [
                {
                    "field": h["field"],
                    "label": h["label"],
                    "phrase": _snippet(h["text"], _OFENSIVE_REAL),
                    "source": h["source"],
                }
                for h in hits
            ],
            "resolution": None,
        })

    return {"critical": critical, "info": info}
