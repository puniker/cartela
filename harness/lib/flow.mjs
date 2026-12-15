// El proceso, escrito en código. Quién va después, qué se comprueba y cuándo decide una persona
// no lo decide ningún modelo: lo decide este archivo.
//
//   idea ──▶ clarifier ⇄ persona ──▶ commit de la spec en la base
//   run:  rama feat/<id> ──▶ designer ⇄ persona ──▶ implementer ──▶ validator ──▶ gate del host ──▶ commit
//                                                       ▲                │
//                                                       └──── revise ────┘   (máximo MAX_REPAIRS)
//   review: la persona integra (merge) o pide cambios (changes), que vuelven a pasar por los roles.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { buildArgs, runAgent } from './engine.mjs';
import { FEATURE_FILE, docPaths, findFeature, readFeatures, uniqueId, updateFeature, writeFeatures } from './features.mjs';
import { addWorktree, branchExists, changedFrom, commitPaths, currentBranch, existsAt, git, headCommit, isClean, removeWorktree, snapshot, touchedSince, trackedClean, tryGit } from './git.mjs';
import { answerQuestions, confirm, review } from './human.mjs';
import { REMINDER, answersPrompt, clarifyPrompt, designPrompt, ideaPrompt, implementPrompt, specFeedbackPrompt, validatePrompt } from './prompts.mjs';
import { checkShape, implementerViolations, roles, schemas } from './roles.mjs';
import { loadState, logPath, saveState } from './state.mjs';
import { clip, printDocument, say, step, warn } from './ui.mjs';

export const MAX_REPAIRS = 3;
export const MAX_CLARIFY_ROUNDS = 3;
export const MAX_QUESTIONS = 8;

/** Un fallo que para el flujo a propósito: el estado queda guardado para continuar después. */
export class HarnessStop extends Error {}

/** La raíz del repositorio principal. Desde dentro de un worktree de feature no se lanza el host. */
export function repoRoot(cwd = process.cwd()) {
  const root = tryGit(cwd, 'rev-parse', '--show-toplevel');
  if (!root) throw new Error('No estás dentro de un repositorio Git');
  const [gitDir, commonDir] = git(root, 'rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir').split('\n');
  if (resolve(gitDir) !== resolve(commonDir)) throw new Error(`Estás en un worktree de feature. Lanza el harness desde el repositorio principal: ${dirname(resolve(commonDir))}`);
  return root;
}

export const worktreesDir = (root, env) => resolve(env.HARNESS_WORKTREES ?? join(dirname(root), `${basename(root)}-worktrees`));
export const gateCommand = (env) => env.HARNESS_GATE ?? 'sh harness/gate.sh';

export function runGate(cwd, env, { quiet = false } = {}) {
  const command = gateCommand(env);
  if (!quiet) step('host', `gate: ${command}`);
  const run = spawnSync('sh', ['-c', command], { cwd, env, encoding: 'utf8', maxBuffer: 64_000_000, timeout: Number(env.HARNESS_GATE_TIMEOUT_MS ?? 30 * 60_000) });
  const output = `${run.stdout ?? ''}${run.stderr ?? ''}`;
  const tail = output.trim().split('\n').slice(-40).join('\n');
  return { ok: run.status === 0, status: run.status, tail };
}

// --- Llamar a un rol ---------------------------------------------------------------------------------

function progress(role) {
  return (event) => {
    if (event.kind === 'tool') {
      const input = event.input;
      const target = input.file_path ?? input.path ?? input.pattern ?? input.command ?? input.description ?? '';
      step(role, `${event.name}${target ? ` · ${clip(String(target), 110)}` : ''}`);
    } else if (event.kind === 'denied') step(role, 'permiso denegado por el arnés', 'warn');
    else if (event.kind === 'retry') step(role, 'error transitorio del proveedor; Claude Code reintenta', 'warn');
  };
}

async function callRole(ctx, roleName, { cwd, id, prompt, resume }) {
  const role = roles[roleName];
  const { root, env } = ctx;
  const base = {
    agent: role.agent, schema: schemas[roleName], permissionMode: role.permissionMode,
    allowed: role.allowed, disallowed: role.disallowed, maxTurns: role.maxTurns,
    model: env[`HARNESS_MODEL_${roleName.toUpperCase()}`] || env.HARNESS_MODEL || undefined,
  };
  const options = { cwd, env, onEvent: progress(roleName), timeoutMs: Number(env.HARNESS_ROLE_TIMEOUT_MS ?? 45 * 60_000) };
  step(roleName, `empieza (${role.agent} · skill ${role.skill})`);
  let run = await runAgent({ ...options, logFile: logPath(root, id, roleName), args: buildArgs({ ...base, prompt, resume }) });
  if (!run.structured && run.sessionId && !run.isError) {
    step(roleName, 'no ha devuelto el resultado estructurado; el host se lo recuerda', 'warn');
    run = await runAgent({ ...options, logFile: logPath(root, id, `${roleName}-reminder`), args: buildArgs({ ...base, prompt: REMINDER, resume: run.sessionId }) });
  }
  if (!run.structured) {
    throw new HarnessStop(`${roleName} no ha devuelto el resultado estructurado${run.isError ? ` (${run.subtype ?? 'error'}: ${clip(run.text, 300)})` : ''}`);
  }
  const out = checkShape(roleName, run.structured);
  if (run.denials.length) step(roleName, `${run.denials.length} llamada(s) denegada(s) por los permisos del rol`, 'warn');
  return { out, sessionId: run.sessionId, cost: run.cost, turns: run.turns, denials: run.denials.length };
}

