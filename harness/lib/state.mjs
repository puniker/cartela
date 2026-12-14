// Estado del host: en qué punto está cada feature, su rama y su worktree, y qué ha hecho cada rol.
// Vive en .harness/ (ignorado por Git), fuera de los documentos del proyecto.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const HARNESS_DIR = '.harness';

export function loadState(root) {
  const path = join(root, HARNESS_DIR, 'state.json');
  if (!existsSync(path)) return { version: 1, features: {} };
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function saveState(root, state) {
  const dir = join(root, HARNESS_DIR);
  mkdirSync(dir, { recursive: true });
  const path = join(dir, 'state.json');
  writeFileSync(`${path}.tmp`, `${JSON.stringify(state, null, 2)}\n`);
  renameSync(`${path}.tmp`, path);
}

export const logPath = (root, id, role) => join(root, HARNESS_DIR, 'logs', id, `${new Date().toISOString().replace(/[:.]/g, '-')}-${role}.jsonl`);
