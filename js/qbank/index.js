// Question-bank API. The rest of the app asks this module for content; it never imports a data file.
//
//   await load('reading')                 load (once) every pack for a module
//   getItem(id) / getUnit(id) / getTest(id)
//   listTests({module}) / listUnits({module, testId})
//   query({module, testId, unitId, part, type, difficulty, topic, text, ids})  -> items in display order
//   typesIn(filter)                       -> [{id, label, count}]
//   answerKey(id) / explanation(id)
//   mark(idOrItem, response)              -> {status, correct, score, max, expected}
//
// Items returned are resolved (shared options filled in, unit difficulty/topic inherited) and frozen.
import { validatePack, typeOf, TYPES, MODULES } from './schema.js';
import { PACKS } from './manifest.js';
import * as Marking from './marking.js';
export { Marking };

const tests = new Map(), units = new Map(), items = new Map(), packs = new Map(), loading = new Map();

// Validate then add a pack. All-or-nothing: if anything is wrong, nothing is registered.
export function register(pack, { validate = true } = {}) {
  if (packs.has(pack?.packId)) return { added: 0, skipped: true };
  if (validate) {
    const errs = validatePack(pack, { knownUnits: units, knownTests: tests, knownItemIds: new Set(items.keys()) });
    if (errs.length) throw new Error(`Question pack "${pack?.packId}" is invalid:\n- ${errs.join('\n- ')}`);
  }
  for (const x of pack.tests) tests.set(x.id, Object.freeze({ ...x }));
  for (const u of pack.units) units.set(u.id, Object.freeze({ ...u }));
  for (const q of pack.items) items.set(q.id, resolve(q));
  packs.set(pack.packId, { module: pack.module, version: pack.version ?? 1, items: pack.items.length });
  return { added: pack.items.length, skipped: false };
}

function resolve(q) {
  const type = typeOf(q.module, q.type), unit = units.get(q.unitId);
  const out = { ...q, typeLabel: type.label, answerKind: type.answerKind, marks: q.marks ?? (q.answer == null ? 0 : 1) };
  out.difficulty = q.difficulty ?? unit.difficulty ?? null;
  out.topic = q.topic ?? unit.topic ?? null;
  if (type.answerKind === 'choice' || type.answerKind === 'choice-multi') {
    out.options = q.options ?? unit.sharedOptions?.[q.optionsRef] ?? type.fixedOptions;
    delete out.optionsRef;
  }
  if (Array.isArray(q.answer)) out.marks = q.marks ?? q.answer.length;
  return Object.freeze(out);
}

// Load packs for one module (or all). Safe to call repeatedly and concurrently.
export function load(module) {
  const wanted = PACKS.filter(p => !module || p.module === module);
  return Promise.all(wanted.map(p => {
    if (packs.has(p.id)) return packs.get(p.id);
    if (!loading.has(p.id)) loading.set(p.id, p.load().then(m => { register(m.default); return packs.get(p.id) }).finally(() => loading.delete(p.id)));
    return loading.get(p.id);
  })).then(() => undefined);
}

export const getItem = id => items.get(id) || null;
export const getUnit = id => units.get(id) || null;
export const getTest = id => tests.get(id) || null;
export const listTests = ({ module } = {}) => [...tests.values()].filter(t => !module || t.module === module);
export const listUnits = ({ module, testId } = {}) =>
  [...units.values()].filter(u => (!module || u.module === module) && (!testId || u.testId === testId)).sort((a, b) => a.testId.localeCompare(b.testId) || a.number - b.number);

const unitRank = id => { const u = units.get(id); return u ? u.number : 0 };
export function query(f = {}) {
  const text = f.text?.trim().toLowerCase(), ids = f.ids && new Set(f.ids);
  const part = f.part != null ? +f.part : null;
  return [...items.values()].filter(q =>
    (!f.module || q.module === f.module) && (!f.testId || q.testId === f.testId) && (!f.unitId || q.unitId === f.unitId) &&
    (part == null || units.get(q.unitId)?.number === part) && (!f.type || q.type === f.type) &&
    (!f.difficulty || q.difficulty === f.difficulty) && (!f.topic || q.topic === f.topic) && (!ids || ids.has(q.id)) &&
    (!text || `${q.prompt ?? ''} ${q.topic ?? ''}`.toLowerCase().includes(text))
  ).sort((a, b) => a.testId.localeCompare(b.testId) || unitRank(a.unitId) - unitRank(b.unitId) || a.order - b.order);
}

export function typesIn(filter = {}) {
  const n = new Map();
  for (const q of query(filter)) n.set(q.type, { id: q.type, label: q.typeLabel, count: (n.get(q.type)?.count || 0) + 1 });
  return [...n.values()];
}

export const answerKey = id => { const q = items.get(id); return q ? { answer: q.answer ?? null, alternatives: q.alternatives ?? [], marks: q.marks } : null };
export const explanation = id => items.get(id)?.explanation ?? null;
export function mark(idOrItem, response) {
  const q = typeof idOrItem === 'string' ? items.get(idOrItem) : idOrItem;
  if (!q) throw new Error(`Unknown question: ${idOrItem}`);
  return Marking.mark(q, response);
}

export const info = () => ({ packs: Object.fromEntries(packs), tests: tests.size, units: units.size, items: items.size });
export { TYPES, MODULES, typeOf };