/** Los roles de documentos solo leen. Si algo ha cambiado en disco, es un incumplimiento. */
function assertUntouched(role, cwd, before) {
  const touched = touchedSince(cwd, before);
  if (touched.length) throw new HarnessStop(`${role} ha modificado archivos y solo podía leer: ${touched.join(', ')}. Revísalos antes de seguir`);
}

function record(entry, roleName, call, extra = {}) {
  entry.history ??= [];
  entry.costs ??= {};
  if (call?.sessionId) entry.costs[call.sessionId] = call.cost; // el coste de una sesión reanudada ya es acumulado
  entry.history.push({
    round: entry.round ?? 0, role: roleName, at: new Date().toISOString(),
    outcome: call?.out?.verdict ?? call?.out?.outcome ?? extra.outcome, summary: call?.out?.summary ?? extra.summary ?? '',
    evidence: call?.out?.evidence ?? [], turns: call?.turns ?? 0, cost: call?.cost ?? 0, denials: call?.denials ?? 0, ...extra,
  });
}

const totalCost = (entry) => Object.values(entry.costs ?? {}).reduce((sum, cost) => sum + cost, 0);

function writeDoc(cwd, path, markdown) {
  mkdirSync(dirname(join(cwd, path)), { recursive: true });
  writeFileSync(join(cwd, path), `${markdown.trim()}\n`);
}

// --- modo conversación (--chat) ------------------------------------------------------------------------
// Sin terminal (Claude Code ejecutando el harness), cada decisión humana se guarda en el estado, se imprime
// tras PENDING_MARK como JSON y el comando termina. `pnpm harness reply` la responde y el flujo sigue.

export const PENDING_MARK = '=== HARNESS_PENDING ===';
export const IDEA_KEY = '_idea';

const replyHints = (key, what) => [
  `pnpm harness reply ${key} approve --chat${what ? `   (${what})` : ''}`,
  `pnpm harness reply ${key} changes "qué cambiar" --chat`,
  `pnpm harness reply ${key} stop --chat`,
];

/** Lo que espera una feature de la persona, o null si no espera nada. */
export function pendingView(root, id, entry) {
  if (!entry) return null;
  const cwd = entry.worktree && existsSync(entry.worktree) ? entry.worktree : root;
  const paths = docPaths(id);
  const doc = (path) => (existsSync(join(cwd, path)) ? readFileSync(join(cwd, path), 'utf8') : '');
  if (entry.clarify?.kind === 'questions') {
    return {
      kind: 'questions', round: entry.clarify.round, maxRounds: MAX_CLARIFY_ROUNDS,
      questions: entry.clarify.questions.map(({ id: question, ...rest }) => ({ id: question, question: rest.question, why: rest.why, options: rest.options, recommended: rest.recommended })),
      reply: `pnpm harness reply ${id} answers '{"<id de la pregunta>":"respuesta"}' --chat   (las que falten se responden con la recomendada)`,
    };
  }
  if (entry.clarify?.kind === 'spec') return { kind: 'spec', file: join(cwd, paths.spec), document: doc(paths.spec), reply: replyHints(id, entry.worktree ? '' : 'aprueba la spec y hace commit de la idea y la spec') };
  if (entry.awaiting === 'design') return { kind: 'design', file: join(cwd, paths.design), document: doc(paths.design), reply: replyHints(id) };
  if (entry.blocked) return { kind: 'blocked', stage: entry.stage, message: entry.blocked, worktree: entry.worktree, branch: entry.branch, next: `pnpm harness run ${id} --chat [--from implement|validate]` };
  if (entry.stage === 'review') {
    return {
      kind: 'review', branch: entry.branch, base: entry.base, worktree: entry.worktree, commits: entry.commits ?? [], round: entry.round,
      diff: `git -C ${root} diff ${entry.base}...${entry.branch}`, validator: entry.validation?.summary ?? '', testing: entry.validation?.testing ?? '',
      cost_usd: Number(totalCost(entry).toFixed(2)),
      next: [`pnpm harness merge ${id} --yes`, `pnpm harness changes ${id} "qué cambiar" --chat [--from spec|design|implement]`],
    };
  }
  return null;
}

function ideaView(pending) {
  return { kind: 'idea', document: pending.out.idea_markdown, feature: pending.out.feature, reply: replyHints(IDEA_KEY, 'guarda la idea en feature_list.json y docs/features/') };
}

export function emitPending(key, view) {
  if (!view) return;
  say(`\n${PENDING_MARK}\n${JSON.stringify({ key, ...view }, null, 2)}`);
}

/** Respuesta de la persona en modo conversación: approve, stop, changes (con feedback) o answers (con respuestas). */
export function parseReply(words, flags = {}) {
  const [action, ...rest] = words;
  if (action === 'approve' || action === 'stop') return { action };
  if (action === 'changes') {
    const feedback = rest.join(' ').trim();
    if (!feedback) throw new Error('Di qué hay que cambiar: pnpm harness reply <id> changes "…"');
    return { action, feedback };
  }
  if (action === 'answers') {
    const raw = flags.answers ? readFileSync(flags.answers, 'utf8') : rest.join(' ');
    let answers;
    try { answers = raw.trim() ? JSON.parse(raw) : {}; } catch (error) { throw new Error(`Las respuestas tienen que ser un objeto JSON {"q1":"…"}: ${error.message}`); }
    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) throw new Error('Las respuestas tienen que ser un objeto JSON {"q1":"…"}');
    return { action, answers };
  }
  throw new Error('Respuesta no válida. Usa: approve · stop · changes "…" · answers \'{"q1":"…"}\'');
}

