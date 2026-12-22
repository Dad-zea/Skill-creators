// Recomendación de arquitectura explicable: cada archivo trae su razón y su origen.
import { isAnswered } from './questions.js';
import { lines, stripBullet, clean } from './text.js';

export function recommend(a) {
  const files = [{ path: 'SKILL.md', required: true, origin: 'respuestas', reason: 'Obligatorio: contiene el nombre, la descripción que activa la skill y los pasos.' }];
  if (a.hasKnowledge === 'yes') files.push({ path: 'references/consulta.md', required: false, origin: 'respuestas', reason: 'Dijiste que necesita conocimiento largo de consulta; así SKILL.md se mantiene corto y se carga solo cuando hace falta.' });
  if (a.hasTemplates === 'yes') files.push({ path: 'assets/plantilla.md', required: false, origin: 'respuestas', reason: 'La salida parte de una plantilla o archivo base; vive aparte para reutilizarla sin copiarla en las instrucciones.' });
  if (a.hasScript === 'yes') files.push({ path: 'scripts/procesar.py', required: false, origin: 'respuestas', reason: 'Hay una tarea exacta y repetible; un script evita que el modelo la improvise. Solo se genera un esqueleto: no se ejecuta aquí.' });
  const parts = a.independent === 'yes' ? lines(a.independentDesc).map((l) => clean(stripBullet(l))) : [];
  const split = parts.length >= 2;
  return {
    mode: split ? 'split-advice' : 'single',
    headline: split ? 'Conviene separar en varias skills' : 'Una sola skill',
    summary: split
      ? `Indicaste ${parts.length} tareas con activadores distintos: ${parts.join('; ')}. Esta versión genera solo la skill principal; crea las demás por separado.`
      : 'No hay responsabilidades independientes declaradas; separar solo añadiría complejidad.',
    parts, files,
    notRecommended: ['references/', 'scripts/', 'assets/'].filter((d) => !files.some((f) => f.path.startsWith(d)))
      .map((d) => ({ dir: d, why: 'Tus respuestas no lo justifican; se omite.' })),
  };
}
export const hasText = isAnswered;
