const STORAGE_KEY = "skilllab.draft.v1";

export function loadDraft() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (value?.schemaVersion !== 1 || typeof value.target !== "string") return null;
    return value;
  } catch {
    return null;
  }
}

export function saveDraft(target) {
  const draft = {
    schemaVersion: 1,
    target,
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  return draft;
}

export function clearDraft() {
  localStorage.removeItem(STORAGE_KEY);
}
