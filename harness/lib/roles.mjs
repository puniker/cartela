// Los cinco roles: qué agente usan, qué permisos tienen, qué deben devolver y qué no pueden hacer.
// Los permisos de Claude Code son la primera barrera; las reglas de este archivo, comprobadas con Git
// después de cada turno, son las que deciden. Un rol puede decir que ha terminado bien: si incumple
// una regla, el host no avanza.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { existsAt } from './git.mjs';

const text = { type: 'string' };
const texts = { type: 'array', items: text };
const object = (properties, required = Object.keys(properties)) => ({ type: 'object', additionalProperties: false, required, properties });

export const schemas = {
  idea: object({
    outcome: { enum: ['ready', 'block'] },
    summary: text,
    feature: object({ id: text, area: text, title: text, user_visible_behavior: text, depends_on: texts, ui: { type: 'boolean' }, verification: texts }),
    idea_markdown: text,
  }),
  clarifier: object({
    outcome: { enum: ['questions', 'ready', 'block'] },
    summary: text,
    questions: { type: 'array', items: object({ id: text, question: text, why: text, options: texts, recommended: text }) },
    spec_markdown: text,
    verification: texts,
  }, ['outcome', 'summary']),
  designer: object({ outcome: { enum: ['ready', 'block'] }, summary: text, design_markdown: text }),
  implementer: object({ outcome: { enum: ['passing', 'block'] }, summary: text, evidence: texts, files: texts, testing: text }),
  validator: object({ verdict: { enum: ['accept', 'revise', 'block'] }, summary: text, evidence: texts, files: texts, testing: text, repair_brief: text }),
};

// Ningún rol hace nada de esto, aunque lo pida una skill o una spec.
const GIT_WRITES = ['commit', 'push', 'merge', 'rebase', 'reset', 'checkout', 'switch', 'stash', 'worktree', 'branch', 'tag',
  'cherry-pick', 'revert', 'clean', 'restore', 'add', 'rm', 'mv', 'am', 'apply', 'config'].map((sub) => `Bash(git ${sub} *)`);
const DANGEROUS = ['Bash(docker *)', 'Bash(docker-compose *)', 'Bash(flyway *)', 'Bash(vercel *)', 'Bash(sudo *)', 'Bash(rm -rf *)',
  'Bash(curl *)', 'Bash(wget *)', 'Bash(ssh *)', 'Bash(scp *)', 'Bash(npx *)', 'Bash(npm *)', 'Bash(yarn *)',
  'Bash(pnpm dlx *)', 'Bash(pnpm add *)', 'Bash(pnpm remove *)', 'Bash(pnpm update *)', 'Bash(pnpm up *)', 'Bash(pnpm publish *)',
  'Bash(pnpm db:migrate *)', 'Bash(pnpm run db:migrate *)', 'Bash(pnpm --filter @cartela/api db:migrate *)',
  'Bash(pnpm --filter @cartela/api db:migrate:local *)', 'Bash(pnpm -F @cartela/api db:migrate *)', 'Bash(pnpm -F @cartela/api db:migrate:local *)'];
const SECRETS = ['Read(./**/.env)', 'Read(./**/.env.local)', 'Read(./**/.env.*.local)', 'Read(./**/.env.development)', 'Read(./**/.env.production)',
  // .env.example sí se puede editar (documenta las variables, sin valores); el resto de .env*, no.
  'Edit(./**/.env)', 'Edit(./**/.env.local)', 'Edit(./**/.env.*.local)', 'Edit(./**/.env.development)', 'Edit(./**/.env.production)', 'Edit(./**/.env.test)'];
