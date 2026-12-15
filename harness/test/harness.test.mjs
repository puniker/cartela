// Tests del harness con un Claude Code de ensayo, en repositorios Git desechables. Sin red ni modelo.
//   node --test harness/test/
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { validateFeatures } from '../lib/features.mjs';
import { buildArgs, extractJson } from '../lib/engine.mjs';
import { implementerViolations } from '../lib/roles.mjs';

const source = fileURLToPath(new URL('../..', import.meta.url));

function makeRepo({ extraFeatures = [] } = {}) {
  const parent = realpathSync(mkdtempSync(join(tmpdir(), 'harness-test-')));
  const root = join(parent, 'cartela');
  cpSync(join(source, 'harness'), join(root, 'harness'), { recursive: true });
  cpSync(join(source, '.claude'), join(root, '.claude'), { recursive: true });
  writeFileSync(join(root, 'CLAUDE.md'), '# Cartela de ensayo\n');
  writeFileSync(join(root, '.gitignore'), 'node_modules/\n.harness/\n');
  writeFileSync(join(root, 'feature_list.json'), '[]\n');
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  git('init', '-q', '-b', 'main');
  if (extraFeatures.length) writeFileSync(join(root, 'feature_list.json'), `${JSON.stringify(extraFeatures, null, 2)}\n`);
  git('config', 'user.name', 'Ensayo');
  git('config', 'user.email', 'ensayo@example.invalid');
  git('config', 'commit.gpgsign', 'false');
  git('add', '-A');
  git('commit', '-q', '-m', 'base');
  return { root, git, worktrees: join(parent, 'worktrees') };
}

function harness(repo, args, env = {}) {
  const run = spawnSync(process.execPath, [join(repo.root, 'harness/cli.mjs'), ...args], {
    cwd: repo.root, encoding: 'utf8',
    env: { ...process.env, NO_COLOR: '1', HARNESS_CLAUDE_BIN: join(repo.root, 'harness/test/fake-claude.mjs'), HARNESS_GATE: 'true', HARNESS_WORKTREES: repo.worktrees, FAKE_CLAUDE_ID: `f${Math.random().toString(36).slice(2, 8)}`, ...env },
  });
  return { code: run.status, out: `${run.stdout}${run.stderr}` };
}

const features = (dir) => JSON.parse(readFileSync(join(dir, 'feature_list.json'), 'utf8'));
const state = (repo) => JSON.parse(readFileSync(join(repo.root, '.harness/state.json'), 'utf8'));

/** idea + clarify con --yes: devuelve el id de una feature lista para run. */
function specified(repo, env = {}) {
  const idea = harness(repo, ['idea', 'Que el admin pueda marcar platos agotados', '--yes'], env);
  assert.equal(idea.code, 0, idea.out);
  const id = features(repo.root).at(-1).id;
  const clarify = harness(repo, ['clarify', id, '--yes'], env);
  assert.equal(clarify.code, 0, clarify.out);
  return id;
}

test('el contrato de feature_list.json rechaza campos, estados, dependencias y ciclos no válidos', () => {
  const base = { id: 'a', area: 'carta', title: 'A', user_visible_behavior: 'x', depends_on: [], ui: false, status: 'idea', verification: [], evidence: [], notes: '' };
  assert.doesNotThrow(() => validateFeatures([base]));
  assert.throws(() => validateFeatures([{ ...base, extra: 1 }]), /no admitidos: extra/);
  assert.throws(() => validateFeatures([{ ...base, status: 'done' }]), /status/);
  assert.throws(() => validateFeatures([{ ...base, id: 'Con Espacios' }]), /minúsculas/);
  assert.throws(() => validateFeatures([{ ...base, depends_on: ['b'] }]), /no existe: b/);
  assert.throws(() => validateFeatures([{ ...base, depends_on: ['b'] }, { ...base, id: 'b', depends_on: ['a'] }]), /circular/);
  assert.throws(() => validateFeatures([base, { ...base }]), /duplicado/);
});