// --- idea ----------------------------------------------------------------------------------------------

async function proposeIdea(ctx, { text, features, feedback, previous, draft }) {
  const { root } = ctx;
  const before = snapshot(root);
  const call = await callRole(ctx, 'idea', { cwd: root, id: '_ideas', prompt: ideaPrompt({ text, features, feedback, previous }) });
  assertUntouched('idea', root, before);
  record(draft, 'idea', call);
  if (call.out.outcome === 'block') throw new HarnessStop(`idea no puede proponer una feature: ${call.out.summary}`);
  return call.out;
}

function showIdea(out) {
  printDocument('Propuesta de idea', out.idea_markdown);
  const f = out.feature;
  say(`\nEntrada propuesta: ${f.id} · ${f.title} · área ${f.area} · ${f.ui ? 'con' : 'sin'} interfaz${f.depends_on.length ? ` · depende de ${f.depends_on.join(', ')}` : ''}`);
}

function saveIdea(ctx, state, out, draft) {
  const { root } = ctx;
  const features = readFeatures(root);
  const f = out.feature;
  const id = uniqueId(features, f.id);
  if (id !== f.id) warn(`El id «${f.id}» no era válido o ya existía: se usa «${id}»`);
  const known = new Set(features.map((feature) => feature.id));
  const dropped = f.depends_on.filter((dependency) => !known.has(dependency));
  if (dropped.length) warn(`Se ignoran dependencias que no existen: ${dropped.join(', ')}`);
  const paths = docPaths(id);
  writeDoc(root, paths.idea, out.idea_markdown);
  writeFeatures(root, [...features, {
    id, area: f.area, title: f.title, user_visible_behavior: f.user_visible_behavior,
    depends_on: f.depends_on.filter((dependency) => known.has(dependency)), ui: f.ui, status: 'idea',
    verification: f.verification, evidence: [], notes: 'Idea aprobada; pendiente de aclarar con el clarifier.',
  }]);
  state.features[id] = { ...draft, stage: 'idea' };
  saveState(root, state);
  say(`\n✔ Idea guardada: ${paths.idea} y entrada «${id}» en ${FEATURE_FILE}.\nSiguiente paso: pnpm harness clarify ${id}`);
  return id;
}

export async function ideaCommand(ctx, { text, yes = false, chat = false }) {
  const { root } = ctx;
  if (!text?.trim()) throw new Error('Describe la idea: pnpm harness idea "texto" (o --file ruta)');
  const features = readFeatures(root);
  const state = loadState(root);
  const draft = { history: [], costs: {}, round: 0 };
  let feedback;
  let previous;
  for (;;) {
    const out = await proposeIdea(ctx, { text, features, feedback, previous, draft });
    if (chat && !yes) {
      state.idea = { text, out, draft };
      saveState(root, state);
      emitPending(IDEA_KEY, ideaView(state.idea));
      return null;
    }
    showIdea(out);
    const decision = await review('¿Apruebas la idea?', { yes });
    if (decision.action === 'approve') return saveIdea(ctx, state, out, draft);
    if (decision.action === 'stop') { say('Idea descartada. No se ha guardado nada.'); return null; }
    feedback = decision.feedback;
    previous = out.idea_markdown;
  }
}

async function ideaReply(ctx, reply) {
  const { root } = ctx;
  const state = loadState(root);
  const pending = state.idea;
  if (!pending) throw new Error('No hay ninguna idea pendiente. Empieza con: pnpm harness idea "…" --chat');
  if (reply.action === 'stop') { delete state.idea; saveState(root, state); say('Idea descartada. No se ha guardado nada.'); return null; }
  if (reply.action === 'approve') { delete state.idea; return saveIdea(ctx, state, pending.out, pending.draft); }
  if (reply.action !== 'changes') throw new Error('La idea se responde con approve, changes "…" o stop');
  const out = await proposeIdea(ctx, { text: pending.text, features: readFeatures(root), feedback: reply.feedback, previous: pending.out.idea_markdown, draft: pending.draft });
  state.idea = { ...pending, out };
  saveState(root, state);
  emitPending(IDEA_KEY, ideaView(state.idea));
  return null;
}

// --- clarify -------------------------------------------------------------------------------------------

function appendClarifications(cwd, path, round, answered) {
  const full = join(cwd, path);
  mkdirSync(dirname(full), { recursive: true });
  const header = existsSync(full) ? '' : '# Aclaraciones\n\nPreguntas del clarifier y respuestas de la persona. Las escribe el host.\n';
  const body = answered.map((q) => [
    `### ${q.id} · ${q.question}`, '',
    q.why ? `Por qué importa: ${q.why}` : '',
    q.options.length ? `Opciones: ${q.options.join(' · ')}` : '',
    q.recommended ? `Recomendación del clarifier: ${q.recommended}` : '',
    `**Respuesta:** ${q.answer}`,
  ].filter((line, index) => line || index === 1).join('\n')).join('\n\n');
  appendFileSync(full, `${header}\n## Ronda ${round} · ${new Date().toISOString().slice(0, 10)}\n\n${body}\n`);
}

/**
 * Preguntas y spec. En la base (después de idea) o dentro del worktree (cuando la revisión cambia la spec).
 * Devuelve 'approved', 'stopped' o, en modo conversación, 'pending' (la decisión queda en entry.clarify).
 * Con `reply` continúa una decisión pendiente sin volver a llamar al clarifier.
 */
