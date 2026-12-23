import { h, panelHead, btn } from './dom.js';
import { PROJECT_TYPES, checkDescription } from '../domain/intake.js';
import { SECURITY_APPROACHES } from '../domain/questions.js';
import { DEMO_HINTS } from './demo.js';

export function renderIntake(ctx) {
  const { project, demo } = ctx.state, a = project.answers;
  const status = h('div', { id: 'desc-status', 'aria-live': 'polite', class: 'small mt-2' });
  const paint = () => {
    const r = checkDescription(a.description);
    status.replaceChildren(h('div', { class: r.ok ? 'text-success' : 'text-danger' }, r.ok ? `Suficiente para avanzar (${r.words} palabras).` : (a.description ? r.missing[0] : 'Todavía no has escrito nada.')),
      ...r.hints.map((t) => h('div', { class: 'text-body-secondary' }, `Aviso: ${t}`)));
  };
  const area = h('textarea', { id: 'description', class: 'form-control', rows: 9, maxLength: 20000, value: a.description || '', 'aria-describedby': 'desc-help desc-status',
    placeholder: demo ? DEMO_HINTS.description : '', oninput: (e) => { a.description = e.target.value; ctx.touch(); paint(); } });
  paint();
  const next = () => {
    const r = checkDescription(a.description);
    if (!r.ok) { ctx.say(`No se puede avanzar todavía: ${r.missing[0]} Lo que escribiste se conserva.`); area.focus(); return; }
    ctx.go('summary');
  };
  return h('section', { class: 'panel', 'aria-labelledby': 'view-title' },
    panelHead('ETAPA 1 DE 6 · DESCRIPCIÓN', 'Obligatoria'),
    h('h2', { id: 'view-title', tabindex: '-1' }, 'Cuéntanos qué skill quieres crear'),
    h('label', { for: 'description', class: 'form-label fw-semibold' }, 'Qué skill quieres, qué problema resuelve y para quién'),
    h('div', { id: 'desc-help', class: 'form-text mb-2' }, 'Escribe con tus palabras, sin formato especial. Puedes cambiarlo después.'),
    area, status,
    h('div', { class: 'row g-3 mt-1' },
      h('div', { class: 'col-md-6' }, h('label', { for: 'projectType', class: 'form-label fw-semibold' }, '¿Sobre qué tipo de trabajo actuará?'),
        h('select', { id: 'projectType', class: 'form-select', onchange: (e) => { a.projectType = e.target.value; if (a.projectType !== 'ciberseguridad') delete a.securityApproach; ctx.touch(); ctx.refreshSide(); } },
          h('option', { value: '' }, 'Sin indicar'), PROJECT_TYPES.map((t) => h('option', { value: t.value, selected: a.projectType === t.value }, t.label))),
        h('div', { class: 'form-text' }, 'Solo se usa para mostrar preguntas pertinentes.')),
      h('div', { class: 'col-md-6' }, h('label', { for: 'skillName', class: 'form-label fw-semibold' }, 'Nombre de la skill (opcional)'),
        h('input', { id: 'skillName', type: 'text', class: 'form-control', maxLength: 64, value: a.skillName || '', 'aria-describedby': 'name-help', oninput: (e) => { a.skillName = e.target.value; ctx.touch(); } }),
        h('div', { id: 'name-help', class: 'form-text' }, 'Minúsculas y guiones. Si lo dejas vacío se propone uno a partir de la descripción.'))),
    a.projectType === 'ciberseguridad' ? h('div', { class: 'border rounded-3 p-3 mb-3', id: 'security-approach' },
      h('label', { for: 'securityApproach', class: 'form-label fw-semibold' }, '¿Qué enfoque de ciberseguridad tiene esta skill?'),
      h('p', { class: 'form-text' }, 'El enfoque ofensivo solo aplica a sistemas propios, laboratorios o entornos con autorización explícita y alcance definido. Elegir esta categoría no asume que tienes autorización, y la ofensiva nunca se asume concedida.'),
      SECURITY_APPROACHES.map((opt) => h('div', { class: 'form-check mb-1' },
        h('input', { class: 'form-check-input', type: 'radio', name: 'securityApproach', id: `sec-${opt.value}`, value: opt.value, checked: a.securityApproach === opt.value,
          onchange: (e) => { if (e.target.checked) { a.securityApproach = opt.value; ctx.touch(); ctx.refreshSide(); } } }),
        h('label', { class: 'form-check-label d-block', for: `sec-${opt.value}` }, h('b', {}, opt.label), h('br'), h('small', { class: 'text-body-secondary' }, opt.help))))) : null,
    h('div', { class: 'form-foot' }, h('span', { class: 'text-body-secondary small' }, 'Se guarda solo en este navegador.'), btn('Continuar al resumen →', 'primary', next)));
}
