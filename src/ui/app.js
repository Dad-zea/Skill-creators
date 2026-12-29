import { h, clear, btn, alertBox } from './dom.js';
import { api } from './api.js';
import { createProject, newId } from '../domain/project.js';
import { STAGE_LIST } from '../domain/stages.js';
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

const state = { project: null, stage: 'intake', demo: false, qid: null, selected: 'SKILL.md', savedAt: null, saveError: null, projectsOpen: false, reviewed: false, saving: false, stageStatusCache: null };
let timer;

const ctx = {
  state, api, confirm: confirmDialog,
  say(msg) { $('message').textContent = msg; },
  async touch(now = false) {
    if (state.demo) { $('save-status').textContent = 'Ejemplo de demostración: no se guarda automáticamente.'; return; }
    state.saveError = null; $('save-status').textContent = 'Guardando…';
    clearTimeout(timer);
    const run = async () => {
      state.saving = true;
      try {
        const r = await api.saveProject(state.project);
        if (r.ok) {
          state.savedAt = r.project.updated_at;
          state.saving = false;
          state.stageStatusCache = r.status || state.stageStatusCache;
        } else {
          state.saveError = r.error;
          state.saving = false;
        }
      } catch (err) {
        state.saveError = err.message;
        state.saving = false;
      }
      ctx.refreshChrome(); ctx.refreshSide();
    };
    if (now) await run(); else timer = setTimeout(() => { void run(); }, 400);
  },
  async lock(stage) {
    const r = await api.stageStatus(state.project);
    if (!r.ok) {
      ctx.say(`Error del servidor local: ${r.error}. La aplicación requiere el servicio Python activo.`);
      return r.error || 'Servidor local no disponible.';
    }
    return r.status.lock[stage];
  },
  async go(stage, focus = true) {
    const reason = await ctx.lock(stage);
    if (reason) { ctx.say(`No se puede entrar a esa etapa todavía: ${reason}`); return; }
    state.stage = stage; state.project.stage = stage; ctx.say('');
    if (stage === 'proposal' || stage === 'examples') state.project.seen[stage] = true;
    await ctx.touch(true);
    await ctx.render(focus);
    window.scrollTo({ top: 0 });
  },
  async render(focus = false) {
    await ctx.refreshStageStatus();
    clear($('view')).append(VIEWS[state.stage](ctx));
    clear($('projects')).append(await renderProjects(ctx));
    ctx.refreshChrome(); await ctx.refreshSide();
    if (focus) $('view-title')?.focus();
  },
  async refreshStageStatus() {
    const r = await api.stageStatus(state.project);
    if (r.ok) {
      state.stageStatusCache = r.status;
    } else {
      ctx.say(`Error del servidor local: ${r.error}. La aplicación requiere el servicio Python activo.`);
    }
  },
  async refreshSide() { clear($('side')).append(...renderSide(ctx)); await ctx.refreshProgress(); },
  async refreshProgress() {
    const s = state.stageStatusCache || { done: {}, lock: {}, pct: 0 };
    const n = Object.values(s.done).filter(Boolean).length;
    $('pct').textContent = `${s.pct}%`; $('progress-bar').style.width = `${s.pct}%`;
    $('progress-el').setAttribute('aria-valuenow', String(s.pct)); $('progress-el').setAttribute('aria-label', `Avance: ${s.pct}%`);
    $('progress-text').textContent = `${n} de ${STAGE_LIST.length} etapas completas`;
  },
  async refreshChrome() {
    const n = state.project.name, i = STAGE_LIST.findIndex((v) => v[0] === state.stage), s = state.stageStatusCache || { done: {}, lock: {}, pct: 0 };
    document.title = `SkillLab — ${n}`;
    $('crumb').textContent = state.demo ? 'Ejemplo de demostración' : n; $('side-name').textContent = state.demo ? 'Ejemplo (no guardado)' : n;
    $('kicker').textContent = `DISEÑO GUIADO · ETAPA ${i + 1} DE ${STAGE_LIST.length}`;
    $('save-status').textContent = state.demo ? 'Ejemplo de demostración: no se guarda automáticamente.' : state.saving ? 'Guardando…' : state.saveError ? `No se pudo guardar: ${state.saveError} Exporta el JSON para no perder el trabajo.`
      : state.savedAt ? `Guardado en el servidor local a las ${new Date(state.savedAt).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}` : 'Sin cambios guardados todavía';
    $('save-status').classList.toggle('text-danger', !!state.saveError);
    clear($('steps-list')).append(...STAGE_LIST.map(([id, label, sub], k) => {
      const locked = !!s.lock[id];
      return h('button', { type: 'button', class: `step${id === state.stage ? ' current' : ''}${locked ? ' locked' : ''}`, 'aria-current': id === state.stage ? 'step' : null, 'aria-disabled': locked ? 'true' : null, title: s.lock[id] || null, onclick: () => void ctx.go(id) },
        h('span', { class: 'step-num' }, s.done[id] ? '✓' : String(k + 1)), h('span', {}, h('b', {}, label), h('small', {}, locked ? 'Bloqueada' : sub)));
    }));
    clear($('demo-banner'));
    if (state.demo) $('demo-banner').append(alertBox('info', h('div', { class: 'd-flex flex-wrap gap-2 align-items-center justify-content-between' },
      h('span', {}, h('b', {}, 'Ejemplo de demostración: organizar proyectos. '), 'Las opciones vienen precargadas; los textos quedan para que los escribas tú. No se guarda como proyecto.'),
      h('span', { class: 'd-flex gap-2' }, btn('Limpiar ejemplo y empezar una skill nueva', 'outline-secondary', () => void ctx.clearDemo(), { sm: true }), btn('Guardar como proyecto', 'outline-secondary', () => void ctx.saveDemo(), { sm: true })))));
  },
  async show(project, demo = false) {
    clearTimeout(timer);
    state.project = project; state.demo = demo; state.qid = null; state.selected = 'SKILL.md'; state.reviewed = false; state.saveError = null;
    const locked = await ctx.lock(project.stage);
    state.stage = demo || !locked ? project.stage : 'intake';
    await ctx.render(true);
  },
  async adopt(project) {
    const r = await api.saveProject(project);
    state.savedAt = r.ok ? r.project.updated_at : null;
    ctx.show(project);
  },
  async open(id) {
    const r = await api.getProject(id);
    if (!r.ok) { ctx.say(r.error); return; }
    state.savedAt = r.project.updated_at;
    ctx.show(r.project);
  },
  async remove() {
    const r = await api.deleteProject(state.project.id);
    if (!r.ok) { ctx.say(r.error); return; }
    const list = await api.listProjects();
    const items = list.ok ? list.items : [];
    if (items.length) await ctx.open(items[0].id);
    else ctx.show(createProject());
    ctx.say('Proyecto eliminado.');
  },
  startDemo() { ctx.show(demoProject(), true); ctx.say('Ejemplo de demostración cargado. No se guarda automáticamente.'); },
  async clearDemo() {
    if (await confirmDialog({ title: 'Limpiar ejemplo', body: 'Se descarta el ejemplo y lo que hayas escrito en él, y empiezas una skill nueva en blanco.', ok: 'Limpiar y empezar', danger: true })) { ctx.show(createProject()); ctx.say('Ejemplo descartado. Tienes una skill nueva en blanco.'); }
  },
  saveDemo() { const p = { ...state.project, id: newId(), name: 'Mi skill (desde el ejemplo)' }; ctx.adopt(p); ctx.say('El ejemplo se guardó como proyecto en el servidor local.'); },
};

(async function boot() {
  try {
    const last = await api.lastProject();
    let loaded = null;
    if (last.ok && last.id) {
      const r = await api.getProject(last.id);
      if (r.ok) loaded = r;
    }
    if (loaded) { state.savedAt = loaded.project.updated_at; ctx.show(loaded.project); }
    else { ctx.show(createProject()); if (last.ok && last.id) ctx.say('No se pudo recuperar el último borrador.'); }
  } catch (err) {
    ctx.show(createProject());
    ctx.say('No se pudo conectar al servidor local. Trabaja sin conexión; exporta JSON para guardar.');
  }
})();
