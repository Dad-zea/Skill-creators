// Etapa 1: tipos de trabajo y comprobación de la descripción inicial (reglas locales simples).
export const PROJECT_TYPES = [
  { value: 'software', label: 'Software o producto digital' },
  { value: 'community', label: 'Iniciativa comunitaria' },
  { value: 'academic', label: 'Proyecto académico' },
  { value: 'lab', label: 'Laboratorio técnico' },
  { value: 'ciberseguridad', label: 'Ciberseguridad' },
  { value: 'mixed', label: 'Varios tipos o cualquiera' },
  { value: 'none', label: 'No aplica / otro' },
];
export const typeLabel = (v) => PROJECT_TYPES.find((t) => t.value === v)?.label || 'Sin indicar';

const AUDIENCE = /usuari|cliente|estudiante|alumno|profesor|docente|equipo|grupo|voluntari|investigador|coordinador|l[ií]der|personas|gestor|dirigid|lo usar|la usar|quienes? (lo|la) use/i;
const PROBLEM = /problema|dificult|necesit|falta|desorden|cuesta|resolver|ayud|evitar|ordenar|organizar/i;
export const hasAudienceCue = (text) => AUDIENCE.test(String(text || ''));

export function checkDescription(text) {
  const t = String(text || '').trim();
  const words = t ? t.split(/\s+/).length : 0;
  const missing = [], hints = [];
  if (words < 8 || t.length < 40) missing.push(`Describe la skill con al menos una o dos frases (mínimo 8 palabras; llevas ${words}).`);
  if (t) {
    if (!PROBLEM.test(t)) hints.push('No encontré palabras que indiquen el problema que resuelve. Si ya lo escribiste de otra forma, ignora este aviso.');
    if (!AUDIENCE.test(t)) hints.push('No encontré a quién va dirigida; te lo preguntaremos en la etapa de preguntas.');
  }
  return { ok: missing.length === 0, missing, hints, words };
}
