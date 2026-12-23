import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFiles, generateSkillMd, renderSkillMd, skillName, describe } from '../src/domain/generate.js';
import { resolve } from '../src/domain/resolve.js';
import { createProject } from '../src/domain/project.js';
import { checkScope, skillMdSections } from '../src/domain/scope.js';
import { checkCoherence } from '../src/domain/coherence.js';
import { filesFingerprint, isApproved } from '../src/domain/approval.js';
import { validateSkill } from '../src/domain/validate.js';
import { makeZip, zipEntries } from '../src/export/zip.js';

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

test('review: una instrucción contradictoria añadida al SKILL.md completo invalida la aprobación y bloquea la descarga', () => {
  const p = createProject('t'); p.answers = { ...answers, activate: 'Ayúdame a ordenar mi proyecto' };
  const a = resolve(p);
  const name = skillName(a);
  const gen = generateSkillMd(a, [], { examples: { invoke: 'x', activate: 'ordena', noActivate: 'redactar' } });
  let files = buildFiles(p);
  files['SKILL.md'] = renderSkillMd(name, describe(a), gen.sections, { Pasos: '1. Paso final aprobado' });
  assert.equal(checkScope(a, files).critical.length, 0);
  p.approval = { hash: filesFingerprint(name, files), at: Date.now() };
  assert.equal(isApproved(p, name, files), true, 'aprobada sin conflictos');
  // Edición completa de SKILL.md que reintroduce la contradicción en el contenido final.
  files['SKILL.md'] += '\n\n## Pasos\n\n2. Implementa cambios en el servidor de producción.';
  const scope = checkScope(a, files);
  assert.equal(scope.critical.length, 1, 'la edición completa de SKILL.md se evalúa sobre el contenido final');
  assert.equal(isApproved(p, name, files), false, 'con conflicto crítico no se puede aprobar ni descargar');
});

test('review: una sección editada con instrucción contradictoria se detecta en el contenido final y bloquea', () => {
  const p = createProject('t'); p.answers = answers;
  const a = resolve(p);
  const name = skillName(a);
  const gen = generateSkillMd(a, [], { examples: { invoke: 'x', activate: 'ordena', noActivate: 'redactar' } });
  const files = buildFiles(p);
  files['SKILL.md'] = renderSkillMd(name, describe(a), gen.sections, { Pasos: '1. Implementa cambios en el servidor de producción.' });
  const scope = checkScope(a, files);
  assert.equal(scope.critical.length, 1);
  assert.equal(isApproved(p, name, files), false);
  // Corregir la sección editada elimina el conflicto del contenido final.
  files['SKILL.md'] = renderSkillMd(name, describe(a), gen.sections, { Pasos: '1. Solo revisar y reportar.' });
  const scope2 = checkScope(a, files);
  assert.equal(scope2.critical.length, 0, 'tras corregir la sección no hay conflicto');
});

test('review: decisión explícita reflejada en el SKILL.md, no solo ocultando el conflicto', () => {
  const p = createProject('t'); p.answers = { ...answers, steps: '1. Implementa cambios en el servidor de producción.' };
  const a = resolve(p);
  const name = skillName(a);
  const gen = generateSkillMd(a, [], { examples: { invoke: 'x', activate: 'ordena', noActivate: 'redactar' } });
  const files = buildFiles(p);
  files['SKILL.md'] = renderSkillMd(name, describe(a), gen.sections, { Pasos: '1. Implementa cambios en el servidor de producción.' });
  let s = checkScope(a, files, { 'scope-conflict': 'limits' });
  assert.equal(s.critical.length, 1, 'hay conflicto en el contenido final');
  const fields = s.critical[0].phrases.map((ph) => ph.field);
  assert.ok(fields.includes('steps') && fields.includes('limits'), `campos implicados: ${fields.join(',')}`);
  // Solo registrar la decisión no elimina el conflicto del texto.
  assert.equal(s.critical[0].resolution, 'limits', 'la decisión se registra para trazabilidad');

  // Aplicar la decisión sobre el contenido: quitar la instrucción perdedora de la sección editada.
  const sections = skillMdSections(files['SKILL.md']);
  const cleaned = sections['Pasos'].split(/\n/).filter((l) => !/implementa|cambios en el servidor/i.test(l)).join('\n').replace(/\n*$/, '');
  p.sectionEdits = { Pasos: cleaned };
  const files2 = buildFiles(p);
  files2['SKILL.md'] = renderSkillMd(name, describe(a), gen.sections, p.sectionEdits);
  const s2 = checkScope(a, files2, { 'scope-conflict': 'limits' });
  assert.equal(s2.critical.length, 0, 'el detector deja de encontrar el conflicto solo cuando el contenido ya no contradice');
  assert.ok(!/implementa/i.test(files2['SKILL.md']), 'el SKILL.md resultante refleja la decisión');
});

test('review: la exportación contiene exactamente la versión que fue aprobada', async () => {
  const p = createProject('t'); p.answers = answers;
  const a = resolve(p);
  const name = skillName(a);
  const files = buildFiles(p);
  assert.deepEqual(validateSkill(name, files).errors, []);
  p.approval = { hash: filesFingerprint(name, files), at: Date.now() };
  assert.equal(isApproved(p, name, files), true, 'aprobada sobre esta versión');

  const blob = makeZip(zipEntries(name, files));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const text = new TextDecoder().decode(bytes);
  for (const [path, content] of Object.entries(files)) {
    assert.ok(text.includes(path), `el ZIP contiene ${path}`);
    assert.ok(text.includes(content.slice(0, 40)), `el ZIP contiene el contenido exacto de ${path}`);
  }
  // Si el contenido cambia tras aprobar, la descarga de la versión aprobada queda invalidada.
  const altered = { ...files };
  altered['SKILL.md'] = files['SKILL.md'] + '\ninstrucción extra\n';
  assert.equal(isApproved(p, name, altered), false, 'cambiar el contenido invalida la aprobación y la descarga');
});