async function clarifyFlow(ctx, entry, { cwd, id, feedback, yes = false, answers = {}, chat = false, reply = null }) {
  const feature = findFeature(readFeatures(cwd), id);
  const paths = docPaths(id);
  if (!existsSync(join(cwd, paths.idea))) throw new Error(`Falta ${paths.idea}. Empieza por: pnpm harness idea "…"`);
  const initial = () => clarifyPrompt({ feature, paths, specExists: existsSync(join(cwd, paths.spec)), feedback, maxQuestions: MAX_QUESTIONS });
  let prompt = initial();
  let sessionId = null;
  let round = 0;
  if (reply) {
    const saved = entry.clarify;
    if (!saved) throw new Error(`${id} no tiene nada pendiente con el clarifier`);
    ({ sessionId, round } = saved);
    feedback = saved.feedback ?? feedback;
    if (saved.kind === 'questions') {
      if (reply.action !== 'answers') throw new Error(`${id} espera tus respuestas a las preguntas: pnpm harness reply ${id} answers '{"q1":"…"}' --chat`);
      const answered = await answerQuestions(saved.questions, { answers: reply.answers, yes: true });
      appendClarifications(cwd, paths.clarifications, round, answered);
      prompt = answersPrompt({ round, answers: answered, last: round >= MAX_CLARIFY_ROUNDS });
    } else {
      if (reply.action === 'answers') throw new Error(`${id} espera que apruebes la spec: approve, changes "…" o stop`);
      entry.clarify = null;
      if (reply.action === 'approve') return 'approved';
      if (reply.action === 'stop') return 'stopped';
      record(entry, 'human', null, { outcome: 'changes', summary: `Cambios en la spec: ${reply.feedback}` });
      feedback = reply.feedback;
      prompt = specFeedbackPrompt({ feedback });
    }
    entry.clarify = null;
  }
  for (;;) {
    const before = snapshot(cwd);
    let call;
    try {
      call = await callRole(ctx, 'clarifier', { cwd, id, prompt, resume: sessionId });
    } catch (error) {
      if (!sessionId || error instanceof HarnessStop) throw error;
      warn(`No se pudo reanudar la sesión del clarifier (${error.message}); se empieza una nueva con las respuestas guardadas`);
      sessionId = null;
      prompt = `${initial()}\n\n${prompt}`;
      call = await callRole(ctx, 'clarifier', { cwd, id, prompt });
    }
    assertUntouched('clarifier', cwd, before);
    record(entry, 'clarifier', call);
    sessionId = call.sessionId;
    const out = call.out;
    if (out.outcome === 'block') throw new HarnessStop(`clarifier bloquea: ${out.summary}`);
    if (out.outcome === 'questions') {
      round++;
      const questions = out.questions.slice(0, MAX_QUESTIONS);
      if (chat && !yes) { entry.clarify = { kind: 'questions', sessionId, round, questions, feedback }; return 'pending'; }
      say(`\nEl clarifier tiene ${questions.length} pregunta(s) (ronda ${round} de ${MAX_CLARIFY_ROUNDS}):`);
      const answered = await answerQuestions(questions, { answers, yes });
      appendClarifications(cwd, paths.clarifications, round, answered);
      prompt = answersPrompt({ round, answers: answered, last: round >= MAX_CLARIFY_ROUNDS });
      continue;
    }
    writeDoc(cwd, paths.spec, out.spec_markdown);
    if (out.verification?.length) updateFeature(cwd, id, { verification: out.verification });
    if (chat && !yes) { entry.clarify = { kind: 'spec', sessionId, round, feedback }; return 'pending'; }
    printDocument(`Spec de ${id}`, out.spec_markdown);
    const decision = await review(`¿Apruebas la spec? (está en ${paths.spec})`, { yes });
    if (decision.action === 'approve') return 'approved';
    if (decision.action === 'stop') return 'stopped';
    prompt = specFeedbackPrompt({ feedback: decision.feedback });
    feedback = decision.feedback;
  }
}

export async function clarifyCommand(ctx, id, { yes = false, answers = {}, chat = false, reply = null } = {}) {
  const { root } = ctx;
  const feature = findFeature(readFeatures(root), id);
  if (!['idea', 'specified'].includes(feature.status)) throw new Error(`${id} está en «${feature.status}». Para cambiar la spec de una feature en curso: pnpm harness changes ${id} "…" --from spec`);
  const state = loadState(root);
  const entry = (state.features[id] ??= { history: [], costs: {}, round: 0 });
  if (entry.worktree) throw new Error(`${id} ya tiene una ejecución en curso. Usa: pnpm harness changes ${id} "…" --from spec`);
  if (!reply) entry.clarify = null;
  const result = await clarifyFlow(ctx, entry, { cwd: root, id, yes, answers, chat, reply });
  saveState(root, state);
  if (result === 'pending') { emitPending(id, pendingView(root, id, entry)); return false; }
  if (result !== 'approved') { say(`Spec guardada sin aprobar. Cuando quieras: pnpm harness clarify ${id}`); return false; }
  updateFeature(root, id, { status: 'specified', notes: 'Spec aprobada; lista para run.' });
  entry.stage = 'specified';
  saveState(root, state);
  const paths = docPaths(id);
  const branch = currentBranch(root);
  const files = [FEATURE_FILE, paths.dir];
  // En modo conversación, aprobar la spec (reply approve) es la confirmación del commit.
  if (await confirm(`\nHaré un commit en «${branch}» solo con ${FEATURE_FILE} y ${paths.dir}/. ¿Continuar?`, { yes: yes || chat })) {
    const commit = commitPaths(root, files, `docs: idea y spec de ${id}`);
    say(`✔ Spec aprobada y commiteada (${commit}). Siguiente paso: pnpm harness run ${id}`);
  } else {
    say(`Spec aprobada sin commit. Haz el commit de ${FEATURE_FILE} y ${paths.dir}/ antes de: pnpm harness run ${id}`);
  }
  return true;
}

