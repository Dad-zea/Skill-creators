// Detecta vacíos, pendientes, contradicciones y supuestos mediante reglas fijas. Nunca rellena respuestas.
import { visibleQuestions, isAnswered, effective } from './questions.js';
import { deriveName } from './text.js';

export function analyze(raw, pending = {}) {
  const a = effective(raw);
  const gaps = [], conflicts = [], assumptions = [], pendientes = [];
  if (!isAnswered(a.purpose)) gaps.push({ id: null, msg: 'Falta la descripción de la skill.' });
  for (const q of visibleQuestions(a)) {
    if (!q.required || isAnswered(a[q.id])) continue;
    if (pending[q.id]) pendientes.push(q.short || q.label);
    else gaps.push({ id: q.id, msg: `Falta responder: ${q.label}` });
  }
  const all = Object.values(a).join('\n');
  if (a.target === 'portable' && /claude code|allowed-tools|subagente/i.test(all)) conflicts.push({ id: 'target', msg: 'Pides formato portable pero mencionas Claude Code, allowed-tools o subagentes. ¿Priorizas portabilidad o Claude Code?' });
  if (a.hasScript === 'yes' && a.target === 'claude') conflicts.push({ id: 'hasScript', msg: 'Incluyes un script, pero "Claude en general" puede no poder ejecutarlo. Confirma el entorno.' });
  if (isAnswered(a.activate) && isAnswered(a.notActivate) && a.activate.trim().toLowerCase() === a.notActivate.trim().toLowerCase()) conflicts.push({ id: 'notActivate', msg: 'Los casos de activación y de no activación son idénticos.' });
  if (a.target === 'unsure' || !isAnswered(a.target)) assumptions.push('Entorno sin definir: se genera formato portable (solo name y description).');
  if (!isAnswered(a.skillName)) assumptions.push(`Nombre derivado de la descripción: ${deriveName('', a.purpose)}.`);
  if (!isAnswered(a.userDecisions)) assumptions.push('Sin decisiones reservadas a la persona: se añade una línea genérica de preguntar ante ambigüedad.');
  if (!isAnswered(a.language)) assumptions.push('Idioma de los archivos sin elegir: se usa español.');
  return { gaps, conflicts, assumptions, pendientes, ready: gaps.length === 0 };
}
