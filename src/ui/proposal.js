import { h, panelHead, btn, originBadge, alertBox } from './dom.js';
import { recommend } from '../domain/architecture.js';
import { resolve } from '../domain/resolve.js';
import { buildFiles, generateSkillMd, skillName } from '../domain/generate.js';
import { checkPath } from '../domain/validate.js';

function archSection(ctx) {
  const { project } = ctx.state, rec = recommend(resolve(project)), excluded = new Set(project.excluded);
  const err = h('div', { class: 'text-danger small mt-1', role: 'alert' });
  const pathInput = h('input', { id: 'new-path', type: 'text', class: 'form-control', placeholder: 'references/mi-guia.md', maxLength: 150 });
  const toggle = (p, on) => { project.excluded = on ? project.excluded.filter((x) => x !== p) : [...project.excluded, p]; ctx.touch(); void ctx.render(); };
  const add = () => {
    const p = pathInput.value.trim(), e = checkPath(p);
    if (e) { err.textContent = e; return; }
    if (p === 'SKILL.md' || p in project.custom || rec.files.some((f) => f.path === p)) { err.textContent = 'Esa ruta ya existe.'; return; }
    project.custom[p] = ''; ctx.state.selected = p; ctx.touch(); void ctx.render();
  };
  return h('div', {}, h('h3', { class: 'h5' }, rec.headline), h('p', { class: 'text-body-secondary' }, rec.summary),
    h('div', { class: 'vstack gap-2 mb-3' }, rec.files.map((f) => {
      const on = f.required || !excluded.has(f.path);
      return h('div', { class: `border rounded-3 p-3${on ? '' : ' opacity-50'}` },
        h('div', { class: 'd-flex flex-wrap gap-2 align-items-center' },
          f.required ? h('code', {}, f.path) : h('div', { class: 'form-check m-0' }, h('input', { class: 'form-check-input', type: 'checkbox', id: `inc-${f.path}`, checked: on, onchange: (e) => toggle(f.path, e.target.checked) }), h('label', { class: 'form-check-label', for: `inc-${f.path}` }, h('code', {}, f.path))),
          h('span', { class: `badge ${f.required ? 'text-bg-dark' : 'text-bg-secondary'}` }, f.required ? 'REQUERIDO' : on ? 'INCLUIDO' : 'EXCLUIDO'), originBadge(f.origin)),
        h('p', { class: 'small mb-0 mt-2' }, f.reason));
    })),
    Object.keys(project.custom).map((p) => h('div', { class: 'border rounded-3 p-3 mb-2 d-flex justify-content-between align-items-center' }, h('span', {}, h('code', {}, p), ' ', h('span', { class: 'badge text-bg-secondary' }, 'AÑADIDO POR TI')),
      btn(`Quitar ${p}`, 'outline-secondary', () => { delete project.custom[p]; delete project.edits[p]; ctx.touch(); void ctx.render(); }, { sm: true }))),
    rec.notRecommended.length ? h('p', { class: 'small text-body-secondary' }, `No se proponen: ${rec.notRecommended.map((n) => n.dir).join(', ')} (tus respuestas no lo justifican).`) : null,
    h('label', { for: 'new-path', class: 'form-label fw-semibold small' }, 'Añadir otro archivo (ruta relativa)'),
    h('div', { class: 'input-group' }, pathInput, btn('Añadir', 'outline-secondary', add)), err);
}

function filesSection(ctx) {
  const { project } = ctx.state, a = resolve(project), files = buildFiles(project), paths = Object.keys(files);
  if (!(ctx.state.selected in files)) ctx.state.selected = 'SKILL.md';
  const sel = ctx.state.selected, edited = sel in project.edits;
  const gen = generateSkillMd(a, paths.filter((p) => p !== 'SKILL.md'));
  const editor = h('textarea', { id: 'file-editor', class: 'form-control code', rows: 18, spellcheck: 'false', maxLength: 200000, 'aria-label': `Contenido de ${sel}`, value: files[sel], oninput: (e) => { project.edits[sel] = e.target.value; ctx.touch(); } });
  const tree = h('div', { class: 'file-tree', role: 'list', 'aria-label': 'Archivos que se descargarán' },
    h('div', { class: 'tree-row root', role: 'listitem' }, h('span', { class: 'tree-glyph' }, '▾'), h('span', { class: 'folder-name' }, `${skillName(a)}/`)),
    paths.map((p) => h('div', { class: `tree-row child${p === sel ? ' selected' : ''}`, role: 'listitem' }, h('span', { class: 'tree-glyph' }, '▤'),
      h('button', { type: 'button', class: 'file-btn', 'aria-current': p === sel ? 'true' : null, onclick: () => { ctx.state.selected = p; void ctx.render(); } }, p),
      p in project.edits ? h('span', { class: 'badge text-bg-secondary' }, 'EDITADO') : null)));
  return h('div', { class: 'mt-4' }, h('h3', { class: 'h5' }, 'Contenido de los archivos'),
    h('p', { class: 'text-body-secondary small' }, 'Edita cualquier archivo. Las marcas TODO son pendientes reales: complétalas o quítalas. Lo que edites manda sobre la plantilla.'),
    h('div', { class: 'preview-grid' }, tree, h('div', {}, editor,
      edited ? btn('Regenerar desde respuestas', 'outline-secondary', () => { delete project.edits[sel]; ctx.touch(); void ctx.render(); }, { sm: true, cls: 'mt-2' }) : null,
      sel === 'SKILL.md' ? h('div', { class: 'mt-3' }, h('h4', { class: 'h6' }, 'Origen de cada sección (versión generada)'), h('ul', { class: 'list-unstyled small' }, gen.sections.map((s) => h('li', { class: 'mb-1' }, originBadge(s.origin), ` ${s.title}`))),
        edited ? h('p', { class: 'small text-body-secondary' }, 'Editaste este archivo: ya no se actualiza con las respuestas.') : null) : null)));
}

export function renderProposal(ctx) {
  return h('section', { class: 'panel', 'aria-labelledby': 'view-title' },
    panelHead('ETAPA 4 DE 6 · PROPUESTA', 'Editable'),
    h('h2', { id: 'view-title', tabindex: '-1' }, 'Archivos y contenido propuestos'),
    alertBox('secondary', 'Propuesta armada con plantillas locales a partir de tus respuestas. Solo incluye archivos que tus respuestas justifican; nada se descarga aún.'),
    archSection(ctx), filesSection(ctx),
    h('div', { class: 'form-foot' }, btn('← Preguntas', 'outline-secondary', () => ctx.go('questions')), btn('Continuar a los ejemplos →', 'primary', () => ctx.go('examples'))));
}