// --- run, changes --------------------------------------------------------------------------------------

function block(ctx, state, entry, message) {
  entry.blocked = message;
  saveState(ctx.root, state);
  if (ctx.chat) emitPending(ctx.id, pendingView(ctx.root, ctx.id, entry));
  throw new HarnessStop(`${message}\nEl trabajo está en ${entry.worktree} (rama ${entry.branch}). Revísalo y continúa con: pnpm harness run ${ctx.id} [--from implement|validate]`);
}

function appendRunReport(cwd, path, entry, commitMessage) {
  const full = join(cwd, path);
  mkdirSync(dirname(full), { recursive: true });
  const header = existsSync(full) ? '' : '# Ejecuciones del harness\n\nUna sección por ronda. La escribe el host a partir de lo que devolvió cada rol.\n';
  const steps = entry.history.filter((item) => item.round === entry.round);
  const lines = steps.map((item) => {
    const meta = [item.outcome, item.turns ? `${item.turns} turnos` : '', item.cost ? `${item.cost.toFixed(2)} USD` : '', item.denials ? `${item.denials} denegaciones` : ''].filter(Boolean).join(' · ');
    const evidence = (item.evidence ?? []).map((line) => `  - ${line}`).join('\n');
    return `- **${item.role}** (${meta}): ${item.summary}${evidence ? `\n${evidence}` : ''}`;
  }).join('\n');
  appendFileSync(full, `${header}\n## Ronda ${entry.round} · ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · ${commitMessage}\n\n${lines}\n`);
}

