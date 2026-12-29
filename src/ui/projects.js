import { h, btn, download } from './dom.js';
import { createProject, serializeExport } from '../domain/project.js';

export async function renderProjects(ctx) {
  const { state, api } = ctx;
  let items = [];
  const listRes = await api.listProjects();
  if (listRes.ok) items = listRes.items;
  const cur = state.project;
  const options = [
    ...items.map((i) => ({ id: i.id, name: i.name })),
    ...(!state.demo && !items.some((i) => i.id === cur.id)
      ? [{ id: cur.id, name: `${cur.name} (sin guardar)` }]
      : []),
  ];
  const select = h('select', {
    id: 'proj-select', class: 'form-select', disabled: state.demo,
    onchange: (e) => void ctx.open(e.target.value),
  }, state.demo ? h('option', {}, 'Ejemplo de demostración (no guardado)') : options.map((o) => h('option', { value: o.id, selected: o.id === cur.id }, o.name)));
  const rename = h('input', {
    id: 'proj-name', class: 'form-control', type: 'text', value: cur.name, maxLength: 120,
    onchange: (e) => { cur.name = e.target.value.trim() || 'Proyecto sin nombre'; void ctx.touch(true); ctx.refreshChrome(); },
  });
  const fileIn = h('input', {
    id: 'proj-import', type: 'file', accept: '.json,application/json', class: 'visually-hidden',
    onchange: async (e) => {
      const f = e.target.files[0]; e.target.value = '';
      if (!f) return;
      if (f.size > 1_000_000) { ctx.say('Importación cancelada: el archivo supera 1 MB.'); return; }
      const r = parseImport(await f.text());
      if (!r.ok) { ctx.say(`Importación cancelada: ${r.error}`); return; }
      const exists = items.some((i) => i.id === r.project.id) || (!state.demo && cur.id === r.project.id);
      if (exists && !(await ctx.confirm({
        title: 'Reemplazar borrador',
        body: `Ya existe un proyecto con este identificador ("${r.project.name}"). Si continúas, se reemplaza con el archivo importado y se pierden sus cambios actuales.`,
        ok: 'Reemplazar', danger: true,
      }))) { ctx.say('Importación cancelada: no se reemplazó nada.'); return; }
      await ctx.adopt(r.project);
      ctx.say(`Borrador "${r.project.name}" importado.`);
    },
  });
  const exportJson = () => {
    download(new Blob([serializeExport(cur)], { type: 'application/json' }), `${cur.name.replace(/[^\w-]+/g, '_')}.skilllab.json`);
    ctx.say('Se inició la descarga del borrador en JSON. Contiene tus respuestas: no lo subas a un repositorio si son privadas.');
  };
  const del = async () => {
    if (await ctx.confirm({
      title: 'Eliminar proyecto',
      body: `¿Eliminar "${cur.name}"? Esta acción no se puede deshacer.`,
      ok: 'Eliminar', danger: true,
    })) await ctx.remove();
  };

  const importFromLocalStorage = async () => {
    const PREFIX = 'skilllab:v1:p:';
    const keys = Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));
    const valid = [];
    const invalid = [];
    const duplicates = [];
    const conflicts = [];

    // Leer localStorage SOLO para lectura; no se modifica ni se borra.
    for (const k of keys) {
      try {
        const raw = localStorage.getItem(k);
        if (!raw) continue;
        const stored = JSON.parse(raw);
        const schemaVersion = Number.isInteger(stored?.schemaVersion) ? stored.schemaVersion : 1;
        const payload = JSON.stringify({ app: 'skilllab', schemaVersion, project: stored });

        // Validar en el servidor (Python) antes de importar.
        const r = await api.importProject({ project: stored });
        if (!r.ok) {
          invalid.push({ key: k, name: stored?.name || 'desconocido', error: r.error || 'Validación falló en el servidor.' });
          continue;
        }
        const proj = r.project;
        const existing = items.find((i) => i.id === proj.id);
        if (existing) {
          // Mismo ID: comparar contenido para decidir duplicado exacto vs conflicto.
          const sameContent = JSON.stringify(existing) === JSON.stringify(proj);
          if (sameContent) {
            duplicates.push({ id: proj.id, name: proj.name });
          } else {
            conflicts.push({ id: proj.id, name: proj.name, newName: `${proj.name} (importado)`, proj });
          }
        } else {
          valid.push(proj);
        }
      } catch (err) {
        invalid.push({ key: k, name: 'desconocido', error: err.message });
      }
    }

    // Construir resumen comprensible.
    let summary = `Borradores encontrados en localStorage: ${keys.length}\n`;
    summary += `Válidos para importar: ${valid.length}\n`;
    if (invalid.length) summary += `Inválidos (se omiten, no se modifica localStorage): ${invalid.length}\n`;
    if (duplicates.length) summary += `Duplicados exactos (se omiten, ya existen en SQLite): ${duplicates.length}\n`;
    if (conflicts.length) summary += `Conflictos (mismo ID, contenido distinto; se guardan con nuevo ID): ${conflicts.length}\n`;
    summary += '\n¿Desea continuar?';

    if (!valid.length && !conflicts.length && !duplicates.length) {
      ctx.say(`No hay borradores nuevos para importar.${invalid.length ? ` ${invalid.length} inválido(s).` : ''}`);
      return;
    }

    const confirm = await ctx.confirm({
      title: 'Importar borradores de localStorage',
      body: summary,
      ok: 'Importar', danger: false,
    });
    if (!confirm) return;

    let imported = 0;
    for (const proj of valid) {
      try {
        await api.saveProject(proj);
        imported++;
      } catch { /* ignorar errores individuales */ }
    }
    for (const c of conflicts) {
      const newId = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
      const projCopy = { ...c.proj, id: newId, name: c.newName };
      try {
        await api.saveProject(projCopy);
        imported++;
      } catch { /* ignorar */ }
    }

    // Reporte final de la importación.
    let report = `Importación completada: ${imported} borrador(es) guardado(s) en SQLite.\n`;
    if (duplicates.length) report += `Omitidos por duplicado exacto: ${duplicates.length}\n`;
    if (invalid.length) report += `Omitidos por inválidos: ${invalid.length}\n`;
    if (conflicts.length) report += `Reasignados con nuevo ID por conflicto: ${conflicts.length}\n`;
    report += '\nlocalStorage se mantiene intacto como respaldo.';
    ctx.say(report);

    // Recargar lista desde SQLite.
    void ctx.render();
  };

  return h('details', {
    class: 'panel projects mb-3', open: state.projectsOpen,
    ontoggle: (e) => { state.projectsOpen = e.target.open; },
  },
    h('summary', { class: 'fw-semibold' }, 'Proyectos y borradores'),
    h('div', { class: 'row g-3 my-1' },
      h('div', { class: 'col-md-6' },
        h('label', { for: 'proj-select', class: 'form-label small fw-semibold' }, 'Abrir proyecto'), select),
      h('div', { class: 'col-md-6' },
        h('label', { for: 'proj-name', class: 'form-label small fw-semibold' }, 'Nombre del proyecto'), rename)),
    h('div', { class: 'd-flex flex-wrap gap-2 my-2' },
      btn('Nuevo proyecto', 'outline-secondary', () => void ctx.adopt(createProject(`Proyecto ${items.length + 1}`))),
      btn('Probar con ejemplo: organizar proyectos', 'outline-secondary', () => ctx.startDemo()),
      btn('Exportar JSON', 'outline-secondary', exportJson),
      btn('Importar desde localStorage', 'outline-secondary', () => void importFromLocalStorage()),
      btn('Respaldar SQLite', 'outline-secondary', () => void api.backupDatabase()),
      h('label', {
        class: 'btn btn-outline-secondary', for: 'proj-import', tabindex: '0', role: 'button',
        onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileIn.click(); } },
      }, 'Importar JSON'), fileIn,
      h('input', {
        id: 'proj-restore', type: 'file', accept: '.sqlite,.db', class: 'visually-hidden',
        onchange: async (e) => {
          const f = e.target.files[0]; e.target.value = '';
          if (!f) return;
          const ok = await ctx.confirm({
            title: 'Restaurar base de datos',
            body: '¿Restaurar la base de datos SQLite desde este archivo? Se reemplazará la base actual. Esta acción no se puede deshacer.',
            ok: 'Restaurar', danger: true,
          });
          if (!ok) return;
          const r = await api.restoreDatabase(f);
          if (r.ok) {
            ctx.say('Base de datos restaurada. Recargando...');
            void ctx.render();
          } else {
            ctx.say(`Error al restaurar: ${r.error}`);
          }
        },
      }),
      h('label', {
        class: 'btn btn-outline-secondary', for: 'proj-restore', tabindex: '0', role: 'button',
        onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); document.getElementById('proj-restore').click(); } },
      }, 'Restaurar SQLite'),
      btn('Eliminar proyecto', 'outline-danger', del, { disabled: state.demo })),
    h('p', { class: 'small text-body-secondary mb-0' }, 'Los borradores se guardan en el servidor local (SQLite). Exporta JSON para tener una copia de respaldo.'));
}
