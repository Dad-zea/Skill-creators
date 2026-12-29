// Capa de acceso a la API local de SkillLab.
// Envuelve fetch hacia http://127.0.0.1:5173/api/... y devuelve objetos {ok, ...} o {ok: false, error}.
const BASE = "http://127.0.0.1:5173";

async function _json(method, path, body) {
  const opts = { method, headers: { "Content-Type": "application/json" } };
  if (body !== undefined) opts.body = JSON.stringify(body);
  try {
    const res = await fetch(`${BASE}${path}`, opts);
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}: ${res.statusText}`, status: res.status };
    }
    return { ok: true, ...(await res.json()) };
  } catch (err) {
    return { ok: false, error: `No se pudo conectar al servidor local (${err.message}).` };
  }
}

export const api = {
  // ── Proyectos ──
  listProjects: () => _json("GET", "/api/projects"),
  getProject: (id) => _json("GET", `/api/projects/${id}`),
  saveProject: (project) => _json("POST", "/api/projects/save", { project }),
  deleteProject: (id) => _json("DELETE", `/api/projects/${id}`),
  lastProject: () => _json("GET", "/api/projects/last"),
  importProject: (project) => _json("POST", "/api/projects/import", { project }),

  // ── Dominio ──
  stageStatus: (project) => _json("POST", "/api/stage-status", { project }),
  checkDescription: (text) => _json("POST", "/api/check-description", { text }),
  hasAudienceCue: (text) => _json("POST", "/api/has-audience-cue", { text }),
  visibleQuestions: (answers) => _json("POST", "/api/visible-questions", { answers }),
  effective: (answers) => _json("POST", "/api/effective", { answers }),
  analyze: (answers, pending = {}) => _json("POST", "/api/analyze", { answers, pending }),
  recommend: (answers) => _json("POST", "/api/recommend", { answers }),
  buildFiles: (project) => _json("POST", "/api/build-files", { project }),
  validateSkill: (name, files) => _json("POST", "/api/validate-skill", { name, files }),
  checkScope: (answers, files = {}, resolutions = {}) =>
    _json("POST", "/api/check-scope", { answers, files, resolutions }),
  checkCoherence: (answers) => _json("POST", "/api/check-coherence", { answers }),
  currentExamples: (project, answers, name) =>
    _json("POST", "/api/current-examples", { project, answers, name }),
  defaultExamples: (answers, name) =>
    _json("POST", "/api/default-examples", { answers, name }),
  filesFingerprint: (name, files) => _json("POST", "/api/files-fingerprint", { name, files }),
  isApproved: (project, name, files) =>
    _json("POST", "/api/is-approved", { project, name, files }),
  isSummaryAccepted: (project, text) =>
    _json("POST", "/api/is-summary-accepted", { project, files: { text } }),
  checkPath: (p) => _json("POST", "/api/check-path", { id: p }),
  health: () => _json("GET", "/api/health"),

  // ── Respaldo y restauración ──
  backupDatabase: () => fetch(`${BASE}/api/backup`).then(async (res) => {
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'skilllab-backup.sqlite';
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return { ok: true };
  }).catch((err) => ({ ok: false, error: `No se pudo descargar el respaldo: ${err.message}` })),

  restoreDatabase: (file) => {
    const form = new FormData();
    form.append('file', file);
    return fetch(`${BASE}/api/restore`, { method: 'POST', body: form }).then(async (res) => {
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      return res.json();
    }).catch((err) => ({ ok: false, error: `No se pudo restaurar: ${err.message}` }));
  },
};
