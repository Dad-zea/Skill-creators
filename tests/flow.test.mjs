import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDescription, hasAudienceCue } from '../src/domain/intake.js';
import { visibleQuestions } from '../src/domain/questions.js';
import { analyze } from '../src/domain/gaps.js';
import { summaryInfo } from '../src/domain/summary.js';
import { resolve, summaryText } from '../src/domain/resolve.js';
import { buildFiles, skillName } from '../src/domain/generate.js';
import { defaultExamples, currentExamples } from '../src/domain/examples.js';
import { isApproved, filesFingerprint, hash, isSummaryAccepted } from '../src/domain/approval.js';
import { createProject, parseImport, serializeExport } from '../src/domain/project.js';
import { validateSkill } from '../src/domain/validate.js';
import { createStore } from '../src/storage/store.js';

const proj = (answers, extra = {}) => ({ ...createProject('t'), answers: { language: 'es', ...answers }, ...extra });
const ids = (a) => visibleQuestions(a).map((q) => q.id);

test('descripción: bloquea si es corta, conserva el texto y da avisos no bloqueantes', () => {
  const short = checkDescription('algo corto');
  assert.equal(short.ok, false); assert.match(short.missing[0], /mínimo 8 palabras/);
  const ok = checkDescription('Una skill que ordena los pendientes de cualquier proyecto para el equipo coordinador.');
  assert.equal(ok.ok, true);
  assert.ok(checkDescription('Una skill para organizar proyectos con calma y orden total').hints.some((h) => /a quién/.test(h)));
  assert.equal(hasAudienceCue('lo usará el equipo'), true);
});

test('la pregunta de usuario solo aparece si la descripción no menciona a quién va dirigida', () => {
  assert.ok(ids({ description: 'Ordenar proyectos con calma y orden total en cualquier lugar' }).includes('user'));
  assert.ok(!ids({ description: 'Ordenar proyectos para el equipo coordinador cada semana siempre' }).includes('user'));
});

