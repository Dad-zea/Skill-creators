// Reglas deterministas de detección de contradicciones de alcance.
// NO es comprensión semántica: busca frases clave en campos concretos.
// Puede dar falsos positivos o negativos, por eso requiere revisión humana
// y nunca se resuelve solo por "verlo": hay que editar el texto o decidir
// explícitamente qué instrucción prevalece.

const SOLO_ANALIZAR = /analiz[a-z]*|suger[a-z]*|recomend[a-z]*|no (crear|modificar|editar|ejecutar|publicar)[a-z]*|solo (informe|decir|mostrar|analizar)[a-z]*|sin (aplicar|hacer) cambios[a-z]*|sin modificar[a-z]*|solo dar sugerencias[a-z]*/i;
const HACE_ACCION = /implement[a-z]*|crear[a-z]*|editar[a-z]*|modificar[a-z]*|ejecutar[a-z]*|publicar[a-z]*|aplicar cambios[a-z]*|escrib[a-z]* (archivos?|c[oó]digo)[a-z]*|generar archivo[a-z]*|hacer cambios[a-z]*|aplicar[a-z]* cambios/i;
const NEGADO = /(^|[\s.;:])(no|sin|nunca|jamás|ni|tampoco)(\s+|$)/i;

const FIELDS = [
  { id: 'purpose', label: 'Propósito / descripción', key: 'purpose' },
  { id: 'steps', label: 'Pasos / procedimiento', key: 'steps' },
  { id: 'limits', label: 'Límites y condiciones', key: 'limits' },
  { id: 'output', label: 'Formato de salida', key: 'output' },
  { id: 'activate', label: 'Ejemplo de activación', key: 'activate' },
  { id: 'notActivate', label: 'Ejemplo de no activación', key: 'notActivate' },
];

function get(a, key) {
  if (key === 'purpose') return String(a.purpose || a.description || '');
  return String(a[key] || '');
}

// Devuelve el primer match de `re` que no esté precedido por una negación (no / sin / nunca / jamás).
// Las reglas son de palabras clave: "no modificar" no es una acción de modificar.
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

// Conflicto crítico: "solo analizar / no modificar" choca con "implementar / crear / editar / ejecutar / publicar".
// Devuelve entradas con frases concretas y el campo de cada una. `resolutions` permite marcar una resolución
// explícita del usuario (id → campo que prevalece), pero no elimina el conflicto técnico mientras el texto siga chocando.
export function checkScope(a, files, resolutions = {}) {
  const critical = [], info = [];
  const byField = FIELDS.map((f) => ({ ...f, text: get(a, f.key) }));
  const solo = byField.filter((f) => SOLO_ANALIZAR.test(f.text));
  const accion = byField.filter((f) => matchNonNegated(f.text, HACE_ACCION) !== null);

  if (solo.length && accion.length) {
    const phrases = [
      ...solo.map((f) => ({ field: f.id, label: f.label, phrase: phraseOf(f.text, SOLO_ANALIZAR) })),
      ...accion.map((f) => ({ field: f.id, label: f.label, phrase: phraseOf(f.text, HACE_ACCION, true) })),
    ];
    critical.push({
      id: 'scope-conflict',
      msg: 'La skill dice "solo analizar / no modificar" en algunos campos, pero también pide "implementar / crear / editar / ejecutar / publicar" en otros.',
      fields: [...new Set([...solo.map((f) => f.id), ...accion.map((f) => f.id)])],
      phrases,
      resolution: resolutions['scope-conflict'] || null,
    });
  }

  return { critical, info };
}
