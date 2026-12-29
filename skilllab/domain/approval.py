"""Huella simple para saber si lo aprobado sigue siendo lo mismo. No es una medida de seguridad
(portado de src/domain/approval.js)."""


def _to_base36(n: int) -> str:
    if n == 0:
        return '0'
    digits = '0123456789abcdefghijklmnopqrstuvwxyz'
    result = ''
    while n > 0:
        result = digits[n % 36] + result
        n //= 36
    return result


def _hash(s: str) -> str:
    h = 5381
    for c in str(s):
        h = ((h << 5) + h + ord(c)) & 0xFFFFFFFF
    return f"{_to_base36(h)}{_to_base36(len(str(s)))}"


def files_fingerprint(name: str, files: dict[str, str]) -> str:
    parts = [name]
    for p in sorted(files.keys()):
        parts.append(f"{p}\x00{files[p]}\x00\x00")
    return _hash("\n".join(parts))


def is_approved(project: dict, name: str, files: dict[str, str]) -> bool:
    approval = project.get("approval")
    if not approval:
        return False
    return approval.get("hash") == files_fingerprint(name, files)


def is_summary_accepted(project: dict, text: str) -> bool:
    summary = project.get("summary")
    if not summary:
        return False
    return summary.get("acceptedHash") == _hash(text)
