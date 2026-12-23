import test from 'node:test';
import assert from 'node:assert/strict';
import { checkScope } from '../src/domain/scope.js';
import { checkCoherence } from '../src/domain/coherence.js';

const base = {
  language: 'es',
  purpose: 'Quiero una skill que ayude a organizar proyectos personales.',
  activate: 'Ayúdame a ordenar mi proyecto',
  notActivate: 'Redactar un documento final',
  steps: 'Preguntar el objetivo del proyecto\nListar tareas y responsables\nProponer un orden y fechas',
  limits: 'En una primera fase solo dar sugerencias, no aplicar cambios.',
  output: 'Informe en Markdown presentado en la conversación. No crear ni modificar archivos.',
};

test('scope: "solo analizar" junto con un ejemplo que pide implementar produce conflicto crítico', () => {
  const r = checkScope({ ...base, activate: 'Implementa la Skill Organizar proyectos en esta carpeta.' });
  assert.equal(r.critical.length, 1);
  assert.equal(r.critical[0].id, 'scope-conflict');
  const phrases = r.critical[0].phrases.map((p) => p.phrase).join(' ');
  assert.ok(/implementa/i.test(phrases), `debería citar la frase de implementar: ${phrases}`);
  const fields = r.critical[0].phrases.map((p) => p.field);
  assert.ok(fields.includes('activate'), `debería citar el campo activate: ${fields.join(',')}`);
  assert.ok(r.critical[0].fields.some((f) => ['limits', 'output', 'activate'].includes(f)));
});

test('scope: corregir el ejemplo elimina el conflicto crítico', () => {
  const r = checkScope({ ...base, activate: 'Ayúdame a ordenar mi proyecto.' });
  assert.equal(r.critical.length, 0);
});

test('scope: resolver por decisión explícita deja de bloquear (el texto sigue listado para trazabilidad)', () => {
  const r = checkScope({ ...base, activate: 'Implementa la Skill en esta carpeta.' });
  assert.equal(r.critical.length, 1);
  const resuelto = checkScope({ ...base, activate: 'Implementa la Skill en esta carpeta.' }, null, { 'scope-conflict': 'limits' });
  assert.equal(resuelto.critical.filter((c) => !c.resolution).length, 0);
  assert.equal(resuelto.critical[0].resolution, 'limits');
});

test('coherence: la descripción no repite innecesariamente el ejemplo de activación', () => {
  const act = 'Ayúdame a ordenar el proyecto web';
  const c = checkCoherence({ ...base, purpose: `Quiero una skill. ${act}`, activate: act });
  assert.ok(c.info.some((i) => i.id === 'desc-copies-activate'), `debería avisar: ${JSON.stringify(c.info)}`);
  const s = checkScope({ ...base, purpose: `Quiero una skill. ${act}`, activate: act });
  assert.equal(s.critical.length, 0, 'no es conflicto crítico por repetir la descripción');
});

test('coherence: los pasos no duplican el propósito', () => {
  const c = checkCoherence({ ...base, steps: 'Quiero una skill que ayude a organizar proyectos personales.' });
  assert.ok(c.info.some((i) => i.id === 'steps-duplicate-purpose'), `debería avisar: ${JSON.stringify(c.info)}`);
});

test('coherence: pasos concretos no se consideran duplicados del propósito', () => {
  const c = checkCoherence({ ...base, steps: '1. Preguntar el objetivo del proyecto\n2. Listar tareas y responsables\n3. Proponer fechas' });
  assert.ok(!c.info.some((i) => i.id === 'steps-duplicate-purpose'), `no debería avisar: ${JSON.stringify(c.info)}`);
});

test('scope: sin contradicción no hay conflictos ni bloqueo', () => {
  const s = checkScope(base);
  assert.equal(s.critical.length, 0);
  const c = checkCoherence(base);
  assert.equal(c.info.length, 0);
});
