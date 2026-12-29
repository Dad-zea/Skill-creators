"""Repositorio de proyectos sobre SQLite.

Aísla la persistencia del dominio y la API. Todas las consultas son
parametrizadas y las operaciones de escritura usan transacciones.
"""
from __future__ import annotations

import json
import os
import sqlite3
from datetime import datetime, timezone
from typing import Any

from .database import connect, db_path, payload_checksum


class ProjectNotFoundError(Exception):
    pass


class ProjectCorruptedError(Exception):
    pass


class ProjectRepository:
    """Repositorio de proyectosSkillLab persistidos en SQLite."""

    def __init__(self, conn: sqlite3.Connection | None = None) -> None:
        self._owns_conn = conn is None
        self._conn = conn or connect()

    def close(self) -> None:
        if self._owns_conn and self._conn:
            self._conn.close()
            self._conn = None

    def __enter__(self) -> "ProjectRepository":
        return self

    def __exit__(self, *args: Any) -> None:
        self.close()

    # ------------------------------------------------------------------
    # Operaciones de lectura
    # ------------------------------------------------------------------
    def list_projects(self) -> list[dict[str, Any]]:
        """Devuelve todos los proyectos ordenados por updated_at descendente."""
        cur = self._conn.execute(
            """
            SELECT id, name, created_at, updated_at, payload_version
            FROM projects
            ORDER BY updated_at DESC
            """
        )
        return [dict(r) for r in cur.fetchall()]

    def get(self, project_id: str) -> dict[str, Any]:
        """Devuelve un proyecto por ID, validando integridad del payload."""
        cur = self._conn.execute(
            "SELECT id, name, created_at, updated_at, payload_version, payload, checksum FROM projects WHERE id = ?",
            (project_id,),
        )
        row = cur.fetchone()
        if row is None:
            raise ProjectNotFoundError(f"Proyecto no encontrado: {project_id}")

        payload_text = row["payload"]
        expected_checksum = row["checksum"]
        actual_checksum = payload_checksum(payload_text)
        if actual_checksum != expected_checksum:
            raise ProjectCorruptedError(
                f"El proyecto {project_id} parece dañado (checksum no coincide)."
            )

        try:
            payload = json.loads(payload_text)
        except json.JSONDecodeError as exc:
            raise ProjectCorruptedError(
                f"El proyecto {project_id} tiene payload JSON inválido: {exc}"
            ) from exc

        return {
            "id": row["id"],
            "name": row["name"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
            "payload_version": row["payload_version"],
            "project": payload,
        }

    # ------------------------------------------------------------------
    # Operaciones de escritura
    # ------------------------------------------------------------------
    def save(self, project: dict[str, Any]) -> dict[str, Any]:
        """Guarda o actualiza un proyecto dentro de una transacción.

        Devuelve el proyecto guardado con updated_at actualizado.
        """
        now = int(datetime.now(tz=timezone.utc).timestamp() * 1000)
        project_id = project["id"]
        name = project["name"]
        payload_version = project.get("schemaVersion", 2)
        payload_json = json.dumps(project, ensure_ascii=False)
        checksum = payload_checksum(payload_json)

        try:
            with self._conn:
                # Upsert: insertar o reemplazar.
                self._conn.execute(
                    """
                    INSERT INTO projects (id, name, created_at, updated_at, payload_version, payload, checksum)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(id) DO UPDATE SET
                        name = excluded.name,
                        created_at = excluded.created_at,
                        updated_at = excluded.updated_at,
                        payload_version = excluded.payload_version,
                        payload = excluded.payload,
                        checksum = excluded.checksum
                    """,
                    (
                        project_id,
                        name,
                        project.get("createdAt", now),
                        now,
                        payload_version,
                        payload_json,
                        checksum,
                    ),
                )
        except sqlite3.Error as exc:
            raise RuntimeError(f"No se pudo guardar el proyecto: {exc}") from exc

        return {
            "id": project_id,
            "name": name,
            "created_at": project.get("createdAt", now),
            "updated_at": now,
            "payload_version": payload_version,
        }

    def delete(self, project_id: str) -> bool:
        """Elimina un proyecto. Devuelve True si existía y se eliminó."""
        cur = self._conn.execute(
            "DELETE FROM projects WHERE id = ?", (project_id,)
        )
        self._conn.commit()
        return cur.rowcount > 0

    def exists(self, project_id: str) -> bool:
        cur = self._conn.execute(
            "SELECT 1 FROM projects WHERE id = ? LIMIT 1", (project_id,)
        )
        return cur.fetchone() is not None

    # ------------------------------------------------------------------
    # Utilidades
    # ------------------------------------------------------------------
    def db_path(self) -> str:
        return str(db_path())
