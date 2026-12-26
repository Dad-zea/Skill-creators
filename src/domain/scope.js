// Reglas deterministas de detección de contradicciones de alcance y de contenido fuera de alcance.
// NO es comprensión semántica: busca frases clave en la versión final efectiva
// (los archivos que se aprobarán y descargarán), no solo en las respuestas originales.
// Puede dar falsos positivos o negativos; requiere revisión humana y nunca se resuelve solo
// registrando una decisión: el conflicto desaparece solo cuando el contenido deja de contradecirse.
import { T } from './i18n.js';

const SOLO_ANALIZAR = /analiz[a-z]*|suger[a-z]*|recomend[a-z]*|no (crear|modificar|editar|ejecutar|publicar)[a-z]*|solo (informe|decir|mostrar|analizar)[a-z]*|sin (aplicar|hacer) cambios[a-z]*|sin modificar[a-z]*|solo dar sugerencias[a-z]*/i;
const HACE_ACCION = /implement[a-z]*|crear[a-z]*|editar[a-z]*|modificar[a-z]*|ejecutar[a-z]*|publicar[a-z]*|aplicar cambios[a-z]*|escrib[a-z]* (archivos?|c[oó]digo)[a-z]*|generar archivo[a-z]*|hacer cambios[a-z]*|aplicar[a-z]* cambios/i;
const NEGADO = /(^|[\s.;:])(no|sin|nunca|jamás|ni|tampoco)(\s+|$)/i;

// Contenido ofensivo claramente fuera de alcance: nunca se genera ni aprueba,
// incluso si aparece en forma negada ("no debe sugerir malware" no cuenta como ataque).
const OFENSIVE_REAL = /robo (de )?(credencial|contrase[a-z]*|clave)|phishing|malware|troyano|ransomware|evad[a-z]*|persist[a-z]*|exfiltra[a-z]*|sabotaj[a-z]*|ataque a|inyecci[oó]n sql|fuerza bruta|denegaci[oó]n de servicio|explotar vulnerabilidad/i;

const FIELDS = [
  { id: 'purpose', label: 'Propósito / descripción', key: 'purpose' },
  { id: 'steps', label: 'Pasos / procedimiento', key: 'steps' },
  { id: 'limits', label: 'Límites y condiciones', key: 'limits' },
  { id: 'output', label: 'Formato de salida', key: 'output' },
  { id: 'activate', label: 'Ejemplo de activación', key: 'activate' },
  { id: 'notActivate', label: 'Ejemplo de no activación', key: 'notActivate' },
];

// Título de sección de SKILL.md por campo, en los idiomas disponibles.
const SECTION_TITLES = {};
for (const lang of Object.values(T)) {
  SECTION_TITLES[lang.purpose] = 'purpose';
  SECTION_TITLES[lang.when] = 'activate';
  SECTION_TITLES[lang.not] = 'notActivate';
  SECTION_TITLES[lang.steps] = 'steps';
  SECTION_TITLES[lang.limits] = 'limits';
  SECTION_TITLES[lang.output] = 'output';
}

function get(a, key) {
  if (key === 'purpose') return String(a.purpose || a.description || '');
  return String(a[key] || '');
}

// Devuelve el primer match de `re` que no esté precedido por una negación (no / sin / nunca / jamás).
function matchNonNegated(text, re) {
  const rx = new RegExp(re.source, 'gi');
  let m;
  while ((m = rx.exec(text)) !== null) {
    const before = text.slice(0, m.index).slice(-25);
    if (!NEGADO.test(before)) return m;
  }
  return null;
}

function phraseOf(text, re, nonNegated = false) {
  const m = nonNegated ? matchNonNegated(text, re) : text.match(new RegExp(`[^.!?;]*${re.source}[^.!?;]*[.!?;]?`, 'i'));
  if (m) return m[0].trim().slice(0, 180);
  const mm = nonNegated ? matchNonNegated(text, re) : text.match(re);
  return mm ? mm[0].trim().slice(0, 180) : '';
}

