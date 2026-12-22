// Huella simple para saber si lo aprobado sigue siendo lo mismo. No es una medida de seguridad.
export const hash = (s) => { let h = 5381; for (const c of String(s)) h = ((h << 5) + h + c.codePointAt(0)) >>> 0; return h.toString(36) + String(s).length.toString(36); };
export const filesFingerprint = (name, files) => hash(name + '\n' + Object.keys(files).sort().map((p) => `${p}\u0000${files[p]}`).join('\n\u0000\u0000\n'));
export const isApproved = (project, name, files) => !!(project.approval && project.approval.hash === filesFingerprint(name, files));
export const isSummaryAccepted = (project, text) => !!(project.summary && project.summary.acceptedHash === hash(text));
