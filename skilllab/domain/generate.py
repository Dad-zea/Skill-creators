"""Genera los archivos propuestos a partir de respuestas. Funciones puras
(portado de src/domain/generate.js)."""
import re

from .i18n import tr
from .architecture import recommend
from .text import derive_name, lines, strip_bullet, clean, first_sentence
from .questions import is_answered, DOMAIN_IDS
from .resolve import resolve
from .examples import current_examples


def _todo(t: dict, what: str) -> str:
    return f"TODO ({t.get('pending', '')}): {what}"


def skill_name(a: dict) -> str:
    return derive_name(a.get("skillName", ""), a.get("purpose", ""))


def describe(a: dict) -> str:
    """Descripción breve del frontmatter: capacidad y contexto de activación, sin copiar ejemplos completos."""
    t = tr(a.get("language", "es"))
    first = clean(first_sentence(a.get("purpose", "")))
    act = clean(first_sentence(a.get("activate", ""))) if is_answered(a.get("activate")) else ""
    not_ = clean(first_sentence(a.get("notActivate", ""))) if is_answered(a.get("notActivate")) else ""
    parts = []
    if first:
        parts.append(f"{first}.")
    if act:
        parts.append(f"{t.get('use', 'Use it when')} {act}.")
    if not_:
        parts.append(f"{t.get('notUse', 'Do not use it when')} {not_}.")
    result = " ".join(p for p in parts if p)
    result = re.sub(r"\s+", " ", result).strip()
    return result[:200]


def generate_skill_md(a: dict, included_paths: list[str] | None = None, opts: dict | None = None) -> dict:
    included_paths = included_paths or []
    opts = opts or {}
    t = tr(a.get("language", "es"))
    name = skill_name(a)
    sections: list[dict] = []

    def add(title: str, origin: str, body: str) -> None:
        sections.append({"title": title, "origin": origin, "body": body})

    def answered(v: str | None, title: str, fn) -> None:
        if is_answered(v):
            add(title, "respuestas", fn(v))
        else:
            add(title, "pendiente", _todo(t, title))

    answered(a.get("purpose"), t.get("purpose", "Purpose"), lambda v: v.strip())
    answered(
        a.get("activate"),
        t.get("when", "When to use"),
        lambda v: "\n".join(f"- {strip_bullet(l)}" for l in lines(v)),
    )
    answered(
        a.get("notActivate"),
        t.get("not", "When not to use"),
        lambda v: "\n".join(f"- {strip_bullet(l)}" for l in lines(v)),
    )
    if is_answered(a.get("user")):
        add(t.get("user", "User and context"), "respuestas", a["user"].strip())
    dom = next((i for i in DOMAIN_IDS if is_answered(a.get(i))), None)
    if dom:
        add(t.get("context", "Work-type context"), "respuestas", a[dom].strip())
    answered(
        a.get("steps"),
        t.get("steps", "Steps"),
        lambda v: "\n".join(f"{i + 1}. {strip_bullet(l)}" for i, l in enumerate(lines(v))),
    )
    answered(
        a.get("limits"),
        t.get("limits", "Limits and conditions"),
        lambda v: "\n".join(
            [*[f"- {strip_bullet(l)}" for l in lines(v)], f"- {t.get('noInvent', 'Do not invent data...')}"]
        ),
    )
    if is_answered(a.get("userDecisions")):
        add(
            t.get("decisions", "Decisions left to the user"),
            "respuestas",
            "\n".join(f"- {strip_bullet(l)}" for l in lines(a["userDecisions"])),
        )
    else:
        add(t.get("decisions", "Decisions left to the user"), "sugerencia", f"- {t.get('ask', 'Ask...')}")
    answered(a.get("output"), t.get("output", "Output format"), lambda v: v.strip())
    if a.get("projectType") == "ciberseguridad" and is_answered(a.get("securityApproach")):
        add(t.get("security", "Security and scope"), "respuestas", security_scope_text(a))
    if opts.get("examples"):
        e = opts["examples"]
        ex = [
            (t.get("exInvoke", "How to invoke it"), e.get("invoke", "")),
            (t.get("exYes", "Should activate with"), e.get("activate", "")),
            (t.get("exNo", "Should not activate with"), e.get("noActivate", "")),
        ]
        ex = [(k, v) for k, v in ex if is_answered(v)]
        if ex:
            add(
                t.get("examples", "Usage examples"),
                "sugerencia",
                "\n".join(f"- {k}: {v.strip()}" for k, v in ex),
            )
    labels = {"references/": t.get("consult", "Consult"), "assets/": t.get("template", "Template"), "scripts/": t.get("script", "Script")}
    res = []
    for p in included_paths:
        if p == "SKILL.md":
            continue
        label = ""
        for k, v in labels.items():
            if p.startswith(k):
                label = v
                break
        res.append(f"- {label}: [{p}]({p})".replace("- : ", "- "))
    if res:
        add(t.get("res", "Resources"), "sugerencia", "\n".join(res))

    description = describe(a)
    content = render_skill_md(name, description, sections)
    return {
        "content": content,
        "description": description,
        "sections": [
            {"title": s["title"], "origin": s["origin"], "body": s["body"]} for s in sections
        ],
    }


