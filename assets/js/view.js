const TARGETS = new Set(["claude-code", "claude", "portable", "unsure"]);

export function getSelectedTarget(form) {
  const selected = form.querySelector('input[name="target"]:checked')?.value;
  return TARGETS.has(selected) ? selected : "claude-code";
}

export function setSelectedTarget(form, target) {
  if (!TARGETS.has(target)) return;
  const input = form.querySelector(`input[name="target"][value="${CSS.escape(target)}"]`);
  if (input) input.checked = true;
}

export function showStatus(message, state = "saved") {
  const status = document.querySelector("#save-status");
  const draftState = document.querySelector("#draft-state");
  if (status) status.textContent = message;
  if (draftState) draftState.textContent = state === "saved" ? "Borrador local · guardado" : "Borrador local · sin guardar";
}
