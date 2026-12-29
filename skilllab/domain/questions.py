"""Definición declarativa de las preguntas. La ramificación son reglas fijas sobre las respuestas
(portado de src/domain/questions.js)."""
import re
from .intake import has_audience_cue

TARGETS = [
    {"value": "claude-code", "label": "Claude Code", "help": "Flujos de trabajo desde el entorno de código."},
    {"value": "claude", "label": "Claude en general", "help": "Uso en la experiencia de Claude, sin herramientas de desarrollo."},
    {"value": "portable", "label": "Agent Skills portable", "help": "Compatibilidad con varios entornos; solo campos básicos."},
    {"value": "unsure", "label": "Aún no lo sé", "help": "Se genera en formato portable y queda pendiente."},
]

LANGS = [
    {"value": "es", "label": "Español"},
    {"value": "en", "label": "English"},
    {"value": "pt", "label": "Português"},
    {"value": "fr", "label": "Français"},
]

DOMAIN_IDS = ["dSoftware", "dCommunity", "dAcademic", "dLab", "dMixed"]

SECURITY_IDS = [
    "securityApproach", "secSystem", "secGoal", "secEvidence", "secAccess",
    "secReport", "secAuthSystem", "secAuthorization", "secInScope",
    "secOutOfScope", "secRules",
]

SECURITY_APPROACHES = [
    {
        "value": "defensiva",
        "label": "Defensiva",
        "help": "Hardening, monitoreo, detección, respuesta a incidentes, gestión de vulnerabilidades, revisión de controles y análisis de evidencias autorizadas.",
    },
    {
        "value": "ofensiva",
        "label": "Ofensiva autorizada / laboratorio",
        "help": "Solo pruebas controladas en sistemas propios, laboratorios o entornos con autorización explícita y alcance definido. Elegir esta opción no asume que tienes autorización.",
    },
    {
        "value": "ambas",
        "label": "Ambos enfoques",
        "help": "Mantiene separados el alcance defensivo y el ofensivo; no combina permisos ni procedimientos por inferencia.",
    },
]

YN = [
    {"value": "yes", "label": "Sí"},
    {"value": "no", "label": "No"},
]

_is_security = lambda a: a.get("projectType") == "ciberseguridad"
_type = lambda v: lambda a: a.get("projectType") == v
_sec_approach = lambda v: lambda a: a.get("projectType") == "ciberseguridad" and a.get("securityApproach") == v


def _text(a: dict, *ids: str) -> str:
    return "\n".join(a.get(i, "") or "" for i in ids)


