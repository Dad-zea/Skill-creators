"""Pruebas de paridad JS/Python (Sprint 6).

Compara las implementaciones Python con las referencias JavaScript usando
fixtures representativos. Cada prueba verifica que Python produce la misma
salida que la implementación JS original para un conjunto dado de entradas.

Ejecuta con: python -m unittest skilllab.domain.test_parity -v
"""
from __future__ import annotations

import json
import unittest

from skilllab.domain.text import slugify, derive_name, lines, strip_bullet, first_sentence, clean
from skilllab.domain.intake import check_description, has_audience_cue
from skilllab.domain.validate import validate_skill, check_path
from skilllab.domain.approval import files_fingerprint, is_approved, is_summary_accepted
from skilllab.domain.questions import visible_questions, effective, is_answered
from skilllab.domain.resolve import resolve as resolve_project, summary_text, tidy
from skilllab.domain.coherence import check_coherence
from skilllab.domain.examples import default_examples, current_examples
from skilllab.domain.architecture import recommend
from skilllab.domain.summary import summary_info
from skilllab.domain.gaps import analyze
from skilllab.domain.scope import check_scope
from skilllab.domain.generate import skill_name, describe, generate_skill_md, build_files
from skilllab.domain.project import create_project, parse_import, serialize_export


# ------------------------------------------------------------------
# Fixtures compartidos (mismas entradas que usarían las pruebas JS)
# ------------------------------------------------------------------

FULL_ANSWERS = {
    "language": "es",
    "target": "portable",
    "purpose": "Revisar actas de reunión y extraer acuerdos con responsables.",
    "user": "Coordinadora de proyectos.",
    "activate": "el usuario pega un acta o pide resumir acuerdos",
    "notActivate": "se pide redactar un acta nueva",
    "steps": "1. Leer el acta\n2. Extraer acuerdos\n3. Asignar responsables",
    "limits": "No inventar fechas",
    "output": "Tabla con acuerdo, responsable y fecha",
}

SHORT_DESC = "algo corto"
LONG_DESC = "Una skill que ordena los pendientes de cualquier proyecto para el equipo coordinador."


class TestParityText(unittest.TestCase):
    """Paridad: text.js"""

    def test_slugify_matches_js(self):
        self.assertEqual(slugify("Revisión de Actas!"), "revision-de-actas")
        self.assertEqual(slugify("Hola Mundo"), "hola-mundo")

    def test_derive_name_matches_js(self):
        self.assertEqual(
            derive_name("", "Revisar actas de reunión y extraer acuerdos"),
            "revisar-actas-reunion-extraer",
        )
        self.assertEqual(derive_name("", ""), "mi-skill")

    def test_lines_strip_bullet_clean(self):
        self.assertEqual(lines("a\nb\nc"), ["a", "b", "c"])
        self.assertEqual(strip_bullet("- item"), "item")
        self.assertEqual(strip_bullet("1. item"), "item")
        self.assertEqual(clean("  hola   mundo  "), "hola mundo")


class TestParityIntake(unittest.TestCase):
    """Paridad: intake.js"""

    def test_check_description_short(self):
        r = check_description(SHORT_DESC)
        self.assertFalse(r["ok"])
        self.assertIn("mínimo 8 palabras", r["missing"][0])

    def test_check_description_long(self):
        r = check_description(LONG_DESC)
        self.assertTrue(r["ok"])

    def test_has_audience_cue(self):
        self.assertTrue(has_audience_cue("lo usará el equipo"))
        self.assertFalse(has_audience_cue("hacer cosas"))


class TestParityValidate(unittest.TestCase):
    """Paridad: validate.js"""

    def test_check_path_blocks_dangerous(self):
        for bad in ["/etc/passwd", "../x", "a\\b", ".env", "scripts/run.exe", "con.txt", "~/x", ""]:
            self.assertIsNotNone(check_path(bad))
        for ok in ["SKILL.md", "references/guia.md", "scripts/procesar.py"]:
            self.assertIsNone(check_path(ok))

    def test_validate_skill_errors(self):
        md = '---\nname: mi-skill\ndescription: "Hace algo útil."\n---\n\n# x\n'
        v = validate_skill("otra", {"SKILL.md": md})
        self.assertTrue(any("no coincide" in e["msg"] for e in v["errors"]))


class TestParityApproval(unittest.TestCase):
    """Paridad: approval.js"""

    def test_files_fingerprint_deterministic(self):
        files = {"SKILL.md": "contenido", "references/a.md": "ref"}
        fp1 = files_fingerprint("mi-skill", files)
        fp2 = files_fingerprint("mi-skill", files)
        self.assertEqual(fp1, fp2)

    def test_is_approved_changes_with_edit(self):
        project = {"approval": None}
        name = "mi-skill"
        files = {"SKILL.md": "contenido"}
        fp = files_fingerprint(name, files)
        project["approval"] = {"hash": fp, "at": 1}
        self.assertTrue(is_approved(project, name, files))
        edited = {"SKILL.md": "contenido\nextra"}
        self.assertFalse(is_approved(project, name, edited))


class TestParityQuestions(unittest.TestCase):
    """Paridad: questions.js"""

    def test_visible_questions_adaptive(self):
        ids = [q["id"] for q in visible_questions(FULL_ANSWERS)]
        self.assertNotIn("hasKnowledge", ids)
        self.assertNotIn("hasScript", ids)
        self.assertIn("hasScript", [q["id"] for q in visible_questions({**FULL_ANSWERS, "steps": "Validar el formato"})])

    def test_effective_discards_hidden(self):
        a = {**FULL_ANSWERS, "hasKnowledge": "yes", "knowledgeDesc": "x"}
        eff = effective(a)
        self.assertNotIn("hasKnowledge", eff)


