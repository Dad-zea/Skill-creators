import { h, btn } from './dom.js';
import { resolve } from '../domain/resolve.js';
import { analyze } from '../domain/gaps.js';

export function renderSide(ctx) {
  const { project, stage } = ctx.state, r = analyze(resolve(project), project.pending);
  const early = stage === 'intake' || stage === 'summary';
  const jump = (id) => { ctx.state.qid = id; ctx.go('questions'); };
  const item = (msg, id, cls) => h('li', { class: `list-group-item small ${cls || ''}` }, msg, id ? [' ', btn('Ir a la pregunta', 'link', () => jump(id), { sm: true, cls: 'p-0 align-baseline' })] : null);
  const box = (title, items, empty, id) => h('section', { class: 'panel brief-panel', 'aria-labelledby': id }, h('h3', { id, class: 'mb-2' }, title),
    items.length ? h('ul', { class: 'list-group list-group-flush' }, items) : h('p', { class: 'small text-body-secondary mb-0' }, empty));
  return [
    box('Vacíos y contradicciones', early ? [] : [...r.conflicts.map((c) => item(c.msg, c.id, 'text-danger')), ...r.gaps.map((g) => item(g.msg, g.id))], early ? 'Las preguntas obligatorias se piden en la etapa 3.' : 'Nada por responder por ahora.', 'side-gaps'),
    box('Pendientes y supuestos', [...r.pendientes.map((t) => item(`Pendiente: ${t}`)), ...r.assumptions.map((t) => item(`Supuesto: ${t}`))], 'Nada marcado todavía.', 'side-assume'),
  ];
}
