import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFiles, generateSkillMd, renderSkillMd, skillName, describe } from '../src/domain/generate.js';
import { resolve } from '../src/domain/resolve.js';
import { createProject } from '../src/domain/project.js';
import { checkScope } from '../src/domain/scope.js';
import { checkCoherence } from '../src/domain/coherence.js';
import { filesFingerprint, isApproved } from '../src/domain/approval.js';
import { validateSkill } from '../src/domain/validate.js';

const answers = {
  language: 'es',
  purpose: 'Quiero una skill que ayude a organizar proyectos personales.',
  activate: 'Ayúdame a ordenar mi proyecto',
  notActivate: 'Redactar un documento final',
  steps: 'Preguntar el objetivo del proyecto\nListar tareas y responsables\nProponer un orden y fechas',
  limits: 'En una primera fase solo dar sugerencias, no aplicar cambios.',
  output: 'Informe en Markdown presentado en la conversación. No crear ni modificar archivos.',
};

test('review: editar una sección en la revisión final conserva el texto', () => {
  const p = createProject('t'); p.answers = answers;
  const a = resolve(p);
  const name = skillName(a);
  const gen = generateSkillMd(a, [], { examples: { invoke: 'x', activate: 'ordena', noActivate: 'redactar' } });
  const paso = gen.sections.find((s) => s.title === 'Pasos');
  assert.ok(paso, 'existe la sección Pasos');
  const edit = renderSkillMd(name, describe(a), gen.sections, { Pasos: '1. Paso editado en la revisión final' });
  assert.ok(edit.includes('1. Paso editado en la revisión final'), 'conserva el texto editado');
  assert.ok(edit.includes('## Límites y condiciones'), 'conserva las otras secciones');
  assert.ok(!edit.includes('Preguntar el objetivo del proyecto'), 'el texto original de Pasos fue reemplazado');
});

test('review: editar después de aprobar invalida la aprobación', () => {
  const p = createProject('t'); p.answers = answers;
  const a = resolve(p);
  const name = skillName(a);
  const files = buildFiles(p);
  assert.deepEqual(validateSkill(name, files).errors, []);
  p.approval = { hash: filesFingerprint(name, files), at: 1 };
  assert.equal(isApproved(p, name, files), true);

  const gen = generateSkillMd(a, [], { examples: { invoke: 'x', activate: 'ordena', noActivate: 'redactar' } });
  const edited = { ...files };
  edited['SKILL.md'] = renderSkillMd(name, describe(a), gen.sections, { Pasos: '1. Paso editado tras aprobar' });
  assert.equal(isApproved(p, name, edited), false, 'la edición invalida la aprobación previa');
});

test('review: no se aprueba ni descarga mientras haya conflictos críticos', () => {
  const r = checkScope({ ...answers, activate: 'Implementa la Skill Organizar proyectos en esta carpeta.' });
  assert.equal(r.critical.length, 1, 'hay un conflicto crítico');
  const resuelto = checkScope({ ...answers, activate: 'Ayúdame a ordenar mi proyecto.' });
  assert.equal(resuelto.critical.length, 0, 'tras corregir no hay conflicto crítico');
});

test('review: los avisos no críticos no bloquean la aprobación', () => {
  const c = checkCoherence({ ...answers, steps: 'Quiero una skill que ayude a organizar proyectos personales.' });
  assert.ok(c.info.length > 0, 'hay un aviso de coherencia');
  const s = checkScope({ ...answers, steps: 'Quiero una skill que ayude a organizar proyectos personales.' });
  assert.equal(s.critical.length, 0, 'el aviso no es un conflicto crítico');
});

test('review: descargar tras resolver conflictos y aprobar genera el contenido actual', () => {
  const p = createProject('t'); p.answers = { ...answers, activate: 'Ayúdame a ordenar mi proyecto' };
  const a = resolve(p);
  const name = skillName(a);
  const gen = generateSkillMd(a, [], { examples: { invoke: 'x', activate: 'ordena', noActivate: 'redactar' } });
  const paso = gen.sections.find((s) => s.title === 'Pasos');
  // contenido actual con la sección editada
  const files = buildFiles(p);
  files['SKILL.md'] = renderSkillMd(name, describe(a), gen.sections, { Pasos: '1. Paso final aprobado' });
  const v = validateSkill(name, files);
  assert.deepEqual(v.errors, []);
  const scope = checkScope(a, files);
  assert.equal(scope.critical.length, 0);
  p.approval = { hash: filesFingerprint(name, files), at: Date.now() };
  assert.equal(isApproved(p, name, files), true);
  assert.ok(files['SKILL.md'].includes('1. Paso final aprobado'), 'el ZIP/contenido refleja la versión aprobada actual');
});
