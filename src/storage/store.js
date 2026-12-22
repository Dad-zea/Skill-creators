// Persistencia local validada e inyectable. Los fallos se devuelven como resultados.
import { parseImport } from '../domain/project.js';

const PREFIX = 'skilllab:v1:';
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

function storageError(error) {
  return error?.name === 'QuotaExceededError'
    ? 'No hay espacio suficiente en el almacenamiento del navegador.'
    : 'No se pudo acceder al almacenamiento del navegador.';
}

function safeReadIndex(storage) {
  try {
    const raw = storage.getItem(`${PREFIX}index`);
    if (raw == null) return { ok: true, items: [] };
    const items = JSON.parse(raw);
    if (!Array.isArray(items) || items.some((item) =>
      !item || typeof item !== 'object' || Array.isArray(item) ||
      typeof item.id !== 'string' || !ID_PATTERN.test(item.id) ||
      typeof item.name !== 'string' || !Number.isFinite(item.updatedAt))) {
      return { ok: false, error: 'El índice de borradores está dañado. No se modificó para evitar ocultar proyectos guardados.' };
    }
    return { ok: true, items };
  } catch (error) {
    return { ok: false, error: error instanceof SyntaxError
      ? 'El índice de borradores está dañado. No se modificó para evitar ocultar proyectos guardados.'
      : storageError(error) };
  }
}

export function createStore(storage) {
  const guarded = (operation) => {
    try { return operation(); }
    catch (error) { return { ok: false, error: storageError(error) }; }
  };

  return {
    list: () => {
      const result = safeReadIndex(storage);
      return result.ok
        ? { ok: true, items: [...result.items].sort((a, b) => b.updatedAt - a.updatedAt) }
        : result;
    },

    load: (id) => guarded(() => {
      if (typeof id !== 'string' || !ID_PATTERN.test(id)) return { ok: false, error: 'Identificador de proyecto inválido.' };
      const raw = storage.getItem(`${PREFIX}p:${id}`);
      if (raw === null) return { ok: false, error: 'Proyecto no encontrado.' };
      const stored = JSON.parse(raw);
      const schemaVersion = Number.isInteger(stored?.schemaVersion) ? stored.schemaVersion : 1;
      const parsed = parseImport(JSON.stringify({ app: 'skilllab', schemaVersion, project: stored }));
      return parsed.ok
        ? { ok: true, project: { ...parsed.project, updatedAt: stored.updatedAt || parsed.project.updatedAt } }
        : { ok: false, error: `El borrador guardado está dañado: ${parsed.error}` };
    }),

    save: (project) => guarded(() => {
      if (!project || typeof project.id !== 'string' || !ID_PATTERN.test(project.id)) {
        return { ok: false, error: 'No se guardó: identificador de proyecto inválido.' };
      }
      const index = safeReadIndex(storage);
      if (!index.ok) return index;

      const now = Date.now();
      const savedProject = { ...project, updatedAt: now };
      const projectKey = `${PREFIX}p:${savedProject.id}`;
      const indexKey = `${PREFIX}index`;
      const lastKey = `${PREFIX}last`;
      const oldValues = [projectKey, indexKey, lastKey].map((key) => [key, storage.getItem(key)]);
      const nextIndex = index.items.filter((item) => item.id !== savedProject.id);
      nextIndex.push({ id: savedProject.id, name: savedProject.name, updatedAt: now });

      try {
        storage.setItem(projectKey, JSON.stringify(savedProject));
        storage.setItem(indexKey, JSON.stringify(nextIndex));
        storage.setItem(lastKey, savedProject.id);
        return { ok: true, savedAt: now };
      } catch (error) {
        // localStorage no ofrece transacciones: intenta restaurar las claves previas.
        for (const [key, oldValue] of oldValues) {
          try {
            if (oldValue === null) storage.removeItem(key);
            else storage.setItem(key, oldValue);
          } catch { /* Preserva el error original si el navegador rechaza también la restauración. */ }
        }
        return { ok: false, error: storageError(error) };
      }
    }),

    remove: (id) => guarded(() => {
      if (typeof id !== 'string' || !ID_PATTERN.test(id)) return { ok: false, error: 'Identificador de proyecto inválido.' };
      const index = safeReadIndex(storage);
      if (!index.ok) return index;
      storage.removeItem(`${PREFIX}p:${id}`);
      storage.setItem(`${PREFIX}index`, JSON.stringify(index.items.filter((item) => item.id !== id)));
      if (storage.getItem(`${PREFIX}last`) === id) storage.removeItem(`${PREFIX}last`);
      return { ok: true };
    }),

    lastId: () => guarded(() => ({ ok: true, id: storage.getItem(`${PREFIX}last`) })),
  };
}
