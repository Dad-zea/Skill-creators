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

test('scope: una decisión registrada por sí sola no oculta el conflicto; el contenido debe dejar de contradecirse', () => {
  const contradictorio = { ...base, activate: 'Implementa la Skill en esta carpeta.' };
  const r = checkScope(contradictorio);
  assert.equal(r.critical.length, 1);
  assert.equal(r.critical[0].id, 'scope-conflict');
  // Solo registrar la decisión no elimina el conflicto técnico mientras el texto siga chocando.
  const soloRegistro = checkScope(contradictorio, {}, { 'scope-conflict': 'limits' });
  assert.equal(soloRegistro.critical.length, 1, 'el conflicto sigue presente en el contenido');
  assert.equal(soloRegistro.critical[0].resolution, 'limits', 'la decisión se registra para trazabilidad');
  // Corregir el texto del campo perdedor elimina el conflicto del contenido final.
  const corregido = { ...base, limits: 'En una primera fase solo dar sugerencias, no aplicar cambios.', activate: 'Ayúdame a ordenar mi proyecto.' };
  const sinConflicto = checkScope(corregido, {}, { 'scope-conflict': 'limits' });
  assert.equal(sinConflicto.critical.length, 0, 'sin contradicción en el contenido no hay conflictos');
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

test('scope: el conflicto se detecta en el contenido final de SKILL.md, no solo en las respuestas', () => {
  // Una edición de sección (o de SKILL.md completo) que añada una instrucción contradictoria al contenido final.
  const files = { 'SKILL.md': '---\nname: mi-skill\ndescription: "Solo analiza el entorno y entrega un informe."\n---\n\n# mi-skill\n\n## Pasos\n\n1. Implementa parches en los servidores de producción.\n\n## Límites y condiciones\n\n- Solo analizar y reportar, sin aplicar cambios.\n' };
  const s = checkScope(base, files);
  assert.equal(s.critical.length, 1);
  assert.equal(s.critical[0].id, 'scope-conflict');
  const fields = s.critical[0].phrases.map((p) => p.field);
  assert.ok(fields.includes('limits') && fields.includes('steps'), `campos implicados: ${fields.join(',')}`);
  const sources = s.critical[0].phrases.map((p) => p.source);
  assert.ok(sources.includes('SKILL.md'), 'las frases deben venir del contenido final: ${sources.join(',')}');
});

test('scope: editar la sección perdedora deja de encontrar el conflicto en el contenido final', () => {
  const files = { 'SKILL.md': '---\nname: mi-skill\ndescription: "Solo analiza el entorno y entrega un informe."\n---\n\n# mi-skill\n\n## Pasos\n\n1. Ayúdame a ordenar el entorno.\n\n## Límites y condiciones\n\n- Solo analizar y reportar, sin aplicar cambios.\n' };
  const s = checkScope(base, files);
  assert.equal(s.critical.length, 0);
});

test('scope: contenido ofensivo fuera de alcance bloquea aunque el enfoque sea defensivo', () => {
  const a = { ...base, securityApproach: 'defensiva', steps: 'Robo de credenciales de acceso de los usuarios.' };
  const s = checkScope(a, {});
  assert.ok(s.critical.some((c) => c.id === 'security-out-of-scope'), `esperaba security-out-of-scope: ${JSON.stringify(s.critical)}`);
});

test('scope: mención negada de malware no se inventa como ataque', () => {
  const a = { ...base, limits: 'No debe sugerir malware ni robo de credenciales bajo ninguna circunstancia.' };
  const s = checkScope(a, {});
  assert.ok(!s.critical.some((c) => c.id === 'security-out-of-scope'), `no debería haber contenido ofensivo: ${JSON.stringify(s.critical)}`);
});

test('scope: archivo adicional con instrucción ofensiva también bloquea', () => {
  const files = { 'SKILL.md': '---\nname: mi-skill\ndescription: "Análisis defensivo."\n---\n\n# mi-skill\n\n## Pasos\n\n1. Revisar los logs de acceso.\n', 'scripts/ataque.py': '# Robo de credenciales y exfiltración de datos del objetivo.' };
  const s = checkScope(base, files);
  assert.ok(s.critical.some((c) => c.id === 'security-out-of-scope'), `esperaba security-out-of-scope: ${JSON.stringify(s.critical)}`);
  assert.ok(s.critical.find((c) => c.id === 'security-out-of-scope').fields.includes('scripts/ataque.py'));
});

test('scope: acciones en notActivate (exclusiones) no generan conflicto por sí solas', () => {
  const r = checkScope({
    ...base,
    notActivate: 'Cuando el usuario quiera editar, borrar o crear archivos, o modificar algo del proyecto.',
    limits: 'Solo leer y analizar archivos, sin aplicar cambios.',
    output: 'Informe en texto plano, no crear ni modificar archivos.',
  });
  assert.equal(r.critical.length, 0, `no debería haber conflicto: ${JSON.stringify(r.critical)}`);
});

test('scope: contradicción real en steps vs limits sigue bloqueando', () => {
  const r = checkScope({
    ...base,
    steps: 'Implementa parches en los servidores de producción.',
    limits: 'Solo analizar y reportar, sin aplicar cambios.',
  });
  assert.equal(r.critical.length, 1);
  assert.equal(r.critical[0].id, 'scope-conflict');
  const fields = r.critical[0].phrases.map((p) => p.field);
  assert.ok(fields.includes('steps') && fields.includes('limits'));
});

test('scope: notActivate con acción pero sin campo positivo no genera conflicto', () => {
  const r = checkScope({
    ...base,
    notActivate: 'Editar archivos cuando el usuario lo pida.',
    purpose: 'Solo analiza el entorno y entrega un informe.',
  });
  assert.equal(r.critical.length, 0, `no debería haber conflicto: ${JSON.stringify(r.critical)}`);
});

test('scope: contenido ofensivo en notActivate no se inventa como ataque', () => {
  const r = checkScope({
    ...base,
    notActivate: 'No debe sugerir malware ni robo de credenciales bajo ninguna circunstancia.',
  });
  assert.ok(!r.critical.some((c) => c.id === 'security-out-of-scope'), `no debería haber contenido ofensivo: ${JSON.stringify(r.critical)}`);
});
