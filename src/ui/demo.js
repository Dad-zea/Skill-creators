// Ejemplo de demostración: carga solo opciones; los textos quedan en blanco con una sugerencia como placeholder.
import { createProject } from '../domain/project.js';

export const demoProject = () => {
  const p = createProject('Ejemplo: organizar proyectos', Date.now(), 'demo');
  Object.assign(p.answers, { projectType: 'mixed', skillName: 'organizar-proyectos', language: 'es', target: 'portable', independent: 'no', hasKnowledge: 'no', hasTemplates: 'no', hasScript: 'no' });
  return p;
};

export const DEMO_HINTS = {
  description: 'Ejemplo: Quiero una skill que ayude a organizar cualquier proyecto (una app, una iniciativa del barrio, un trabajo de clase o un laboratorio): ordenar objetivos, tareas, responsables y fechas. La usará quien coordine el proyecto.',
  user: 'Ejemplo: Quien coordina un proyecto y necesita ordenar el trabajo del equipo.',
  activate: 'Ejemplo: Cuando alguien pide organizar, planificar o ordenar un proyecto.',
  notActivate: 'Ejemplo: Cuando piden ejecutar el trabajo en sí o redactar un documento final.',
  steps: 'Ejemplo: Preguntar el objetivo del proyecto\nListar tareas y responsables\nProponer un orden y fechas',
  limits: 'Ejemplo: No inventar fechas ni responsables; preguntar si falta información.',
  userDecisions: 'Ejemplo: Prioridades, fechas límite y asignación de responsables.',
  output: 'Ejemplo: Un plan en tablas simples con tareas, responsables y fechas.',
  dMixed: 'Ejemplo: En software importan los entornos; en lo comunitario, los acuerdos; en lo académico, las entregas; en laboratorio, la seguridad.',
};
