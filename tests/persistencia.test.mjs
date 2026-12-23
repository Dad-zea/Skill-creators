import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/storage/store.js';
import { createProject, parseImport, serializeExport, SCHEMA_VERSION } from '../src/domain/project.js';

const fake = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };

test('store: sección editada y decisión de alcance persisten al guardar, cargar y recargar', () => {
  const s = createStore(fake());
  const p = createProject('Persist');
  p.answers.description = 'Una skill suficientemente larga para pasar la descripción de la etapa uno y poder avanzar.';
  p.sectionEdits = { Pasos: '1. Paso editado en la revisión final', Límites: 'Solo analizar.' };
  p.scopeDecisions = { 'scope-conflict': 'limits' };
  const saved = s.save(p);
  assert.equal(saved.ok, true);
  const loaded = s.load(p.id);
  assert.equal(loaded.ok, true);
  assert.deepEqual(loaded.project.sectionEdits, { Pasos: '1. Paso editado en la revisión final', Límites: 'Solo analizar.' });
  assert.deepEqual(loaded.project.scopeDecisions, { 'scope-conflict': 'limits' });
});

test('importación preserva ediciones de sección y decisiones de alcance', () => {
  const p = createProject('Imp');
  p.sectionEdits = { Pasos: '1. Paso editado' };
  p.scopeDecisions = { 'scope-conflict': 'limits' };
  const exported = serializeExport(p);
  const r = parseImport(exported);
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(r.project.sectionEdits, { Pasos: '1. Paso editado' });
  assert.deepEqual(r.project.scopeDecisions, { 'scope-conflict': 'limits' });
  assert.equal(r.project.schemaVersion, SCHEMA_VERSION);
});

test('exportación contiene exactamente las ediciones y decisiones vigentes', () => {
  const p = createProject('Exp');
  p.sectionEdits = { Pasos: '1. Paso final' };
  p.scopeDecisions = { 'scope-conflict': 'limits' };
  const raw = serializeExport(p);
  const parsed = JSON.parse(raw);
  assert.equal(parsed.project.sectionEdits.Pasos, '1. Paso final');
  assert.equal(parsed.project.scopeDecisions['scope-conflict'], 'limits');
});

test('importación rechaza ediciones de sección inválidas (tipos y tamaños)', () => {
  const base = JSON.parse(serializeExport(createProject('X')));
  const bad = JSON.parse(JSON.stringify(base));
  bad.project.sectionEdits = { ['x'.repeat(201)]: 'valor' };
  assert.equal(parseImport(JSON.stringify(bad)).ok, false);
  const bad2 = JSON.parse(JSON.stringify(base));
  bad2.project.sectionEdits = { titulo: 123 };
  assert.equal(parseImport(JSON.stringify(bad2)).ok, false);
  const bad3 = JSON.parse(JSON.stringify(base));
  bad3.project.sectionEdits = { titulo: 'x'.repeat(30000) };
  assert.equal(parseImport(JSON.stringify(bad3)).ok, false);
  const noEdits = JSON.parse(JSON.stringify(base));
  delete noEdits.project.sectionEdits;
  assert.equal(parseImport(JSON.stringify(noEdits)).ok, true);
});

test('importación rechaza decisiones de alcance inválidas', () => {
  const base = JSON.parse(serializeExport(createProject('X')));
  const bad = JSON.parse(JSON.stringify(base));
  bad.project.scopeDecisions = { 'scope-conflict': 7 };
  assert.equal(parseImport(JSON.stringify(bad)).ok, false);
  const bad2 = JSON.parse(JSON.stringify(base));
  bad2.project.scopeDecisions = { ['x'.repeat(101)]: 'y' };
  assert.equal(parseImport(JSON.stringify(bad2)).ok, false);
  const ok = JSON.parse(JSON.stringify(base));
  ok.project.scopeDecisions = { 'scope-conflict': 'limits' };
  assert.equal(parseImport(JSON.stringify(ok)).ok, true);
});

test('migración desde esquema sin secciónEdits ni scopeDecisions no los inventa y queda válido', () => {
  const v1 = { app: 'skilllab', schemaVersion: 1, project: { id: 'old1', name: 'Viejo', answers: { description: 'Una descripción suficientemente larga para la migración del esquema uno al dos.' } } };
  const r = parseImport(JSON.stringify(v1));
  assert.equal(r.ok, true);
  assert.deepEqual(r.project.sectionEdits, {});
  assert.deepEqual(r.project.scopeDecisions, {});
});

test('importación no acepta propiedades arbitrarias ni borra datos válidos previos', () => {
  const p = createProject('K');
  p.answers.description = 'Una descripción suficientemente larga para conservar los datos válidos de la importación.';
  p.sectionEdits = { Pasos: '1. Paso válido' };
  p.scopeDecisions = { 'scope-conflict': 'limits' };
  p.custom = { 'notas.txt': 'Nota importante' };
  const exported = JSON.parse(serializeExport(p));
  // Propiedad arbitraria en la raíz del proyecto: se ignora, lo válido se conserva.
  exported.project.campoInventado = { no: 'debe copiarse' };
  exported.project.answers.respuestaInventada = 'basura';
  const r = parseImport(JSON.stringify(exported));
  assert.equal(r.ok, true);
  assert.equal(r.project.campoInventado, undefined);
  assert.equal(r.project.answers.respuestaInventada, undefined);
  assert.deepEqual(r.project.sectionEdits, { Pasos: '1. Paso válido' });
  assert.deepEqual(r.project.scopeDecisions, { 'scope-conflict': 'limits' });
  assert.deepEqual(r.project.custom, { 'notas.txt': 'Nota importante' });
});