test('tres tipos de entrada producen preguntas y archivos distintos', () => {
  const web = { description: 'App web para que los clientes agenden citas en línea con el equipo.', projectType: 'software', steps: 'Revisar el repositorio\nProponer tareas', output: 'Lista de tareas con plantilla', materials: 'guía de estilo del repositorio' };
  const com = { description: 'Ordenar una iniciativa de huertas comunitarias con las personas voluntarias del barrio.', projectType: 'community', steps: 'Listar tareas\nAsignar voluntarios', output: 'Calendario simple' };
  const lab = { description: 'Registrar prácticas de un laboratorio técnico para los investigadores del grupo.', projectType: 'lab', steps: 'Verificar el protocolo y calcular las diluciones\nRegistrar resultados', output: 'Bitácora' };
  assert.deepEqual(ids(web).filter((i) => /^d[A-Z]/.test(i)), ['dSoftware']);
  assert.deepEqual(ids(com).filter((i) => /^d[A-Z]/.test(i)), ['dCommunity']);
  assert.deepEqual(ids(lab).filter((i) => /^d[A-Z]/.test(i)), ['dLab']);
  assert.ok(ids(web).includes('hasKnowledge') && ids(web).includes('hasTemplates') && !ids(web).includes('hasScript'));
  assert.ok(ids(lab).includes('hasScript') && !ids(lab).includes('hasKnowledge'));
  assert.ok(!ids(com).some((i) => ['hasKnowledge', 'hasTemplates', 'hasScript'].includes(i)));
  const files = buildFiles(proj({ ...web, hasKnowledge: 'yes', hasTemplates: 'yes', dSoftware: 'Rama principal y entornos de prueba' }));
  assert.deepEqual(Object.keys(files).sort(), ['SKILL.md', 'assets/plantilla.md', 'references/consulta.md']);
  assert.match(files['SKILL.md'], /## Contexto del tipo de trabajo\n\nRama principal/);
  assert.deepEqual(Object.keys(buildFiles(proj(com))), ['SKILL.md']);
});

test('pendientes: no cuentan como vacíos y generan TODO', () => {
  const p = proj({ description: 'Ordenar una iniciativa de huertas comunitarias con las personas voluntarias.', steps: 'a\nb' }, { pending: { activate: true } });
  const r = analyze(resolve(p), p.pending);
  assert.ok(!r.gaps.some((g) => g.id === 'activate') && r.pendientes.length === 1);
  assert.match(buildFiles(p)['SKILL.md'], /TODO \(PENDIENTE\): Cuándo usarla/);
});

test('resumen: plantilla por defecto, editado manda, aceptación se invalida al cambiar', () => {
  const p = proj({ description: '  Ordenar   proyectos\n\n\n\nde cualquier tipo para el equipo coordinador.  ' });
  assert.equal(summaryText(p), 'Ordenar proyectos\n\nde cualquier tipo para el equipo coordinador.');
  const info = summaryInfo(p);
  assert.ok(info.missing.length >= 5 && info.fields[0][1].length > 0);
  p.summary = { text: 'Texto mío', edited: true, acceptedHash: hash('Texto mío') };
  assert.equal(resolve(p).purpose, 'Texto mío');
  assert.equal(isSummaryAccepted(p, 'Texto mío'), true);
  assert.equal(isSummaryAccepted(p, 'Otro texto'), false);
});

test('ejemplos: plantilla editable, sin reglas de prueba; se incluyen solo si se pide', () => {
  const a = resolve(proj({ description: 'Ordenar proyectos de cualquier tipo para el equipo.', activate: '- el usuario pide ordenar su proyecto\n- otro', notActivate: 'piden redactar un contrato' }));
  const d = defaultExamples(a, 'ordenar-proyectos');
  assert.match(d.invoke, /^Usa la skill «ordenar-proyectos» con este contexto: Ordenar proyectos/);
  assert.equal(d.activate, 'el usuario pide ordenar su proyecto');
  const p = proj({ description: 'Ordenar proyectos de cualquier tipo para el equipo coordinador.', activate: 'x', notActivate: 'y' }, { examples: { activate: 'Mi petición' } });
  assert.equal(currentExamples(p, resolve(p), 'n').activate, 'Mi petición');
  assert.ok(!/Ejemplos de uso/.test(buildFiles(p)['SKILL.md']));
  assert.match(buildFiles({ ...p, includeExamples: true })['SKILL.md'], /## Ejemplos de uso[\s\S]*Mi petición/);
});

test('aprobación: se invalida si cambia cualquier archivo', () => {
  const p = proj({ description: 'Ordenar proyectos de cualquier tipo para el equipo coordinador.', activate: 'a', notActivate: 'b', steps: 'c', limits: 'd', output: 'e' });
  const name = skillName(resolve(p)), files = buildFiles(p);
  assert.deepEqual(validateSkill(name, files).errors, []);
  p.approval = { hash: filesFingerprint(name, files), at: 1 };
  assert.equal(isApproved(p, name, files), true);
  const edited = buildFiles({ ...p, edits: { 'SKILL.md': files['SKILL.md'] + '\nextra' } });
  assert.equal(isApproved(p, name, edited), false);
});

test('migración v1→v2 conserva el propósito como descripción', () => {
  const v1 = { app: 'skilllab', schemaVersion: 1, project: { id: 'old1', name: 'Viejo', answers: { purpose: 'Revisar actas de reunión y extraer acuerdos', language: 'es' } } };
  const r = parseImport(JSON.stringify(v1));
  assert.equal(r.ok, true); assert.equal(r.project.answers.description, 'Revisar actas de reunión y extraer acuerdos');
  assert.equal(r.project.stage, 'intake');
  const st = new Map(); const store = createStore({ getItem: (k) => st.get(k) ?? null, setItem: (k, v) => st.set(k, v), removeItem: (k) => st.delete(k) });
  st.set('skilllab:v1:p:old1', JSON.stringify({ id: 'old1', name: 'Viejo', schemaVersion: 1, answers: { purpose: 'Algo suficientemente largo para migrar' }, updatedAt: 5 }));
  assert.equal(store.load('old1').project.answers.description, 'Algo suficientemente largo para migrar');
});

test('importación v2 conserva resumen, pendientes, aprobación y rechaza basura', () => {
  const p = proj({ description: 'x'.repeat(50) }, { summary: { text: 'r', edited: true, acceptedHash: 'abc' }, pending: { activate: true, inventada: true }, approval: { hash: 'zz', at: 3 }, seen: { proposal: true }, stage: 'review', includeExamples: true, examples: { invoke: 'i', otro: 'x' } });
  const r = parseImport(serializeExport(p));
  assert.equal(r.ok, true);
  assert.deepEqual(r.project.pending, { activate: true });
  assert.equal(r.project.approval.hash, 'zz'); assert.equal(r.project.stage, 'review');
  assert.deepEqual(r.project.examples, { invoke: 'i' });
});
