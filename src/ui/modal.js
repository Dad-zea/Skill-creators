// Confirmación con el modal de Bootstrap (reemplaza a window.confirm). Devuelve una promesa booleana.
import { h } from './dom.js';

export function confirmDialog({ title, body, ok = 'Aceptar', danger = false }) {
  return new Promise((resolve) => {
    const okBtn = h('button', { type: 'button', class: `btn ${danger ? 'btn-danger' : 'btn-primary'}` }, ok);
    const el = h('div', { class: 'modal fade', tabindex: '-1', 'aria-labelledby': 'cm-title', 'aria-hidden': 'true' },
      h('div', { class: 'modal-dialog modal-dialog-centered' }, h('div', { class: 'modal-content' },
        h('div', { class: 'modal-header' }, h('h2', { class: 'modal-title fs-5', id: 'cm-title' }, title), h('button', { type: 'button', class: 'btn-close', 'data-bs-dismiss': 'modal', 'aria-label': 'Cerrar' })),
        h('div', { class: 'modal-body' }, body),
        h('div', { class: 'modal-footer' }, h('button', { type: 'button', class: 'btn btn-outline-secondary', 'data-bs-dismiss': 'modal' }, 'Cancelar'), okBtn))));
    document.body.append(el);
    const modal = new window.bootstrap.Modal(el);
    let result = false;
    okBtn.addEventListener('click', () => { result = true; modal.hide(); });
    el.addEventListener('hidden.bs.modal', () => { el.remove(); resolve(result); });
    modal.show();
  });
}
