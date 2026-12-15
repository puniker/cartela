#!/usr/bin/env node
// Harness de Cartela: el proceso de desarrollo de una feature, escrito en código.
//   pnpm harness <comando> [argumentos]      (pnpm harness help para ver todos)
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readFeatures } from './lib/features.mjs';
import { existsAt } from './lib/git.mjs';
import { closeTerminal, confirm, interactive } from './lib/human.mjs';
import { HarnessStop, changesCommand, clarifyCommand, discardCommand, gateCommandRun, ideaCommand, mergeCommand, parseReply, pendingCommand, replyCommand, repoRoot, runCommand, statusCommand } from './lib/flow.mjs';
import { roles } from './lib/roles.mjs';
import { fail, say, warn } from './lib/ui.mjs';

const HELP = `Harness de Cartela · idea → clarifier → designer → implementer → validator

  pnpm harness idea "texto" [--file ruta]         propone una feature a partir de una idea y la añade a feature_list.json
  pnpm harness clarify <id> [--answers f.json]    preguntas, respuestas y spec; al aprobarla, commit de la spec
  pnpm harness run <id> [--from etapa]            rama + worktree: designer (si hay interfaz), implementer y validator
  pnpm harness changes <id> "feedback" [--from spec|design|implement]   otra vuelta tras tu revisión
  pnpm harness merge <id>                          integra la rama revisada en la base (merge --no-ff)
  pnpm harness discard <id> [--delete-branch]      descarta la ejecución en curso
  pnpm harness reply <id> approve|stop|changes "…"|answers '{…}'   responde a una decisión pendiente (modo --chat)
  pnpm harness pending [id]                        lo que espera de ti (modo --chat)
  pnpm harness status                              estado de todas las features
  pnpm harness gate [id]                           ejecuta el gate en la base o en el worktree de una feature
  pnpm harness doctor                              comprueba que todo está listo

Opciones: --yes (aprueba y confirma sin preguntar) · --allow-deps (el implementer puede cambiar dependencias)
         --chat (modo conversación, para Claude Code: en cada decisión imprime «=== HARNESS_PENDING ===» con un JSON y termina; se responde con reply)
Variables: HARNESS_MODEL, HARNESS_MODEL_<ROL>, HARNESS_WORKTREES, HARNESS_GATE, HARNESS_ROLE_TIMEOUT_MS, HARNESS_CLAUDE_BIN`;

function parse(argv) {
  const flags = {};
  const positional = [];
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (!arg.startsWith('--')) { positional.push(arg); continue; }
    const [key, inline] = arg.slice(2).split('=', 2);
    if (['yes', 'allow-deps', 'delete-branch', 'help', 'force', 'chat'].includes(key)) flags[key] = true;
    else flags[key] = inline ?? argv[++index];
  }
  return { command: positional[0], args: positional.slice(1), flags };
}

