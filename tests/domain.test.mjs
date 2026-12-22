import test from 'node:test';
import assert from 'node:assert/strict';
import { slugify, deriveName } from '../src/domain/text.js';
import { visibleQuestions } from '../src/domain/questions.js';
import { analyze } from '../src/domain/gaps.js';
import { recommend } from '../src/domain/architecture.js';
import { buildFiles, generateSkillMd, describe } from '../src/domain/generate.js';
import { validateSkill, checkPath, parseFrontmatter } from '../src/domain/validate.js';
import { createProject, parseImport, serializeExport } from '../src/domain/project.js';

const full = {
  language: 'es', target: 'portable', purpose: 'Revisar actas de reunión y extraer acuerdos con responsables.',
  user: 'Coordinadora de proyectos.', activate: 'el usuario pega un acta o pide resumir acuerdos', notActivate: 'se pide redactar un acta nueva',
  steps: '1. Leer el acta\n2. Extraer acuerdos\n3. Asignar responsables', limits: 'No inventar fechas', output: 'Tabla con acuerdo, responsable y fecha',
};

test('slugify y deriveName', () => {
  assert.equal(slugify('Revisión de Actas!'), 'revision-de-actas');
  assert.equal(deriveName('', 'Revisar actas de reunión y extraer acuerdos'), 'revisar-actas-reunion-extraer');
  assert.equal(deriveName('', ''), 'mi-skill');
});

test('preguntas de recursos son adaptativas', () => {
  const ids = (a) => visibleQuestions(a).map((q) => q.id);
  assert.ok(!ids(full).includes('hasKnowledge') && !ids(full).includes('hasScript') && !ids(full).includes('hasTemplates'));
  assert.ok(ids({ ...full, steps: 'Validar el formato' }).includes('hasScript'));
  assert.ok(ids({ ...full, hasKnowledge: 'yes', materials: 'guía interna' }).includes('knowledgeDesc'));
});

test('analyze señala vacíos y contradicciones sin inventar', () => {
  const r = analyze({ language: 'es', target: 'portable', purpose: 'Algo', steps: 'usar subagente' });
  assert.ok(r.gaps.some((g) => g.id === 'activate'));
  assert.ok(r.conflicts.some((c) => c.id === 'target'));
  assert.equal(analyze(full).ready, true);
});

test('arquitectura: solo SKILL.md sin justificación; recursos con razón', () => {
  assert.deepEqual(recommend(full).files.map((f) => f.path), ['SKILL.md']);
  const r = recommend({ ...full, hasScript: 'yes', hasKnowledge: 'yes' });
  assert.deepEqual(r.files.map((f) => f.path), ['SKILL.md', 'references/consulta.md', 'scripts/procesar.py']);
  assert.ok(r.files.every((f) => f.reason.length > 20));
  assert.equal(recommend({ ...full, independent: 'yes', independentDesc: 'Resumir\nPlanificar' }).mode, 'split-advice');
  assert.equal(recommend({ ...full, independent: 'yes', independentDesc: 'Solo una' }).mode, 'single');
});

test('SKILL.md generado es válido y marca pendientes', () => {
  const p = { ...createProject('x'), answers: full };
  const files = buildFiles(p);
  const name = 'revisar-actas-reunion-extraer';
  const v = validateSkill(name, files);
  assert.deepEqual(v.errors, []);
  const fm = parseFrontmatter(files['SKILL.md']);
  assert.equal(fm.data.name, name);
  assert.match(fm.data.description, /Úsala cuando/);
  const empty = generateSkillMd({ language: 'en' });
  assert.ok(empty.sections.some((s) => s.origin === 'pendiente'));
  assert.ok(empty.sections.some((s) => s.origin === 'sugerencia'));
  assert.match(describe({ ...full, language: 'en' }), /Use it when/);
});