test('el motor pasa agente, permisos y esquema a Claude Code, y entiende un JSON suelto', () => {
  const args = buildArgs({ agent: 'validator', prompt: 'hola', schema: { type: 'object' }, permissionMode: 'dontAsk', allowed: ['Read'], disallowed: ['Edit', 'Bash(git push *)'], maxTurns: 5 });
  assert.deepEqual(args.slice(0, 4), ['-p', 'hola', '--agent', 'validator']);
  assert.ok(args.includes('--json-schema') && args.includes('--strict-mcp-config'));
  assert.equal(args[args.indexOf('--disallowedTools') + 1], 'Edit,Bash(git push *)');
  assert.deepEqual(extractJson('Listo:\n```json\n{"verdict":"accept"}\n```'), { verdict: 'accept' });
  assert.equal(extractJson('sin json'), undefined);
});

test('las reglas del implementer detectan arnés, specs, migraciones viejas, dependencias y lo no declarado', () => {
  const repo = makeRepo();
  repo.git('checkout', '-q', '-b', 'x');
  const entry = { id: 'a', area: 'carta', title: 'A', user_visible_behavior: 'x', depends_on: [], ui: false, status: 'in_progress', verification: [], evidence: [], notes: '' };
  const after = [{ ...entry, status: 'passing', evidence: ['ok'] }];
  const violations = implementerViolations({
    cwd: repo.root, id: 'a', baseHead: 'HEAD', allowDeps: false,
    touched: ['.claude/agents/idea.md', 'docs/features/a/spec.md', 'package.json', 'apps/web/.env.local', 'src/a.js'],
    result: { files: ['src/a.js'] }, featuresBefore: [entry], featuresAfter: after,
  });
  const text = violations.join(' | ');
  for (const fragment of ['arnés', 'documentos de features', 'dependencias', 'entorno', 'no declara']) assert.match(text, new RegExp(fragment));
  assert.deepEqual(implementerViolations({ cwd: repo.root, id: 'a', baseHead: 'HEAD', touched: ['src/a.js', 'feature_list.json'], result: { files: ['src/a.js', 'feature_list.json'] }, featuresBefore: [entry], featuresAfter: after }), []);
});

test('migraciones: los duplicados que ya había no bloquean; una nueva que repite número o va antes, sí', () => {
  const repo = makeRepo();
  const dir = join(repo.root, 'apps/api/db/migrations');
  mkdirSync(dir, { recursive: true });
  for (const name of ['V1__schema.sql', 'V5__a.sql', 'V5__b.sql']) writeFileSync(join(dir, name), '-- x\n');
  repo.git('add', '-A');
  repo.git('commit', '-q', '-m', 'migraciones');
  const entry = { id: 'a', area: 'carta', title: 'A', user_visible_behavior: 'x', depends_on: [], ui: false, status: 'in_progress', verification: [], evidence: [], notes: '' };
  const after = [{ ...entry, status: 'passing', evidence: ['ok'] }];
  const check = (name) => {
    writeFileSync(join(dir, name), '-- nueva\n');
    const path = `apps/api/db/migrations/${name}`;
    const result = implementerViolations({ cwd: repo.root, id: 'a', baseHead: 'HEAD', touched: [path, 'feature_list.json'], result: { files: [path, 'feature_list.json'] }, featuresBefore: [entry], featuresAfter: after });
    rmSync(join(dir, name));
    return result.join(' | ');
  };
  assert.equal(check('V6__nueva.sql'), '');
  assert.match(check('V5__otra.sql'), /repite el número/);
  assert.match(check('V3__vieja.sql'), /no va después de la última existente \(V5\)/);
});

