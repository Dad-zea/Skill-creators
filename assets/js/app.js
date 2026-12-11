import { clearDraft, loadDraft, saveDraft } from "./storage.js";
import { getSelectedTarget, setSelectedTarget, showStatus } from "./view.js";

const form = document.querySelector("#question form");
const saveButton = document.querySelector("#save-draft");
const clearButton = document.querySelector("#clear-draft");

if (form && saveButton && clearButton) {
  const draft = loadDraft();
  if (draft) {
    setSelectedTarget(form, draft.target);
    const saved = new Date(draft.updatedAt);
    const when = Number.isNaN(saved.getTime()) ? "antes" : saved.toLocaleString();
    showStatus(`Borrador recuperado de este navegador (último guardado: ${when}).`, "saved");
  }

  form.addEventListener("change", () => {
    showStatus("Hay cambios sin guardar. Pulsa «Guardar borrador» para conservarlos.", "dirty");
  });

  saveButton.addEventListener("click", () => {
    try {
      saveDraft(getSelectedTarget(form));
      showStatus("Borrador guardado en este navegador. No se envió ni publicó.", "saved");
    } catch {
      showStatus("No se pudo guardar. Revisa si el navegador permite almacenamiento local.", "dirty");
    }
  });

  clearButton.addEventListener("click", () => {
    try {
      clearDraft();
      setSelectedTarget(form, "claude-code");
      showStatus("Borrador local borrado; se restauró la opción inicial.", "dirty");
    } catch {
      showStatus("No se pudo borrar el almacenamiento local del navegador.", "dirty");
    }
  });
}
