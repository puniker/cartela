// feature_list.json: el inventario de features y su estado. Contrato estricto: diez campos, ni uno más.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const FEATURE_FILE = 'feature_list.json';
export const FIELDS = ['id', 'area', 'title', 'user_visible_behavior', 'depends_on', 'ui', 'status', 'verification', 'evidence', 'notes'];
export const STATUSES = ['idea', 'specified', 'in_progress', 'passing', 'accepted', 'blocked'];
export const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isTextList = (value) => Array.isArray(value) && value.every((item) => typeof item === 'string');

/** Devuelve la lista si cumple el contrato; si no, lanza un error que dice qué falla y dónde. */
export function validateFeatures(list) {
  if (!Array.isArray(list)) throw new Error(`${FEATURE_FILE} debe ser una lista JSON`);
  const ids = new Set();
  list.forEach((feature, index) => {
    const where = `${FEATURE_FILE}[${index}]`;
    if (!feature || typeof feature !== 'object' || Array.isArray(feature)) throw new Error(`${where} debe ser un objeto`);
    const extra = Object.keys(feature).filter((key) => !FIELDS.includes(key));
    if (extra.length) throw new Error(`${where} tiene campos no admitidos: ${extra.join(', ')}`);
    const missing = FIELDS.filter((key) => !Object.hasOwn(feature, key));
    if (missing.length) throw new Error(`${where} no tiene: ${missing.join(', ')}`);
    if (!isText(feature.id) || !ID_PATTERN.test(feature.id) || feature.id.length > 60) {
      throw new Error(`${where}.id debe usar minúsculas, números y guiones (máximo 60): ${JSON.stringify(feature.id)}`);
    }
    if (ids.has(feature.id)) throw new Error(`id duplicado en ${FEATURE_FILE}: ${feature.id}`);
    ids.add(feature.id);
    for (const key of ['area', 'title', 'user_visible_behavior']) if (!isText(feature[key])) throw new Error(`${where}.${key} debe ser un texto no vacío`);
    if (typeof feature.notes !== 'string') throw new Error(`${where}.notes debe ser un texto`);
    if (typeof feature.ui !== 'boolean') throw new Error(`${where}.ui debe ser true o false`);
    if (!STATUSES.includes(feature.status)) throw new Error(`${where}.status debe ser uno de: ${STATUSES.join(', ')}`);
    for (const key of ['depends_on', 'verification', 'evidence']) if (!isTextList(feature[key])) throw new Error(`${where}.${key} debe ser una lista de textos`);
  });
  for (const feature of list) {
    for (const dependency of feature.depends_on) {
      if (dependency === feature.id) throw new Error(`${feature.id} depende de sí misma`);
      if (!ids.has(dependency)) throw new Error(`${feature.id} depende de una feature que no existe: ${dependency}`);
    }
  }
  const byId = new Map(list.map((feature) => [feature.id, feature]));
  const state = new Map();
  const visit = (id, path) => {
    if (state.get(id) === 'visiting') throw new Error(`Dependencia circular: ${[...path, id].join(' → ')}`);
    if (state.get(id) === 'done') return;
    state.set(id, 'visiting');
    for (const dependency of byId.get(id).depends_on) visit(dependency, [...path, id]);
    state.set(id, 'done');
  };
  for (const feature of list) visit(feature.id, []);
  return list;
}

export function readFeatures(root) {
  const path = join(root, FEATURE_FILE);
  if (!existsSync(path)) throw new Error(`Falta ${FEATURE_FILE} en ${root}. Crea uno con: echo '[]' > ${FEATURE_FILE}`);
  let data;
  try { data = JSON.parse(readFileSync(path, 'utf8')); } catch (error) { throw new Error(`${FEATURE_FILE} no es JSON válido: ${error.message}`); }
  return validateFeatures(data);
}

export function writeFeatures(root, list) {
  validateFeatures(list);
  const path = join(root, FEATURE_FILE);
  writeFileSync(`${path}.tmp`, `${JSON.stringify(list, null, 2)}\n`);
  renameSync(`${path}.tmp`, path);
}

export function findFeature(list, id) {
  const feature = list.find((item) => item.id === id);
  if (!feature) throw new Error(`No existe la feature «${id}» en ${FEATURE_FILE}. Ids: ${list.map((item) => item.id).join(', ') || '(ninguno)'}`);
  return feature;
}

export function updateFeature(root, id, patch) {
  const list = readFeatures(root);
  Object.assign(findFeature(list, id), patch);
  writeFeatures(root, list);
  return findFeature(list, id);
}

/** Dónde vive cada documento de una feature. */
export function docPaths(id) {
  const dir = `docs/features/${id}`;
  return { dir, idea: `${dir}/idea.md`, clarifications: `${dir}/clarifications.md`, spec: `${dir}/spec.md`, design: `${dir}/design.md`, runs: `${dir}/runs.md` };
}

export function slugify(text) {
  return String(text).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'feature';
}

/** Un id libre a partir del que propone el agente: limpio y sin chocar con los que ya hay. */
export function uniqueId(list, wanted) {
  const base = slugify(wanted);
  const taken = new Set(list.map((feature) => feature.id));
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}