const NO_DELEGATION = ['Agent', 'Task', 'WebFetch', 'WebSearch'];
const DOC_ONLY = ['Bash', 'Edit', 'Write', 'NotebookEdit', ...NO_DELEGATION];
const CHECKS = ['Bash(sh harness/gate.sh)', 'Bash(pnpm lint *)', 'Bash(pnpm typecheck *)', 'Bash(pnpm test *)',
  'Bash(pnpm --filter *)', 'Bash(pnpm -F *)', 'Bash(pnpm exec *)', 'Bash(pnpm install --frozen-lockfile *)',
  'Bash(git status *)', 'Bash(git diff *)', 'Bash(git log *)', 'Bash(git show *)', 'Bash(cd *)', 'Bash(ls *)', 'Bash(cat *)',
  'Bash(grep *)', 'Bash(find *)', 'Bash(head *)', 'Bash(tail *)', 'Bash(wc *)', 'Bash(node -v)', 'Bash(node --version)'];

export const roles = {
  // Los tres roles de documentos solo leen: devuelven el documento y lo guarda el host.
  idea: { agent: 'idea', skill: 'feature-idea', permissionMode: 'dontAsk', allowed: [], disallowed: [...DOC_ONLY, ...SECRETS], maxTurns: 60 },
  clarifier: { agent: 'clarifier', skill: 'feature-clarify', permissionMode: 'dontAsk', allowed: [], disallowed: [...DOC_ONLY, ...SECRETS], maxTurns: 80 },
  designer: { agent: 'designer', skill: 'feature-design', permissionMode: 'dontAsk', allowed: [], disallowed: [...DOC_ONLY, ...SECRETS], maxTurns: 80 },
  implementer: {
    agent: 'implementer', skill: 'feature-implement', permissionMode: 'acceptEdits', maxTurns: 250,
    allowed: ['Read', 'Grep', 'Glob', 'Edit', 'Write', 'Bash(mkdir *)', ...CHECKS],
    disallowed: [...GIT_WRITES, ...DANGEROUS, ...SECRETS, ...NO_DELEGATION,
      'Edit(./.claude/**)', 'Edit(./harness/**)', 'Edit(./docs/features/**)', 'Edit(./CLAUDE.md)', 'Edit(./AGENTS.md)'],
  },
  validator: {
    agent: 'validator', skill: 'feature-validate', permissionMode: 'dontAsk', maxTurns: 120,
    allowed: ['Read', 'Grep', 'Glob', ...CHECKS],
    disallowed: ['Edit', 'Write', 'NotebookEdit', ...GIT_WRITES, ...DANGEROUS, ...SECRETS, ...NO_DELEGATION],
  },
};

/** Comprueba la forma mínima del resultado (también cuando llega como texto y no como salida estructurada). */
export function checkShape(role, out) {
  const fail = (what) => { throw new Error(`${role}: resultado incompleto (${what})`); };
  if (!out || typeof out !== 'object') fail('no es un objeto');
  const textOk = (value) => typeof value === 'string';
  const listOk = (value) => Array.isArray(value) && value.every((item) => typeof item === 'string');
  if (!textOk(out.summary) || !out.summary.trim()) fail('falta summary');
  if (role === 'validator') {
    if (!['accept', 'revise', 'block'].includes(out.verdict)) fail('verdict debe ser accept, revise o block');
    if (!listOk(out.evidence) || !listOk(out.files)) fail('evidence y files deben ser listas de textos');
    if (out.verdict === 'accept' && !out.evidence.length) fail('un accept necesita evidencia');
    if (out.verdict === 'revise' && !out.repair_brief?.trim()) fail('un revise necesita repair_brief');
    return out;
  }
  const allowed = { idea: ['ready', 'block'], clarifier: ['questions', 'ready', 'block'], designer: ['ready', 'block'], implementer: ['passing', 'block'] }[role];
  if (!allowed.includes(out.outcome)) fail(`outcome debe ser ${allowed.join(', ')}`);
  if (out.outcome === 'block') return out;
  if (role === 'idea' && (!out.feature || !textOk(out.idea_markdown) || !out.idea_markdown.trim())) fail('falta feature o idea_markdown');
  if (role === 'clarifier' && out.outcome === 'questions' && (!Array.isArray(out.questions) || !out.questions.length)) fail('outcome questions sin preguntas');
  if (role === 'clarifier' && out.outcome === 'ready' && !out.spec_markdown?.trim()) fail('falta spec_markdown');
  if (role === 'designer' && !out.design_markdown?.trim()) fail('falta design_markdown');
  if (role === 'implementer' && (!listOk(out.evidence) || !out.evidence.length || !listOk(out.files))) fail('evidence y files deben ser listas, y evidence no puede estar vacía');
  return out;
}