QUESTIONS = [
    {
        "id": "user",
        "short": "Quién la usará y en qué contexto",
        "type": "textarea",
        "required": True,
        "label": "¿Quién usará la skill y en qué contexto?",
        "help": "Se pregunta porque tu descripción no menciona a quién va dirigida.",
        "showIf": lambda a: not has_audience_cue(a.get("description") or a.get("purpose") or ""),
    },
    {
        "id": "activate",
        "short": "Cuándo debe activarse",
        "type": "textarea",
        "required": True,
        "label": "¿Cuándo debe activarse?",
        "help": "Situaciones o frases típicas que deberían dispararla. Una por línea.",
        "showIf": None,
    },
    {
        "id": "notActivate",
        "short": "Cuándo no debe activarse",
        "type": "textarea",
        "required": True,
        "label": "¿Cuándo NO debe activarse?",
        "help": "Casos cercanos que deben quedar fuera.",
        "showIf": None,
    },
    {
        "id": "steps",
        "short": "Qué acciones debe realizar",
        "type": "textarea",
        "required": True,
        "label": "¿Qué acciones debe realizar, en orden?",
        "help": "Un paso por línea.",
        "showIf": None,
    },
    {
        "id": "limits",
        "short": "Qué límites debe respetar",
        "type": "textarea",
        "required": True,
        "label": "¿Qué límites y condiciones debe respetar?",
        "help": "Qué no debe hacer o inventar, y cuándo debe detenerse.",
        "showIf": None,
    },
    {
        "id": "userDecisions",
        "short": "Decisiones del usuario",
        "type": "textarea",
        "required": False,
        "label": "¿Qué decisiones debe dejar a la persona?",
        "help": "Opcional. Por ejemplo: aprobar cambios, elegir entre opciones.",
        "showIf": None,
    },
    {
        "id": "output",
        "short": "Formato de salida",
        "type": "textarea",
        "required": True,
        "label": "¿Qué formato de salida se espera?",
        "help": "Estructura, longitud, tipo de archivo o tono.",
        "showIf": None,
    },
    {
        "id": "dSoftware",
        "type": "textarea",
        "required": False,
        "label": "Software: ¿qué elementos debe tener en cuenta (repositorio, tecnologías, entornos, entregas)?",
        "help": "Opcional. Aparece porque indicaste software o producto digital.",
        "showIf": _type("software"),
    },
    {
        "id": "dCommunity",
        "type": "textarea",
        "required": False,
        "label": "Iniciativa comunitaria: ¿quiénes participan, qué recursos hay y qué acuerdos deben respetarse?",
        "help": "Opcional. Aparece porque indicaste iniciativa comunitaria.",
        "showIf": _type("community"),
    },
    {
        "id": "dAcademic",
        "type": "textarea",
        "required": False,
        "label": "Proyecto académico: ¿qué entregables, fechas, normas de citación o evaluadores existen?",
        "help": "Opcional. Aparece porque indicaste proyecto académico.",
        "showIf": _type("academic"),
    },
    {
        "id": "dLab",
        "type": "textarea",
        "required": False,
        "label": "Laboratorio técnico: ¿qué equipos, condiciones de seguridad y registros de resultados deben considerarse?",
        "help": "Opcional. Aparece porque indicaste laboratorio técnico.",
        "showIf": _type("lab"),
    },
    {
        "id": "dMixed",
        "type": "textarea",
        "required": False,
        "label": "Varios tipos de proyecto: ¿qué cambia entre ellos y qué debe preguntar la skill primero?",
        "help": "Opcional. Aparece porque indicaste varios tipos o cualquiera.",
        "showIf": _type("mixed"),
    },
    {
        "id": "securityApproach",
        "type": "choice",
        "options": SECURITY_APPROACHES,
        "required": True,
        "label": "¿Qué enfoque de ciberseguridad tiene esta skill?",
        "help": "El enfoque ofensivo solo aplica a sistemas propios, laboratorios o entornos con autorización explícita y alcance definido. Elegir esta categoría no asume que tienes autorización.",
        "showIf": _is_security,
    },
    {
        "id": "secSystem",
        "type": "textarea",
        "required": True,
        "label": "Sistema o entorno que se analizará",
        "help": "Sistema, red o entorno objeto del análisis defensivo.",
        "showIf": lambda a: _sec_approach("defensiva")(a) or _sec_approach("ambas")(a),
    },
    {
        "id": "secGoal",
        "type": "textarea",
        "required": True,
        "label": "Objetivo defensivo",
        "help": "Por ejemplo: hardening, monitoreo, detección, respuesta a incidentes, gestión de vulnerabilidades o revisión de controles.",
        "showIf": lambda a: _sec_approach("defensiva")(a) or _sec_approach("ambas")(a),
    },
    {
        "id": "secEvidence",
        "type": "textarea",
        "required": False,
        "label": "Fuentes de evidencia disponibles",
        "help": "Registros, reportes de vulnerabilidades, capturas u otras evidencias autorizadas.",
        "showIf": lambda a: _sec_approach("defensiva")(a) or _sec_approach("ambas")(a),
    },
    {
        "id": "secAccess",
        "type": "textarea",
        "required": False,
        "label": "Límites de acceso y tratamiento de datos",
        "help": "Qué datos se pueden tocar, quién accede y cómo se protegen.",
        "showIf": lambda a: _sec_approach("defensiva")(a) or _sec_approach("ambas")(a),
    },
    {
        "id": "secReport",
        "type": "textarea",
        "required": False,
        "label": "Formato esperado del informe",
        "help": "Estructura y alcances del informe de seguridad.",
        "showIf": lambda a: bool(a.get("securityApproach")),
    },
    {
        "id": "secAuthSystem",
        "type": "textarea",
        "required": False,
        "label": "Sistema o laboratorio autorizado",
        "help": "Solo sistemas propios, laboratorios o entornos con autorización explícita y alcance definido.",
        "showIf": lambda a: _sec_approach("ofensiva")(a) or _sec_approach("ambas")(a),
    },
    {
        "id": "secAuthorization",
        "type": "textarea",
        "required": True,
        "label": "Autorización y alcance definido",
        "help": "¿Quién autorizó, qué cubre y hasta cuándo es válida la autorización?",
        "showIf": lambda a: _sec_approach("ofensiva")(a) or _sec_approach("ambas")(a),
    },
    {
        "id": "secInScope",
        "type": "textarea",
        "required": False,
        "label": "Activos incluidos",
        "help": "Sistemas, redes o archivos dentro del alcance de la prueba.",
        "showIf": lambda a: _sec_approach("ofensiva")(a) or _sec_approach("ambas")(a),
    },
    {
        "id": "secOutOfScope",
        "type": "textarea",
        "required": False,
        "label": "Activos excluidos",
        "help": "Qué está expresamente fuera de alcance.",
        "showIf": lambda a: _sec_approach("ofensiva")(a) or _sec_approach("ambas")(a),
    },
    {
        "id": "secRules",
        "type": "textarea",
        "required": False,
        "label": "Reglas de participación y restricciones",
        "help": "Horarios, herramientas permitidas, entregables y límites de la prueba.",
        "showIf": lambda a: _sec_approach("ofensiva")(a) or _sec_approach("ambas")(a),
    },
    {
        "id": "materials",
        "type": "textarea",
        "required": False,
        "label": "¿Hay ejemplos, referencias o materiales disponibles?",
        "help": "Opcional. Describe o pega lo que tengas; no se descarga ni ejecuta nada.",
        "showIf": None,
    },
    {
        "id": "hasKnowledge",
        "short": "Si necesita conocimiento de consulta",
        "type": "choice",
        "options": YN,
        "required": True,
        "label": "¿Necesita consultar conocimiento largo que no cabe en SKILL.md?",
        "help": "Aparece porque mencionaste referencias, guías o similares.",
        "showIf": lambda a: bool(re.search(
            r"referenc|gu[ií]a|norma|cat[aá]logo|document|manual|ejemplo|glosario",
            _text(a, "materials", "steps"),
            re.IGNORECASE,
        )),
    },
    {
        "id": "knowledgeDesc",
        "type": "textarea",
        "required": False,
        "label": "¿Qué contendría ese conocimiento de consulta?",
        "showIf": lambda a: a.get("hasKnowledge") == "yes",
    },
    {
        "id": "hasTemplates",
        "short": "Si parte de una plantilla",
        "type": "choice",
        "options": YN,
        "required": True,
        "label": "¿La salida parte de una plantilla o archivo base?",
        "help": "Aparece porque mencionaste plantillas o un formato fijo.",
        "showIf": lambda a: bool(re.search(
            r"plantilla|template|formato fijo|archivo base|logo",
            _text(a, "output", "materials"),
            re.IGNORECASE,
        )),
    },
    {
        "id": "templatesDesc",
        "type": "textarea",
        "required": False,
        "label": "¿Qué plantilla o archivo base se usaría?",
        "showIf": lambda a: a.get("hasTemplates") == "yes",
    },
    {
        "id": "hasScript",
        "short": "Si conviene un script",
        "type": "choice",
        "options": YN,
        "required": True,
        "label": "¿Hay un cálculo o comprobación exacta que se repite y conviene dejar en un script?",
        "help": "Aparece porque tus pasos mencionan tareas mecánicas.",
        "showIf": lambda a: bool(re.search(
            r"calcul|valid|convert|script|automatiz|parse",
            _text(a, "steps", "output"),
            re.IGNORECASE,
        )),
    },
    {
        "id": "scriptDesc",
        "type": "textarea",
        "required": False,
        "label": "¿Qué haría exactamente ese script (entrada y salida)?",
        "showIf": lambda a: a.get("hasScript") == "yes",
    },
    {
        "id": "independent",
        "short": "Si son tareas independientes",
        "type": "choice",
        "options": YN,
        "required": True,
        "label": "¿Hay tareas que se usarían por separado, con activadores distintos?",
        "help": "Aparece porque escribiste seis o más pasos.",
        "showIf": lambda a: len(
            [l for l in str(a.get("steps", "")).split("\n") if l.strip()]
        ) >= 6,
    },
    {
        "id": "independentDesc",
        "type": "textarea",
        "required": False,
        "label": "¿Cuáles son esas tareas independientes? (una por línea)",
        "showIf": lambda a: a.get("independent") == "yes",
    },
    {
        "id": "target",
        "short": "Entorno de destino",
        "type": "choice",
        "options": TARGETS,
        "required": True,
        "label": "¿En qué entorno quieres usar esta skill?",
        "help": "Define qué convenciones priorizar. Puedes dejarlo pendiente.",
        "showIf": None,
    },
    {
        "id": "language",
        "short": "Idioma de los archivos",
        "type": "choice",
        "options": LANGS,
        "required": True,
        "label": "¿En qué idioma deben estar los archivos generados?",
        "help": "La interfaz sigue en español.",
        "showIf": None,
    },
]

INTAKE_FIELDS = ["description", "projectType", "skillName"]


def visible_questions(answers: dict) -> list[dict]:
    return [q for q in QUESTIONS if not q.get("showIf") or q["showIf"](answers)]


def question_by_id(qid: str) -> dict | None:
    for q in QUESTIONS:
        if q["id"] == qid:
            return q
    return None


def is_answered(v: object) -> bool:
    return isinstance(v, str) and v.strip() != ""


def effective(answers: dict) -> dict:
    """Respuestas vigentes: descarta las de preguntas que dejaron de ser visibles (en cascada)."""
    a = dict(answers)
    for _ in range(len(QUESTIONS)):
        hidden = [
            q for q in QUESTIONS
            if q.get("showIf") and not q["showIf"](a) and q["id"] in a
        ]
        if not hidden:
            break
        for q in hidden:
            a.pop(q["id"], None)
    return a
