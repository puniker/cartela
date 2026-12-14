// El motor: Claude Code en modo no interactivo. Cada rol es un proceso nuevo, sin memoria de los demás:
//   claude -p "<tarea>" --agent <rol> --output-format stream-json --json-schema <contrato> ...
// El agente sale de .claude/agents/<rol>.md (con sus skills precargadas). El host solo pone la tarea,
// los permisos y el contrato de salida, y lee los eventos para saber qué está haciendo.
import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function claudeCommand(env = process.env) {
  const bin = env.HARNESS_CLAUDE_BIN || 'claude';
  return /\.m?js$/.test(bin) ? [process.execPath, [bin]] : [bin, []];
}

export function buildArgs({ agent, prompt, schema, permissionMode, allowed = [], disallowed = [], resume, model, maxTurns }) {
  const args = ['-p', prompt, '--agent', agent,
    '--output-format', 'stream-json', '--verbose',
    '--permission-mode', permissionMode,
    // Sin servidores MCP ni ajustes de usuario: cada rol trabaja solo con lo que le da el proyecto.
    '--strict-mcp-config', '--setting-sources', 'project'];
  if (schema) args.push('--json-schema', JSON.stringify(schema));
  if (allowed.length) args.push('--allowedTools', allowed.join(','));
  if (disallowed.length) args.push('--disallowedTools', disallowed.join(','));
  if (resume) args.push('--resume', resume);
  if (model) args.push('--model', model);
  if (maxTurns) args.push('--max-turns', String(maxTurns));
  return args;
}

/** Si no llega `structured_output`, se busca el último objeto JSON del texto final. */
export function extractJson(text) {
  if (typeof text !== 'string') return undefined;
  const fenced = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map((match) => match[1]).reverse();
  const loose = text.includes('{') ? [text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)] : [];
  for (const candidate of [...fenced, ...loose]) {
    try {
      const value = JSON.parse(candidate);
      if (value && typeof value === 'object' && !Array.isArray(value)) return value;
    } catch { /* siguiente candidato */ }
  }
  return undefined;
}

function normalize(result, sessionId) {
  return {
    structured: result.structured_output ?? extractJson(result.result),
    text: typeof result.result === 'string' ? result.result : '',
    sessionId: result.session_id ?? sessionId,
    cost: Number(result.total_cost_usd ?? 0),
    turns: Number(result.num_turns ?? 0),
    isError: Boolean(result.is_error),
    subtype: result.subtype ?? null,
    denials: result.permission_denials ?? [],
  };
}

/** Lanza un rol y espera a su `result`. `onEvent` recibe herramientas, textos y denegaciones. */
export function runAgent({ cwd, args, env = process.env, logFile, onEvent = () => {}, timeoutMs = 45 * 60_000 }) {
  const [command, prefix] = claudeCommand(env);
  if (logFile) mkdirSync(dirname(logFile), { recursive: true });
  return new Promise((resolve, reject) => {
    const child = spawn(command, [...prefix, ...args], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let buffer = '';
    let stderr = '';
    let result = null;
    let sessionId = null;
    let finished = false;
    const finish = (error, value) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (error) reject(error); else resolve(value);
    };
    const timer = setTimeout(() => {
      child.kill('SIGINT');
      setTimeout(() => child.kill('SIGTERM'), 5_000).unref();
      finish(new Error(`El agente superó ${Math.round(timeoutMs / 60_000)} minutos y se ha detenido`));
    }, timeoutMs);
    const handle = (event) => {
      if (event.session_id) sessionId = event.session_id;
      if (event.type === 'assistant' && !event.parent_tool_use_id) {
        for (const part of event.message?.content ?? []) {
          if (part.type === 'tool_use') onEvent({ kind: 'tool', name: part.name, input: part.input ?? {} });
          else if (part.type === 'text' && part.text?.trim()) onEvent({ kind: 'text', text: part.text });
        }
      }
      if (event.type === 'system' && event.subtype === 'permission_denied') onEvent({ kind: 'denied', event });
      if (event.type === 'system' && event.subtype === 'api_retry') onEvent({ kind: 'retry', event });
      if (event.type === 'result') result = event;
    };
    child.on('error', (error) => finish(error.code === 'ENOENT'
      ? new Error(`No encuentro «${command}». Instala Claude Code (https://code.claude.com) o define HARNESS_CLAUDE_BIN`)
      : error));
    child.stderr.on('data', (chunk) => { stderr = (stderr + chunk).slice(-8_000); });
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      let newline;
      while ((newline = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (!line) continue;
        if (logFile) appendFileSync(logFile, `${line}\n`);
        let event;
        try { event = JSON.parse(line); } catch { continue; }
        try { handle(event); } catch { /* un evento raro no para la ejecución */ }
      }
    });
    child.on('close', (code) => {
      if (result) return finish(null, normalize(result, sessionId));
      finish(new Error(`Claude Code terminó sin resultado (código ${code}). ${stderr.trim().split('\n').slice(-5).join(' ')}`.trim()));
    });
  });
}