test('recursos aceptados se enlazan; excluidos desaparecen; ediciones mandan', () => {
  const a = { ...full, materials: 'guía interna', hasKnowledge: 'yes', knowledgeDesc: 'Glosario' };
  const p = { ...createProject('x'), answers: a };
  assert.match(buildFiles(p)['SKILL.md'], /\]\(references\/consulta\.md\)/);
  assert.deepEqual(validateSkill('revisar-actas-reunion-extraer', buildFiles(p)).errors, []);
  const ex = buildFiles({ ...p, excluded: ['references/consulta.md'] });
  assert.ok(!('references/consulta.md' in ex) && !/consulta\.md/.test(ex['SKILL.md']));
  assert.equal(buildFiles({ ...p, edits: { 'SKILL.md': 'hola' } })['SKILL.md'], 'hola');
});

test('checkPath bloquea rutas peligrosas', () => {
  for (const bad of ['/etc/passwd', '../x', 'a/../b', 'C:/x', 'a\\b', '.env', 'a//b', 'assets/%2e%2e/x', 'scripts/run.exe', 'con.txt', 'a/.git/x', '~/x', ''])
    assert.ok(checkPath(bad), `debería bloquear ${bad}`);
  for (const ok of ['SKILL.md', 'references/guia.md', 'scripts/procesar.py']) assert.equal(checkPath(ok), null);
});

test('validateSkill detecta errores', () => {
  const md = (extra = '', fm = 'name: mi-skill\ndescription: "Hace algo útil para revisar documentos de texto largos."') => `---\n${fm}\n---\n\n# x\n${extra}`;
  assert.equal(validateSkill('Mi Skill', { 'SKILL.md': md() }).errors.length > 0, true);
  assert.ok(validateSkill('mi-skill', {}).errors.some((e) => /Falta SKILL.md/.test(e.msg)));
  assert.ok(validateSkill('otra', { 'SKILL.md': md() }).errors.some((e) => /no coincide/.test(e.msg)));
  assert.ok(validateSkill('mi-skill', { 'SKILL.md': md('[x](references/no.md)') }).errors.some((e) => /no existe/.test(e.msg)));
  assert.ok(validateSkill('mi-skill', { 'SKILL.md': md('[x](../secreto.md)') }).errors.some((e) => /inseguro/.test(e.msg)));
  assert.ok(validateSkill('mi-skill', { 'SKILL.md': md('', 'name: mi-skill') }).errors.some((e) => /description/.test(e.msg)));
  assert.ok(validateSkill('mi-skill', { 'SKILL.md': md(), '../x.md': 'a' }).errors.length > 0);
  assert.deepEqual(validateSkill('mi-skill', { 'SKILL.md': md() }).errors, []);
});

test('importación valida y sanea', () => {
  const p = { ...createProject('Demo'), answers: { ...full, inventada: 'x' } };
  const ok = parseImport(serializeExport(p));
  assert.equal(ok.ok, true);
  assert.equal(ok.project.answers.inventada, undefined);
  assert.equal(parseImport('no json').ok, false);
  assert.equal(parseImport('{"app":"otro"}').ok, false);
  const fut = JSON.parse(serializeExport(p)); fut.schemaVersion = 99;
  assert.equal(parseImport(JSON.stringify(fut)).ok, false);
  const bad = JSON.parse(serializeExport(p)); bad.project.edits = { '../x': 'a' };
  assert.equal(parseImport(JSON.stringify(bad)).ok, false);
});

import { effective } from '../src/domain/questions.js';
test('effective descarta respuestas de preguntas ocultas', () => {
  const a = { ...full, hasKnowledge: 'yes', knowledgeDesc: 'x' };
  assert.equal(effective(a).hasKnowledge, undefined);
  assert.deepEqual(recommend(effective(a)).files.map((f) => f.path), ['SKILL.md']);
  assert.ok(!('references/consulta.md' in buildFiles({ ...createProject('x'), answers: a })));
});