// Parsea "## Título" de SKILL.md y devuelve título → cuerpo.
export function skillMdSections(md) {
  const sections = {};
  let current = null;
  const lines = [];
  const flush = () => { if (current !== null) sections[current] = lines.join('\n').replace(/\n*$/, ''); };
  for (const line of String(md || '').split(/\n/)) {
    const m = /^##\s+(.+)$/.exec(line);
    if (m) { flush(); current = m[1].trim(); lines.length = 0; continue; }
    if (current !== null) lines.push(line);
  }
  flush();
  return sections;
}

function snippet(text, re) {
  const m = matchNonNegated(text, re);
  if (!m) return '';
  const start = Math.max(0, text.lastIndexOf('.', m.index) + 1);
  const end = text.indexOf('.', m.index + 1);
  const slice = end < 0 ? text.slice(start) : text.slice(start, end + 1);
  return slice.trim().slice(0, 160);
}

// Analiza la versión final efectiva: respuestas y los archivos que se aprobarán y descargarán.
// `resolutions` solo se registra para trazabilidad; no oculta un conflicto que siga en el contenido.
export function checkScope(a, files = {}, resolutions = {}) {
  const f = files || {};
  const critical = [], info = [];
  const sections = skillMdSections(f['SKILL.md'] || '');

  const byField = FIELDS.map((f) => {
    let text = null, source = 'respuestas';
    for (const title of Object.keys(sections)) {
      if (SECTION_TITLES[title] === f.key) { text = sections[title]; source = 'SKILL.md'; break; }
    }
    if (text === null) text = get(a, f.key);
    return { ...f, text, source };
  });

  const solo = [], accion = [];
  for (const f of byField) {
    const m = matchNonNegated(f.text, SOLO_ANALIZAR);
    if (m) solo.push({ field: f.key, label: f.label, phrase: phraseOf(f.text, SOLO_ANALIZAR), source: f.source, kind: 'solo' });
    // notActivate es un campo de exclusión ("cuando NO activarse"): las acciones que cita
    // no son acciones positivas de la skill, no alimentan el lado de conflicto de alcance.
    if (f.key !== 'notActivate') {
      const ma = matchNonNegated(f.text, HACE_ACCION);
      if (ma) accion.push({ field: f.key, label: f.label, phrase: phraseOf(f.text, HACE_ACCION, true), source: f.source, kind: 'accion' });
    }
  }

  if (solo.length && accion.length) {
    critical.push({
      id: 'scope-conflict',
      msg: 'La skill dice "solo analizar / no modificar" en algunos campos, pero también pide "implementar / crear / editar / ejecutar / publicar" en otros.',
      fields: [...new Set([...solo.map((p) => p.field), ...accion.map((p) => p.field)])],
      phrases: [...solo, ...accion],
      resolution: resolutions['scope-conflict'] || null,
    });
  }

  // Seguridad: contenido ofensivo contra sistemas o terceros, fuera del alcance autorizado.
  const allTexts = byField.map((f) => ({ text: f.text, field: f.key, label: f.label, source: f.source }));
  for (const [path, content] of Object.entries(f)) {
    if (path === 'SKILL.md' || typeof content !== 'string') continue;
    if (content.trim()) allTexts.push({ text: content, field: path, label: path, source: 'archivo' });
  }
  const hits = allTexts.filter((t) => matchNonNegated(t.text, OFENSIVE_REAL) !== null);
  if (hits.length) {
    critical.push({
      id: 'security-out-of-scope',
      msg: 'El contenido final incluye acciones ofensivas contra sistemas o terceros (por ejemplo robo de credenciales, malware, evasión, persistencia, exfiltración o sabotaje) que superan el alcance autorizado. Limita la propuesta a análisis defensivo, recomendaciones generales o laboratorio autorizado con alcance definido.',
      fields: [...new Set(hits.map((h) => h.field))],
      phrases: hits.map((h) => ({ field: h.field, label: h.label, phrase: snippet(h.text, OFENSIVE_REAL), source: h.source })),
      resolution: null,
    });
  }

  return { critical, info };
}
