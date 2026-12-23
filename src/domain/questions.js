// Definición declarativa de las preguntas. La ramificación son reglas fijas sobre las respuestas.
import { hasAudienceCue } from './intake.js';

const text = (a, ...ids) => ids.map((i) => a[i] || '').join('\n');
const YN = [{ value: 'yes', label: 'Sí' }, { value: 'no', label: 'No' }];

export const TARGETS = [
  { value: 'claude-code', label: 'Claude Code', help: 'Flujos de trabajo desde el entorno de código.' },
  { value: 'claude', label: 'Claude en general', help: 'Uso en la experiencia de Claude, sin herramientas de desarrollo.' },
  { value: 'portable', label: 'Agent Skills portable', help: 'Compatibilidad con varios entornos; solo campos básicos.' },
  { value: 'unsure', label: 'Aún no lo sé', help: 'Se genera en formato portable y queda pendiente.' },
];
export const LANGS = [{ value: 'es', label: 'Español' }, { value: 'en', label: 'English' }, { value: 'pt', label: 'Português' }, { value: 'fr', label: 'Français' }];
export const DOMAIN_IDS = ['dSoftware', 'dCommunity', 'dAcademic', 'dLab', 'dMixed'];
export const SECURITY_IDS = ['securityApproach', 'secSystem', 'secGoal', 'secEvidence', 'secAccess', 'secReport', 'secAuthSystem', 'secAuthorization', 'secInScope', 'secOutOfScope', 'secRules'];
export const SECURITY_APPROACHES = [
  { value: 'defensiva', label: 'Defensiva', help: 'Hardening, monitoreo, detección, respuesta a incidentes, gestión de vulnerabilidades, revisión de controles y análisis de evidencias autorizadas.' },
  { value: 'ofensiva', label: 'Ofensiva autorizada / laboratorio', help: 'Solo pruebas controladas en sistemas propios, laboratorios o entornos con autorización explícita y alcance definido. Elegir esta opción no asume que tienes autorización.' },
  { value: 'ambas', label: 'Ambos enfoques', help: 'Mantiene separados el alcance defensivo y el ofensivo; no combina permisos ni procedimientos por inferencia.' },
];
const isSecurity = (a) => a.projectType === 'ciberseguridad';
const type = (v) => (a) => a.projectType === v;
const secApproach = (v) => (a) => a.projectType === 'ciberseguridad' && a.securityApproach === v;

