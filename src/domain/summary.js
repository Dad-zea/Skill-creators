// Datos del resumen estructurado: faltantes, supuestos e incertidumbres, cada uno por separado.
import { visibleQuestions, isAnswered, effective, LANGS } from './questions.js';
import { checkDescription, typeLabel } from './intake.js';
import { deriveName } from './text.js';
import { analyze } from './gaps.js';

export function summaryInfo(project) {
  const a = effective(project.answers), pending = project.pending || {};
  const missing = visibleQuestions(a).filter((q) => q.required && !isAnswered(a[q.id]) && !pending[q.id]).map((q) => q.short);
  const r = analyze({ ...a, purpose: a.description }, pending);
  const uncertain = [...checkDescription(a.description).hints, ...r.conflicts.map((c) => c.msg), ...r.pendientes.map((p) => `Pendiente: ${p}`)];
  return {
    fields: [
      ['Nombre propuesto', deriveName(a.skillName, a.description)],
      ['Tipo de trabajo', typeLabel(a.projectType)],
      ['Idioma de los archivos', LANGS.find((l) => l.value === a.language)?.label || 'Español'],
    ],
    missing,
    assumptions: r.assumptions,
    uncertain,
  };
}