async function pipeline(ctx, state, entry, { yes, allowDeps, chat = false, reply = null }) {
  const { root, env, id } = ctx;
  const wt = entry.worktree;
  const paths = docPaths(id);
  const own = (files) => { entry.owned = [...new Set([...(entry.owned ?? []), ...files])]; };
  const save = () => saveState(root, state);
  for (;;) {
    const feature = findFeature(readFeatures(wt), id);
    if (entry.stage === 'spec') {
      const before = snapshot(wt);
      const result = await clarifyFlow(ctx, entry, { cwd: wt, id, feedback: entry.humanFeedback, yes, chat, reply });
      reply = null;
      own(touchedSince(wt, before));
      if (result === 'pending') { save(); emitPending(id, pendingView(root, id, entry)); return; }
      if (result !== 'approved') { save(); say(`Spec sin aprobar. Continúa con: pnpm harness run ${id} --from spec`); return; }
      entry.stage = feature.ui ? 'design' : 'implement';
      save();
      continue;
    }
    if (entry.stage === 'design') {
      if (!feature.ui) { entry.stage = 'implement'; continue; }
      let feedback = entry.designFeedback ?? (entry.round > 1 ? entry.humanFeedback : undefined);
      if (reply) {
        if (entry.awaiting !== 'design') throw new Error(`${id} no está esperando la revisión del diseño`);
        if (reply.action === 'answers') throw new Error(`${id} espera que apruebes el diseño: approve, changes "…" o stop`);
        entry.awaiting = null;
        const action = reply.action;
        if (action === 'changes') {
          feedback = reply.feedback;
          entry.designFeedback = feedback;
          record(entry, 'human', null, { outcome: 'changes', summary: `Cambios en el diseño: ${feedback}` });
        }
        reply = null;
        if (action === 'stop') { save(); say(`Diseño sin aprobar. Continúa con: pnpm harness run ${id} --from design`); return; }
        if (action === 'approve') { entry.designFeedback = null; entry.stage = 'implement'; save(); continue; }
      }
      for (;;) {
        const before = snapshot(wt);
        const call = await callRole(ctx, 'designer', { cwd: wt, id, prompt: designPrompt({ feature, paths, previousExists: existsSync(join(wt, paths.design)), feedback }) });
        assertUntouched('designer', wt, before);
        record(entry, 'designer', call);
        if (call.out.outcome === 'block') block(ctx, state, entry, `designer bloquea: ${call.out.summary}`);
        writeDoc(wt, paths.design, call.out.design_markdown);
        own([paths.design]);
        save();
        if (chat && !yes) { entry.awaiting = 'design'; save(); emitPending(id, pendingView(root, id, entry)); return; }
        printDocument(`Diseño de ${id}`, call.out.design_markdown);
        const decision = await review(`¿Apruebas el diseño? (está en ${wt}/${paths.design})`, { yes });
        if (decision.action === 'approve') break;
        if (decision.action === 'stop') { entry.designFeedback = null; save(); say(`Diseño sin aprobar. Continúa con: pnpm harness run ${id} --from design`); return; }
        feedback = decision.feedback;
        entry.designFeedback = feedback;
        record(entry, 'human', null, { outcome: 'changes', summary: `Cambios en el diseño: ${feedback}` });
      }
      entry.designFeedback = null;
      entry.stage = 'implement';
      save();
      continue;
    }
    if (entry.stage === 'implement') {
      const featuresBefore = readFeatures(wt);
      const before = snapshot(wt);
      const call = await callRole(ctx, 'implementer', {
        cwd: wt, id,
        prompt: implementPrompt({ feature, paths, ui: feature.ui, branch: entry.branch, baseHead: entry.baseHead, repairBrief: entry.repairBrief, humanFeedback: entry.humanFeedback, allowDeps }),
      });
      const touched = touchedSince(wt, before);
      record(entry, 'implementer', call, { files: touched });
      if (call.out.outcome === 'block') { own(touched); block(ctx, state, entry, `implementer bloquea: ${call.out.summary}`); }
      let featuresAfter = null;
      try { featuresAfter = readFeatures(wt); } catch { /* lo cuenta la regla */ }
      const violations = implementerViolations({ cwd: wt, id, touched, result: call.out, featuresBefore, featuresAfter, baseHead: entry.baseHead, allowDeps });
      own(touched);
      if (violations.length) block(ctx, state, entry, `El host para: el implementer ${violations.join('; ')}`);
      entry.implementerSummary = call.out.summary;
      entry.stage = 'validate';
      save();
      continue;
    }
    if (entry.stage === 'validate') {
      const before = snapshot(wt);
      const call = await callRole(ctx, 'validator', {
        cwd: wt, id,
        prompt: validatePrompt({ feature, paths, ui: feature.ui, baseHead: entry.baseHead, changed: changedFrom(wt, entry.baseHead), implementerSummary: entry.implementerSummary }),
      });
      record(entry, 'validator', call);
      const touched = touchedSince(wt, before);
      if (touched.length) block(ctx, state, entry, `El host para: el validator ha modificado archivos (${touched.join(', ')}) y solo puede revisar`);
      const out = call.out;
      if (out.verdict === 'block') block(ctx, state, entry, `validator bloquea: ${out.summary}`);
      let brief = out.verdict === 'revise' ? out.repair_brief : null;
      if (!brief) {
        const gate = runGate(wt, env);
        record(entry, 'host', null, { outcome: gate.ok ? 'gate ok' : 'gate falla', summary: gate.ok ? `Gate del host en verde: ${gateCommand(env)}` : `Gate del host en rojo: ${gateCommand(env)}` });
        if (!gate.ok) brief = `El validator ha aceptado, pero el gate del host (${gateCommand(env)}) falla. Arréglalo sin cambiar la spec:\n${gate.tail}`;
      }
      if (brief) {
        entry.repairs = (entry.repairs ?? 0) + 1;
        entry.repairBrief = brief;
        entry.stage = 'implement';
        save();
        if (entry.repairs > MAX_REPAIRS) block(ctx, state, entry, `Se han hecho ${MAX_REPAIRS} correcciones y sigue sin aceptarse. Último informe:\n${brief}`);
        step('host', `vuelve al implementer con correcciones (${entry.repairs}/${MAX_REPAIRS})`, 'warn');
        continue;
      }
      entry.validation = out;
      entry.stage = 'commit';
      save();
      continue;
    }
    if (entry.stage === 'commit') {
      const list = readFeatures(wt);
      const target = findFeature(list, id);
      target.status = 'accepted';
      target.evidence = [...new Set([...target.evidence, `Validator independiente: ${entry.validation.summary}`, ...entry.validation.evidence, `Gate del host en verde (${gateCommand(env)})`])];
      target.notes = `Aceptada en la ronda ${entry.round}; pendiente de revisión humana.`;
      writeFeatures(wt, list);
      const message = entry.round > 1 ? `fix: cambios de la revisión de ${id}` : `feat: ${feature.title} (${id})`;
      appendRunReport(wt, paths.runs, entry, message);
      own([FEATURE_FILE, paths.runs]);
      const body = `\n\nHarness: ${[...new Set(entry.history.filter((item) => item.round === entry.round).map((item) => item.role))].join(' → ')}`;
      const commit = commitPaths(wt, entry.owned, `${message}${body}`);
      entry.commits = [...(entry.commits ?? []), commit];
      Object.assign(entry, { stage: 'review', owned: [], repairBrief: null, humanFeedback: null, repairs: 0, blocked: null });
      save();
      say([
        '',
        `✔ ${id} aceptada por el validator y commiteada en ${entry.branch} (${commit}).`,
        `  Coste estimado acumulado: ${totalCost(entry).toFixed(2)} USD`,
        '',
        'Revisión humana:',
        `  git -C ${root} diff ${entry.base}...${entry.branch}`,
        `  Probar en local: ${clip(entry.validation.testing, 400)}`,
        '',
        `  pnpm harness merge ${id}                      integrar en ${entry.base}`,
        `  pnpm harness changes ${id} "qué cambiar"      otra vuelta con tu feedback (--from spec|design|implement)`,
      ].join('\n'));
      if (chat) emitPending(id, pendingView(root, id, entry));
      return;
    }
    throw new Error(`Etapa desconocida: ${entry.stage}`);
  }
}

const STAGES = ['spec', 'design', 'implement', 'validate'];

