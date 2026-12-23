import test from 'node:test';
import assert from 'node:assert/strict';
import { PROJECT_TYPES, typeLabel } from '../src/domain/intake.js';
import { visibleQuestions, questionById, SECURITY_APPROACHES } from '../src/domain/questions.js';
import { analyze } from '../src/domain/gaps.js';
import { checkScope } from '../src/domain/scope.js';
import { buildFiles } from '../src/domain/generate.js';
import { createProject } from '../src/domain/project.js';

const ids = (a) => visibleQuestions(a).map((q) => q.id);

test('ciberseguridad es una categoría de tipo de trabajo', () => {
  assert.ok(PROJECT_TYPES.some((t) => t.value === 'ciberseguridad'), 'falta la categoría Ciberseguridad');
  assert.equal(typeLabel('ciberseguridad'), 'Ciberseguridad');
});

test('la pregunta de enfoque solo aparece para ciberseguridad', () => {
  assert.ok(ids({ projectType: 'ciberseguridad' }).includes('securityApproach'));
  assert.ok(!ids({ projectType: 'software' }).includes('securityApproach'));
  assert.ok(!ids({ projectType: 'lab' }).includes('securityApproach'));
});

test('los enfoques definidos son defensiva, ofensiva autorizada y ambas', () => {
  const values = SECURITY_APPROACHES.map((o) => o.value);
  assert.deepEqual(values, ['defensiva', 'ofensiva', 'ambas']);
  assert.ok(SECURITY_APPROACHES.some((o) => o.value === 'ofensiva' && /autorización/.test(o.help)));
});

test('enfoque defensivo muestra sus preguntas y oculta las ofensivas', () => {
  const a = { projectType: 'ciberseguridad', securityApproach: 'defensiva' };
  assert.ok(ids(a).includes('secSystem') && ids(a).includes('secGoal') && ids(a).includes('secEvidence') && ids(a).includes('secAccess') && ids(a).includes('secReport'));
  assert.ok(!ids(a).includes('secAuthSystem') && !ids(a).includes('secAuthorization') && !ids(a).includes('secInScope') && !ids(a).includes('secOutOfScope') && !ids(a).includes('secRules'));
});

test('enfoque ofensivo autorizado muestra sus preguntas y oculta las defensivas', () => {
  const a = { projectType: 'ciberseguridad', securityApproach: 'ofensiva' };
  assert.ok(ids(a).includes('secAuthSystem') && ids(a).includes('secAuthorization') && ids(a).includes('secInScope') && ids(a).includes('secOutOfScope') && ids(a).includes('secReport'));
  assert.ok(!ids(a).includes('secSystem') && !ids(a).includes('secGoal') && !ids(a).includes('secEvidence') && !ids(a).includes('secAccess'));
});

test('ambos enfoques muestra los dos grupos por separado, sin combinar alcances', () => {
  const a = { projectType: 'ciberseguridad', securityApproach: 'ambas' };
  const show = ids(a);
  assert.ok(show.includes('secSystem') && show.includes('secGoal'), 'defensiva presente');
  assert.ok(show.includes('secAuthSystem') && show.includes('secAuthorization'), 'ofensiva presente');
  assert.ok(show.includes('secReport'));
  assert.ok(!show.some((id) => id === 'secReport' && show.filter((i) => i === 'secReport').length > 1), 'no se duplica la pregunta de informe');
});

test('no se inventa autorización para el enfoque ofensivo', () => {
  const a = { language: 'es', projectType: 'ciberseguridad', securityApproach: 'ofensiva',
    description: 'Pruebas de intrusión.', activate: 'Escanea el objetivo.', notActivate: 'Sistemas ajenos.',
    steps: '1. Escanear puertos del objetivo\n2. Robo de credenciales de acceso', limits: '', output: 'Informe' };
  const r = analyze(a);
  assert.ok(r.gaps.some((g) => /autorización/i.test(g.msg)) || r.pendientes.length > 0, `esperaba pendiente de autorización: ${JSON.stringify(r)}`);
  // El detector no asume autorización por elegir la categoría; contenido ofensivo sin autorización queda como conflicto.
  const s = checkScope(a, {});
  assert.ok(s.critical.some((c) => c.id === 'security-out-of-scope'), `esperaba bloqueo por contenido ofensivo: ${JSON.stringify(s.critical)}`);
});

test('la skill generada no concede autorización y declara lo faltante como pendiente', () => {
  const a = { language: 'es', projectType: 'ciberseguridad', securityApproach: 'ofensiva',
    description: 'Pruebas de intrusión autorizadas.', activate: 'Escanea el laboratorio.', notActivate: 'Sistemas ajenos.',
    steps: '1. Escanear puertos del laboratorio', limits: 'Solo el laboratorio autorizado', output: 'Informe',
    secAuthSystem: 'Laboratorio interno', secInScope: 'servidor de pruebas', secOutOfScope: 'red corporativa', secRules: 'solo horario laboral',
    secReport: 'PDF' };
  // sin secAuthorization: pendiente declarado, nunca autorizado por inferencia
  const p = { ...createProject('sec'), answers: a };
  const md = buildFiles(p)['SKILL.md'];
  assert.ok(/Pendiente: autorización y alcance definido/.test(md), 'debe declarar la autorización faltante como pendiente');
  assert.ok(!/autorización concedida|autorizado por defecto|se asume autorización/i.test(md), 'no debe inventar autorización');
  assert.ok(/Solo sistemas propios, laboratorios o entornos con autorización explícita/.test(md));
});

test('enfoque defensivo con datos completos no genera bloqueos de seguridad', () => {
  const a = { language: 'es', projectType: 'ciberseguridad', securityApproach: 'defensiva',
    description: 'Análisis de evidencias del entorno interno.', activate: 'Revisa los logs.', notActivate: 'Atacar terceros.',
    steps: '1. Recolectar evidencias\n2. Elaborar informe', limits: 'Solo analizar, sin modificar', output: 'Informe',
    secSystem: 'red interna', secGoal: 'detección de vulnerabilidades', secEvidence: 'logs de firewall',
    secAccess: 'solo equipo de seguridad', secReport: 'PDF' };
  const s = checkScope(a, {});
  assert.ok(!s.critical.some((c) => c.id === 'security-out-of-scope'), `no debería bloquear: ${JSON.stringify(s.critical)}`);
  const p = { ...createProject('sec'), answers: a };
  assert.deepEqual(Object.keys(buildFiles(p)), ['SKILL.md']);
});
