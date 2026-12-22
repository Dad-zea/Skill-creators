// Validación previa a la exportación: nombre, descripción, estructura, rutas y enlaces.
const WIN_RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;
const BAD_EXT = /\.(exe|dll|bat|cmd|com|scr|msi|lnk|app|jar)$/i;
const TOP_DIRS = ['references', 'scripts', 'assets'];

export function checkPath(p) {
  if (typeof p !== 'string' || !p) return 'La ruta está vacía.';
  if (p.length > 150) return 'La ruta es demasiado larga.';
  if (/[\u0000-\u001f\u007f]/.test(p)) return 'La ruta contiene caracteres de control.';
  if (p.includes('\\')) return 'No se permiten barras invertidas.';
  if (p.startsWith('/') || /^[a-zA-Z]:/.test(p) || p.startsWith('~')) return 'No se permiten rutas absolutas.';
  if (/%2e|%2f|%5c/i.test(p)) return 'No se permiten secuencias codificadas.';
  const segs = p.split('/');
  for (const s of segs) {
    if (s === '' ) return 'La ruta tiene segmentos vacíos.';
    if (s === '..' || s === '.') return 'No se permite "." ni ".." en la ruta.';
    if (s.startsWith('.') || s.startsWith('-')) return `Nombre peligroso: "${s}".`;
    if (/[<>:"|?*]/.test(s) || /[. ]$/.test(s)) return `Nombre no válido: "${s}".`;
    if (WIN_RESERVED.test(s)) return `Nombre reservado: "${s}".`;
  }
  if (BAD_EXT.test(p)) return 'Extensión ejecutable no permitida.';
  return null;
}

export function parseFrontmatter(md) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/.exec(md);
  if (!m) return null;
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const k = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!k) continue;
    let v = k[2].trim();
    if (v.startsWith('"')) { try { v = JSON.parse(v); } catch { return { error: `Valor mal formado en "${k[1]}".` }; } }
    data[k[1]] = v;
  }
  return { data, body: md.slice(m[0].length) };
}

export function validateSkill(name, files) {
  const errors = [], warnings = [];
  const err = (msg, path) => errors.push({ msg, path }), warn = (msg, path) => warnings.push({ msg, path });
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name || '') || name.length > 64) err('El nombre debe usar minúsculas, números y guiones (máx. 64) y no empezar ni terminar con guion.');
  if (/anthropic|claude/i.test(name || '')) warn('El nombre contiene una palabra reservada en algunos entornos (anthropic/claude).');
  const paths = Object.keys(files);
  const seen = new Set();
  for (const p of paths) {
    const e = checkPath(p);
    if (e) err(e, p);
    if (seen.has(p.toLowerCase())) err('Ruta duplicada (sin distinguir mayúsculas).', p);
    seen.add(p.toLowerCase());
    if (p.includes('/') && !TOP_DIRS.includes(p.split('/')[0])) warn('Carpeta fuera de references/, scripts/ y assets/.', p);
    if (!p.includes('/') && p !== 'SKILL.md') warn('Archivo suelto en la raíz; muévelo a una carpeta de recursos.', p);
    if (!String(files[p]).trim()) warn('El archivo está vacío.', p);
    if (/\bTODO \(/.test(files[p])) warn('Contiene marcas TODO pendientes.', p);
  }
  const md = files['SKILL.md'];
  if (md === undefined) { err('Falta SKILL.md.'); return { errors, warnings }; }
  const fm = parseFrontmatter(md);
  if (!fm) err('SKILL.md debe empezar con frontmatter entre líneas "---".', 'SKILL.md');
  else if (fm.error) err(fm.error, 'SKILL.md');
  else {
    if (!fm.data.name) err('Falta "name" en el frontmatter.', 'SKILL.md');
    else if (fm.data.name !== name) err(`"name" (${fm.data.name}) no coincide con la carpeta (${name}).`, 'SKILL.md');
    const d = fm.data.description;
    if (!d) err('Falta "description" en el frontmatter.', 'SKILL.md');
    else {
      if (d.length > 1024) err('La descripción supera 1024 caracteres.', 'SKILL.md');
      if (/<[^>]+>/.test(d)) err('La descripción no puede contener etiquetas XML/HTML.', 'SKILL.md');
      if (d.length < 40) warn('Descripción muy corta; la activación puede fallar.', 'SKILL.md');
    }
  }
  if (md.split('\n').length > 500) warn('SKILL.md supera 500 líneas; considera moverlo a references/.', 'SKILL.md');
  const targets = new Set();
  for (const m of md.matchAll(/\]\(([^)\s]+)\)/g)) targets.add(m[1]);
  for (const m of md.matchAll(/`((?:references|scripts|assets)\/[^\s`]+)`/g)) targets.add(m[1]);
  for (const raw of targets) {
    if (/^(https?:|mailto:|#)/i.test(raw)) continue;
    const t = raw.split('#')[0];
    const e = checkPath(t);
    if (e) err(`Enlace inseguro "${raw}": ${e}`, 'SKILL.md');
    else if (!(t in files)) err(`SKILL.md referencia un archivo que no existe: ${t}`, 'SKILL.md');
  }
  return { errors, warnings };
}
