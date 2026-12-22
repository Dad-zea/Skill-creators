// Une los datos del proyecto en las "respuestas vigentes" que consumen generador y validador.
import { effective } from './questions.js';

export const tidy = (t) => String(t || '').trim().replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n');
export const summaryText = (project) => (project.summary && project.summary.edited ? project.summary.text : tidy(project.answers.description));

export function resolve(project) {
  const a = { ...project.answers };
  a.purpose = summaryText(project) || a.purpose || '';
  return effective(a);
}
