"""Pruebas de la capa de repositorio SQLite (Sprint 2).

Ejecuta con: python -m unittest skilllab.repository.test_repository -v
"""
from __future__ import annotations

import json
import os
import tempfile
import unittest
from unittest.mock import patch

from .database import db_path, MIGRATIONS, connect
from .project_repo import ProjectNotFoundError, ProjectCorruptedError, ProjectRepository


def make_project(pid: str = "p-test-1", name: str = "Proyecto prueba") -> dict:
    return {
        "schemaVersion": 2,
        "id": pid,
        "name": name,
        "createdAt": 1700000000000,
        "updatedAt": 1700000000000,
        "answers": {
            "language": "es",
            "projectType": "software",
            "skillName": "mi-skill",
            "description": "Una skill de prueba suficientemente larga para pasar validación.",
            "activate": "cuando el usuario la pida",
            "notActivate": "cuando no se la pida",
            "steps": "1. Leer entrada\n2. Procesar\n3. Salida",
            "limits": "No modificar archivos",
            "output": "Informe de texto",
        },
        "edits": {},
        "custom": {},
        "excluded": [],
        "summary": {"text": "Resumen de prueba", "edited": True, "acceptedHash": "abc123"},
        "pending": {},
        "examples": {"invoke": "Usa la skill", "activate": "Sí", "noActivate": "No"},
        "includeExamples": False,
        "approval": None,
        "sectionEdits": {},
        "scopeDecisions": {},
        "seen": {"proposal": True, "examples": False},
        "stage": "review",
    }


class TestRepository(unittest.TestCase):
    """Pruebas sobre una base de datos temporal (no toca %LOCALAPPDATA%)."""

    def setUp(self) -> None:
        self._tmpdir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self._db_file = os.path.join(self._tmpdir.name, "test.db")
        self._conn_patcher = patch("skilllab.repository.database.db_path")
        self._mock_db_path = self._conn_patcher.start()
        self._mock_db_path.return_value = __import__("pathlib").Path(self._db_file)

    def tearDown(self) -> None:
        self._conn_patcher.stop()
        self._tmpdir.cleanup()

    def _fresh_repo(self) -> ProjectRepository:
        return ProjectRepository(connect())

    def test_new_database_has_schema(self) -> None:
        repo = self._fresh_repo()
        self.assertEqual(repo.list_projects(), [])
        repo.close()

    def test_save_and_load_project(self) -> None:
        repo = self._fresh_repo()
        proj = make_project()
        saved = repo.save(proj)
        self.assertEqual(saved["id"], proj["id"])
        self.assertEqual(saved["name"], proj["name"])
        self.assertGreater(saved["updated_at"], 0)

        loaded = repo.get(proj["id"])
        self.assertEqual(loaded["id"], proj["id"])
        self.assertEqual(loaded["name"], proj["name"])
        self.assertEqual(loaded["project"]["answers"]["description"], proj["answers"]["description"])
        self.assertEqual(loaded["project"]["sectionEdits"], {})
        self.assertEqual(loaded["project"]["scopeDecisions"], {})
        repo.close()

    def test_list_projects_ordered_by_updated_at(self) -> None:
        repo = self._fresh_repo()
        p1 = make_project("p-1", "Primero")
        p2 = make_project("p-2", "Segundo")
        repo.save(p1)
        repo.save(p2)
        items = repo.list_projects()
        self.assertEqual(len(items), 2)
        self.assertEqual(items[0]["id"], "p-2")
        self.assertEqual(items[1]["id"], "p-1")
        repo.close()

    def test_delete_project(self) -> None:
        repo = self._fresh_repo()
        proj = make_project()
        repo.save(proj)
        self.assertTrue(repo.exists(proj["id"]))
        self.assertTrue(repo.delete(proj["id"]))
        self.assertFalse(repo.exists(proj["id"]))
        with self.assertRaises(ProjectNotFoundError):
            repo.get(proj["id"])
        repo.close()

    def test_get_nonexistent_raises(self) -> None:
        repo = self._fresh_repo()
        with self.assertRaises(ProjectNotFoundError):
            repo.get("no-existe")
        repo.close()

    def test_checksum_detects_corruption(self) -> None:
        repo = self._fresh_repo()
        proj = make_project()
        repo.save(proj)

        # Corromper el payload directamente en la base.
        repo._conn.execute(
            "UPDATE projects SET payload = ? WHERE id = ?",
            ('{"corrupto": true}', proj["id"]),
        )
        repo._conn.commit()

        with self.assertRaises(ProjectCorruptedError):
            repo.get(proj["id"])
        repo.close()

    def test_persistence_after_reconnect(self) -> None:
        """Simula reinicio del servicio: nueva conexión a la misma base."""
        proj = make_project()
        repo1 = self._fresh_repo()
        repo1.save(proj)
        repo1.close()

        repo2 = self._fresh_repo()
        loaded = repo2.get(proj["id"])
        self.assertEqual(loaded["project"]["name"], proj["name"])
        repo2.close()

    def test_migrations_applied(self) -> None:
        repo = self._fresh_repo()
        cur = repo._conn.execute("SELECT version FROM schema_version ORDER BY version")
        versions = [r[0] for r in cur.fetchall()]
        self.assertEqual(versions, [m[0] for m in MIGRATIONS])
        repo.close()


if __name__ == "__main__":
    unittest.main()