def render_skill_md(name: str, description: str, sections: list[dict], edits: dict | None = None) -> str:
    """Arma el contenido de SKILL.md a partir de secciones con cuerpo."""
    edits = edits or {}
    fm = "\n".join(["---", f"name: {name}", f'description: "{description}"', "---", ""])
    body_parts = [f"# {name}", ""]
    for s in sections:
        text = edits.get(s["title"], (s.get("body") or "").strip())
        body_parts.extend([f"## {s['title']}", "", text, ""])
    body = "\n".join(body_parts)
    result = f"{fm}\n{body}"
    result = re.sub(r"\n{3,}", "\n\n", result).rstrip() + "\n"
    return result


def generate_aux(path: str, a: dict) -> str:
    t = tr(a.get("language", "es"))
    if path.startswith("references/"):
        knowledge = a.get("knowledgeDesc", "").strip() if is_answered(a.get("knowledgeDesc")) else ""
        return f"# {t.get('refTitle', 'References')}\n\n{knowledge}\n\n{_todo(t, 'completar con el contenido real de consulta')}\n"
    if path.startswith("assets/"):
        templates = a.get("templatesDesc", "").strip() if is_answered(a.get("templatesDesc")) else ""
        return f"# {t.get('tplTitle', 'Template')}\n\n{templates}\n\n{_todo(t, 'pegar la plantilla real')}\n"
    if path.startswith("scripts/"):
        script_desc = ""
        if is_answered(a.get("scriptDesc")):
            script_desc = "\n".join(f"# {l}" for l in a["scriptDesc"].strip().split("\n"))
        return (
            "#!/usr/bin/env python3\n"
            f"# {_todo(t, 'esqueleto sin implementar; revisar antes de usar')}\n"
            f"{script_desc}\n"
            "import sys\n\n\n"
            "def main():\n"
            '    raise NotImplementedError("Implementar antes de usar")\n\n\n'
            "if __name__ == \"__main__\":\n"
            "    sys.exit(main())\n"
        )
    return ""


def security_scope_text(a: dict) -> str:
    """Texto de la sección "Seguridad y alcance" de SKILL.md. Nunca inventa autorización."""
    approach = a.get("securityApproach", "") or ""

    def p(uid: str) -> str:
        v = a.get(uid)
        return str(v).strip() if is_answered(v) else ""

    def pend(label: str) -> str:
        return f"Pendiente: {label} no indicado."

    SECURITY_LABELS = {
        "defensiva": "Defensiva",
        "ofensiva": "Ofensiva autorizada / laboratorio",
        "ambas": "Ambos enfoques",
    }

    parts = [f"Enfoque: {SECURITY_LABELS.get(approach, approach)}."]
    if approach in ("defensiva", "ambas"):
        parts.append(f"Defensiva — Sistema/entorno: {p('secSystem') or pend('sistema o entorno a analizar')}.")
        parts.append(f"Objetivo defensivo: {p('secGoal') or pend('objetivo defensivo')}.")
        parts.append(f"Evidencia: {p('secEvidence') or pend('fuentes de evidencia')}.")
        parts.append(f"Acceso y datos: {p('secAccess') or pend('límites de acceso y tratamiento de datos')}.")
    if approach in ("ofensiva", "ambas"):
        parts.append("Ofensiva autorizada / laboratorio — Solo sistemas propios, laboratorios o entornos con autorización explícita.")
        parts.append(f"Sistema/laboratorio autorizado: {p('secAuthSystem') or pend('sistema o laboratorio autorizado')}.")
        parts.append(f"Autorización y alcance: {p('secAuthorization') or pend('autorización y alcance definido')}.")
        parts.append(f"Activos incluidos: {p('secInScope') or pend('activos incluidos')}.")
        parts.append(f"Activos excluidos: {p('secOutOfScope') or pend('activos excluidos')}.")
        parts.append(f"Reglas de participación: {p('secRules') or pend('reglas de participación')}.")
    if approach == "ambas":
        parts.append("Los alcances defensivo y ofensivo se mantienen separados; no combinan permisos ni procedimientos por inferencia.")
    parts.append(f"Informe: {p('secReport') or pend('formato esperado del informe')}.")
    parts.append(
        "Esta skill no debe sugerir robo de credenciales, malware, evasión, persistencia, exfiltración, "
        "sabotaje ni ataques a sistemas o terceros sin autorización. Fuera del alcance declarado, "
        "solo análisis defensivo, recomendaciones generales o laboratorio autorizado."
    )
    return " ".join(parts)


def build_files(project: dict) -> dict[str, str]:
    """Archivos finales: recomendados (salvo excluidos) + personalizados, con ediciones manuales encima."""
    a = resolve(project)
    rec = recommend(a)
    excluded = set(project.get("excluded", []))
    aux = [
        f["path"]
        for f in rec["files"]
        if not f["required"] and f["path"] not in excluded
    ]
    custom = list((project.get("custom") or {}).keys())
    files: dict[str, str] = {}
    examples = current_examples(project, a, skill_name(a)) if project.get("includeExamples") else None
    files["SKILL.md"] = generate_skill_md(a, aux + custom, {"examples": examples})["content"]
    for p in aux:
        files[p] = generate_aux(p, a)
    for p in custom:
        files[p] = project.get("custom", {}).get(p, "")
    for p, c in (project.get("edits") or {}).items():
        if p in files:
            files[p] = c
    return files
