// Utilidades de texto puras.
const STOP = new Set('el la los las de del para que y a en un una con por al se lo su sus mi mis tu'.split(' '));

export function slugify(text, max = 64) {
  return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max).replace(/-+$/g, '');
}

export function deriveName(skillName, purpose) {
  if (slugify(skillName)) return slugify(skillName);
  const words = String(purpose || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)).slice(0, 4);
  return slugify(words.join('-')) || 'mi-skill';
}

export const lines = (t) => String(t || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
export const stripBullet = (l) => l.replace(/^(\d+[.)]|[-*•])\s+/, '');
export const firstSentence = (t) => (String(t || '').trim().split(/(?<=[.!?])\s/)[0] || '').replace(/\s+/g, ' ');
export const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim().replace(/[.;\s]+$/, '');
