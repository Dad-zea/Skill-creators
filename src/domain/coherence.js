// Reglas de coherencia entre campos. Son avisos informativos: no bloquean
// la aprobación ni la descarga, solo sugieren revisar el texto.
export function checkCoherence(a) {
  const info = [];
  const description = String(a.purpose || a.description || '');
  const activate = String(a.activate || '');
  const notActivate = String(a.notActivate || '');
  const steps = String(a.steps || '');

  const trim = (s) => String(s || '').trim();

  // La descripción del frontmatter debe ser breve: no copiar ejemplos completos.
  if (trim(activate) && trim(description).includes(trim(activate))) {
    info.push({
      id: 'desc-copies-activate',
      field: 'description',
      msg: 'La descripción repite el ejemplo de activación casi íntegro. Escríbela más breve, sin los ejemplos completos.',
      phrase: `Descripción: "${trim(description).slice(0, 120)}..." · Activación: "${trim(activate).slice(0, 120)}..."`,
    });
  }
  if (trim(notActivate) && trim(description).includes(trim(notActivate))) {
    info.push({
      id: 'desc-copies-notActivate',
      field: 'description',
      msg: 'La descripción repite el ejemplo de no activación.',
      phrase: `Descripción: "${trim(description).slice(0, 120)}..." · No activación: "${trim(notActivate).slice(0, 120)}..."`,
    });
  }

  // Los pasos no deben repetir el propósito; deben ser acciones concretas.
  if (trim(steps) && trim(description) && trim(steps) === trim(description)) {
    info.push({
      id: 'steps-duplicate-purpose',
      field: 'steps',
      msg: 'Los pasos duplican el propósito. Escribe acciones concretas paso a paso, sin repetir la descripción.',
      phrase: `Propósito: "${trim(description).slice(0, 120)}" · Pasos: "${trim(steps).slice(0, 120)}"`,
    });
  }

  return { info };
}
