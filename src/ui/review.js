import { h, panelHead, btn, alertBox, originBadge, download } from './dom.js';
import { resolve } from '../domain/resolve.js';
import { buildFiles, generateSkillMd, renderSkillMd, skillName, describe } from '../domain/generate.js';
import { validateSkill } from '../domain/validate.js';
import { currentExamples } from '../domain/examples.js';
import { analyze } from '../domain/gaps.js';
import { checkScope, skillMdSections } from '../domain/scope.js';
import { checkCoherence } from '../domain/coherence.js';
import { filesFingerprint, isApproved } from '../domain/approval.js';
import { makeZip, zipEntries } from '../export/zip.js';

const card = (title, items, empty, cls = '') => h('div', { class: 'col-md-4' }, h('div', { class: `border rounded-3 p-3 h-100 ${cls}` }, h('h3', { class: 'h6' }, title),
  items.length ? h('ul', { class: 'small ps-3 mb-0' }, items) : h('p', { class: 'small text-body-secondary mb-0' }, empty)));

// Título de sección de SKILL.md por campo (idioma de la interfaz: español).
const SECTION_TITLE = {
  purpose: 'Propósito', activate: 'Cuándo usarla', notActivate: 'Cuándo no usarla',
  steps: 'Pasos', limits: 'Límites y condiciones', output: 'Formato de salida',
};
// Qué líneas quitar de una sección según el tipo de instrucción que pierde la decisión.
const DROP_RE = { solo: /analiz[a-z]*|suger[a-z]*|recomend[a-z]*|no (crear|modificar|editar|ejecutar|publicar)[a-z]*|solo (informe|decir|mostrar|analizar)[a-z]*|sin (aplicar|hacer) cambios[a-z]*|sin modificar[a-z]*|solo dar sugerencias[a-z]*/i,
  accion: /implement[a-z]*|crear[a-z]*|editar[a-z]*|modificar[a-z]*|ejecutar[a-z]*|publicar[a-z]*|aplicar cambios[a-z]*|escrib[a-z]* (archivos?|c[oó]digo)[a-z]*|generar archivo[a-z]*|hacer cambios[a-z]*|aplicar[a-z]* cambios/i };

// Reconstruye el juego de archivos actuales aplicando ediciones de sección y edición completa de SKILL.md.
function currentFiles(ctx) {
  const { project } = ctx.state;
  const a = resolve(project), name = skillName(a);
  const desc = describe(a);
  const paths = Object.keys(buildFiles(project)).filter((p) => p !== 'SKILL.md');
  const gen = generateSkillMd(a, paths, { examples: currentExamples(project, a, name) });
  const files = { ...buildFiles(project) };
  delete files['SKILL.md'];
  files['SKILL.md'] = renderSkillMd(name, desc, gen.sections, project.sectionEdits || {});
  if ('SKILL.md' in project.edits) files['SKILL.md'] = project.edits['SKILL.md'];
  return { files, gen };
}

// Análisis sobre la versión final efectiva: lo que se aprobará y se descargará.
function assessment(ctx) {
  const { project } = ctx.state;
  const a = resolve(project), name = skillName(a);
  const { files } = currentFiles(ctx);
  const desc = describe(a);
  const r = analyze(a, project.pending);
  const { errors, warnings } = validateSkill(name, files);
  const scope = checkScope(a, files, project.scopeDecisions || {});
  const coherence = checkCoherence(a);
  // Una decisión registrada no desbloquea mientras el contenido siga contradiciéndose.
  const critical = scope.critical;
  const approved = isApproved(project, name, files);
  const stale = !!project.approval && !approved;
  return { project, a, name, files, desc, gen: currentFiles(ctx).gen, errors, warnings, scope, coherence, critical, r, approved, stale };
}

