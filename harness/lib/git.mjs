// Lo que el host sabe sin preguntar a ningún agente: qué ha cambiado, según Git.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export function git(cwd, ...args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64_000_000 }).replace(/\n$/, '');
  } catch (error) {
    const detail = (error.stderr?.toString() || error.message).trim().split('\n').slice(-3).join(' ');
    throw new Error(`git ${args[0]}: ${detail}`);
  }
}
export const tryGit = (cwd, ...args) => { try { return git(cwd, ...args); } catch { return null; } };

/** Rutas con cambios respecto a HEAD, incluidas las nuevas sin versionar (las ignoradas no cuentan). */
export function changedPaths(cwd) {
  const out = execFileSync('git', ['status', '--porcelain=v1', '-z', '--untracked-files=all'], { cwd, encoding: 'utf8', maxBuffer: 64_000_000 });
  const parts = out.split('\0');
  const paths = [];
  for (let index = 0; index < parts.length; index++) {
    const entry = parts[index];
    if (!entry) continue;
    paths.push(entry.slice(3));
    if (entry[0] === 'R' || entry[0] === 'C') { index++; if (parts[index]) paths.push(parts[index]); }
  }
  return [...new Set(paths)];
}

function contentHash(cwd, path) {
  const full = join(cwd, path);
  try {
    const stat = statSync(full);
    if (!stat.isFile()) return stat.isDirectory() ? 'dir' : 'other';
    return createHash('sha1').update(readFileSync(full)).digest('hex');
  } catch { return 'deleted'; }
}

/** Foto de los archivos cambiados, con un hash de su contenido. */
export function snapshot(cwd) {
  return Object.fromEntries(changedPaths(cwd).map((path) => [path, contentHash(cwd, path)]));
}

/** Lo que ha cambiado desde `before`: lo que ha tocado el último rol, diga lo que diga. */
export function touchedSince(cwd, before) {
  const after = snapshot(cwd);
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((path) => before[path] !== after[path]).sort();
}

export const existsAt = (cwd, path, ref = 'HEAD') => tryGit(cwd, 'cat-file', '-e', `${ref}:${path}`) !== null;
export const showAt = (cwd, path, ref = 'HEAD') => tryGit(cwd, 'show', `${ref}:${path}`);
export const currentBranch = (cwd) => tryGit(cwd, 'symbolic-ref', '--short', 'HEAD');
export const headCommit = (cwd) => git(cwd, 'rev-parse', 'HEAD');
export const branchExists = (cwd, branch) => tryGit(cwd, 'show-ref', '--verify', '--quiet', `refs/heads/${branch}`) !== null;

/** Sin cambios (tampoco nuevos) en esas rutas. */
export const isClean = (cwd, paths) => git(cwd, 'status', '--porcelain', '--untracked-files=all', '--', ...paths) === '';
/** Sin cambios en archivos versionados. */
export const trackedClean = (cwd) => git(cwd, 'status', '--porcelain', '--untracked-files=no') === '';

export function addWorktree(repo, path, branch, ref) { git(repo, 'worktree', 'add', '-b', branch, path, ref); }

/** Quita un worktree. Sin `force`, Git se niega si hay trabajo sin commitear: mejor así. */
export function removeWorktree(repo, path, { force = false } = {}) {
  if (!path || !existsSync(path)) { tryGit(repo, 'worktree', 'prune'); return true; }
  return tryGit(repo, 'worktree', 'remove', ...(force ? ['--force'] : []), path) !== null;
}

/** El commit lo hace el host y solo con las rutas que le pasan. Nada más puede estar preparado. */
export function commitPaths(cwd, paths, message) {
  const staged = git(cwd, 'diff', '--cached', '--name-only');
  if (staged) throw new Error(`Hay cambios preparados que no son del host: ${staged.split('\n').join(', ')}. Sácalos del índice antes de seguir`);
  const present = [...new Set(paths)].filter((path) => existsSync(join(cwd, path)) || existsAt(cwd, path));
  if (!present.length) throw new Error('No hay nada que commitear');
  git(cwd, 'add', '-A', '--', ...present);
  if (!git(cwd, 'diff', '--cached', '--name-only')) throw new Error('No hay cambios que commitear');
  git(cwd, 'commit', '-q', '-m', message);
  return git(cwd, 'rev-parse', '--short', 'HEAD');
}

/** Archivos que difieren de `base`, contando los que aún no están commiteados. */
export function changedFrom(cwd, base) {
  const committed = git(cwd, 'diff', '--name-only', `${base}...HEAD`).split('\n').filter(Boolean);
  return [...new Set([...committed, ...changedPaths(cwd)])].sort();
}