export async function runCommand(ctx, { yes = false, allowDeps = false, from, chat = false, reply = null } = {}) {
  const { root, env, id } = ctx;
  if (from && !STAGES.includes(from)) throw new Error(`--from debe ser uno de: ${STAGES.join(', ')}`);
  const state = loadState(root);
  const entry = (state.features[id] ??= { history: [], costs: {}, round: 0 });
  const feature = findFeature(readFeatures(root), id);
  if (entry.stage === 'review') throw new Error(`${id} está esperando tu revisión: pnpm harness merge ${id} o pnpm harness changes ${id} "…"`);
  if (entry.stage === 'done') throw new Error(`${id} ya está integrada`);
  if (entry.worktree && !existsSync(entry.worktree)) throw new Error(`Falta el worktree ${entry.worktree}. Descarta la ejecución con: pnpm harness discard ${id}`);
  const waiting = Boolean(entry.clarify || entry.awaiting);
  if (reply && (!entry.worktree || !waiting)) throw new Error(`${id} no está esperando ninguna respuesta en su ejecución`);
  if (waiting && !reply && !from) {
    if (chat) { emitPending(id, pendingView(root, id, entry)); return; }
    entry.clarify = null;
    entry.awaiting = null;
  }
  if (from) { entry.clarify = null; entry.awaiting = null; }
  if (!entry.worktree) {
    if (from) throw new Error('--from solo sirve para continuar una ejecución que ya existe');
    if (feature.status !== 'specified') throw new Error(`${id} está en «${feature.status}». Antes: pnpm harness clarify ${id}`);
    const paths = docPaths(id);
    if (!existsAt(root, paths.spec)) throw new Error(`${paths.spec} no está commiteada. El worktree se crea desde HEAD: haz commit de la spec primero`);
    if (!isClean(root, [FEATURE_FILE, paths.dir])) throw new Error(`Hay cambios sin commitear en ${FEATURE_FILE} o ${paths.dir}/. Haz commit antes de lanzar`);
    for (const file of ['harness/gate.sh', '.claude/agents/implementer.md', '.claude/skills/feature-flow/SKILL.md']) {
      if (!existsAt(root, file)) throw new Error(`${file} no está commiteado. El worktree se crea desde HEAD: haz commit del harness antes de lanzar features`);
    }
    const list = readFeatures(root);
    const pending = feature.depends_on.filter((dependency) => findFeature(list, dependency).status !== 'accepted');
    if (pending.length) throw new Error(`${id} depende de features sin integrar: ${pending.join(', ')}`);
    const base = currentBranch(root);
    if (!base) throw new Error('HEAD no está en una rama');
    let branch = `feat/${id}`;
    for (let n = 2; branchExists(root, branch); n++) branch = `feat/${id}-${n}`;
    const worktree = join(worktreesDir(root, env), id);
    if (existsSync(worktree)) throw new Error(`Ya existe ${worktree}. Bórralo o define HARNESS_WORKTREES`);
    mkdirSync(dirname(worktree), { recursive: true });
    addWorktree(root, worktree, branch, 'HEAD');
    Object.assign(entry, { branch, worktree, base, baseHead: headCommit(root), stage: feature.ui ? 'design' : 'implement', round: 1, repairs: 0, owned: [], blocked: null, startedAt: new Date().toISOString() });
    updateFeature(worktree, id, { status: 'in_progress', notes: 'En curso con el harness.' });
    entry.owned = [FEATURE_FILE];
    saveState(root, state);
    say(`Rama ${branch} en ${worktree} (desde ${base} ${entry.baseHead.slice(0, 8)}).`);
  } else if (from) {
    if (from === 'design' && !findFeature(readFeatures(entry.worktree), id).ui) throw new Error(`${id} no tiene interfaz: no hay diseño`);
    entry.stage = from;
  } else if (entry.blocked) say(`Continúa desde «${entry.stage}». Bloqueo anterior: ${entry.blocked}`);
  entry.blocked = null;
  saveState(root, state);
  await pipeline({ ...ctx, chat }, state, entry, { yes, allowDeps, chat, reply });
}

export async function changesCommand(ctx, feedback, { from = 'implement', yes = false, allowDeps = false, chat = false } = {}) {
  const { root, id } = ctx;
  if (!feedback?.trim()) throw new Error(`Describe qué hay que cambiar: pnpm harness changes ${id} "…"`);
  if (!['spec', 'design', 'implement'].includes(from)) throw new Error('--from debe ser spec, design o implement');
  const state = loadState(root);
  const entry = state.features[id];
  if (entry?.stage !== 'review') throw new Error(`${id} no está esperando revisión (etapa: ${entry?.stage ?? 'sin ejecución'})`);
  if (!existsSync(entry.worktree)) throw new Error(`Falta el worktree ${entry.worktree}`);
  if (from === 'design' && !findFeature(readFeatures(entry.worktree), id).ui) throw new Error(`${id} no tiene interfaz: usa --from implement`);
  entry.round += 1;
  entry.humanFeedback = feedback.trim();
  entry.stage = from;
  entry.repairs = 0;
  entry.repairBrief = null;
  record(entry, 'human', null, { outcome: 'changes', summary: `Revisión humana: ${entry.humanFeedback}` });
  updateFeature(entry.worktree, id, { status: 'in_progress', notes: `Ronda ${entry.round}: cambios pedidos en la revisión.` });
  entry.owned = [FEATURE_FILE];
  saveState(root, state);
  await pipeline({ ...ctx, chat }, state, entry, { yes, allowDeps, chat });
}

// --- reply, pending ------------------------------------------------------------------------------------

