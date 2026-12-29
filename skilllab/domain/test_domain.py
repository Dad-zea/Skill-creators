"""Pruebas de paridad JS/Python para todos los módulos de dominio (Sprint 3).

Ejecuta con: python -m unittest skilllab.domain.test_domain -v
"""
from __future__ import annotations

import unittest

from skilllab.domain.text import slugify, derive_name, lines, strip_bullet, first_sentence, clean
from skilllab.domain.intake import check_description, has_audience_cue, PROJECT_TYPES, type_label
from skilllab.domain.validate import check_path, parse_frontmatter, validate_skill
from skilllab.domain.approval import files_fingerprint, is_approved, is_summary_accepted
from skilllab.domain.i18n import tr
from skilllab.domain.questions import visible_questions, question_by_id, is_answered, effective
import re

from skilllab.domain.resolve import tidy, summary_text, resolve
from skilllab.domain.coherence import check_coherence
from skilllab.domain.examples import default_examples, current_examples
from skilllab.domain.architecture import recommend
from skilllab.domain.summary import summary_info
from skilllab.domain.gaps import analyze
from skilllab.domain.scope import check_scope, skill_md_sections
from skilllab.domain.generate import (
    skill_name, describe, generate_skill_md, render_skill_md, generate_aux,
    security_scope_text, build_files,
)
from skilllab.domain.project import SCHEMA_VERSION, STAGES, new_id, create_project, parse_import, serialize_export