const normalizePath = (path) => path.replace(/^\.\//, '');
const isEnvFile = (path) => /(^|\/)\.env($|\.)/.test(path) && !path.endsWith('.env.example');
const MIGRATIONS = 'apps/api/db/migrations';

/** Las reglas del implementer. Devuelve la lista de incumplimientos (vacía si todo está bien). */
export function implementerViolations({ cwd, id, touched, result, featuresBefore, featuresAfter, baseHead, allowDeps }) {
  const violations = [];
  for (const path of touched) {
    if (path.startsWith('.claude/') || path.startsWith('harness/') || path === 'CLAUDE.md' || path === 'AGENTS.md') violations.push(`ha tocado el arnés: ${path}`);
    else if (path.startsWith('docs/features/')) violations.push(`ha tocado documentos de features, que son del host y de los otros roles: ${path}`);
    else if (isEnvFile(path)) violations.push(`ha tocado un fichero de entorno: ${path}`);
    else if (!allowDeps && (path === 'pnpm-lock.yaml' || path.endsWith('package.json'))) violations.push(`ha cambiado dependencias (${path}); si la spec lo pide, relanza con --allow-deps`);
    else if (path.startsWith(`${MIGRATIONS}/`) && existsAt(cwd, path, baseHead)) violations.push(`ha modificado una migración ya existente: ${path}`);
  }
  // Una migración nueva no puede repetir el número de otra. Los duplicados que ya estaban en la base no
  // son cosa de esta feature (se avisan, pero no bloquean).
  try {
    const all = readdirSync(join(cwd, MIGRATIONS)).filter((name) => /^V\d+__.+\.sql$/.test(name));
    const version = (name) => Number(name.match(/^V(\d+)__/)[1]);
    const added = touched.filter((path) => path.startsWith(`${MIGRATIONS}/`) && !existsAt(cwd, path, baseHead)).map((path) => path.slice(MIGRATIONS.length + 1)).filter((name) => all.includes(name));
    for (const name of added) {
      const clash = all.filter((other) => other !== name && version(other) === version(name));
      if (clash.length) violations.push(`la migración nueva ${name} repite el número de ${clash.join(', ')}`);
      const highest = Math.max(0, ...all.filter((other) => !added.includes(other)).map(version));
      if (version(name) <= highest) violations.push(`la migración nueva ${name} no va después de la última existente (V${highest})`);
    }
  } catch { /* el proyecto no tiene carpeta de migraciones */ }
  const declared = new Set((result.files ?? []).map(normalizePath));
  const undeclared = touched.filter((path) => !declared.has(path));
  if (undeclared.length) violations.push(`no declara todo lo que ha cambiado: ${undeclared.join(', ')}`);
  if (!featuresAfter) violations.push('feature_list.json ya no cumple el contrato');
  else {
    const others = (list) => list.filter((feature) => feature.id !== id);
    if (!isDeepStrictEqual(others(featuresBefore), others(featuresAfter))) violations.push('ha cambiado otras features en feature_list.json');
    const stable = (feature) => feature && Object.fromEntries(Object.entries(feature).filter(([key]) => !['status', 'evidence', 'notes'].includes(key)));
    const before = featuresBefore.find((feature) => feature.id === id);
    const after = featuresAfter.find((feature) => feature.id === id);
    if (!after) violations.push(`ha quitado ${id} de feature_list.json`);
    else {
      if (!isDeepStrictEqual(stable(before), stable(after))) violations.push(`ha cambiado campos de ${id} que no son status, evidence ni notes`);
      if (after.status !== 'passing') violations.push(`ha dejado ${id} en «${after.status}» y debe quedar en «passing»`);
      if (!after.evidence.length) violations.push(`${id} no tiene evidencia en feature_list.json`);
    }
  }
  return violations;
}