class TestParityResolve(unittest.TestCase):
    """Paridad: resolve.js"""

    def test_tidy(self):
        self.assertEqual(tidy("  hola   mundo  \n\n\n\nadios  "), "hola mundo \n\nadios")

    def test_summary_text_from_description(self):
        p = {"answers": {"description": "  Ordenar   proyectos\n\nde cualquier tipo para el equipo coordinador.  "}, "summary": None}
        self.assertEqual(summary_text(p), "Ordenar proyectos\n\nde cualquier tipo para el equipo coordinador.")


class TestParityCoherence(unittest.TestCase):
    """Paridad: coherence.js"""

    def test_desc_copies_activate(self):
        act = "Ayúdame a ordenar el proyecto web"
        c = check_coherence({"purpose": f"Quiero una skill. {act}", "activate": act})
        self.assertTrue(any(i["id"] == "desc-copies-activate" for i in c["info"]))

    def test_steps_duplicate_purpose(self):
        purpose = "Quiero una skill que ayude a organizar proyectos personales."
        c = check_coherence({"purpose": purpose, "steps": purpose})
        self.assertTrue(any(i["id"] == "steps-duplicate-purpose" for i in c["info"]))


class TestParityExamples(unittest.TestCase):
    """Paridad: examples.js"""

    def test_default_examples(self):
        a = resolve_project({"answers": {**FULL_ANSWERS, "activate": "activar", "notActivate": "no activar"}})
        d = default_examples(a, "mi-skill")
        self.assertIn("mi-skill", d["invoke"])
        self.assertEqual(d["activate"], "activar")


class TestParityArchitecture(unittest.TestCase):
    """Paridad: architecture.js"""

    def test_recommend_single_skill(self):
        r = recommend(FULL_ANSWERS)
        self.assertEqual([f["path"] for f in r["files"]], ["SKILL.md"])

    def test_recommend_with_resources(self):
        r = recommend({**FULL_ANSWERS, "hasScript": "yes", "hasKnowledge": "yes"})
        paths = [f["path"] for f in r["files"]]
        self.assertEqual(paths, ["SKILL.md", "references/consulta.md", "scripts/procesar.py"])


class TestParityGaps(unittest.TestCase):
    """Paridad: gaps.js"""

    def test_analyze_gaps_and_conflicts(self):
        r = analyze({"language": "es", "target": "portable", "purpose": "Algo", "steps": "usar subagente"})
        self.assertTrue(any(g["id"] == "activate" for g in r["gaps"]))
        self.assertTrue(any(c["id"] == "target" for c in r["conflicts"]))


class TestParityScope(unittest.TestCase):
    """Paridad: scope.js - incluyendo corrección notActivate"""

    BASE = {
        "language": "es",
        "purpose": "Quiero una skill que ayude a organizar proyectos personales.",
        "activate": "Ayúdame a ordenar mi proyecto",
        "notActivate": "Redactar un documento final",
        "steps": "Preguntar el objetivo del proyecto\nListar tareas y responsables\nProponer un orden y fechas",
        "limits": "En una primera fase solo dar sugerencias, no aplicar cambios.",
        "output": "Informe en Markdown presentado en la conversación. No crear ni modificar archivos.",
    }

    def test_notActivate_no_false_positive(self):
        r = check_scope({
            **self.BASE,
            "notActivate": "Cuando el usuario quiera editar, borrar o crear archivos.",
            "limits": "Solo leer y analizar archivos, sin aplicar cambios.",
        })
        self.assertEqual(len(r["critical"]), 0)

    def test_real_contradiction_blocks(self):
        r = check_scope({
            **self.BASE,
            "steps": "Implementa parches en producción.",
            "limits": "Solo analizar y reportar, sin aplicar cambios.",
        })
        self.assertEqual(len(r["critical"]), 1)
        self.assertEqual(r["critical"][0]["id"], "scope-conflict")

    def test_negated_offensive_not_attack(self):
        r = check_scope({
            **self.BASE,
            "limits": "No debe sugerir malware ni robo de credenciales bajo ninguna circunstancia.",
        })
        self.assertFalse(any(c["id"] == "security-out-of-scope" for c in r["critical"]))


class TestParityGenerate(unittest.TestCase):
    """Paridad: generate.js"""

    def test_skill_name(self):
        self.assertEqual(
            skill_name({"skillName": "", "purpose": "Revisar actas de reunión y extraer acuerdos"}),
            "revisar-actas-reunion-extraer",
        )

    def test_build_files_contains_skill_md(self):
        p = {**create_project("x"), "answers": FULL_ANSWERS}
        files = build_files(p)
        self.assertIn("SKILL.md", files)
        self.assertIn("Propósito", files["SKILL.md"])


class TestParityProject(unittest.TestCase):
    """Paridad: project.js"""

    def test_parse_import_valid(self):
        p = {**create_project("Demo"), "answers": {**FULL_ANSWERS, "inventada": "x"}}
        ok = parse_import(serialize_export(p))
        self.assertTrue(ok["ok"])
        self.assertNotIn("inventada", ok["project"]["answers"])

    def test_parse_import_v1_migration(self):
        v1 = {"app": "skilllab", "schemaVersion": 1, "project": {"id": "old1", "name": "Viejo", "answers": {"purpose": "Revisar actas", "language": "es"}}}
        r = parse_import(json.dumps(v1))
        self.assertTrue(r["ok"])
        self.assertEqual(r["project"]["answers"]["description"], "Revisar actas")


if __name__ == "__main__":
    unittest.main()