export function renderReview(ctx) {
  const { project } = ctx.state;
  const sectionEdits = project.sectionEdits || {};
  const scopeDecisions = project.scopeDecisions || {};
  const { files, errors, warnings, scope, coherence, critical, r, approved, stale, a, name, desc, gen } = assessment(ctx);
  const ex = currentExamples(project, a, name);
  const todos = Object.keys(files).filter((p) => /\bTODO \(/.test(files[p]));
  const time = (t) => new Date(t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  const canApprove = errors.length === 0 && critical.length === 0;

  const goToField = (field) => {
    if (field === 'purpose') { ctx.go('intake'); return; }
    ctx.state.qid = field;
    ctx.go('questions');
  };

  const approve = async () => {
    const fresh = assessment(ctx).files;
    if (!canApprove || errors.length > 0) { ctx.say('No se puede aprobar: corrige los errores y conflictos críticos del contenido final antes.'); await ctx.render(); return; }
    project.approval = { hash: filesFingerprint(name, fresh), at: Date.now() };
    ctx.state.reviewed = true;
    ctx.touch(true);
    ctx.say('Aprobado. Ya puedes descargar los archivos.');
    await ctx.render(true);
  };
  const unapprove = () => { project.approval = null; ctx.state.reviewed = false; ctx.touch(true); void ctx.render(); };
  const downloadZip = async () => {
    const fresh = assessment(ctx).files;
    const crit = assessment(ctx).critical.length;
    if (!isApproved(project, name, fresh) || crit > 0) { ctx.say('No se puede descargar: aprueba el contenido actual primero.'); await ctx.render(); return; }
    download(makeZip(zipEntries(name, fresh)), `${name}.zip`);
    ctx.say(`Se inició la descarga de ${name}.zip. Revisa la carpeta de descargas de tu navegador y ábrelo para comprobar su contenido.`);
  };
  const downloadSingle = async (p) => {
    const fresh = assessment(ctx).files;
    const crit = assessment(ctx).critical.length;
    if (!isApproved(project, name, fresh) || crit > 0) { ctx.say('No se puede descargar: aprueba el contenido actual primero.'); await ctx.render(); return; }
    download(new Blob([fresh[p]], { type: 'text/plain;charset=utf-8' }), `${name}--${p.replace(/\//g, '--')}`);
    ctx.say(`Se inició la descarga de ${p}. Revisa la carpeta de descargas.`);
  };

  let pendingDecision = null;
  const applyDecision = async () => {
    if (!pendingDecision) return;
    project.scopeDecisions = project.scopeDecisions || {};
    project.scopeDecisions['scope-conflict'] = pendingDecision;
    const conflict = scope.critical.find((c) => c.id === 'scope-conflict');
    if (!conflict) { ctx.touch(true); await ctx.render(); return; }
    // Tipo de la instrucción que prevalece.
    const prevailingPhrase = conflict.phrases.find((p) => p.field === pendingDecision);
    const prevailingKind = prevailingPhrase ? prevailingPhrase.kind : null;
    const losingKind = prevailingKind === 'solo' ? 'accion' : 'solo';
    const sections = skillMdSections(files['SKILL.md'] || '');
    let todoManual = [];
    for (const field of conflict.fields) {
      if (field === pendingDecision) continue;
      const title = SECTION_TITLE[field];
      if (!title || !sections[title]) { todoManual.push(field); continue; }
      const current = sections[title];
      const cleaned = current.split(/\n/).filter((l) => !DROP_RE[losingKind].test(l)).join('\n').replace(/\n*$/, '');
      if (cleaned === current) { todoManual.push(field); continue; }
      project.sectionEdits = project.sectionEdits || {};
      project.sectionEdits[title] = cleaned;
    }
    ctx.state.reviewed = false;
    ctx.touch(true);
    if (todoManual.length) {
      ctx.say(`Decisión registrada: prevalece "${pendingDecision}". Revisa y corrige manualmente el campo o los campos: ${todoManual.join(', ')}; el conflicto sigue bloqueando hasta que el contenido deje de contradecirse.`);
    } else {
      ctx.say(`Decisión aplicada: prevalece "${pendingDecision}". Se corrigió el contenido final; se recalcularon las validaciones.`);
    }
    pendingDecision = null;
    await ctx.render();
  };

  const editSection = (s) => {
    const current = sectionEdits[s.title] != null ? sectionEdits[s.title] : (s.body || '').trim();
    const edited = s.title in sectionEdits;
    const textarea = h('textarea', { class: 'form-control code', rows: 10, spellcheck: 'false',
      'aria-label': `Sección ${s.title}`, value: current,
      oninput: (e) => { project.sectionEdits = project.sectionEdits || {}; project.sectionEdits[s.title] = e.target.value; ctx.state.reviewed = false; ctx.touch(); void ctx.render(); } });
    const controls = [];
    if (edited) controls.push(btn('Descartar edición de esta sección', 'outline-secondary', () => {
      delete project.sectionEdits[s.title]; ctx.state.reviewed = false; ctx.touch(); void ctx.render();
    }, { sm: true, cls: 'mt-2' }));
    return h('div', { class: 'border rounded-3 p-3 mb-3 section-card' },
      h('div', { class: 'd-flex justify-content-between align-items-start mb-2' },
        h('div', {}, h('h4', { class: 'h6 mb-1' }, s.title), ' ', originBadge(s.origin)),
        controls),
      textarea);
  };

  const skillMdEdited = 'SKILL.md' in project.edits;
  const skillSections = skillMdEdited ? null : gen.sections.map((s) => skillMdEdited ? null : editSection(s)).filter(Boolean);

  const accordion = h('div', { class: 'accordion', id: 'files-acc' }, Object.keys(files).map((p, i) => {
    const isSkill = p === 'SKILL.md';
    const body = isSkill && !skillMdEdited
      ? h('div', {}, skillSections.length ? skillSections : h('p', { class: 'small text-body-secondary' }, 'Sin secciones generadas.'))
      : h('pre', { class: 'review-pre', tabindex: '0', 'aria-label': `Contenido de ${p}` }, files[p]);
    return h('div', { class: 'accordion-item' },
      h('h3', { class: 'accordion-header' }, h('button', { class: 'accordion-button collapsed', type: 'button', 'data-bs-toggle': 'collapse', 'data-bs-target': `#acc-${i}`, 'aria-expanded': 'false', 'aria-controls': `acc-${i}` }, `${name}/${p}`)),
      h('div', { id: `acc-${i}`, class: 'accordion-collapse collapse', 'data-bs-parent': '#files-acc' }, h('div', { class: 'accordion-body' }, body)));
  }));

  const conflictBlocks = critical.map((c) => {
    if (c.id === 'security-out-of-scope') {
      return h('div', { class: 'border border-danger rounded-3 p-3 mb-3', role: 'alert' },
        h('h4', { class: 'h6 text-danger' }, 'Contenido fuera del alcance autorizado (bloquea aprobación y descarga)'),
        h('p', { class: 'mb-2' }, c.msg),
        h('ul', { class: 'small mb-2' }, c.phrases.map((ph) => h('li', {}, h('code', {}, ph.label), ': ', h('em', {}, ph.phrase)))),
        h('p', { class: 'small text-body-secondary mb-2' }, 'Campos o archivos implicados: ', h('code', {}, c.fields.join(', '))),
        h('p', { class: 'small text-body-secondary mt-2' }, 'Este detector usa reglas de palabras clave, no comprensión semántica. Quita o corrige esas instrucciones del contenido final antes de aprobar.'));
    }
    const options = c.fields.map((f) => {
      const title = SECTION_TITLE[f] || f;
      return h('div', { class: 'form-check mb-1' },
        h('input', { class: 'form-check-input', type: 'radio', name: `decision-${c.id}`, id: `dec-${c.id}-${f}`, value: f,
          onchange: (e) => { if (e.target.checked) pendingDecision = f; } }),
        h('label', { class: 'form-check-label d-block', for: `dec-${c.id}-${f}` }, h('b', {}, title), ` (campo "${f}")`));
    });
    const decided = scopeDecisions['scope-conflict'];
    const hint = decided ? h('p', { class: 'small text-body-secondary' }, `Decisión registrada anteriormente: prevalece "${decided}". Aplícala de nuevo sobre el contenido actual si sigue contradiciéndose.`) : null;
    return h('div', { class: 'border border-danger rounded-3 p-3 mb-3', role: 'alert' },
      h('h4', { class: 'h6 text-danger' }, 'Conflicto crítico de alcance (el contenido todavía lo contradice)'),
      h('p', { class: 'mb-2' }, c.msg),
      h('ul', { class: 'small mb-2' }, c.phrases.map((ph) => h('li', {}, h('code', {}, ph.label), ' [', ph.source, ']: ', h('em', {}, ph.phrase)))),
      h('p', { class: 'small text-body-secondary mb-2' }, 'Campos implicados: ', h('code', {}, c.fields.join(', '))),
      hint,
      h('div', { class: 'mb-2' }, h('label', { class: 'form-label fw-semibold small' }, 'Elige qué instrucción prevalece (ninguna está seleccionada por defecto):'), options),
      h('div', { class: 'd-flex flex-wrap gap-2' },
        c.fields.map((f) => btn(`Corregir en "${SECTION_TITLE[f] || f}"`, 'outline-secondary', () => goToField(f.id || f), { sm: true })),
        btn('Aplicar decisión', 'outline-danger', applyDecision, { disabled: pendingDecision === null, sm: true })),
      c.resolution ? h('p', { class: 'small text-success mt-2' }, `Decisión registrada para trazabilidad: prevalece "${c.resolution}".`) : null,
      h('p', { class: 'small text-body-secondary mt-2' }, 'Este detector usa reglas de palabras clave, no comprensión semántica. La descarga y la aprobación quedan bloqueadas mientras el contenido final siga contradiciéndose. Corre el texto o aplica una decisión que lo elimine.'));
  });

  const coherenceBlocks = coherence.info.map((i) => h('div', { class: 'border border-info rounded-3 p-3 mb-3', role: 'note' },
    h('h4', { class: 'h6 text-info' }, 'Aviso de coherencia (no bloquea)'),
    h('p', { class: 'mb-1' }, i.msg),
    h('p', { class: 'small text-body-secondary mb-0' }, i.phrase || `Campo: ${i.field}`)));

  return h('section', { class: 'panel', 'aria-labelledby': 'view-title' },
    panelHead('ETAPA 6 DE 6 · REVISIÓN Y APROBACIÓN', approved ? 'Aprobado' : 'Sin aprobar'),
    h('h2', { id: 'view-title', tabindex: '-1' }, 'Revisa todo antes de descargar'),
    stale ? alertBox('warning', 'Cambiaste algo después de aprobar. La aprobación se anuló: revisa y aprueba de nuevo.') : null,
    errors.length ? alertBox('danger', h('b', {}, `Hay ${errors.length} error(es) que bloquean la aprobación:`), h('ul', { class: 'mb-0' }, errors.map((e) => h('li', {}, e.path ? h('code', {}, e.path) : null, ` ${e.msg}`)))) : null,
    critical.length ? alertBox('danger', h('b', {}, `Hay ${critical.length} conflicto(s) crítico(s) en el contenido final. No se puede aprobar ni descargar.`)) : null,
    coherenceBlocks,
    conflictBlocks,
    h('div', { class: 'row g-3 mb-3' },
      card('Supuestos', r.assumptions.map((t) => h('li', {}, t)), 'Ninguno.'),
      card('Datos pendientes', [...Object.keys(project.pending || {}).map((t) => h('li', {}, `Pregunta pendiente: ${t}`)), ...todos.map((p) => h('li', {}, h('code', {}, p), ' tiene marcas TODO'))], 'Nada pendiente.'),
      card('Avisos de validación', warnings.map((w) => h('li', {}, w.path ? h('code', {}, `${w.path} `) : null, w.msg)), 'Sin avisos.')),
    h('h3', { class: 'h5' }, 'Ejemplos ilustrativos', ' ', originBadge('sugerencia')),
    h('dl', { class: 'small mb-1' }, [['Cómo invocarla', ex.invoke], ['Sí debería activarse', ex.activate], ['No debería activarse', ex.noActivate]].flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v || h('em', { class: 'text-body-secondary' }, 'Sin escribir'))])),
    h('p', { class: 'small text-body-secondary mb-0' }, project.includeExamples ? 'Se incluirán en SKILL.md.' : 'No se incluyen en los archivos descargados.'),
    skillMdEdited ? alertBox('warning', 'SKILL.md está editado como archivo completo. Las ediciones por sección se aplican tras descartar esa edición completa.') : null,
    h('h3', { class: 'h5' }, 'Archivos que se descargarán'), accordion,
    h('div', { class: 'border rounded-3 p-3 mt-3' },
      approved ? alertBox('success', `Aprobado a las ${time(project.approval.at)}. Si cambias cualquier archivo o sección, habrá que aprobar de nuevo.`) : [
        h('div', { class: 'form-check mb-2' }, h('input', { class: 'form-check-input', type: 'checkbox', id: 'reviewed', checked: !!ctx.state.reviewed, onchange: (e) => { ctx.state.reviewed = e.target.checked; void ctx.render(); } }),
          h('label', { class: 'form-check-label', for: 'reviewed' }, 'Revisé los archivos, los supuestos, los datos pendientes y los conflictos de alcance, y quiero aprobar este contenido.')),
        btn('Aprobar contenido', 'primary', approve, { disabled: errors.length > 0 || critical.length > 0 || !ctx.state.reviewed })],
      approved ? h('div', {}, h('div', { class: 'd-flex flex-wrap gap-2 mb-2' }, btn(`Descargar ${name}.zip`, 'primary', downloadZip), btn('Quitar aprobación', 'outline-secondary', unapprove)),
        h('details', {}, h('summary', { class: 'small' }, 'Descargar archivos por separado (sin carpetas)'), h('div', { class: 'd-flex flex-wrap gap-2 mt-2' }, Object.keys(files).map((p) => btn(p, 'outline-secondary', () => downloadSingle(p), { sm: true }))))) : null),
    h('div', { class: 'form-foot' }, btn('← Ejemplos', 'outline-secondary', () => ctx.go('examples'))));

}
