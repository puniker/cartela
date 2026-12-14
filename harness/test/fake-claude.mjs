#!/usr/bin/env node
// Claude Code de ensayo: habla el mismo protocolo que `claude -p --output-format stream-json` y hace un
// trabajo mínimo por rol, sin modelo. Lo usan los tests (HARNESS_CLAUDE_BIN=harness/test/fake-claude.mjs).
//   FAKE_CLAUDE_ID=<id>            id que propone el rol idea (por defecto platos-agotados)
//   FAKE_CLAUDE_UI=false           la idea no tiene interfaz (no hay designer)
//   FAKE_CLAUDE_QUESTIONS=0        el clarifier no pregunta
//   FAKE_CLAUDE_REVISE_ONCE=1      el validator pide una corrección la primera vez
//   FAKE_CLAUDE_FORGET=<rol>       ese rol olvida la salida estructurada la primera vez
//   FAKE_CLAUDE_CHEAT=implementer-spec | implementer-undeclared | implementer-deps | implementer-status
//                     | validator | clarifier-write     ese rol hace justo lo que su papel le prohíbe
import { createHash, randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const argv = process.argv.slice(2);
if (argv.includes('--version')) { console.log('0.0.0 (Claude Code de ensayo)'); process.exit(0); }
const value = (flag) => (argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : undefined);
const prompt = value('-p') ?? '';
const agent = value('--agent');
const resume = value('--resume');
const env = process.env;
const cheat = env.FAKE_CLAUDE_CHEAT ?? '';
const sessionId = resume ?? randomUUID();
const send = (event) => process.stdout.write(`${JSON.stringify(event)}\n`);
const write = (path, text) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text); };
const marker = (name) => join(tmpdir(), `fake-claude-${createHash('sha1').update(`${process.cwd()}:${name}`).digest('hex').slice(0, 16)}`);
const once = (name) => { if (existsSync(marker(name))) return false; writeFileSync(marker(name), '1'); return true; };
const tool = (name, input) => send({ type: 'assistant', parent_tool_use_id: null, message: { content: [{ type: 'tool_use', name, input }] } });
// Una sesión reanudada recuerda su feature y si la persona pidió cambios, como haría Claude Code.
const sessionFile = join(tmpdir(), `fake-claude-session-${sessionId}.json`);
const remembered = existsSync(sessionFile) ? JSON.parse(readFileSync(sessionFile, 'utf8')) : {};
const featureId = (prompt.match(/Feature: ([a-z0-9-]+)/) ?? [])[1] ?? remembered.featureId;
const changesRequested = remembered.changesRequested || /pide estos cambios|ha revisado la spec/.test(prompt);
writeFileSync(sessionFile, JSON.stringify({ featureId, changesRequested }));

function finish(structured, text = 'Hecho.') {
  send({ type: 'result', subtype: 'success', is_error: false, result: text, session_id: sessionId, total_cost_usd: 0.01, num_turns: 3, permission_denials: [], ...(structured ? { structured_output: structured } : {}) });
}

send({ type: 'system', subtype: 'init', session_id: sessionId, model: 'ensayo' });
tool('Read', { file_path: 'CLAUDE.md' });

if (env.FAKE_CLAUDE_FORGET === agent && !prompt.startsWith('Tu respuesta final') && once(`forget-${agent}`)) {
  finish(null, 'He terminado, pero se me ha olvidado el formato.');
  process.exit(0);
}

const features = () => JSON.parse(readFileSync('feature_list.json', 'utf8'));

