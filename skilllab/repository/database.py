"""Gestión de la base de datos SQLite y migraciones versionadas.

La base se almacena en %LOCALAPPDATA%\\SkillLab\\skilllab.db (fuera del repositorio).
"""
from __future__ import annotations

import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def db_path() -> Path:
    """Ruta de la base de datos fuera del repositorio."""
    appdata = os.environ.get("LOCALAPPDATA")
    if not appdata:
        # Fallback para entornos sin LOCALAPPDATA.
        appdata = str(Path.home())
    return Path(appdata) / "SkillLab" / "skilllab.db"


MIGRATIONS: list[tuple[int, str]] = [
    (
        1,
        """
        CREATE TABLE IF NOT EXISTS schema_version (
            version INTEGER PRIMARY KEY,
            applied_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS projects (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            payload_version INTEGER NOT NULL,
            payload TEXT NOT NULL,
            checksum TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_projects_updated_at ON projects(updated_at);
        """,
    ),
]


def _ensure_schema_version_table(conn: sqlite3.Connection) -> None:
    """Crea la tabla de control de versiones si aún no existe."""
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS schema_version (
            version INTEGER PRIMARY KEY,
            applied_at TEXT NOT NULL
        )
    """
    )
    conn.commit()


def _apply_migrations(conn: sqlite3.Connection) -> None:
    """Aplica migraciones pendientes de forma idempotente."""
    _ensure_schema_version_table(conn)
    cur = conn.cursor()
    cur.execute("SELECT MAX(version) FROM schema_version")
    row = cur.fetchone()
    current = row[0] if row and row[0] is not None else 0

    for version, sql in MIGRATIONS:
        if version <= current:
            continue
        # executescript hace commit implícito; se usa para crear objetos de esquema.
        cur.executescript(sql)
        cur.execute(
            "INSERT OR REPLACE INTO schema_version (version, applied_at) VALUES (?, ?)",
            (version, datetime.now(timezone.utc).isoformat() + "Z"),
        )
        conn.commit()


def connect() -> sqlite3.Connection:
    """Abre (o crea) la base de datos y aplica migraciones."""
    path = db_path()
    path.parent.mkdir(parents=True, exist_ok=True)

    conn = sqlite3.connect(str(path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    _apply_migrations(conn)
    return conn


def init_db() -> None:
    """Fuerza inicialización de la base y migraciones."""
    conn = connect()
    conn.close()


def payload_checksum(payload_json: str) -> str:
    """Checksum SHA-256 del payload para detectar corrupción."""
    import hashlib

    return hashlib.sha256(payload_json.encode("utf-8")).hexdigest()