export const QUESTIONS = [
  { id: 'user', short: 'Quién la usará y en qué contexto', type: 'textarea', required: true, label: '¿Quién usará la skill y en qué contexto?', help: 'Se pregunta porque tu descripción no menciona a quién va dirigida.', showIf: (a) => !hasAudienceCue(a.description || a.purpose) },
  { id: 'activate', short: 'Cuándo debe activarse', type: 'textarea', required: true, label: '¿Cuándo debe activarse?', help: 'Situaciones o frases típicas que deberían dispararla. Una por línea.' },
  { id: 'notActivate', short: 'Cuándo no debe activarse', type: 'textarea', required: true, label: '¿Cuándo NO debe activarse?', help: 'Casos cercanos que deben quedar fuera.' },
  { id: 'steps', short: 'Qué acciones debe realizar', type: 'textarea', required: true, label: '¿Qué acciones debe realizar, en orden?', help: 'Un paso por línea.' },
  { id: 'limits', short: 'Qué límites debe respetar', type: 'textarea', required: true, label: '¿Qué límites y condiciones debe respetar?', help: 'Qué no debe hacer o inventar, y cuándo debe detenerse.' },
  { id: 'userDecisions', short: 'Decisiones del usuario', type: 'textarea', label: '¿Qué decisiones debe dejar a la persona?', help: 'Opcional. Por ejemplo: aprobar cambios, elegir entre opciones.' },
  { id: 'output', short: 'Formato de salida', type: 'textarea', required: true, label: '¿Qué formato de salida se espera?', help: 'Estructura, longitud, tipo de archivo o tono.' },
  { id: 'dSoftware', type: 'textarea', label: 'Software: ¿qué elementos debe tener en cuenta (repositorio, tecnologías, entornos, entregas)?', help: 'Opcional. Aparece porque indicaste software o producto digital.', showIf: type('software') },
  { id: 'dCommunity', type: 'textarea', label: 'Iniciativa comunitaria: ¿quiénes participan, qué recursos hay y qué acuerdos deben respetarse?', help: 'Opcional. Aparece porque indicaste iniciativa comunitaria.', showIf: type('community') },
  { id: 'dAcademic', type: 'textarea', label: 'Proyecto académico: ¿qué entregables, fechas, normas de citación o evaluadores existen?', help: 'Opcional. Aparece porque indicaste proyecto académico.', showIf: type('academic') },
  { id: 'dLab', type: 'textarea', label: 'Laboratorio técnico: ¿qué equipos, condiciones de seguridad y registros de resultados deben considerarse?', help: 'Opcional. Aparece porque indicaste laboratorio técnico.', showIf: type('lab') },
  { id: 'dMixed', type: 'textarea', label: 'Varios tipos de proyecto: ¿qué cambia entre ellos y qué debe preguntar la skill primero?', help: 'Opcional. Aparece porque indicaste varios tipos o cualquiera.', showIf: type('mixed') },
  { id: 'securityApproach', type: 'choice', options: SECURITY_APPROACHES, required: true, label: '¿Qué enfoque de ciberseguridad tiene esta skill?', help: 'El enfoque ofensivo solo aplica a sistemas propios, laboratorios o entornos con autorización explícita y alcance definido. Elegir esta categoría no asume que tienes autorización.', showIf: isSecurity },
  { id: 'secSystem', type: 'textarea', label: 'Sistema o entorno que se analizará', required: true, help: 'Sistema, red o entorno objeto del análisis defensivo.', showIf: (a) => secApproach('defensiva')(a) || secApproach('ambas')(a) },
  { id: 'secGoal', type: 'textarea', label: 'Objetivo defensivo', required: true, help: 'Por ejemplo: hardening, monitoreo, detección, respuesta a incidentes, gestión de vulnerabilidades o revisión de controles.', showIf: (a) => secApproach('defensiva')(a) || secApproach('ambas')(a) },
  { id: 'secEvidence', type: 'textarea', label: 'Fuentes de evidencia disponibles', help: 'Registros, reportes de vulnerabilidades, capturas u otras evidencias autorizadas.', showIf: (a) => secApproach('defensiva')(a) || secApproach('ambas')(a) },
  { id: 'secAccess', type: 'textarea', label: 'Límites de acceso y tratamiento de datos', help: 'Qué datos se pueden tocar, quién accede y cómo se protegen.', showIf: (a) => secApproach('defensiva')(a) || secApproach('ambas')(a) },
  { id: 'secReport', type: 'textarea', label: 'Formato esperado del informe', help: 'Estructura y alcances del informe de seguridad.', showIf: (a) => !!a.securityApproach },
  { id: 'secAuthSystem', type: 'textarea', label: 'Sistema o laboratorio autorizado', help: 'Solo sistemas propios, laboratorios o entornos con autorización explícita y alcance definido.', showIf: (a) => secApproach('ofensiva')(a) || secApproach('ambas')(a) },
  { id: 'secAuthorization', type: 'textarea', label: 'Autorización y alcance definido', required: true, help: '¿Quién autorizó, qué cubre y hasta cuándo es válida la autorización?', showIf: (a) => secApproach('ofensiva')(a) || secApproach('ambas')(a) },
  { id: 'secInScope', type: 'textarea', label: 'Activos incluidos', help: 'Sistemas, redes o archivos dentro del alcance de la prueba.', showIf: (a) => secApproach('ofensiva')(a) || secApproach('ambas')(a) },
  { id: 'secOutOfScope', type: 'textarea', label: 'Activos excluidos', help: 'Qué está expresamente fuera de alcance.', showIf: (a) => secApproach('ofensiva')(a) || secApproach('ambas')(a) },
  { id: 'secRules', type: 'textarea', label: 'Reglas de participación y restricciones', help: 'Horarios, herramientas permitidas, entregables y límites de la prueba.', showIf: (a) => secApproach('ofensiva')(a) || secApproach('ambas')(a) },
  { id: 'materials', type: 'textarea', label: '¿Hay ejemplos, referencias o materiales disponibles?', help: 'Opcional. Describe o pega lo que tengas; no se descarga ni ejecuta nada.' },
  { id: 'hasKnowledge', short: 'Si necesita conocimiento de consulta', type: 'choice', options: YN, required: true, label: '¿Necesita consultar conocimiento largo que no cabe en SKILL.md?', help: 'Aparece porque mencionaste referencias, guías o similares.',
    showIf: (a) => /referenc|gu[ií]a|norma|cat[aá]logo|document|manual|ejemplo|glosario/i.test(text(a, 'materials', 'steps')) },
  { id: 'knowledgeDesc', type: 'textarea', label: '¿Qué contendría ese conocimiento de consulta?', showIf: (a) => a.hasKnowledge === 'yes' },
  { id: 'hasTemplates', short: 'Si parte de una plantilla', type: 'choice', options: YN, required: true, label: '¿La salida parte de una plantilla o archivo base?', help: 'Aparece porque mencionaste plantillas o un formato fijo.',
    showIf: (a) => /plantilla|template|formato fijo|archivo base|logo/i.test(text(a, 'output', 'materials')) },
  { id: 'templatesDesc', type: 'textarea', label: '¿Qué plantilla o archivo base se usaría?', showIf: (a) => a.hasTemplates === 'yes' },
  { id: 'hasScript', short: 'Si conviene un script', type: 'choice', options: YN, required: true, label: '¿Hay un cálculo o comprobación exacta que se repite y conviene dejar en un script?', help: 'Aparece porque tus pasos mencionan tareas mecánicas.',
    showIf: (a) => /calcul|valid|convert|script|automatiz|parse/i.test(text(a, 'steps', 'output')) },
  { id: 'scriptDesc', type: 'textarea', label: '¿Qué haría exactamente ese script (entrada y salida)?', showIf: (a) => a.hasScript === 'yes' },
  { id: 'independent', short: 'Si son tareas independientes', type: 'choice', options: YN, required: true, label: '¿Hay tareas que se usarían por separado, con activadores distintos?', help: 'Aparece porque escribiste seis o más pasos.',
    showIf: (a) => String(a.steps || '').split(/\n/).filter((l) => l.trim()).length >= 6 },
  { id: 'independentDesc', type: 'textarea', label: '¿Cuáles son esas tareas independientes? (una por línea)', showIf: (a) => a.independent === 'yes' },
  { id: 'target', short: 'Entorno de destino', type: 'choice', options: TARGETS, required: true, label: '¿En qué entorno quieres usar esta skill?', help: 'Define qué convenciones priorizar. Puedes dejarlo pendiente.' },
  { id: 'language', short: 'Idioma de los archivos', type: 'choice', options: LANGS, required: true, label: '¿En qué idioma deben estar los archivos generados?', help: 'La interfaz sigue en español.' },
];

// Campos de la etapa 1 (no son preguntas) que también se guardan en answers.
export const INTAKE_FIELDS = ['description', 'projectType', 'skillName'];
export const visibleQuestions = (answers) => QUESTIONS.filter((q) => !q.showIf || q.showIf(answers));
export const questionById = (id) => QUESTIONS.find((q) => q.id === id);
export const isAnswered = (v) => typeof v === 'string' && v.trim() !== '';

// Respuestas vigentes: descarta las de preguntas que dejaron de ser visibles (en cascada).
export function effective(answers) {
  const a = { ...answers };
  for (let i = 0; i < QUESTIONS.length; i++) {
    const hidden = QUESTIONS.filter((q) => q.showIf && !q.showIf(a) && q.id in a);
    if (!hidden.length) break;
    hidden.forEach((q) => delete a[q.id]);
  }
  return a;
}
