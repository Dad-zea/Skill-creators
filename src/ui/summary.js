import { h, panelHead, btn, alertBox } from './dom.js';
import { summaryText, tidy } from '../domain/resolve.js';
import { summaryInfo } from '../domain/summary.js';
import { hash, isSummaryAccepted } from '../domain/approval.js';

const list = (title, items, empty) => h('div', { class: 'col-md-4' }, h('div', { class: 'border rounded-3 p-3 h-100' }, h('h3', { class: 'h6' }, title),
  items.length ? h('ul', { class: 'small ps-3 mb-0' }, items.map((t) => h('li', {}, t))) : h('p', { class: 'small text-body-secondary mb-0' }, empty)));

export function renderSummary(ctx) {
  const { project } = ctx.state, info = summaryInfo(project);
  const text = summaryText(project), accepted = isSummaryAccepted(project, text);
  const area = h('textarea', { id: 'summary-text', class: 'form-control', rows: 6, maxLength: 20000, value: text, 'aria-describedby': 'summary-help',
    oninput: (e) => { project.summary = { text: e.target.value, edited: true, acceptedHash: project.summary?.acceptedHash || null }; ctx.touch(); } });
  const accept = () => {
    const t = summaryText(project);
    if (!t.trim()) { ctx.say('El resumen no puede estar vacío.'); area.focus(); return; }
    project.summary = { text: project.summary?.edited ? project.summary.text : tidy(project.answers.description), edited: !!project.summary?.edited, acceptedHash: hash(t) };
    ctx.touch(true); ctx.go('questions');
  };
  return h('section', { class: 'panel', 'aria-labelledby': 'view-title' },
    panelHead('ETAPA 2 DE 6 · RESUMEN', accepted ? 'Aceptado' : 'Pendiente de aceptar'),
    h('h2', { id: 'view-title', tabindex: '-1' }, 'Revisa el resumen'),
    alertBox('secondary', 'Es un resumen estructurado de lo que escribiste, armado con una plantilla local. No es un análisis automático: nada se interpreta ni se añade.'),
    h('dl', { class: 'row small mb-3' }, info.fields.flatMap(([k, v]) => [h('dt', { class: 'col-sm-4' }, k), h('dd', { class: 'col-sm-8' }, v)])),
    h('label', { for: 'summary-text', class: 'form-label fw-semibold' }, 'Resumen (editable)'),
    h('div', { id: 'summary-help', class: 'form-text mb-2' }, 'Este texto será el propósito de la skill y su primera frase abrirá la descripción. Si lo cambias, tendrás que aceptarlo de nuevo.'),
    area,
    project.summary?.edited ? btn('Restablecer desde la descripción', 'outline-secondary', () => { project.summary = null; ctx.touch(); void ctx.render(); }, { sm: true, cls: 'mt-2' }) : null,
    h('div', { class: 'row g-3 mt-2' }, list('Datos que faltan', info.missing, 'Nada por ahora.'), list('Supuestos', info.assumptions, 'Ninguno.'), list('Incertidumbres', info.uncertain, 'Ninguna marcada.')),
    h('p', { class: 'form-text mt-2' }, 'Los datos que faltan se piden en la etapa siguiente; no se rellenan por ti.'),
    h('div', { class: 'form-foot' }, btn('← Volver a la descripción', 'outline-secondary', () => ctx.go('intake')),
      btn(accepted ? 'Continuar a las preguntas →' : 'Aceptar y continuar →', 'primary', accepted ? () => ctx.go('questions') : accept)));
}
