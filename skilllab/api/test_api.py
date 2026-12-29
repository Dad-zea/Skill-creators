"""Pruebas de integración API/SQLite (Sprint 6).

Usa TestClient de FastAPI para probar endpoints contra una base temporal.
Ejecuta con: python -m unittest skilllab.api.test_api -v
"""
from __future__ import annotations

import json
import os
import tempfile
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from skilllab.api.routes import router
from skilllab.domain.project import create_project, parse_import, serialize_export


def make_project(pid: str, name: str = "Proyecto API") -> dict:
    return {
        "schemaVersion": 2,
        "id": pid,
        "name": name,
        "createdAt": 1700000000000,
        "updatedAt": 1700000000000,
        "answers": {
            "language": "es",
            "projectType": "software",
            "skillName": "mi-skill-api",
            "description": "Una skill de prueba suficientemente larga para validar la API.",
            "activate": "cuando se active",
            "notActivate": "cuando no se active",
            "steps": "1. Leer entrada\n2. Procesar\n3. Salida",
            "limits": "No modificar archivos",
            "output": "Informe de texto",
        },
        "edits": {},
        "custom": {},
        "excluded": [],
        "summary": {"text": "Resumen API", "edited": True, "acceptedHash": "abc123"},
        "pending": {},
        "examples": {"invoke": "Usa la skill", "activate": "Sí", "noActivate": "No"},
        "includeExamples": False,
        "approval": None,
        "sectionEdits": {},
        "scopeDecisions": {},
        "seen": {"proposal": True, "examples": False},
        "stage": "review",
    }


