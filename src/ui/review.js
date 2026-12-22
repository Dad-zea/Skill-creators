import { h, panelHead, btn, alertBox, originBadge, download } from './dom.js';
import { resolve } from '../domain/resolve.js';
import { buildFiles, skillName } from '../domain/generate.js';
import { validateSkill } from '../domain/validate.js';
import { currentExamples } from '../domain/examples.js';
import { analyze } from '../domain/gaps.js';
import { filesFingerprint, isApproved } from '../domain/approval.js';
import { makeZip, zipEntries } from '../export/zip.js';

const card = (title, items, empty, cls = '') => h('div', { class: 'col-md-4' }, h('div', { class: `border rounded-3 p-3 h-100 ${cls}` }, h('h3', { class: 'h6' }, title),
  items.length ? h('ul', { class: 'small ps-3 mb-0' }, items) : h('p', { class: 'small text-body-secondary mb-0' }, empty)));

export function renderReview(ctx) {
  const { project } = ctx.state, a = resolve(project), name = skillName(a), files = buildFiles(project);
  const { errors, warnings } = validateSkill(name, files), r = analyze(a, project.pending);
  const approved = isApproved(project, name, files), stale = !!project.approval && !approved;
  const ex = currentExamples(project, a, name), todos = Object.keys(files).filter((p) => /\bTODO \(/.test(files[p]));
  const time = (t) => new Date(t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });

  const check = h('input', { class: 'form-check-input', type: 'checkbox', id: 'reviewed', checked: !!ctx.state.reviewed, onchange: (e) => { ctx.state.reviewed = e.target.checked; ctx.render(); } });
  const approve = () => { project.approval = { hash: filesFingerprint(name, files), at: Date.now() }; ctx.touch(true); ctx.say('Aprobado. Ya puedes descargar los archivos.'); ctx.render(true); };
  const zip = () => {
    const fresh = buildFiles(project);
    if (!isApproved(project, name, fresh)) { ctx.say('La aprobación ya no coincide con los archivos. Aprueba de nuevo.'); ctx.render(); return; }
    download(makeZip(zipEntries(name, fresh)), `${name}.zip`);
    ctx.say(`Se inició la descarga de ${name}.zip. Revisa la carpeta de descargas de tu navegador y ábrelo para comprobar su contenido.`);
  };
  const single = (p) => {
    const fresh = buildFiles(project);
    if (!isApproved(project, name, fresh)) { ctx.say('La aprobación ya no coincide con los archivos. Aprueba de nuevo.'); ctx.render(); return; }
    download(new Blob([fresh[p]], { type: 'text/plain;charset=utf-8' }), `${name}--${p.replace(/\//g, '--')}`);
    ctx.say(`Se inició la descarga de ${p}. Revisa la carpeta de descargas.`);
  };

  const accordion = h('div', { class: 'accordion', id: 'files-acc' }, Object.keys(files).map((p, i) => h('div', { class: 'accordion-item' },
    h('h3', { class: 'accordion-header' }, h('button', { class: 'accordion-button collapsed', type: 'button', 'data-bs-toggle': 'collapse', 'data-bs-target': `#acc-${i}`, 'aria-expanded': 'false', 'aria-controls': `acc-${i}` }, `${name}/${p}`)),
    h('div', { id: `acc-${i}`, class: 'accordion-collapse collapse', 'data-bs-parent': '#files-acc' }, h('div', { class: 'accordion-body' }, h('pre', { class: 'review-pre', tabindex: '0', 'aria-label': `Contenido de ${p}` }, files[p]))))));

  return h('section', { class: 'panel', 'aria-labelledby': 'view-title' },
    panelHead('ETAPA 6 DE 6 · REVISIÓN Y APROBACIÓN', approved ? 'Aprobado' : 'Sin aprobar'),
    h('h2', { id: 'view-title', tabindex: '-1' }, 'Revisa todo antes de descargar'),
    stale ? alertBox('warning', 'Cambiaste algo después de aprobar. La aprobación se anuló: revisa y aprueba de nuevo.') : null,
    errors.length ? alertBox('danger', h('b', {}, `Hay ${errors.length} error(es) que bloquean la aprobación:`), h('ul', { class: 'mb-0' }, errors.map((e) => h('li', {}, e.path ? h('code', {}, e.path) : null, ` ${e.msg}`)))) : null,
    h('div', { class: 'row g-3 mb-3' },
      card('Supuestos', r.assumptions.map((t) => h('li', {}, t)), 'Ninguno.'),
      card('Datos pendientes', [...r.pendientes.map((t) => h('li', {}, `Pregunta pendiente: ${t}`)), ...todos.map((p) => h('li', {}, h('code', {}, p), ' tiene marcas TODO'))], 'Nada pendiente.'),
      card('Avisos de validación', warnings.map((w) => h('li', {}, w.path ? h('code', {}, `${w.path} `) : null, w.msg)), 'Sin avisos.')),
    h('div', { class: 'border rounded-3 p-3 mb-3' }, h('h3', { class: 'h6' }, 'Ejemplos ilustrativos', ' ', originBadge('sugerencia')),
      h('dl', { class: 'small mb-1' }, [['Cómo invocarla', ex.invoke], ['Sí debería activarse', ex.activate], ['No debería activarse', ex.noActivate]].flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v || h('em', { class: 'text-body-secondary' }, 'Sin escribir'))])),
      h('p', { class: 'small text-body-secondary mb-0' }, project.includeExamples ? 'Se incluirán en SKILL.md.' : 'No se incluyen en los archivos descargados.')),
    h('h3', { class: 'h5' }, 'Archivos que se descargarán'), accordion,
    h('div', { class: 'border rounded-3 p-3 mt-3' },
      approved ? alertBox('success', `Aprobado a las ${time(project.approval.at)}. Si cambias cualquier archivo o respuesta, habrá que aprobar de nuevo.`) : [
        h('div', { class: 'form-check mb-2' }, check, h('label', { class: 'form-check-label', for: 'reviewed' }, 'Revisé los archivos, los supuestos y los datos pendientes, y quiero aprobar este contenido.')),
        btn('Aprobar contenido', 'primary', approve, { disabled: errors.length > 0 || !ctx.state.reviewed })],
      approved ? h('div', {}, h('div', { class: 'd-flex flex-wrap gap-2 mb-2' }, btn(`Descargar ${name}.zip`, 'primary', zip), btn('Quitar aprobación', 'outline-secondary', () => { project.approval = null; ctx.state.reviewed = false; ctx.touch(true); ctx.render(); })),
        h('details', {}, h('summary', { class: 'small' }, 'Descargar archivos por separado (sin carpetas)'), h('div', { class: 'd-flex flex-wrap gap-2 mt-2' }, Object.keys(files).map((p) => btn(p, 'outline-secondary', () => single(p), { sm: true }))))) : null),
    h('div', { class: 'form-foot' }, btn('← Ejemplos', 'outline-secondary', () => ctx.go('examples'))));
}
