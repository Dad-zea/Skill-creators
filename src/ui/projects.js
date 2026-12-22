import { h, btn, download } from './dom.js';
import { createProject, parseImport, serializeExport } from '../domain/project.js';

export function renderProjects(ctx) {
  const { state, store } = ctx;
  const items = store.list().items || [];
  const cur = state.project;
  const options = [...items.map((i) => ({ id: i.id, name: i.name })), ...(!state.demo && !items.some((i) => i.id === cur.id) ? [{ id: cur.id, name: `${cur.name} (sin guardar)` }] : [])];
  const select = h('select', { id: 'proj-select', class: 'form-select', disabled: state.demo, onchange: (e) => ctx.open(e.target.value) },
    state.demo ? h('option', {}, 'Ejemplo de demostración (no guardado)') : options.map((o) => h('option', { value: o.id, selected: o.id === cur.id }, o.name)));
  const rename = h('input', { id: 'proj-name', class: 'form-control', type: 'text', value: cur.name, maxLength: 120, onchange: (e) => { cur.name = e.target.value.trim() || 'Proyecto sin nombre'; ctx.touch(true); ctx.refreshChrome(); } });
  const fileIn = h('input', { id: 'proj-import', type: 'file', accept: '.json,application/json', class: 'visually-hidden', onchange: async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (f.size > 1_000_000) { ctx.say('Importación cancelada: el archivo supera 1 MB.'); return; }
    const r = parseImport(await f.text());
    if (!r.ok) { ctx.say(`Importación cancelada: ${r.error}`); return; }
    const exists = items.some((i) => i.id === r.project.id) || (!state.demo && cur.id === r.project.id);
    if (exists && !(await ctx.confirm({ title: 'Reemplazar borrador', body: `Ya existe un proyecto con este identificador ("${r.project.name}"). Si continúas, se reemplaza con el archivo importado y se pierden sus cambios actuales.`, ok: 'Reemplazar', danger: true }))) { ctx.say('Importación cancelada: no se reemplazó nada.'); return; }
    ctx.adopt(r.project); ctx.say(`Borrador "${r.project.name}" importado.`);
  } });
  const exportJson = () => { download(new Blob([serializeExport(cur)], { type: 'application/json' }), `${cur.name.replace(/[^\w-]+/g, '_')}.skilllab.json`); ctx.say('Se inició la descarga del borrador en JSON. Contiene tus respuestas: no lo subas a un repositorio si son privadas.'); };
  const del = async () => { if (await ctx.confirm({ title: 'Eliminar proyecto', body: `¿Eliminar "${cur.name}"? Esta acción no se puede deshacer.`, ok: 'Eliminar', danger: true })) ctx.remove(); };

  return h('details', { class: 'panel projects mb-3', open: state.projectsOpen, ontoggle: (e) => { state.projectsOpen = e.target.open; } },
    h('summary', { class: 'fw-semibold' }, 'Proyectos y borradores'),
    h('div', { class: 'row g-3 my-1' },
      h('div', { class: 'col-md-6' }, h('label', { for: 'proj-select', class: 'form-label small fw-semibold' }, 'Abrir proyecto'), select),
      h('div', { class: 'col-md-6' }, h('label', { for: 'proj-name', class: 'form-label small fw-semibold' }, 'Nombre del proyecto'), rename)),
    h('div', { class: 'd-flex flex-wrap gap-2 my-2' },
      btn('Nuevo proyecto', 'outline-secondary', () => ctx.adopt(createProject(`Proyecto ${items.length + 1}`))),
      btn('Probar con ejemplo: organizar proyectos', 'outline-secondary', () => ctx.startDemo()),
      btn('Exportar JSON', 'outline-secondary', exportJson),
      h('label', { class: 'btn btn-outline-secondary', for: 'proj-import', tabindex: '0', role: 'button', onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileIn.click(); } } }, 'Importar JSON'), fileIn,
      btn('Eliminar proyecto', 'outline-danger', del, { disabled: state.demo })),
    h('p', { class: 'small text-body-secondary mb-0' }, 'Los borradores se guardan solo en este navegador: no se sincronizan ni se envían a ningún servidor, y se pierden si borras los datos del sitio. Exporta JSON para tener una copia.'));
}