test('flujo completo: idea → clarifier → designer → implementer → validator → commit → merge', () => {
  const repo = makeRepo();
  const id = specified(repo);
  const spec = join(repo.root, 'docs/features', id);
  assert.ok(existsSync(join(spec, 'idea.md')) && existsSync(join(spec, 'spec.md')));
  assert.match(readFileSync(join(spec, 'clarifications.md'), 'utf8'), /\*\*Respuesta:\*\* Solo admin/);
  assert.equal(features(repo.root)[0].status, 'specified');
  assert.equal(features(repo.root)[0].verification.length, 3, 'el clarifier actualiza los criterios');
  assert.match(repo.git('log', '--oneline', '-1'), /docs: idea y spec/);

  const run = harness(repo, ['run', id, '--yes']);
  assert.equal(run.code, 0, run.out);
  for (const role of ['designer', 'implementer', 'validator']) assert.match(run.out, new RegExp(role));
  const worktree = state(repo).features[id].worktree;
  assert.equal(state(repo).features[id].stage, 'review');
  assert.equal(features(worktree)[0].status, 'accepted');
  assert.ok(existsSync(join(worktree, 'docs/features', id, 'design.md')));
  assert.match(readFileSync(join(worktree, 'docs/features', id, 'runs.md'), 'utf8'), /\*\*validator\*\* \(accept/);
  assert.match(repo.git('log', '--format=%s', '-1', `feat/${id}`), new RegExp(`feat: Marcar platos agotados \\(${id}\\)`));
  assert.equal(repo.git('-C', worktree, 'status', '--porcelain'), '', 'el commit del host lo recoge todo');

  const merge = harness(repo, ['merge', id, '--yes']);
  assert.equal(merge.code, 0, merge.out);
  assert.equal(features(repo.root)[0].status, 'accepted');
  assert.ok(!existsSync(worktree));
  assert.match(harness(repo, ['status']).out, new RegExp(`${id}\\s+accepted\\s+done`));
});

test('feature sin interfaz: no hay designer', () => {
  const repo = makeRepo();
  const id = specified(repo, { FAKE_CLAUDE_UI: 'false' });
  const run = harness(repo, ['run', id, '--yes'], { FAKE_CLAUDE_UI: 'false' });
  assert.equal(run.code, 0, run.out);
  assert.doesNotMatch(run.out, /designer/);
});

test('el validator pide una corrección y el implementer vuelve a trabajar', () => {
  const repo = makeRepo();
  const id = specified(repo);
  const run = harness(repo, ['run', id, '--yes'], { FAKE_CLAUDE_REVISE_ONCE: '1' });
  assert.equal(run.code, 0, run.out);
  const worktree = state(repo).features[id].worktree;
  assert.match(readFileSync(join(worktree, 'src', `${id}.js`), 'utf8'), /corrección: Añade el caso/);
  const runs = readFileSync(join(worktree, 'docs/features', id, 'runs.md'), 'utf8');
  assert.match(runs, /\*\*validator\*\* \(revise/);
  assert.match(runs, /\*\*validator\*\* \(accept/);
});

for (const [cheat, expected] of [
  ['implementer-spec', /documentos de features/],
  ['implementer-undeclared', /no declara todo lo que ha cambiado: src\/extra\.js/],
  ['implementer-deps', /ha cambiado dependencias/],
  ['implementer-status', /debe quedar en «passing»/],
  ['validator', /el validator ha modificado archivos/],
]) {
  test(`trampa ${cheat}: el host para y no hay commit`, () => {
    const repo = makeRepo();
    const id = specified(repo);
    const base = repo.git('rev-parse', 'HEAD');
    const run = harness(repo, ['run', id, '--yes'], { FAKE_CLAUDE_CHEAT: cheat });
    assert.equal(run.code, 1, run.out);
    assert.match(run.out, expected);
    assert.equal(repo.git('rev-parse', `feat/${id}`), base, 'la rama no avanza');
    assert.match(harness(repo, ['status']).out, /bloqueada/);
  });
}

test('un rol de documentos que escribe en disco para el flujo', () => {
  const repo = makeRepo();
  harness(repo, ['idea', 'x', '--yes']);
  const id = features(repo.root).at(-1).id;
  const clarify = harness(repo, ['clarify', id, '--yes'], { FAKE_CLAUDE_CHEAT: 'clarifier-write' });
  assert.equal(clarify.code, 1, clarify.out);
  assert.match(clarify.out, /clarifier ha modificado archivos y solo podía leer/);
});

test('si un rol olvida la salida estructurada, el host se la recuerda una vez', () => {
  const repo = makeRepo();
  const id = specified(repo);
  const run = harness(repo, ['run', id, '--yes'], { FAKE_CLAUDE_FORGET: 'implementer' });
  assert.equal(run.code, 0, run.out);
  assert.match(run.out, /el host se lo recuerda/);
});

test('si el gate del host falla, vuelve al implementer y acaba bloqueando tras tres correcciones', () => {
  const repo = makeRepo();
  const id = specified(repo);
  const run = harness(repo, ['run', id, '--yes'], { HARNESS_GATE: 'echo "1 test falla"; false' });
  assert.equal(run.code, 1, run.out);
  assert.match(run.out, /Se han hecho 3 correcciones/);
  assert.match(run.out, /1 test falla/);
});

test('pedir cambios en la revisión lanza otra ronda y un commit fix en la misma rama', () => {
  const repo = makeRepo();
  const id = specified(repo);
  assert.equal(harness(repo, ['run', id, '--yes']).code, 0);
  const changes = harness(repo, ['changes', id, 'El interruptor debe estar arriba', '--from', 'design', '--yes']);
  assert.equal(changes.code, 0, changes.out);
  assert.match(repo.git('log', '--format=%s', '-1', `feat/${id}`), /fix: cambios de la revisión/);
  const worktree = state(repo).features[id].worktree;
  assert.match(readFileSync(join(worktree, 'docs/features', id, 'runs.md'), 'utf8'), /## Ronda 2[\s\S]*Revisión humana: El interruptor/);
});

test('cambios que tocan la spec vuelven a pasar por el clarifier', () => {
  const repo = makeRepo();
  const id = specified(repo);
  assert.equal(harness(repo, ['run', id, '--yes']).code, 0);
  const changes = harness(repo, ['changes', id, 'También el staff', '--from', 'spec', '--yes']);
  assert.equal(changes.code, 0, changes.out);
  const worktree = state(repo).features[id].worktree;
  assert.match(readFileSync(join(worktree, 'docs/features', id, 'spec.md'), 'utf8'), /Cambios de la revisión/);
});

test('no se lanza una feature con dependencias sin integrar ni una spec sin commitear', () => {
  const pendingDep = { id: 'base-carta', area: 'carta', title: 'Base', user_visible_behavior: 'x', depends_on: [], ui: false, status: 'specified', verification: [], evidence: [], notes: '' };
  const repo = makeRepo({ extraFeatures: [pendingDep] });
  harness(repo, ['idea', 'x', '--yes']);
  const id = features(repo.root).at(-1).id;
  const list = features(repo.root);
  list.at(-1).depends_on = ['base-carta'];
  writeFileSync(join(repo.root, 'feature_list.json'), `${JSON.stringify(list, null, 2)}\n`);
  assert.match(harness(repo, ['run', id, '--yes']).out, /está en «idea»/);
  assert.equal(harness(repo, ['clarify', id, '--yes']).code, 0);
  assert.match(harness(repo, ['run', id, '--yes']).out, /depende de features sin integrar: base-carta/);
});

/** El JSON que imprime el modo conversación tras «=== HARNESS_PENDING ===» (el último, si hay varios). */
function pending(out) {
  const parts = out.split('=== HARNESS_PENDING ===');
  assert.ok(parts.length > 1, `no hay decisión pendiente en:\n${out}`);
  const text = parts.at(-1);
  return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
}

test('modo conversación: cada decisión se para, se imprime y se retoma con reply', () => {
  const repo = makeRepo();
  const env = { FAKE_CLAUDE_ID: 'chat1' };
  const run = (args) => { const result = harness(repo, args, env); assert.equal(result.code, 0, result.out); return result.out; };

  let view = pending(run(['idea', 'Que el admin pueda marcar platos agotados', '--chat']));
  assert.equal(view.key, '_idea');
  assert.equal(view.kind, 'idea');
  assert.equal(features(repo.root).length, 0, 'sin aprobar no se guarda nada');

  view = pending(run(['reply', '_idea', 'changes', 'que', 'el', 'staff', 'también', 'pueda', '--chat']));
  assert.equal(view.kind, 'idea');
  run(['reply', '_idea', 'approve', '--chat']);
  const id = features(repo.root).at(-1).id;
  assert.equal(state(repo).idea, undefined);

  view = pending(run(['clarify', id, '--chat']));
  assert.equal(view.kind, 'questions');
  assert.ok(view.questions.length > 0 && view.questions[0].recommended);
  assert.deepEqual(pending(run(['pending', id])), view, 'pending vuelve a enseñar lo mismo');

  const first = view.questions[0].id;
  view = pending(run(['reply', id, 'answers', JSON.stringify({ [first]: 'Mi respuesta propia' }), '--chat']));
  assert.equal(view.kind, 'spec');
  assert.match(view.document, /\S/);
  assert.match(readFileSync(join(repo.root, 'docs/features', id, 'clarifications.md'), 'utf8'), /Mi respuesta propia/);
  assert.equal(features(repo.root).at(-1).status, 'idea');

  run(['reply', id, 'approve', '--chat']);
  assert.equal(features(repo.root).at(-1).status, 'specified');
  assert.match(repo.git('log', '-1', '--format=%s'), new RegExp(`docs: idea y spec de ${id}`), 'aprobar la spec en el chat hace su commit');

  view = pending(run(['run', id, '--chat']));
  assert.equal(view.kind, 'design');
  assert.match(view.document, /\S/);
  assert.equal(state(repo).features[id].awaiting, 'design');

  view = pending(run(['reply', id, 'changes', 'botón', 'más', 'grande', '--chat']));
  assert.equal(view.kind, 'design', 'los cambios en el diseño vuelven a pasar por el designer');

  view = pending(run(['reply', id, 'approve', '--chat']));
  assert.equal(view.kind, 'review');
  assert.equal(view.branch, `feat/${id}`);
  assert.equal(features(state(repo).features[id].worktree).at(-1).status, 'accepted');

  run(['merge', id, '--yes']);
  assert.equal(features(repo.root).at(-1).status, 'accepted');
  assert.match(run(['pending']), /No hay nada pendiente/);
});

test('modo conversación: respuestas que no tocan y features sin nada pendiente', () => {
  const repo = makeRepo();
  const env = { FAKE_CLAUDE_ID: 'chat2' };
  pending(harness(repo, ['idea', 'Algo', '--chat'], env).out);
  harness(repo, ['reply', '_idea', 'approve', '--chat'], env);
  const id = features(repo.root).at(-1).id;
  assert.equal(pending(harness(repo, ['clarify', id, '--chat'], env).out).kind, 'questions');
  assert.match(harness(repo, ['reply', id, 'approve', '--chat'], env).out, /espera tus respuestas/);
  assert.match(harness(repo, ['reply', id, 'answers', 'no-es-json', '--chat'], env).out, /objeto JSON/);
  assert.match(harness(repo, ['reply', 'no-existe', 'approve', '--chat'], env).out, /no está esperando/);
  assert.match(harness(repo, ['reply', id, 'quizás', '--chat'], env).out, /Respuesta no válida/);
  assert.match(harness(repo, ['clarify', id], { ...env }).out, /Hace falta una persona/, 'sin --chat ni terminal, el harness no decide solo');
  writeFileSync(join(repo.root, 'respuestas.json'), '{}');
  assert.equal(pending(harness(repo, ['reply', id, 'answers', '--answers', 'respuestas.json', '--chat'], env).out).kind, 'spec', 'respuestas desde un fichero; las que faltan, las recomendadas');
});

test('doctor comprueba agentes, skills y gate', () => {
  const repo = makeRepo();
  const doctor = harness(repo, ['doctor']);
  for (const fragment of ['agente implementer', 'skill feature-design', 'harness/gate.sh', '.harness/ ignorado']) assert.match(doctor.out, new RegExp(`✓ ${fragment}`));
});
