// Genera los archivos propuestos a partir de respuestas. Funciones puras.
import { tr } from './i18n.js';
import { recommend } from './architecture.js';
import { deriveName, lines, stripBullet, clean, firstSentence } from './text.js';
import { isAnswered, DOMAIN_IDS } from './questions.js';
import { resolve } from './resolve.js';
import { currentExamples } from './examples.js';

const todo = (t, what) => `TODO (${t.pending}): ${what}`;

export function skillName(a) { return deriveName(a.skillName, a.purpose); }

export function describe(a) {
  // Descripción breve del frontmatter: capacidad y contexto de activación, sin copiar ejemplos completos.
  const t = tr(a.language);
  const first = clean(firstSentence(a.purpose));
  const act = isAnswered(a.activate) ? firstSentence(clean(a.activate)) : '';
  const not = isAnswered(a.notActivate) ? firstSentence(clean(a.notActivate)) : '';
  const parts = [first ? `${first}.` : '', act ? `${t.use} ${act}.` : '', not ? `${t.notUse} ${not}.` : ''];
  return parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim().slice(0, 200);
}

export function generateSkillMd(a, includedPaths = [], opts = {}) {
  const t = tr(a.language);
  const name = skillName(a);
  const sections = [];
  const add = (title, origin, body) => sections.push({ title, origin, body });
  const answered = (v, title, fn) => (isAnswered(v) ? add(title, 'respuestas', fn(v)) : add(title, 'pendiente', todo(t, title)));

  answered(a.purpose, t.purpose, (v) => v.trim());
  answered(a.activate, t.when, (v) => lines(v).map((l) => `- ${stripBullet(l)}`).join('\n'));
  answered(a.notActivate, t.not, (v) => lines(v).map((l) => `- ${stripBullet(l)}`).join('\n'));
  if (isAnswered(a.user)) add(t.user, 'respuestas', a.user.trim());
  const dom = DOMAIN_IDS.find((id) => isAnswered(a[id]));
  if (dom) add(t.context, 'respuestas', a[dom].trim());
  answered(a.steps, t.steps, (v) => lines(v).map((l, i) => `${i + 1}. ${stripBullet(l)}`).join('\n'));
  answered(a.limits, t.limits, (v) => [...lines(v).map((l) => `- ${stripBullet(l)}`), `- ${t.noInvent}`].join('\n'));
  if (isAnswered(a.userDecisions)) add(t.decisions, 'respuestas', lines(a.userDecisions).map((l) => `- ${stripBullet(l)}`).join('\n'));
  else add(t.decisions, 'sugerencia', `- ${t.ask}`);
  answered(a.output, t.output, (v) => v.trim());
  if (a.projectType === 'ciberseguridad' && isAnswered(a.securityApproach)) add(t.security, 'respuestas', securityScopeText(a));
  if (opts.examples) {
    const e = opts.examples, ex = [[t.exInvoke, e.invoke], [t.exYes, e.activate], [t.exNo, e.noActivate]].filter(([, v]) => isAnswered(v));
    if (ex.length) add(t.examples, 'sugerencia', ex.map(([k, v]) => `- ${k}: ${v.trim()}`).join('\n'));
  }
  const labels = { 'references/': t.consult, 'assets/': t.template, 'scripts/': t.script };
  const res = includedPaths.filter((p) => p !== 'SKILL.md').map((p) => `- ${labels[Object.keys(labels).find((k) => p.startsWith(k))] || ''}: [${p}](${p})`.replace('- : ', '- '));
  if (res.length) add(t.res, 'sugerencia', res.join('\n'));

  const description = describe(a);
  const content = renderSkillMd(name, description, sections);
  return { content, description, sections: sections.map(({ title, origin, body }) => ({ title, origin, body })) };
}

