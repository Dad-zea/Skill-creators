"""Validación previa a la exportación: nombre, descripción, estructura, rutas y enlaces
(portado de src/domain/validate.js)."""
import re

WIN_RESERVED = re.compile(
    r"^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$", re.IGNORECASE
)
BAD_EXT = re.compile(
    r"\.(exe|dll|bat|cmd|com|scr|msi|lnk|app|jar)$", re.IGNORECASE
)
TOP_DIRS = ["references", "scripts", "assets"]


def check_path(p: str | None) -> str | None:
    if not isinstance(p, str) or not p:
        return "La ruta está vacía."
    if len(p) > 150:
        return "La ruta es demasiado larga."
    if re.search(r"[\u0000-\u001f\u007f]", p):
        return "La ruta contiene caracteres de control."
    if "\\" in p:
        return "No se permiten barras invertidas."
    if p.startswith("/") or re.match(r"^[a-zA-Z]:", p) or p.startswith("~"):
        return "No se permiten rutas absolutas."
    if re.search(r"%2e|%2f|%5c", p, re.IGNORECASE):
        return "No se permiten secuencias codificadas."
    segs = p.split("/")
    for s in segs:
        if s == "":
            return "La ruta tiene segmentos vacíos."
        if s in ("..", "."):
            return 'No se permite "." ni ".." en la ruta.'
        if s.startswith(".") or s.startswith("-"):
            return f'Nombre peligroso: "{s}".'
        if re.search(r'[<>:"|?*]', s) or re.search(r"[. ]$", s):
            return f'Nombre no válido: "{s}".'
        if WIN_RESERVED.search(s):
            return f'Nombre reservado: "{s}".'
    if BAD_EXT.search(p):
        return "Extensión ejecutable no permitida."
    return None


def parse_frontmatter(md: str) -> dict | None:
    m = re.match(r"^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)", md)
    if not m:
        return None
    data: dict[str, str] = {}
    for line in re.split(r"\r?\n", m[1]):
        k = re.match(r"^([A-Za-z0-9_-]+):\s*(.*)$", line)
        if not k:
            continue
        v = k.group(2).strip()
        if v.startswith('"'):
            try:
                v = __import__("json").loads(v)
            except Exception:
                return {"error": f'Valor mal formado en "{k.group(1)}".'}
        data[k.group(1)] = v
    return {"data": data, "body": md[m.end() :]}


def validate_skill(name: str | None, files: dict[str, str]) -> dict:
    errors: list[dict] = []
    warnings: list[dict] = []

    def err(msg: str, path: str | None = None) -> None:
        errors.append({"msg": msg, "path": path})

    def warn(msg: str, path: str | None = None) -> None:
        warnings.append({"msg": msg, "path": path})

    if not re.match(r"^[a-z0-9]+(-[a-z0-9]+)*$", str(name or "")) or len(str(name or "")) > 64:
        err(
            "El nombre debe usar minúsculas, números y guiones (máx. 64) y no empezar ni terminar con guion."
        )
    if re.search(r"anthropic|claude", str(name or ""), re.IGNORECASE):
        warn(
            "El nombre contiene una palabra reservada en algunos entornos (anthropic/claude)."
        )

    paths = list(files.keys())
    seen: set[str] = set()
    for p in paths:
        e = check_path(p)
        if e:
            err(e, p)
        lower = p.lower()
        if lower in seen:
            err("Ruta duplicada (sin distinguir mayúsculas).", p)
        seen.add(lower)
        if "/" in p and p.split("/")[0] not in TOP_DIRS:
            warn("Carpeta fuera de references/, scripts/ y assets/.", p)
        if "/" not in p and p != "SKILL.md":
            warn("Archivo suelto en la raíz; muévelo a una carpeta de recursos.", p)
        if not str(files[p]).strip():
            warn("El archivo está vacío.", p)
        if re.search(r"\bTODO \(", files[p]):
            warn("Contiene marcas TODO pendientes.", p)

    md = files.get("SKILL.md")
    if md is None:
        err("Falta SKILL.md.")
        return {"errors": errors, "warnings": warnings}

    fm = parse_frontmatter(md)
    if not fm:
        err('SKILL.md debe empezar con frontmatter entre líneas "---".', "SKILL.md")
    elif "error" in fm:
        err(fm["error"], "SKILL.md")
    else:
        if not fm["data"].get("name"):
            err('Falta "name" en el frontmatter.', "SKILL.md")
        elif fm["data"]["name"] != name:
            err(
                f'"name" ({fm["data"]["name"]}) no coincide con la carpeta ({name}).',
                "SKILL.md",
            )
        d = fm["data"].get("description")
        if not d:
            err('Falta "description" en el frontmatter.', "SKILL.md")
        else:
            if len(d) > 1024:
                err("La descripción supera 1024 caracteres.", "SKILL.md")
            if re.search(r"<[^>]+>", d):
                err("La descripción no puede contener etiquetas XML/HTML.", "SKILL.md")
            if len(d) < 40:
                warn("Descripción muy corta; la activación puede fallar.", "SKILL.md")
    if md.split("\n").__len__() > 500:
        warn("SKILL.md supera 500 líneas; considera moverlo a references/.", "SKILL.md")

    targets: set[str] = set()
    for m in re.finditer(r"\]\(([^)\s]+)\)", md):
        targets.add(m.group(1))
    for m in re.finditer(r"`((?:references|scripts|assets)/[^\s`]+)`", md):
        targets.add(m.group(1))
    for raw in targets:
        if re.match(r"^(https?:|mailto:|#)", raw, re.IGNORECASE):
            continue
        t = raw.split("#")[0]
        e = check_path(t)
        if e:
            err(f'Enlace inseguro "{raw}": {e}', "SKILL.md")
        elif t not in files:
            err(f'SKILL.md referencia un archivo que no existe: {t}', "SKILL.md")

    return {"errors": errors, "warnings": warnings}