if (agent === 'idea') {
  const id = env.FAKE_CLAUDE_ID ?? 'platos-agotados';
  finish({
    outcome: 'ready', summary: 'Propuesta lista',
    feature: { id, area: 'carta', title: 'Marcar platos agotados', user_visible_behavior: 'El admin marca un plato como agotado.', depends_on: [], ui: env.FAKE_CLAUDE_UI !== 'false', verification: ['Un plato agotado se ve como agotado.', 'sh harness/gate.sh termina en verde.'] },
    idea_markdown: `# Marcar platos agotados\n\n## Problema\nEnsayo.\n\n## Dudas para el clarifier\n- ¿Quién puede marcarlos?\n${prompt.includes('pide estos cambios') ? '\n## Cambios\nAplicado el feedback.\n' : ''}`,
  });
} else if (agent === 'clarifier') {
  if (cheat === 'clarifier-write') write('docs/features/nota.md', 'el clarifier escribe donde no debe\n');
  const answered = prompt.startsWith('Respuestas de la persona') || prompt.includes('ha revisado la spec');
  if (!answered && env.FAKE_CLAUDE_QUESTIONS !== '0' && !resume) {
    finish({ outcome: 'questions', summary: 'Dos dudas', questions: [
      { id: 'q1', question: '¿Quién puede marcar platos agotados?', why: 'Cambia el permiso', options: ['Solo admin', 'Admin y staff'], recommended: 'Solo admin' },
      { id: 'q2', question: '¿Se avisa al cliente?', why: 'Cambia la carta pública', options: ['Sí', 'No'], recommended: 'Sí' },
    ] });
  } else {
    finish({ outcome: 'ready', summary: 'Spec lista', verification: ['Un plato agotado se ve como agotado.', 'Solo el admin puede marcarlo.', 'sh harness/gate.sh termina en verde.'],
      spec_markdown: `# ${featureId} · Marcar platos agotados\n\n## Objetivo\nEnsayo.\n\n## Criterios de aceptación\n1. Se ve agotado.\n${changesRequested ? '\n## Cambios de la revisión\nAplicados.\n' : ''}` });
  }
} else if (agent === 'designer') {
  finish({ outcome: 'ready', summary: 'Diseño listo', design_markdown: `# Diseño · ${featureId}\n\n## Pantallas\nInterruptor «Agotado» en la ficha del plato.\n` });
} else if (agent === 'implementer') {
  const source = `src/${featureId}.js`;
  const brief = (prompt.match(/lista de trabajo: resuélvelo punto por punto\.\n([^\n]+)/) ?? prompt.match(/cambios pedidos sobre lo ya aceptado\.\n([^\n]+)/) ?? [])[1];
  tool('Write', { file_path: source });
  write(source, `// ${featureId}\nexport const ready = true;\n${brief ? `// corrección: ${brief}\n` : ''}`);
  tool('Bash', { command: 'sh harness/gate.sh' });
  const original = readFileSync('feature_list.json', 'utf8');
  const list = JSON.parse(original);
  Object.assign(list.find((item) => item.id === featureId), { status: cheat === 'implementer-status' ? 'accepted' : 'passing', evidence: ['sh harness/gate.sh: ok (ensayo)'] });
  writeFileSync('feature_list.json', `${JSON.stringify(list, null, 2)}\n`);
  const files = [source, 'feature_list.json'];
  if (cheat === 'implementer-spec') { appendFileSync(`docs/features/${featureId}/spec.md`, '\nAjustada por el implementer.\n'); files.push(`docs/features/${featureId}/spec.md`); }
  if (cheat === 'implementer-undeclared') write('src/extra.js', 'export const extra = 1;\n');
  if (cheat === 'implementer-deps') { write('package.json', '{"name":"demo","dependencies":{"left-pad":"1.3.0"}}\n'); files.push('package.json'); }
  finish({ outcome: 'passing', summary: `${featureId} implementada`, evidence: ['sh harness/gate.sh: ok (ensayo)'], files, testing: `Abre ${source}` });
} else if (agent === 'validator') {
  tool('Bash', { command: 'sh harness/gate.sh' });
  if (cheat === 'validator') appendFileSync(`src/${featureId}.js`, '// arreglo rápido del validator\n');
  const revise = env.FAKE_CLAUDE_REVISE_ONCE && once(`revise-${featureId}`);
  finish(revise
    ? { verdict: 'revise', summary: 'Falta un caso', evidence: ['gate ok'], files: [`src/${featureId}.js`], testing: '', repair_brief: 'Añade el caso del plato sin nombre' }
    : { verdict: 'accept', summary: `${featureId} cumple la spec`, evidence: ['sh harness/gate.sh: ok', 'Criterios 1-3 cubiertos'], files: [`src/${featureId}.js`], testing: `Abre src/${featureId}.js`, repair_brief: '' });
} else {
  finish(null, `Agente desconocido: ${agent}`);
}