// Arma el contenido de SKILL.md a partir de secciones con cuerpo. `edits` (título → texto) permite
// editar secciones individuales en la revisión final sin volver a etapas anteriores.
export function renderSkillMd(name, description, sections, edits = {}) {
  const fm = ['---', `name: ${name}`, `description: ${JSON.stringify(description)}`, '---', ''].join('\n');
  const body = [`# ${name}`, '', ...sections.map((s) => {
    const text = edits[s.title] != null ? String(edits[s.title]) : (s.body || '').trim();
    return [`## ${s.title}`, '', text, ''].join('\n');
  })].join('\n');
  return `${fm}\n${body}`.replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

export function generateAux(path, a) {
  const t = tr(a.language);
  if (path.startsWith('references/')) return `# ${t.refTitle}\n\n${isAnswered(a.knowledgeDesc) ? a.knowledgeDesc.trim() : ''}\n\n${todo(t, 'completar con el contenido real de consulta')}\n`;
  if (path.startsWith('assets/')) return `# ${t.tplTitle}\n\n${isAnswered(a.templatesDesc) ? a.templatesDesc.trim() : ''}\n\n${todo(t, 'pegar la plantilla real')}\n`;
  if (path.startsWith('scripts/')) {
    const d = isAnswered(a.scriptDesc) ? a.scriptDesc.trim().split('\n').map((l) => `# ${l}`).join('\n') : '';
    return `#!/usr/bin/env python3\n# ${todo(t, 'esqueleto sin implementar; revisar antes de usar')}\n${d}\nimport sys\n\n\ndef main():\n    raise NotImplementedError("Implementar antes de usar")\n\n\nif __name__ == "__main__":\n    sys.exit(main())\n`;
  }
  return '';
}

// Texto de la sección "Seguridad y alcance" de SKILL.md. Nunca inventa autorización:
// si la persona no indicó sistema, alcance o autorización, se declara como pendiente.
export function securityScopeText(a) {
  const approach = a.securityApproach || '';
  const p = (id) => isAnswered(a[id]) ? String(a[id]).trim() : '';
  const pend = (label) => `Pendiente: ${label} no indicado.`;
  const parts = [`Enfoque: ${SECURITY_LABELS[approach] || approach}.`];
  if (approach === 'defensiva' || approach === 'ambas') {
    parts.push(`Defensiva — Sistema/entorno: ${p('secSystem') || pend('sistema o entorno a analizar')}.`);
    parts.push(`Objetivo defensivo: ${p('secGoal') || pend('objetivo defensivo')}.`);
    parts.push(`Evidencia: ${p('secEvidence') || pend('fuentes de evidencia')}.`);
    parts.push(`Acceso y datos: ${p('secAccess') || pend('límites de acceso y tratamiento de datos')}.`);
  }
  if (approach === 'ofensiva' || approach === 'ambas') {
    parts.push(`Ofensiva autorizada / laboratorio — Solo sistemas propios, laboratorios o entornos con autorización explícita.`);
    parts.push(`Sistema/laboratorio autorizado: ${p('secAuthSystem') || pend('sistema o laboratorio autorizado')}.`);
    parts.push(`Autorización y alcance: ${p('secAuthorization') || pend('autorización y alcance definido')}.`);
    parts.push(`Activos incluidos: ${p('secInScope') || pend('activos incluidos')}.`);
    parts.push(`Activos excluidos: ${p('secOutOfScope') || pend('activos excluidos')}.`);
    parts.push(`Reglas de participación: ${p('secRules') || pend('reglas de participación')}.`);
  }
  if (approach === 'ambas') parts.push('Los alcances defensivo y ofensivo se mantienen separados; no se combinan permisos ni procedimientos por inferencia.');
  parts.push('Informe: ' + (p('secReport') || pend('formato esperado del informe')) + '.');
  parts.push('Esta skill no debe sugerir robo de credenciales, malware, evasión, persistencia, exfiltración, sabotaje ni ataques a sistemas o terceros sin autorización. Fuera del alcance declarado, solo análisis defensivo, recomendaciones generales o laboratorio autorizado.');
  return parts.join(' ');
}
const SECURITY_LABELS = { defensiva: 'Defensiva', ofensiva: 'Ofensiva autorizada / laboratorio', ambas: 'Ambos enfoques' };

// Archivos finales: recomendados (salvo excluidos) + personalizados, con ediciones manuales encima.
export function buildFiles(project) {
  const a = resolve(project), rec = recommend(a);
  const excluded = new Set(project.excluded || []);
  const aux = rec.files.filter((f) => !f.required && !excluded.has(f.path)).map((f) => f.path);
  const custom = Object.keys(project.custom || {});
  const files = {};
  const examples = project.includeExamples ? currentExamples(project, a, skillName(a)) : null;
  files['SKILL.md'] = generateSkillMd(a, [...aux, ...custom], { examples }).content;
  for (const p of aux) files[p] = generateAux(p, a);
  for (const p of custom) files[p] = project.custom[p];
  for (const [p, c] of Object.entries(project.edits || {})) if (p in files) files[p] = c;
  return files;
}
