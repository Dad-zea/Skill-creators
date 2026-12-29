import { h, panelHead, btn, alertBox } from './dom.js';
import { visibleQuestions, isAnswered } from '../domain/questions.js';
import { resolve } from '../domain/resolve.js';
import { analyze } from '../domain/gaps.js';
import { DEMO_HINTS } from './demo.js';

function control(ctx, q, a, onChange) {
  const id = `q-${q.id}`;
  if (q.type === 'choice') {
    return h('fieldset', { class: 'mb-2' }, h('legend', { class: 'visually-hidden' }, q.label),
      q.options.map((o) => h('div', { class: 'form-check border rounded-3 p-3 ps-5 mb-2' },
        h('input', { class: 'form-check-input', type: 'radio', name: q.id, id: `${id}-${o.value}`, value: o.value, checked: a[q.id] === o.value, onchange: () => onChange(o.value, true) }),
        h('label', { class: 'form-check-label d-block', for: `${id}-${o.value}` }, h('b', {}, o.label), o.help ? h('small', { class: 'd-block text-body-secondary' }, o.help) : null))));
  }
  return h('textarea', { id, class: 'form-control', rows: 6, maxLength: 20000, value: a[q.id] || '', 'aria-describedby': `${id}-help`,
    placeholder: ctx.state.demo ? DEMO_HINTS[q.id] || '' : '', oninput: (e) => onChange(e.target.value, false) });
}

export function renderQuestions(ctx) {
  const { project } = ctx.state, a = project.answers, pend = project.pending;
  const list = visibleQuestions(resolve(project));
  let i = list.findIndex((q) => q.id === ctx.state.qid);
  if (i < 0) { i = Math.max(0, list.findIndex((q) => q.required && !isAnswered(a[q.id]) && !pend[q.id])); ctx.state.qid = list[i].id; }
  const q = list[i], last = i === list.length - 1;
  const go = async (j) => { ctx.state.qid = list[j].id; await ctx.render(true); };
  const set = async (v, rerender) => { a[q.id] = v; if (isAnswered(v)) delete pend[q.id]; ctx.touch(); if (rerender) await ctx.render(true); };
  const skip = async () => { if (q.required) pend[q.id] = true; ctx.touch(); last ? await finish() : await go(i + 1); };
  const finish = async () => { const r = analyze(resolve(project), pend); if (!r.ready) { ctx.state.qid = r.gaps.find((g) => g.id)?.id || ctx.state.qid; ctx.say(`Faltan respuestas obligatorias: ${r.gaps.map((g) => g.msg.replace('Falta responder: ', '')).join(' · ')}. Respóndelas o márcalas como pendientes.`); await ctx.render(true); return; } await ctx.go('proposal'); };
  const state = (x) => isAnswered(a[x.id]) ? ['Respondida', 'text-bg-success'] : pend[x.id] ? ['Pendiente', 'text-bg-warning'] : [x.required ? 'Sin responder' : 'Opcional', 'text-bg-light border'];

  return h('section', { class: 'panel', 'aria-labelledby': 'view-title' },
    panelHead(`ETAPA 3 DE 6 · PREGUNTA ${i + 1} DE ${list.length}`, q.required ? 'Obligatoria' : 'Opcional'),
    h('h2', { id: 'view-title', tabindex: '-1' }, h('label', { for: `q-${q.id}` }, q.label)),
    q.help ? h('p', { class: 'form-text', id: `q-${q.id}-help` }, q.help) : null,
    pend[q.id] ? h('span', { class: 'badge text-bg-warning mb-2' }, 'Marcada como pendiente: saldrá como TODO en los archivos') : null,
    control(ctx, q, a, set),
    h('div', { class: 'form-foot' }, btn('← Atrás', 'outline-secondary', () => go(i - 1), { disabled: i === 0 }),
      btn(q.required ? 'Marcar como pendiente' : 'Omitir', 'outline-secondary', skip),
      last ? btn('Ver propuesta →', 'primary', finish) : btn('Continuar →', 'primary', () => go(i + 1))),
    h('details', { class: 'mt-3' }, h('summary', { class: 'fw-semibold' }, 'Revisar y editar todas las respuestas'),
      h('ul', { class: 'list-group list-group-flush mt-2' }, list.map((x, j) => h('li', { class: 'list-group-item d-flex justify-content-between gap-2 align-items-start px-0' },
        h('span', {}, h('span', { class: 'd-block' }, x.label), h('small', { class: 'text-body-secondary' }, isAnswered(a[x.id]) ? String(x.options?.find((o) => o.value === a[x.id])?.label || a[x.id]).slice(0, 100) : ''), ' ', h('span', { class: `badge ${state(x)[1]}` }, state(x)[0])),
        btn('Editar', 'outline-secondary', () => go(j), { sm: true, aria: `Editar: ${x.label}` }))))));
}