FULL = {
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


class TestText(unittest.TestCase):
    def test_slugify_and_derive_name(self):
        self.assertEqual(slugify("Revisión de Actas!"), "revision-de-actas")
        self.assertEqual(derive_name("", "Revisar actas de reunión y extraer acuerdos"), "revisar-actas-reunion-extraer")
        self.assertEqual(derive_name("", ""), "mi-skill")


class TestIntake(unittest.TestCase):
    def test_check_description_short(self):
        r = check_description("algo corto")
        self.assertFalse(r["ok"])
        self.assertRegex(r["missing"][0], r"mínimo 8 palabras")

    def test_check_description_ok(self):
        r = check_description("Una skill que ordena los pendientes de cualquier proyecto para el equipo coordinador.")
        self.assertTrue(r["ok"])

    def test_has_audience_cue(self):
        self.assertTrue(has_audience_cue("lo usará el equipo"))
        self.assertFalse(has_audience_cue("hacer cosas"))


class TestValidate(unittest.TestCase):
    def test_check_path_blocks_dangerous(self):
        for bad in ["/etc/passwd", "../x", "a/../b", "C:/x", "a\\b", ".env", "a//b",
                     "assets/%2e%2e/x", "scripts/run.exe", "con.txt", "a/.git/x", "~/x", ""]:
            self.assertIsNotNone(check_path(bad), f"debería bloquear {bad}")
        for ok in ["SKILL.md", "references/guia.md", "scripts/procesar.py"]:
            self.assertIsNone(check_path(ok))

    def test_validate_skill_errors(self):
        md = lambda extra="", fm='name: mi-skill\ndescription: "Hace algo útil para revisar documentos de texto largos."': (
            f"---\n{fm}\n---\n\n# x\n{extra}"
        )
        v = validate_skill("Mi Skill", {"SKILL.md": md()})
        self.assertGreater(len(v["errors"]), 0)
        v = validate_skill("mi-skill", {})
        self.assertTrue(any("Falta SKILL.md" in e["msg"] for e in v["errors"]))
        v = validate_skill("otra", {"SKILL.md": md()})
        self.assertTrue(any("no coincide" in e["msg"] for e in v["errors"]))
        v = validate_skill("mi-skill", {"SKILL.md": md("[x](references/no.md)")})
        self.assertTrue(any("no existe" in e["msg"] for e in v["errors"]))
        v = validate_skill("mi-skill", {"SKILL.md": md("[x](../secreto.md)")})
        self.assertTrue(any("inseguro" in e["msg"] for e in v["errors"]))
        v = validate_skill("mi-skill", {"SKILL.md": md()})
        self.assertEqual(v["errors"], [])


class TestApproval(unittest.TestCase):
    def test_files_fingerprint_and_is_approved(self):
        p = {"id": "p1", "name": "t", "answers": FULL, "approval": None}
        name = skill_name(resolve(p))
        files = build_files(p)
        v = validate_skill(name, files)
        self.assertEqual(v["errors"], [])
        fp = files_fingerprint(name, files)
        p["approval"] = {"hash": fp, "at": 1}
        self.assertTrue(is_approved(p, name, files))
        edited = build_files({**p, "edits": {"SKILL.md": files["SKILL.md"] + "\nextra"}})
        self.assertFalse(is_approved(p, name, edited))

    def test_is_summary_accepted(self):
        p = {"summary": {"text": "Texto mío", "edited": True, "acceptedHash": files_fingerprint("x", {})}}
        # acceptedHash is set by hash(text) in the JS, but here we just test the comparison
        from skilllab.domain.approval import _hash
        p2 = {"summary": {"text": "Texto mío", "edited": True, "acceptedHash": _hash("Texto mío")}}
        self.assertTrue(is_summary_accepted(p2, "Texto mío"))
        self.assertFalse(is_summary_accepted(p2, "Otro texto"))


class TestQuestions(unittest.TestCase):
    def test_visible_questions_adaptive(self):
        ids = lambda a: [q["id"] for q in visible_questions(a)]
        self.assertNotIn("hasKnowledge", ids(FULL))
        self.assertNotIn("hasScript", ids(FULL))
        self.assertNotIn("hasTemplates", ids(FULL))
        self.assertIn("hasScript", ids({**FULL, "steps": "Validar el formato"}))
        self.assertIn("knowledgeDesc", ids({**FULL, "hasKnowledge": "yes", "materials": "guía interna"}))

    def test_effective_discards_hidden(self):
        a = {**FULL, "hasKnowledge": "yes", "knowledgeDesc": "x"}
        eff = effective(a)
        self.assertNotIn("hasKnowledge", eff)
        self.assertEqual(recommend(eff)["files"], [{"path": "SKILL.md", "required": True, "origin": "respuestas", "reason": "Obligatorio: contiene el nombre, la descripción que activa la skill y los pasos."}])


class TestResolve(unittest.TestCase):
    def test_tidy(self):
        self.assertEqual(tidy("  hola   mundo  \n\n\n\nadios  "), "hola mundo \n\nadios")

    def test_summary_text(self):
        p = {"answers": {"description": "  Ordenar   proyectos\n\n\nde cualquier tipo para el equipo coordinador.  "}, "summary": None}
        self.assertEqual(summary_text(p), "Ordenar proyectos\n\nde cualquier tipo para el equipo coordinador.")
        p2 = {"answers": {"description": "x"}, "summary": {"text": "Texto mío", "edited": True}}
        self.assertEqual(summary_text(p2), "Texto mío")

    def test_resolve(self):
        p = {"answers": FULL, "summary": None}
        r = resolve(p)
        self.assertEqual(r["purpose"], FULL["purpose"])


class TestCoherence(unittest.TestCase):
    def test_desc_copies_activate(self):
        act = "Ayúdame a ordenar el proyecto web"
        c = check_coherence({"purpose": f"Quiero una skill. {act}", "activate": act})
        self.assertTrue(any(i["id"] == "desc-copies-activate" for i in c["info"]))

    def test_steps_duplicate_purpose(self):
        c = check_coherence({"purpose": "Quiero una skill que ayude a organizar proyectos personales.", "steps": "Quiero una skill que ayude a organizar proyectos personales."})
        self.assertTrue(any(i["id"] == "steps-duplicate-purpose" for i in c["info"]))

    def test_concrete_steps_not_duplicate(self):
        c = check_coherence({"purpose": "Quiero una skill que ayude a organizar proyectos personales.", "steps": "1. Preguntar el objetivo del proyecto\n2. Listar tareas y responsables\n3. Proponer fechas"})
        self.assertFalse(any(i["id"] == "steps-duplicate-purpose" for i in c["info"]))


class TestExamples(unittest.TestCase):
    def test_default_examples(self):
        a = resolve({"answers": {**FULL, "activate": "el usuario pega un acta o pide resumir acuerdos", "notActivate": "se pide redactar un acta nueva"}})
        d = default_examples(a, "revisar-actas-reunion-extraer")
        self.assertRegex(d["invoke"], r"^Usa la skill «revisar-actas-reunion-extraer» con este contexto: Revisar actas")
        self.assertEqual(d["activate"], "el usuario pega un acta o pide resumir acuerdos")

    def test_current_examples_override(self):
        p = {"answers": {**FULL, "activate": "x", "notActivate": "y"}, "examples": {"activate": "Mi petición"}}
        a = resolve(p)
        c = current_examples(p, a, "n")
        self.assertEqual(c["activate"], "Mi petición")


class TestArchitecture(unittest.TestCase):
    def test_recommend_single_skill(self):
        r = recommend(FULL)
        self.assertEqual([f["path"] for f in r["files"]], ["SKILL.md"])

    def test_recommend_with_resources(self):
        r = recommend({**FULL, "hasScript": "yes", "hasKnowledge": "yes"})
        paths = [f["path"] for f in r["files"]]
        self.assertEqual(paths, ["SKILL.md", "references/consulta.md", "scripts/procesar.py"])
        self.assertTrue(all(len(f["reason"]) > 20 for f in r["files"]))

    def test_recommend_split_advice(self):
        r = recommend({**FULL, "independent": "yes", "independentDesc": "Resumir\nPlanificar"})
        self.assertEqual(r["mode"], "split-advice")

    def test_recommend_single(self):
        r = recommend({**FULL, "independent": "yes", "independentDesc": "Solo una"})
        self.assertEqual(r["mode"], "single")


class TestGaps(unittest.TestCase):
    def test_analyze_gaps_and_conflicts(self):
        r = analyze({"language": "es", "target": "portable", "purpose": "Algo", "steps": "usar subagente"})
        self.assertTrue(any(g["id"] == "activate" for g in r["gaps"]))
        self.assertTrue(any(c["id"] == "target" for c in r["conflicts"]))
        self.assertTrue(analyze(FULL)["ready"])


class TestScope(unittest.TestCase):
    BASE = {
        "language": "es",
        "purpose": "Quiero una skill que ayude a organizar proyectos personales.",
        "activate": "Ayúdame a ordenar mi proyecto",
        "notActivate": "Redactar un documento final",
        "steps": "Preguntar el objetivo del proyecto\nListar tareas y responsables\nProponer un orden y fechas",
        "limits": "En una primera fase solo dar sugerencias, no aplicar cambios.",
        "output": "Informe en Markdown presentado en la conversación. No crear ni modificar archivos.",
    }

    def test_solo_analizar_with_implement_example_conflict(self):
        r = check_scope({**self.BASE, "activate": "Implementa la Skill Organizar proyectos en esta carpeta."})
        self.assertEqual(len(r["critical"]), 1)
        self.assertEqual(r["critical"][0]["id"], "scope-conflict")
        phrases = " ".join(p["phrase"] for p in r["critical"][0]["phrases"])
        self.assertTrue(re.search(r"implementa", phrases, re.IGNORECASE), f"debería citar 'implementa': {phrases}")
        fields = [p["field"] for p in r["critical"][0]["phrases"]]
        self.assertIn("activate", fields)

    def test_correcting_example_removes_conflict(self):
        r = check_scope({**self.BASE, "activate": "Ayúdame a ordenar mi proyecto."})
        self.assertEqual(len(r["critical"]), 0)

    def test_decision_alone_does_not_hide_conflict(self):
        contradictorio = {**self.BASE, "activate": "Implementa la Skill en esta carpeta."}
        r = check_scope(contradictorio)
        self.assertEqual(len(r["critical"]), 1)
        r2 = check_scope(contradictorio, {}, {"scope-conflict": "limits"})
        self.assertEqual(len(r2["critical"]), 1)
        self.assertEqual(r2["critical"][0]["resolution"], "limits")
        corregido = {**self.BASE, "limits": "En una primera fase solo dar sugerencias, no aplicar cambios.", "activate": "Ayúdame a ordenar mi proyecto."}
        r3 = check_scope(corregido, {}, {"scope-conflict": "limits"})
        self.assertEqual(len(r3["critical"]), 0)

    def test_no_contradiction_no_conflict(self):
        s = check_scope(self.BASE)
        self.assertEqual(len(s["critical"]), 0)

    def test_conflict_in_skill_md_sections(self):
        files = {"SKILL.md": "---\nname: mi-skill\ndescription: \"Solo analiza el entorno y entrega un informe.\"\n---\n\n# mi-skill\n\n## Pasos\n\n1. Implementa parches en los servidores de producción.\n\n## Límites y condiciones\n\n- Solo analizar y reportar, sin aplicar cambios.\n"}
        s = check_scope(self.BASE, files)
        self.assertEqual(len(s["critical"]), 1)
        self.assertEqual(s["critical"][0]["id"], "scope-conflict")
        fields = [p["field"] for p in s["critical"][0]["phrases"]]
        self.assertIn("limits", fields)
        self.assertIn("steps", fields)
        sources = [p["source"] for p in s["critical"][0]["phrases"]]
        self.assertIn("SKILL.md", sources)

    def test_editing_losing_section_removes_conflict(self):
        files = {"SKILL.md": "---\nname: mi-skill\ndescription: \"Solo analiza el entorno y entrega un informe.\"\n---\n\n# mi-skill\n\n## Pasos\n\n1. Ayúdame a ordenar el entorno.\n\n## Límites y condiciones\n\n- Solo analizar y reportar, sin aplicar cambios.\n"}
        s = check_scope(self.BASE, files)
        self.assertEqual(len(s["critical"]), 0)

    def test_offensive_content_blocks(self):
        a = {**self.BASE, "securityApproach": "defensiva", "steps": "Robo de credenciales de acceso de los usuarios."}
        s = check_scope(a, {})
        self.assertTrue(any(c["id"] == "security-out-of-scope" for c in s["critical"]))

    def test_negated_malware_not_attack(self):
        a = {**self.BASE, "limits": "No debe sugerir malware ni robo de credenciales bajo ninguna circunstancia."}
        s = check_scope(a, {})
        self.assertFalse(any(c["id"] == "security-out-of-scope" for c in s["critical"]))

    def test_additional_file_with_offensive_blocks(self):
        files = {"SKILL.md": "---\nname: mi-skill\ndescription: \"Análisis defensivo.\"\n---\n\n# mi-skill\n\n## Pasos\n\n1. Revisar los logs de acceso.\n", "scripts/ataque.py": "# Robo de credenciales y exfiltración de datos del objetivo."}
        s = check_scope(self.BASE, files)
        self.assertTrue(any(c["id"] == "security-out-of-scope" for c in s["critical"]))
        self.assertIn("scripts/ataque.py", s["critical"][0]["fields"])

    def test_notActivate_actions_do_not_cause_conflict_alone(self):
        r = check_scope({
            **self.BASE,
            "notActivate": "Cuando el usuario quiera editar, borrar o crear archivos, o modificar algo del proyecto.",
            "limits": "Solo leer y analizar archivos, sin aplicar cambios.",
            "output": "Informe en texto plano, no crear ni modificar archivos.",
        })
        self.assertEqual(len(r["critical"]), 0, f"no debería haber conflicto: {r['critical']}")

    def test_notActivate_with_action_but_no_positive_field_no_conflict(self):
        r = check_scope({
            **self.BASE,
            "notActivate": "Editar archivos cuando el usuario lo pida.",
            "purpose": "Solo analiza el entorno y entrega un informe.",
        })
        self.assertEqual(len(r["critical"]), 0, f"no debería haber conflicto: {r['critical']}")

    def test_real_contradiction_steps_vs_limits_still_blocks(self):
        r = check_scope({
            **self.BASE,
            "steps": "Implementa parches en los servidores de producción.",
            "limits": "Solo analizar y reportar, sin aplicar cambios.",
        })
        self.assertEqual(len(r["critical"]), 1)
        self.assertEqual(r["critical"][0]["id"], "scope-conflict")
        fields = [p["field"] for p in r["critical"][0]["phrases"]]
        self.assertIn("steps", fields)
        self.assertIn("limits", fields)

    def test_offensive_in_notActivate_not_invented_as_attack(self):
        r = check_scope({
            **self.BASE,
            "notActivate": "No debe sugerir malware ni robo de credenciales bajo ninguna circunstancia.",
        })
        self.assertFalse(any(c["id"] == "security-out-of-scope" for c in r["critical"]), f"no debería haber contenido ofensivo: {r['critical']}")

    def test_skill_md_sections_parsing(self):
        md = "---\nname: test\ndescription: \"x\"\n---\n\n# test\n\n## Propósito\n\nTexto de propósito.\n\n## Pasos\n\n1. Paso uno\n2. Paso dos.\n"
        sections = skill_md_sections(md)
        self.assertIn("Propósito", sections)
        self.assertIn("Pasos", sections)
        self.assertIn("Texto de propósito.", sections["Propósito"])
        self.assertIn("1. Paso uno", sections["Pasos"])


class TestGenerate(unittest.TestCase):
    def test_skill_name(self):
        self.assertEqual(skill_name({"skillName": "", "purpose": "Revisar actas de reunión y extraer acuerdos"}), "revisar-actas-reunion-extraer")

    def test_describe(self):
        d = describe({**FULL, "language": "en"})
        self.assertRegex(d, r"Use it when")

    def test_generate_skill_md_valid(self):
        p = {**create_project("x"), "answers": FULL}
        files = build_files(p)
        name = "revisar-actas-reunion-extraer"
        v = validate_skill(name, files)
        self.assertEqual(v["errors"], [])
        fm = parse_frontmatter(files["SKILL.md"])
        self.assertEqual(fm["data"]["name"], name)
        self.assertRegex(fm["data"]["description"], r"Úsala cuando")

    def test_generate_skill_md_pendientes(self):
        empty = generate_skill_md({"language": "es"})
        self.assertTrue(any(s["origin"] == "pendiente" for s in empty["sections"]))
        self.assertTrue(any(s["origin"] == "sugerencia" for s in empty["sections"]))

    def test_resources_excluded_edits(self):
        a = {**FULL, "materials": "guía interna", "hasKnowledge": "yes", "knowledgeDesc": "Glosario"}
        p = {**create_project("x"), "answers": a}
        self.assertRegex(build_files(p)["SKILL.md"], r"\]\(references/consulta\.md\)")
        v = validate_skill("revisar-actas-reunion-extraer", build_files(p))
        self.assertEqual(v["errors"], [])
        ex = build_files({**p, "excluded": ["references/consulta.md"]})
        self.assertNotIn("references/consulta.md", ex)
        self.assertNotRegex(ex["SKILL.md"], r"consulta\.md")
        self.assertEqual(build_files({**p, "edits": {"SKILL.md": "hola"}})["SKILL.md"], "hola")

    def test_generate_aux_script_is_skeleton(self):
        aux = generate_aux("scripts/procesar.py", {**FULL, "language": "es"})
        self.assertIn("raise NotImplementedError", aux)
        self.assertIn("#!/usr/bin/env python3", aux)


class TestProject(unittest.TestCase):
    def test_create_project(self):
        p = create_project("Test")
        self.assertEqual(p["schemaVersion"], SCHEMA_VERSION)
        self.assertEqual(p["name"], "Test")
        self.assertEqual(p["stage"], "intake")
        self.assertIsNotNone(p["id"])

    def test_new_id_unique(self):
        self.assertNotEqual(new_id(), new_id())

    def test_parse_import_valid(self):
        p = {**create_project("Demo"), "answers": {**FULL, "inventada": "x"}}
        ok = parse_import(serialize_export(p))
        self.assertTrue(ok["ok"])
        self.assertNotIn("inventada", ok["project"]["answers"])

    def test_parse_import_rejects_bad(self):
        self.assertFalse(parse_import("no json")["ok"])
        self.assertFalse(parse_import('{"app":"otro"}')["ok"])

    def test_parse_import_v1_migration(self):
        v1 = {"app": "skilllab", "schemaVersion": 1, "project": {"id": "old1", "name": "Viejo", "answers": {"purpose": "Revisar actas de reunión y extraer acuerdos", "language": "es"}}}
        r = parse_import(__import__("json").dumps(v1))
        self.assertTrue(r["ok"])
        self.assertEqual(r["project"]["answers"]["description"], "Revisar actas de reunión y extraer acuerdos")
        self.assertEqual(r["project"]["stage"], "intake")


if __name__ == "__main__":
    unittest.main()
