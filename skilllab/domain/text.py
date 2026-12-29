"""Utilidades de texto puras (portadas de src/domain/text.js)."""
import re
import unicodedata

_STOP = frozenset(
    'el la los las de del para que y a en un una con por al se lo su sus mi mis tu'.split()
)


def _strip_accents(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def slugify(text: str, max_len: int = 64) -> str:
    s = str(text or "")
    s = _strip_accents(s)
    s = s.lower()
    s = re.sub(r"[^a-z0-9]+", "-", s)
    s = s.strip("-")
    s = s[:max_len]
    s = s.rstrip("-")
    return s


def derive_name(skill_name: str, purpose: str) -> str:
    if slugify(skill_name):
        return slugify(skill_name)
    s = str(purpose or "")
    s = _strip_accents(s)
    s = s.lower()
    words = re.split(r"[^a-z0-9]+", s)
    words = [w for w in words if len(w) > 2 and w not in _STOP]
    words = words[:4]
    return slugify("-".join(words)) or "mi-skill"


def lines(t: str | None) -> list[str]:
    return [l.strip() for l in str(t or "").splitlines() if l.strip()]


def strip_bullet(l: str) -> str:
    return re.sub(r"^(\d+[.)]|[-*•])\s+", "", l)


def first_sentence(t: str) -> str:
    s = str(t or "").strip()
    parts = re.split(r"(?<=[.!?])\s+", s)
    first = parts[0] if parts else ""
    return re.sub(r"\s+", " ", first)


def clean(t: str | None) -> str:
    s = re.sub(r"\s+", " ", str(t or "")).strip()
    s = re.sub(r"[.;\s]+$", "", s)
    return s
