// Estado de las seis etapas: qué está completo y qué puerta bloquea el avance. Funciones puras.
import { resolve, summaryText } from './resolve.js';
import { analyze } from './gaps.js';
import { checkDescription } from './intake.js';
import { isSummaryAccepted, isApproved } from './approval.js';
import { buildFiles, skillName } from './generate.js';

export const STAGE_LIST = [
  ['intake', 'Descripción', 'Qué skill quieres'], ['summary', 'Resumen', 'Revisa y acepta'], ['questions', 'Preguntas', 'Aclara lo necesario'],
  ['proposal', 'Propuesta', 'Archivos y contenido'], ['examples', 'Ejemplos', 'Cómo se usaría'], ['review', 'Revisión', 'Aprobar y descargar'],
];

export function stageStatus(project) {
  const a = resolve(project), desc = checkDescription(project.answers.description);
  const summaryOk = desc.ok && isSummaryAccepted(project, summaryText(project));
  const r = analyze(a, project.pending || {});
  const qOk = summaryOk && r.ready;
  const files = qOk ? buildFiles(project) : null;
  const approved = qOk && isApproved(project, skillName(a), files);
  const seen = project.seen || {};
  const done = { intake: desc.ok, summary: summaryOk, questions: qOk, proposal: qOk && !!seen.proposal, examples: qOk && !!seen.examples, review: approved };
  const lock = {
    intake: null,
    summary: desc.ok ? null : 'Completa la descripción para continuar.',
    questions: !desc.ok ? 'Completa la descripción para continuar.' : summaryOk ? null : 'Acepta el resumen para continuar.',
    proposal: qOk ? null : !desc.ok ? 'Completa la descripción para continuar.' : !summaryOk ? 'Acepta el resumen para continuar.' : 'Responde las preguntas obligatorias o márcalas como pendientes.',
  };
  lock.examples = lock.proposal; lock.review = lock.proposal;
  const count = Object.values(done).filter(Boolean).length;
  return { done, lock, pct: Math.round((count / STAGE_LIST.length) * 100), analysis: r, approved };
}
