import { h, clear, btn, alertBox } from './dom.js';
import { createStore } from '../storage/store.js';
import { createProject, newId } from '../domain/project.js';
import { stageStatus, STAGE_LIST } from '../domain/stages.js';
import { confirmDialog } from './modal.js';
import { demoProject } from './demo.js';
import { renderIntake } from './intake.js';
import { renderSummary } from './summary.js';
import { renderQuestions } from './questions.js';
import { renderProposal } from './proposal.js';
import { renderExamples } from './examples.js';
import { renderReview } from './review.js';
import { renderProjects } from './projects.js';
import { renderSide } from './side.js';

const VIEWS = { intake: renderIntake, summary: renderSummary, questions: renderQuestions, proposal: renderProposal, examples: renderExamples, review: renderReview };
const $ = (id) => document.getElementById(id);

let storeObj;
try { storeObj = createStore(window.localStorage); } catch { storeObj = createStore({ getItem: () => null, setItem() { throw new Error('x'); }, removeItem() {} }); }

const state = { project: null, stage: 'intake', demo: false, qid: null, selected: 'SKILL.md', savedAt: null, saveError: null, projectsOpen: false, reviewed: false };
let timer;

const ctx = {
  state, store: storeObj, confirm: confirmDialog,
  say(msg) { $('message').textContent = msg; },
  touch(now = false) {
    if (state.demo) { $('save-status').textContent = 'Ejemplo de demostración: no se guarda automáticamente.'; return; }
    state.saveError = null; $('save-status').textContent = 'Guardando…';
    clearTimeout(timer);
    const run = () => { const r = storeObj.save(state.project); if (r.ok) state.savedAt = r.savedAt; else state.saveError = r.error; ctx.refreshChrome(); ctx.refreshSide(); };
    if (now) run(); else timer = setTimeout(run, 400);
  },
  lock(stage) { return stageStatus(state.project).lock[stage]; },
  go(stage, focus = true) {
    const reason = ctx.lock(stage);
    if (reason) { ctx.say(`No se puede entrar a esa etapa todavía: ${reason}`); return; }
    state.stage = stage; state.project.stage = stage; ctx.say('');
    if (stage === 'proposal' || stage === 'examples') state.project.seen[stage] = true;
    ctx.touch(true); ctx.render(focus); window.scrollTo({ top: 0 });
  },
  render(focus = false) {
    clear($('view')).append(VIEWS[state.stage](ctx));
    clear($('projects')).append(renderProjects(ctx));
    ctx.refreshChrome(); ctx.refreshSide();
    if (focus) $('view-title')?.focus();
  },
  refreshSide() { clear($('side')).append(...renderSide(ctx)); ctx.refreshProgress(); },
  refreshProgress() {
    const s = stageStatus(state.project), n = Object.values(s.done).filter(Boolean).length;
    $('pct').textContent = `${s.pct}%`; $('progress-bar').style.width = `${s.pct}%`;
    $('progress-el').setAttribute('aria-valuenow', String(s.pct)); $('progress-el').setAttribute('aria-label', `Avance: ${s.pct}%`);
    $('progress-text').textContent = `${n} de ${STAGE_LIST.length} etapas completas`;
  },
  refreshChrome() {
    const n = state.project.name, i = STAGE_LIST.findIndex((v) => v[0] === state.stage), s = stageStatus(state.project);
    document.title = `SkillLab — ${n}`;
    $('crumb').textContent = state.demo ? 'Ejemplo de demostración' : n; $('side-name').textContent = state.demo ? 'Ejemplo (no guardado)' : n;
    $('kicker').textContent = `DISEÑO GUIADO · ETAPA ${i + 1} DE ${STAGE_LIST.length}`;
    $('save-status').textContent = state.demo ? 'Ejemplo de demostración: no se guarda automáticamente.' : state.saveError ? `No se pudo guardar: ${state.saveError} Exporta el JSON para no perder el trabajo.`
      : state.savedAt ? `Guardado en este navegador a las ${new Date(state.savedAt).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}` : 'Sin cambios guardados todavía';
    $('save-status').classList.toggle('text-danger', !!state.saveError);
    clear($('steps-list')).append(...STAGE_LIST.map(([id, label, sub], k) => {
      const locked = !!s.lock[id];
      return h('button', { type: 'button', class: `step${id === state.stage ? ' current' : ''}${locked ? ' locked' : ''}`, 'aria-current': id === state.stage ? 'step' : null, 'aria-disabled': locked ? 'true' : null, title: s.lock[id] || null, onclick: () => ctx.go(id) },
        h('span', { class: 'step-num' }, s.done[id] ? '✓' : String(k + 1)), h('span', {}, h('b', {}, label), h('small', {}, locked ? 'Bloqueada' : sub)));
    }));
    clear($('demo-banner'));
    if (state.demo) $('demo-banner').append(alertBox('info', h('div', { class: 'd-flex flex-wrap gap-2 align-items-center justify-content-between' },
      h('span', {}, h('b', {}, 'Ejemplo de demostración: organizar proyectos. '), 'Las opciones vienen precargadas; los textos quedan para que los escribas tú. No se guarda como proyecto.'),
      h('span', { class: 'd-flex gap-2' }, btn('Limpiar ejemplo y empezar una skill nueva', 'outline-secondary', () => ctx.clearDemo(), { sm: true }), btn('Guardar como proyecto', 'outline-secondary', () => ctx.saveDemo(), { sm: true })))));
  },
  show(project, demo = false) {
    clearTimeout(timer);
    state.project = project; state.demo = demo; state.qid = null; state.selected = 'SKILL.md'; state.reviewed = false; state.saveError = null;
    state.stage = demo || !ctx.lock(project.stage) ? project.stage : 'intake';
    ctx.render(true);
  },
  adopt(project) { const r = storeObj.save(project); state.savedAt = r.ok ? r.savedAt : null; ctx.show(project); },
  open(id) { const r = storeObj.load(id); if (!r.ok) { ctx.say(r.error); return; } state.savedAt = r.project.updatedAt; ctx.show(r.project); },
  remove() { storeObj.remove(state.project.id); const rest = storeObj.list().items || []; if (rest.length) ctx.open(rest[0].id); else ctx.show(createProject()); ctx.say('Proyecto eliminado.'); },
  startDemo() { ctx.show(demoProject(), true); ctx.say('Ejemplo de demostración cargado. No se guarda automáticamente.'); },
  async clearDemo() {
    if (await confirmDialog({ title: 'Limpiar ejemplo', body: 'Se descarta el ejemplo y lo que hayas escrito en él, y empiezas una skill nueva en blanco.', ok: 'Limpiar y empezar', danger: true })) { ctx.show(createProject()); ctx.say('Ejemplo descartado. Tienes una skill nueva en blanco.'); }
  },
  saveDemo() { const p = { ...state.project, id: newId(), name: 'Mi skill (desde el ejemplo)' }; ctx.adopt(p); ctx.say('El ejemplo se guardó como proyecto en este navegador.'); },
};

function boot() {
  const last = storeObj.lastId().id;
  const loaded = last && storeObj.load(last);
  if (loaded && loaded.ok) { state.savedAt = loaded.project.updatedAt; ctx.show(loaded.project); }
  else { ctx.show(createProject()); if (last) ctx.say(`No se pudo recuperar el último borrador: ${loaded?.error || 'error desconocido'}`); }
}
boot();
