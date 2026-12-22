// Constructor DOM mínimo con clases de Bootstrap. Nunca usa innerHTML: el texto entra como nodo de texto.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (['value', 'checked', 'disabled', 'hidden', 'rows', 'id', 'name', 'type', 'open', 'accept', 'maxLength'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) { if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid))); }
  return el;
}
export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
export const btn = (label, variant, onclick, o = {}) => h('button', { type: 'button', class: `btn btn-${variant}${o.sm ? ' btn-sm' : ''}${o.cls ? ' ' + o.cls : ''}`, onclick, disabled: o.disabled, 'aria-label': o.aria }, label);
export const ORIGIN = { respuestas: ['DE TUS RESPUESTAS', 'text-bg-success'], sugerencia: ['SUGERENCIA', 'text-bg-info'], pendiente: ['PENDIENTE', 'text-bg-warning'] };
export const originBadge = (o) => h('span', { class: `badge ${ORIGIN[o][1]}` }, ORIGIN[o][0]);
export const alertBox = (variant, ...kids) => h('div', { class: `alert alert-${variant}`, role: variant === 'danger' ? 'alert' : 'status' }, kids);
export function panelHead(pill, tag) { return h('div', { class: 'panel-top' }, h('span', { class: 'step-pill' }, pill), tag ? h('span', { class: 'optional-tag' }, tag) : null); }
export function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