function doctor(root, env) {
  let ok = true;
  const check = (passed, label, hint = '') => { say(`${passed ? '✓' : '✕'} ${label}${passed || !hint ? '' : ` → ${hint}`}`); if (!passed) ok = false; };
  const soft = (passed, label, hint = '') => say(`${passed ? '✓' : '⚠'} ${label}${passed || !hint ? '' : ` → ${hint}`}`);
  const major = Number(process.versions.node.split('.')[0]);
  check(major >= 22, `Node ${process.versions.node} para el harness (≥ 22)`, 'nvm use 24');
  const wanted = existsSync(join(root, '.nvmrc')) ? readFileSync(join(root, '.nvmrc'), 'utf8').trim() : null;
  if (wanted) soft(String(major) === wanted.replace(/^v/, '').split('.')[0], `Node ${major} para el gate (el proyecto pide ${wanted})`, `nvm use ${wanted}`);
  const claude = spawnSync(env.HARNESS_CLAUDE_BIN || 'claude', ['--version'], { encoding: 'utf8' });
  check(claude.status === 0, `Claude Code: ${claude.status === 0 ? claude.stdout.trim() : 'no encontrado'}`, 'instálalo y haz login (claude, luego /login)');
  const pnpm = spawnSync('pnpm', ['--version'], { encoding: 'utf8' });
  check(pnpm.status === 0, `pnpm ${pnpm.status === 0 ? pnpm.stdout.trim() : 'no encontrado'}`, 'corepack enable');
  try { const list = readFeatures(root); check(true, `feature_list.json válido (${list.length} features)`); } catch (error) { check(false, 'feature_list.json', error.message); }
  const skills = ['feature', 'feature-flow', 'cartela-api', 'cartela-web', ...Object.values(roles).map((role) => role.skill)];
  for (const role of Object.values(roles)) check(existsSync(join(root, '.claude/agents', `${role.agent}.md`)), `agente ${role.agent}`, 'falta en .claude/agents/ (recupéralo de Git)');
  for (const skill of skills) check(existsSync(join(root, '.claude/skills', skill, 'SKILL.md')), `skill ${skill}`, 'falta en .claude/skills/ (recupéralo de Git)');
  check(existsSync(join(root, 'harness/gate.sh')), 'harness/gate.sh');
  soft(existsAt(root, '.claude/agents/implementer.md') && existsAt(root, 'harness/gate.sh'), 'harness commiteado (las ramas de feature se crean desde HEAD)', 'haz commit del harness antes de pnpm harness run');
  const ignored = spawnSync('git', ['check-ignore', '-q', '.harness/state.json'], { cwd: root }).status === 0;
  check(ignored, '.harness/ ignorado por Git', 'añade .harness/ a .gitignore');
  return ok ? 0 : 1;
}

async function main() {
  const { command, args, flags } = parse(process.argv.slice(2));
  if (!command || flags.help || command === 'help') { say(HELP); return 0; }
  const env = process.env;
  const root = repoRoot();
  const needId = () => { if (!args[0]) throw new Error(`Falta el id de la feature: pnpm harness ${command} <id>`); return args[0]; };
  const yes = Boolean(flags.yes);
  const chat = Boolean(flags.chat);
  switch (command) {
    case 'idea': {
      const text = flags.file ? readFileSync(flags.file, 'utf8') : args.join(' ');
      const id = await ideaCommand({ root, env }, { text, yes, chat });
      if (id && !yes && !chat && interactive() && await confirm(`¿Seguimos ya con las preguntas del clarifier para ${id}?`)) await clarifyCommand({ root, env }, id, {});
      return 0;
    }
    case 'clarify': {
      const answers = flags.answers ? JSON.parse(readFileSync(flags.answers, 'utf8')) : {};
      await clarifyCommand({ root, env }, needId(), { yes, answers, chat });
      return 0;
    }
    case 'run': await runCommand({ root, env, id: needId() }, { yes, allowDeps: Boolean(flags['allow-deps']), from: flags.from, chat }); return 0;
    case 'changes': await changesCommand({ root, env, id: needId() }, args.slice(1).join(' '), { yes, from: flags.from ?? 'implement', allowDeps: Boolean(flags['allow-deps']), chat }); return 0;
    case 'merge': await mergeCommand({ root, env, id: needId() }, { yes }); return 0;
    case 'discard': await discardCommand({ root, env, id: needId() }, { yes, deleteBranch: Boolean(flags['delete-branch']) }); return 0;
    case 'reply': await replyCommand({ root, env }, needId(), parseReply(args.slice(1), flags), { allowDeps: Boolean(flags['allow-deps']) }); return 0;
    case 'pending': pendingCommand({ root, env }, args[0]); return 0;
    case 'status': statusCommand({ root, env }); return 0;
    case 'gate': return gateCommandRun({ root, env, id: args[0] });
    case 'doctor': return doctor(root, env);
    default: fail(`Comando desconocido: ${command}`); say(HELP); return 1;
  }
}

main()
  .then((code) => { process.exitCode = code; })
  .catch((error) => {
    if (error instanceof HarnessStop) fail(error.message);
    else { fail(error.message); if (process.env.HARNESS_DEBUG) console.error(error.stack); }
    process.exitCode = 1;
  })
  .finally(closeTerminal);

process.on('SIGINT', () => { warn('Interrumpido. El estado se ha guardado; continúa con pnpm harness run <id>.'); closeTerminal(); process.exit(130); });
