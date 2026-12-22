// Ejemplos ilustrativos: plantilla editable armada con las respuestas. No se prueba ninguna activación.
import { lines, stripBullet, clean, firstSentence } from './text.js';

export function defaultExamples(a, name) {
  const first = (t) => clean(stripBullet(lines(t)[0] || ''));
  const goal = clean(firstSentence(a.purpose));
  return {
    invoke: goal ? `Usa la skill «${name}» con este contexto: ${goal}.` : '',
    activate: first(a.activate),
    noActivate: first(a.notActivate),
  };
}

export function currentExamples(project, a, name) {
  const d = defaultExamples(a, name), o = project.examples || {};
  return { invoke: o.invoke ?? d.invoke, activate: o.activate ?? d.activate, noActivate: o.noActivate ?? d.noActivate };
}