class TestAPI(unittest.TestCase):
    """Pruebas de integración de los endpoints de la API."""

    def setUp(self) -> None:
        self._tmpdir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self._db_file = os.path.join(self._tmpdir.name, "test_api.db")
        self._db_patcher = patch("skilllab.api.routes.db_path")
        self._mock_db_path = self._db_patcher.start()
        self._mock_db_path.return_value = __import__("pathlib").Path(self._db_file)
        self.client = TestClient(router)

    def tearDown(self) -> None:
        self._db_patcher.stop()
        self._tmpdir.cleanup()

    def test_health(self):
        r = self.client.get("/api/health")
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertTrue(data["ok"])
        self.assertEqual(data["service"], "skilllab")

    def test_save_and_get_project(self):
        proj = make_project("p-api-save-1")
        r = self.client.post("/api/projects/save", json={"project": proj})
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertTrue(data["ok"])
        self.assertEqual(data["project"]["id"], proj["id"])

        r = self.client.get(f"/api/projects/{proj['id']}")
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertTrue(data["ok"])
        self.assertEqual(data["project"]["answers"]["description"], proj["answers"]["description"])
        self.assertEqual(data["project"]["sectionEdits"], {})
        self.assertEqual(data["project"]["scopeDecisions"], {})

    def test_get_nonexistent_project(self):
        r = self.client.get("/api/projects/no-existe")
        self.assertEqual(r.status_code, 404)
        data = r.json()
        self.assertFalse(data["ok"])

    def test_list_projects(self):
        p1 = make_project("p-api-list-1", "Uno")
        p2 = make_project("p-api-list-2", "Dos")
        self.client.post("/api/projects/save", json={"project": p1})
        self.client.post("/api/projects/save", json={"project": p2})
        r = self.client.get("/api/projects")
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertTrue(data["ok"])
        ids = [i["id"] for i in data["items"]]
        self.assertIn("p-api-list-1", ids)
        self.assertIn("p-api-list-2", ids)

    def test_delete_project(self):
        proj = make_project("p-api-del-1")
        self.client.post("/api/projects/save", json={"project": proj})
        r = self.client.delete(f"/api/projects/{proj['id']}")
        self.assertEqual(r.status_code, 200)
        r = self.client.get(f"/api/projects/{proj['id']}")
        self.assertEqual(r.status_code, 404)

    def test_stage_status(self):
        proj = make_project("p-api-stage-1")
        r = self.client.post("/api/stage-status", json={"project": proj})
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertTrue(data["ok"])
        self.assertIn("done", data["status"])
        self.assertIn("lock", data["status"])
        self.assertIn("pct", data["status"])

    def test_build_files(self):
        proj = make_project("p-api-build-1")
        r = self.client.post("/api/build-files", json={"project": proj})
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertTrue(data["ok"])
        self.assertIn("SKILL.md", data["files"])

    def test_validate_skill(self):
        r = self.client.post("/api/validate-skill", json={"name": "mi-skill", "files": {}})
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertTrue(data["ok"])
        self.assertTrue(any("Falta SKILL.md" in e["msg"] for e in data["result"]["errors"]))

    def test_check_scope_notActivate_no_false_positive(self):
        proj = make_project("p-api-scope-1")
        answers = proj["answers"]
        answers["notActivate"] = "Cuando el usuario quiera editar, borrar o crear archivos."
        answers["limits"] = "Solo leer y analizar archivos, sin aplicar cambios."
        r = self.client.post("/api/check-scope", json={"answers": answers, "files": {}})
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertTrue(data["ok"])
        self.assertEqual(len(data["result"]["critical"]), 0)

    def test_check_scope_real_contradiction_blocks(self):
        proj = make_project("p-api-scope-2")
        answers = proj["answers"]
        answers["steps"] = "Implementa parches en los servidores de producción."
        answers["limits"] = "Solo analizar y reportar, sin aplicar cambios."
        r = self.client.post("/api/check-scope", json={"answers": answers, "files": {}})
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertTrue(data["ok"])
        self.assertEqual(len(data["result"]["critical"]), 1)
        self.assertEqual(data["result"]["critical"][0]["id"], "scope-conflict")

    def test_check_scope_offensive_negated_not_attack(self):
        proj = make_project("p-api-scope-3")
        answers = proj["answers"]
        answers["limits"] = "No debe sugerir malware ni robo de credenciales bajo ninguna circunstancia."
        r = self.client.post("/api/check-scope", json={"answers": answers, "files": {}})
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertTrue(data["ok"])
        self.assertFalse(any(c["id"] == "security-out-of-scope" for c in data["result"]["critical"]))

    def test_import_project_valid(self):
        proj = make_project("p-api-import-1")
        r = self.client.post("/api/projects/import", json={"project": proj})
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertTrue(data["ok"])
        self.assertEqual(data["project"]["id"], proj["id"])

    def test_import_project_invalid(self):
        # Proyecto con ID inválido (más de 64 caracteres)
        bad_id = "x" * 100
        bad = {"project": {"id": bad_id, "name": "X", "answers": {}}}
        r = self.client.post("/api/projects/import", json=bad)
        self.assertEqual(r.status_code, 400)
        data = r.json()
        self.assertFalse(data["ok"])

    def test_backup_endpoint(self):
        # Guardar algo primero para que exista la base
        proj = make_project("p-api-backup-1")
        r_save = self.client.post("/api/projects/save", json={"project": proj})
        self.assertEqual(r_save.status_code, 200)
        r = self.client.get("/api/backup")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.headers.get("content-type"), "application/x-sqlite3")

    def test_restore_invalid_file(self):
        import tempfile
        tmp = tempfile.NamedTemporaryFile(suffix=".sqlite", delete=False, mode="wb")
        tmp.write(b"esto no es una base de datos sqlite")
        tmp.close()
        try:
            with open(tmp.name, "rb") as f:
                r = self.client.post("/api/restore", files={"file": ("bad.sqlite", f, "application/x-sqlite3")})
            self.assertEqual(r.status_code, 200)
            data = r.json()
            self.assertFalse(data["ok"])
            self.assertIn("no es una base de datos SQLite válida", data["error"])
        finally:
            os.unlink(tmp.name)


if __name__ == "__main__":
    unittest.main()
