import { h, panelHead, btn, alertBox } from './dom.js';
import { resolve } from '../domain/resolve.js';
import { skillName } from '../domain/generate.js';
import { currentExamples, defaultExamples } from '../domain/examples.js';

const FIELDS = [
  ['invoke', 'Cómo invocarla', 'Una frase con la que la persona pediría usar la skill.'],
  ['activate', 'Una petición en la que sí debería activarse', 'Parte de tu respuesta sobre cuándo activarse; reescríbela como una petición real.'],
  ['noActivate', 'Una petición en la que no debería activarse', 'Parte de tu respuesta sobre cuándo no activarse; reescríbela como una petición real.'],
];

export function renderExamples(ctx) {
  const { project } = ctx.state, a = resolve(project), name = skillName(a);
  const cur = currentExamples(project, a, name), def = defaultExamples(a, name);
  return h('section', { class: 'panel', 'aria-labelledby': 'view-title' },
    panelHead('ETAPA 5 DE 6 · EJEMPLOS', 'Ilustrativos'),
    h('h2', { id: 'view-title', tabindex: '-1' }, 'Cómo se usaría la skill'),
    alertBox('secondary', 'Contenido ilustrativo: parte de una plantilla armada con tus respuestas y puedes editarlo. La aplicación no prueba si la skill se activa de verdad; eso se comprueba usándola.'),
    FIELDS.map(([k, label, help]) => h('div', { class: 'mb-3' },
      h('label', { for: `ex-${k}`, class: 'form-label fw-semibold' }, label), h('div', { id: `ex-${k}-help`, class: 'form-text mb-1' }, help),
      h('textarea', { id: `ex-${k}`, class: 'form-control', rows: 3, maxLength: 2000, value: cur[k], 'aria-describedby': `ex-${k}-help`, oninput: (e) => { project.examples[k] = e.target.value; ctx.touch(); } }),
      k in project.examples && project.examples[k] !== def[k] ? btn('Restablecer plantilla', 'outline-secondary', () => { delete project.examples[k]; ctx.touch(); void ctx.render(); }, { sm: true, cls: 'mt-1' }) : null)),
    h('div', { class: 'form-check mb-2' }, h('input', { class: 'form-check-input', type: 'checkbox', id: 'inc-ex', checked: !!project.includeExamples, onchange: (e) => { project.includeExamples = e.target.checked; ctx.touch(); } }),
      h('label', { class: 'form-check-label', for: 'inc-ex' }, 'Incluir estos ejemplos en SKILL.md (por defecto solo se muestran aquí)')),
    h('div', { class: 'form-foot' }, btn('← Propuesta', 'outline-secondary', () => ctx.go('proposal')), btn('Continuar a la revisión →', 'primary', () => ctx.go('review'))));
}