/** Responde a una decisión pendiente del modo conversación y deja que el flujo siga hasta la siguiente. */
export async function replyCommand(ctx, key, reply, { allowDeps = false } = {}) {
  if (key === IDEA_KEY) return ideaReply(ctx, reply);
  const { root } = ctx;
  const entry = loadState(root).features[key];
  if (!entry || !(entry.clarify || entry.awaiting)) throw new Error(`${key} no está esperando ninguna respuesta. Mira qué hay pendiente con: pnpm harness pending`);
  if (entry.worktree) return runCommand({ ...ctx, id: key }, { chat: true, reply, allowDeps });
  return clarifyCommand(ctx, key, { chat: true, reply });
}

/** Imprime todo lo que espera a la persona (ideas, preguntas, specs, diseños, bloqueos y revisiones). */
export function pendingCommand(ctx, id) {
  const { root } = ctx;
  const state = loadState(root);
  let count = 0;
  if (state.idea && (!id || id === IDEA_KEY)) { emitPending(IDEA_KEY, ideaView(state.idea)); count++; }
  for (const [key, entry] of Object.entries(state.features)) {
    if (id && key !== id) continue;
    const view = pendingView(root, key, entry);
    if (view) { emitPending(key, view); count++; }
  }
  if (!count) say(id ? `${id} no espera nada de ti.` : 'No hay nada pendiente.');
}

// --- merge, discard, status, gate ----------------------------------------------------------------------

export async function mergeCommand(ctx, { yes = false } = {}) {
  const { root, id } = ctx;
  const state = loadState(root);
  const entry = state.features[id];
  if (entry?.stage !== 'review') throw new Error(`${id} no está esperando revisión (etapa: ${entry?.stage ?? 'sin ejecución'})`);
  const branch = currentBranch(root);
  if (branch !== entry.base) throw new Error(`Cambia a «${entry.base}» para integrar (ahora estás en «${branch}»)`);
  if (!trackedClean(root)) throw new Error(`«${entry.base}» tiene cambios sin commitear. Haz commit o guárdalos antes de integrar`);
  const feature = findFeature(readFeatures(entry.worktree), id);
  if (!(await confirm(`¿Integrar ${entry.branch} en ${entry.base} con un merge --no-ff?`, { yes }))) return;
  try {
    git(root, 'merge', '--no-ff', '-m', `Merge ${entry.branch}: ${feature.title}`, entry.branch);
  } catch (error) {
    tryGit(root, 'merge', '--abort');
    throw new Error(`No se pudo integrar (${error.message}). Actualiza la rama con ${entry.base} en ${entry.worktree} y vuelve a intentarlo`);
  }
  if (!removeWorktree(root, entry.worktree)) warn(`No se pudo borrar el worktree ${entry.worktree} (¿tiene cambios?). Revísalo y bórralo con git worktree remove`);
  Object.assign(entry, { stage: 'done', mergedAt: new Date().toISOString() });
  saveState(root, state);
  say(`✔ ${id} integrada en ${entry.base}. La rama ${entry.branch} se conserva (git branch -d ${entry.branch} para borrarla).`);
}

export async function discardCommand(ctx, { yes = false, deleteBranch = false } = {}) {
  const { root, id } = ctx;
  const state = loadState(root);
  const entry = state.features[id];
  if (!entry?.worktree || entry.stage === 'done') throw new Error(`${id} no tiene una ejecución que descartar`);
  const what = deleteBranch ? `el worktree ${entry.worktree} y la rama ${entry.branch} (se pierde lo que no esté integrado)` : `el worktree ${entry.worktree} (la rama ${entry.branch} se conserva)`;
  if (!(await confirm(`Se borrarán ${what}. ¿Continuar?`, { yes }))) return;
  removeWorktree(root, entry.worktree, { force: true });
  if (deleteBranch) tryGit(root, 'branch', '-D', entry.branch);
  delete state.features[id];
  saveState(root, state);
  say(`Ejecución de ${id} descartada. La feature sigue en ${FEATURE_FILE}; puedes volver a lanzarla con pnpm harness run ${id}.`);
}

export function statusCommand(ctx) {
  const { root } = ctx;
  const features = readFeatures(root);
  const state = loadState(root);
  if (!features.length) { say(`${FEATURE_FILE} está vacío. Empieza con: pnpm harness idea "…"`); return; }
  const rows = features.map((feature) => {
    const entry = state.features[feature.id];
    const stage = entry?.blocked ? `bloqueada en ${entry.stage}` : entry?.stage ?? '';
    return [feature.id, feature.status, stage, feature.title];
  });
  const widths = [0, 1, 2].map((column) => Math.max(...rows.map((row) => row[column].length), ['id', 'estado', 'harness'][column].length));
  const line = (row) => row.map((cell, column) => (column < 3 ? cell.padEnd(widths[column]) : cell)).join('  ');
  say(line(['id', 'estado', 'harness', 'título']));
  for (const row of rows) say(line(row));
  for (const [id, entry] of Object.entries(state.features)) {
    if (entry.blocked) say(`\n${id}: ${entry.blocked}`);
    if (entry.worktree && entry.stage !== 'done') say(`${id}: rama ${entry.branch} · ${entry.worktree} · ${totalCost(entry).toFixed(2)} USD`);
  }
}

export function gateCommandRun(ctx) {
  const { root, env, id } = ctx;
  const cwd = id ? loadState(root).features[id]?.worktree : root;
  if (!cwd || !existsSync(cwd)) throw new Error(`${id} no tiene worktree`);
  say(`Gate en ${cwd}: ${gateCommand(env)}`);
  return spawnSync('sh', ['-c', gateCommand(env)], { cwd, env, stdio: 'inherit' }).status ?? 1;
}

export function readText(path) { return readFileSync(path, 'utf8'); }
