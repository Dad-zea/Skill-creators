import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/storage/store.js';
import { createProject } from '../src/domain/project.js';
import { crc32, makeZip, zipEntries } from '../src/export/zip.js';

const fake = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };

test('store: guardar, listar, cargar, eliminar', () => {
  const s = createStore(fake());
  const p = createProject('A'); p.answers.description = 'hola';
  assert.equal(s.save(p).ok, true);
  assert.equal(s.list().items.length, 1);
  assert.equal(s.load(p.id).project.answers.description, 'hola');
  assert.equal(s.lastId().id, p.id);
  s.remove(p.id);
  assert.equal(s.list().items.length, 0);
  assert.equal(s.load(p.id).ok, false);
});

test('store: datos dañados y almacenamiento que falla no lanzan', () => {
  const st = fake(); const s = createStore(st);
  st.setItem('skilllab:v1:p:x', '{no json');
  assert.equal(s.load('x').ok, false);
  const broken = createStore({ getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() {} });
  assert.equal(broken.save(createProject('B')).ok, false);
});

test('crc32 conocido', () => assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926));

test('store: índice dañado no se interpreta como lista vacía ni se sobrescribe', () => {
  const st = fake(); st.setItem('skilllab:v1:index', '{mal');
  const store = createStore(st);
  assert.equal(store.list().ok, false);
  assert.equal(store.save(createProject('Nuevo')).ok, false);
  assert.equal(st.getItem('skilllab:v1:index'), '{mal');
});

test('store: rechaza IDs inseguros sin acceder a claves arbitrarias', () => {
  const store = createStore(fake());
  assert.equal(store.load('../index').ok, false);
  assert.equal(store.remove('../index').ok, false);
  assert.equal(store.save({ ...createProject('x'), id: '../index' }).ok, false);
});

test('store: restaura las claves anteriores si falla una escritura parcial', () => {
  const base = fake();
  const initial = createStore(base);
  const project = createProject('Antes');
  assert.equal(initial.save(project).ok, true);
  const oldProject = base.getItem(`skilllab:v1:p:${project.id}`);
  const oldIndex = base.getItem('skilllab:v1:index');
  let rejectIndexWrite = false;
  const flakyStorage = {
    getItem: (key) => base.getItem(key),
    removeItem: (key) => base.removeItem(key),
    setItem: (key, value) => {
      if (rejectIndexWrite && key === 'skilllab:v1:index') { rejectIndexWrite = false; throw new Error('blocked'); }
      base.setItem(key, value);
    },
  };
  rejectIndexWrite = true;
  const result = createStore(flakyStorage).save({ ...project, name: 'Después' });
  assert.equal(result.ok, false);
  assert.equal(base.getItem(`skilllab:v1:p:${project.id}`), oldProject);
  assert.equal(base.getItem('skilllab:v1:index'), oldIndex);
});

test('ZIP real: directorio central, CRC y UTF-8 se validan sin unzip externo', async () => {
  const content = '---\nname: mi-skill\n---\nÁrbol ñandú\n';
  const blob = makeZip(zipEntries('mi-skill', { 'SKILL.md': content, 'references/a.md': 'x' }));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = bytes.length - 22;
  assert.equal(view.getUint32(eocd, true), 0x06054b50, 'firma End of Central Directory');
  const count = view.getUint16(eocd + 10, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  assert.equal(count, 2);
  let offset = centralOffset;
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    assert.equal(view.getUint32(offset, true), 0x02014b50, 'firma de entrada central');
    const crc = view.getUint32(offset + 16, true);
    const size = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const data = bytes.subarray(dataOffset, dataOffset + size);
    assert.equal(crc32(data), crc, `CRC de ${name}`);
    entries.set(name, new TextDecoder().decode(data));
    offset += 46 + nameLength + extraLength + commentLength;
  }
  assert.equal(entries.get('mi-skill/SKILL.md'), content);
  assert.equal(entries.get('mi-skill/references/a.md'), 'x');
});
