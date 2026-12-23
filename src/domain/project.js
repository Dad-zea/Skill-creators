// Modelo de proyecto, versión de esquema, importación validada.
import { QUESTIONS, INTAKE_FIELDS } from './questions.js';
import { checkPath } from './validate.js';

export const SCHEMA_VERSION = 2;
export const STAGES = ['intake', 'summary', 'questions', 'proposal', 'examples', 'review'];
const MAX_ANSWER = 20000, MAX_FILE = 200000, MAX_FILES = 30;
const QUESTION_IDS = new Set([...QUESTIONS.map((q) => q.id), ...INTAKE_FIELDS]);

export function newId() { return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`; }

export function createProject(name = 'Proyecto sin nombre', now = Date.now(), id = newId()) {
  return { schemaVersion: SCHEMA_VERSION, id, name, createdAt: now, updatedAt: now, answers: { language: 'es' }, edits: {}, custom: {}, excluded: [], summary: null, pending: {}, examples: {}, includeExamples: false, approval: null, seen: {}, stage: 'intake' };
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

export function parseImport(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return { ok: false, error: 'El archivo no es JSON válido.' }; }
  if (!isObj(raw) || raw.app !== 'skilllab' || !isObj(raw.project)) return { ok: false, error: 'No parece un borrador de SkillLab (falta "app" o "project").' };
  if (!Number.isInteger(raw.schemaVersion) || raw.schemaVersion < 1) return { ok: false, error: 'Versión de esquema ausente o inválida.' };
  if (raw.schemaVersion > SCHEMA_VERSION) return { ok: false, error: `El borrador usa el esquema ${raw.schemaVersion}, más nuevo que esta app (${SCHEMA_VERSION}).` };
  const p = raw.project;
  if (typeof p.id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(p.id)) return { ok: false, error: 'Identificador de proyecto inválido.' };
  if (typeof p.name !== 'string' || !p.name.trim() || p.name.length > 120) return { ok: false, error: 'Nombre de proyecto inválido.' };
  if (!isObj(p.answers)) return { ok: false, error: 'Faltan las respuestas.' };
  const answers = {};
  for (const [k, v] of Object.entries(p.answers)) {
    if (!QUESTION_IDS.has(k)) continue;
    if (typeof v !== 'string' || v.length > MAX_ANSWER) return { ok: false, error: `Respuesta inválida o demasiado larga: ${k}.` };
    answers[k] = v;
  }
  if (raw.schemaVersion === 1 && typeof p.answers.purpose === 'string' && !answers.description) answers.description = p.answers.purpose.slice(0, MAX_ANSWER);
  const strMap = (m, keys) => { const o = {}; if (isObj(m)) for (const k of keys) if (typeof m[k] === 'string' && m[k].length <= MAX_ANSWER) o[k] = m[k]; return o; };
  const fileMap = (m, label) => {
    const out = {};
    if (m === undefined) return out;
    if (!isObj(m) || Object.keys(m).length > MAX_FILES) throw new Error(`"${label}" inválido.`);
    for (const [path, content] of Object.entries(m)) {
      const e = checkPath(path);
      if (e) throw new Error(`Ruta insegura en ${label}: ${path} (${e})`);
      if (typeof content !== 'string' || content.length > MAX_FILE) throw new Error(`Contenido inválido en ${label}: ${path}`);
      out[path] = content;
    }
    return out;
  };
  // Mapas de texto libre con claves y valores acotados (sección editada / decisión de alcance).
  // No se aceptan propiedades no texto ni tamajos ilimitados.
  const textMap = (m, label, maxKey, maxVal) => {
    const out = {};
    if (m === undefined) return out;
    if (!isObj(m)) throw new Error(`"${label}" inválido.`);
    for (const [k, v] of Object.entries(m)) {
      if (typeof k !== 'string' || !k.trim() || k.length > maxKey) throw new Error(`Clave inválida en ${label}: ${String(k).slice(0, 40)}`);
      if (typeof v !== 'string' || v.length > maxVal) throw new Error(`Valor inválido o demasiado largo en ${label}: ${k}`);
      out[k] = v;
    }
    return out;
  };
  try {
    const excluded = p.excluded === undefined ? [] : p.excluded;
    if (!Array.isArray(excluded) || !excluded.every((x) => typeof x === 'string' && !checkPath(x))) return { ok: false, error: '"excluded" inválido.' };
    const now = Date.now();
    return { ok: true, project: { schemaVersion: SCHEMA_VERSION, id: p.id, name: p.name.trim(), createdAt: Number.isFinite(p.createdAt) ? p.createdAt : now, updatedAt: now, answers, edits: fileMap(p.edits, 'edits'), custom: fileMap(p.custom, 'custom'), excluded,
      summary: isObj(p.summary) && typeof p.summary.text === 'string' && p.summary.text.length <= MAX_ANSWER ? { text: p.summary.text, edited: p.summary.edited === true, acceptedHash: typeof p.summary.acceptedHash === 'string' ? p.summary.acceptedHash.slice(0, 40) : null } : null,
      pending: Object.fromEntries(Object.keys(isObj(p.pending) ? p.pending : {}).filter((k) => QUESTION_IDS.has(k) && p.pending[k] === true).map((k) => [k, true])),
      examples: strMap(p.examples, ['invoke', 'activate', 'noActivate']), includeExamples: p.includeExamples === true,
      approval: isObj(p.approval) && typeof p.approval.hash === 'string' && p.approval.hash.length <= 40 ? { hash: p.approval.hash, at: Number.isFinite(p.approval.at) ? p.approval.at : now } : null,
      sectionEdits: textMap(p.sectionEdits, 'sectionEdits', 200, MAX_ANSWER),
      scopeDecisions: textMap(p.scopeDecisions, 'scopeDecisions', 100, 100),
      seen: Object.fromEntries(['proposal', 'examples'].filter((k) => isObj(p.seen) && p.seen[k] === true).map((k) => [k, true])),
      stage: STAGES.includes(p.stage) ? p.stage : 'intake' } };
  } catch (e) { return { ok: false, error: e.message }; }
}

export const serializeExport = (project, now = new Date()) => JSON.stringify({ app: 'skilllab', schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), project }, null, 2);
