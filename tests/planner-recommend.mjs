// Study Planner part 2C-1: recommendation engine (js/planner/recommend.js). Pure Node tests, no browser.
// Loaded by tests/run.mjs; run it alone with:  node tests/planner-recommend.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { recommend, resolveGoal, PRACTICE_BUILT, MODULE_REGISTER, MAX_TASKS, FOCUS_CAP, RECOMMEND_VERSION } from '../js/planner/recommend.js';
import { buildSummary, MODULES, REGISTERS } from '../js/planner/summary.js';
import { normTask, TITLE_MAX, DESC_MAX, GOAL_MIN, GOAL_MAX } from '../js/planner/store.js';
import PHRASES from '../js/phrases-data.js';

const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const NOW = Date.UTC(2026, 11, 18, 12, 0, 0), D = 864e5;
const eng = (scores, saved = [{ at: 1 }]) => ({ id: 'bands', tab: 'overall', scores: { listening: 6, reading: 6, writing: 6, speaking: 6, ...scores }, saved });
const sum = (o = {}, now = NOW) => buildSummary(o, now);
const rec = (o, goal = 60, now = NOW) => recommend(sum(o, now), goal);
const phr = (n, register) => { const names = PHRASES.filter(p => !register || p.register === register).slice(0, n).map(p => p.phrase); return { id: 'phrases', items: Object.fromEntries(names.map(k => [k, { status: 'unfamiliar' }])) } };
const words = (n, topic, status = 'unfamiliar', due = 1) => Array.from({ length: n }, (_, i) => ({ id: topic + i, word: 'w' + i, status, due, topic }));
const kinds = r => r.tasks.map(t => t.kind);
const deepFreeze = o => { if (o && typeof o === 'object') { Object.freeze(o); Object.values(o).forEach(deepFreeze) } return o };

test('recommend: no module data -> initial assessment task + inline notice, nothing invented', () => {
  const r = rec({}, 60);
  assert.equal(r.version, RECOMMEND_VERSION); assert.equal(r.notice.code, 'no-module-data'); assert.equal(r.notice.level, 'info');
  assert.deepEqual(r.notice.action, { label: 'Open Band Score Engine', route: '#bands' });
  assert.deepEqual(kinds(r), ['assessment']); assert.equal(r.tasks[0].route, '#bands'); assert.equal(r.tasks[0].durationMin, 15);
  assert.equal(r.focus.type, 'assessment'); assert.equal(r.focus.module, null);
  assert.deepEqual(r.notes, []); // empty vocabulary bank and no phrase progress: no revision tasks
});

test('recommend: an untouched 6.0 engine record is treated as no data', () => {
  const r = rec({ bands: eng({}, []) }); assert.equal(r.notice.code, 'no-module-data'); assert.deepEqual(kinds(r), ['assessment']);
});

test('recommend: unreadable module data is a warning, not "no data", and never an assessment task', () => {
  const r = rec({ errors: [{ source: 'bands', message: 'x' }] });
  assert.equal(r.notice.code, 'module-data-unavailable'); assert.equal(r.notice.level, 'warning'); assert.equal(r.status, 'empty'); assert.deepEqual(r.tasks, []);
  const r2 = rec({ errors: [{ source: 'bands', message: 'x' }], vocab: words(4, 'Speaking') }); assert.deepEqual(kinds(r2), ['vocabulary']); // revision still offered
});

test('recommend: weakest assessed module leads, with its band and gap', () => {
  const r = rec({ bands: eng({ listening: 7.5, reading: 7, writing: 6.5, speaking: 7 }), profile: { target: 8 } });
  assert.equal(r.focus.module, 'writing'); assert.equal(r.focus.band, 6.5); assert.equal(r.focus.gap, 1.5); assert.equal(r.focus.reason, 'weakest');
  assert.equal(r.tasks[0].kind, 'focus'); assert.equal(r.tasks[0].module, 'writing'); assert.match(r.tasks[0].description, /weakest module/);
  assert.match(r.tasks[0].description, /6\.5/); assert.match(r.tasks[0].description, /8\.0 target/);
  assert.equal(r.notice, null);
});

test('recommend: focus route follows what is built (Reading practice; other modules open their real Tips page)', () => {
  assert.equal(rec({ bands: eng({ listening: 7, reading: 5.5, writing: 7, speaking: 7 }) }).tasks[0].route, '#reading');
  const w = rec({ bands: eng({ listening: 7, reading: 7, writing: 5.5, speaking: 7 }) }).tasks[0]; assert.equal(w.route, '#tips-writing'); assert.match(w.title, /Writing tips/);
});

test('recommend: ties rotate by the generated day and stay deterministic', () => {
  const o = { bands: eng({ listening: 7, reading: 7, writing: 7, speaking: 7 }) }, seen = new Set();
  for (let i = 0; i < 8; i++) { const r = rec(o, 60, NOW + i * D); seen.add(r.focus.module); assert.equal(r.focus.reason, 'tie-all') }
  assert.equal(seen.size, 4, 'every module gets a turn');
  assert.deepEqual(rec(o, 60, NOW), rec(o, 60, NOW));
  const two = rec({ bands: eng({ listening: 6.5, reading: 6.5, writing: 8, speaking: 8 }) }); assert.ok(['listening', 'reading'].includes(two.focus.module)); assert.equal(two.focus.reason, 'tie');
});

test('recommend: only one module assessed -> practise it and add an assessment task for the rest', () => {
  const r = rec({ bands: eng({ reading: 7 }, []) }, 45);
  assert.equal(r.focus.module, 'reading'); assert.equal(r.focus.reason, 'only-assessed');
  assert.deepEqual(kinds(r), ['focus', 'assessment']); assert.match(r.tasks[1].title, /Listening, Writing, Speaking/);
  assert.ok(r.tasks.reduce((n, t) => n + t.durationMin, 0) <= 45);
});

test('recommend: all modules meet the target -> maintenance task and a note', () => {
  const r = rec({ bands: eng({ listening: 8, reading: 8.5, writing: 8, speaking: 8 }), profile: { target: 8 } });
  assert.equal(r.focus.reason, 'maintain'); assert.ok(r.notes.some(n => n.code === 'target-met')); assert.match(r.tasks[0].description, /meets your 8\.0 target/);
});

test('recommend: vocabulary tasks only when revision counts exist (new words and empty banks add nothing)', () => {
  const o = { bands: eng({ writing: 5 }) };
  assert.deepEqual(kinds(rec({ ...o })), ['focus']);
  assert.deepEqual(kinds(rec({ ...o, vocab: words(10, 'Travel', 'new', 0) })), ['focus'], 'new words are not revision');
  assert.deepEqual(kinds(rec({ ...o, vocab: words(10, 'Travel', 'learned', NOW + 5 * D) })), ['focus'], 'mastered and not due');
  const r = rec({ ...o, vocab: words(12, 'Travel', 'unfamiliar', 1) }); assert.deepEqual(kinds(r), ['focus', 'vocabulary']);
  assert.equal(r.tasks[1].count, 12); assert.equal(r.tasks[1].route, '#vocabulary'); assert.match(r.tasks[1].title, /12 due words/);
  const noDue = rec({ ...o, vocab: words(6, 'Travel', 'difficult', 0) }); assert.deepEqual(kinds(noDue), ['focus', 'vocabulary']); assert.match(noDue.tasks[1].title, /still learning/);
});

test('recommend: phrases tasks only when phrases are marked Learning; register follows the lead module', () => {
  assert.deepEqual(kinds(rec({ bands: eng({ speaking: 5 }) })), ['focus'], 'untouched phrases are New, not revision');
  const sp = rec({ bands: eng({ speaking: 5 }), phrases: phr(6, 'Speaking') }); const t = sp.tasks.find(x => x.kind === 'phrases');
  assert.equal(t.register, 'Speaking'); assert.equal(t.module, 'speaking'); assert.equal(t.count, 6); assert.match(t.title, /\(Speaking\)/); assert.equal(t.route, '#vocabulary');
  const wr = rec({ bands: eng({ writing: 5 }), phrases: phr(5, 'Academic Writing') }).tasks.find(x => x.kind === 'phrases'); assert.equal(wr.register, 'Academic Writing'); assert.equal(wr.module, 'writing');
  const rd = rec({ bands: eng({ reading: 5 }), phrases: phr(5, 'Neutral') }).tasks.find(x => x.kind === 'phrases'); assert.equal(rd.register, 'Neutral'); assert.equal(rd.module, 'reading');
});

test('recommend: falls back to all items when the preferred register has none; registers are never invented', () => {
  const r = rec({ bands: eng({ speaking: 5 }), phrases: phr(4, 'Academic Writing'), vocab: words(5, 'Travel') });
  const p = r.tasks.find(x => x.kind === 'phrases'), v = r.tasks.find(x => x.kind === 'vocabulary');
  assert.equal(p.register, null); assert.equal(p.count, 4); assert.equal(v.register, null); assert.equal(v.count, 5);
  const rv = rec({ bands: eng({ reading: 5 }), vocab: words(5, 'Speaking') }).tasks.find(x => x.kind === 'vocabulary'); assert.equal(rv.register, null, 'vocabulary has no Neutral register');
  for (const x of rec({ bands: eng({ speaking: 5 }), phrases: phr(4, 'Speaking'), vocab: words(4, 'Speaking') }).tasks) assert.ok(x.register === null || REGISTERS.includes(x.register));
  for (const m of MODULES) assert.ok(REGISTERS.includes(MODULE_REGISTER[m]));
});

test('recommend: unreadable vocabulary or phrases gives a note and no task for that source', () => {
  const r = rec({ bands: eng({ writing: 5 }), errors: [{ source: 'vocab', message: 'x' }, { source: 'phrases', message: 'y' }] });
  assert.deepEqual(kinds(r), ['focus']); assert.deepEqual(r.notes.map(n => n.code).sort(), ['phrases-unavailable', 'vocabulary-unavailable']);
});

test('recommend: sizing never passes the goal, tasks are multiples of 5, one task is capped, at most four tasks', () => {
  const o = { bands: eng({ reading: 5, writing: 7, speaking: 7, listening: 7 }), vocab: words(60, 'Travel'), phrases: phr(30) };
  for (const goal of [5, 7, 10, 15, 20, 25, 30, 45, 60, 90, 120, 240, 720]) {
    const r = rec(o, goal), total = r.tasks.reduce((n, t) => n + t.durationMin, 0);
    assert.ok(total <= goal, `goal ${goal}: planned ${total}`); assert.equal(r.plannedMin, total); assert.equal(r.unallocatedMin, goal - total);
    assert.ok(r.tasks.length >= 1 && r.tasks.length <= MAX_TASKS, `goal ${goal}: ${r.tasks.length} tasks`);
    for (const t of r.tasks) { assert.equal(t.durationMin % 5, 0); assert.ok(t.durationMin >= 5); if (t.kind === 'focus') assert.ok(t.durationMin <= FOCUS_CAP); if (t.kind === 'vocabulary') assert.ok(t.durationMin <= 20); if (t.kind === 'phrases') assert.ok(t.durationMin <= 15) }
    assert.equal(r.tasks[0].kind, 'focus', 'the weakest module is always first');
  }
  const mid = rec(o, 60); assert.deepEqual(kinds(mid), ['focus', 'vocabulary', 'phrases']); assert.ok(mid.tasks[0].durationMin > mid.tasks[1].durationMin, 'focus gets the biggest share');
  const big = rec(o, 720); assert.equal(big.tasks[0].durationMin, FOCUS_CAP); assert.ok(big.plannedMin < 120, 'a big goal is not filled with extra tasks');
});

test('recommend: invalid or missing goal -> warning notice and no tasks, whatever the data', () => {
  for (const g of [undefined, null, '', 'abc', NaN, 0, 4, GOAL_MAX + 1, -5, true, [60], {}]) {
    const r = recommend(sum({ bands: eng({ writing: 5 }) }), g); assert.equal(r.notice.code, 'invalid-goal', String(g)); assert.equal(r.status, 'empty'); assert.deepEqual(r.tasks, []); assert.equal(r.notice.action.route, '#planner');
  }
  assert.equal(resolveGoal('45'), 45); assert.equal(resolveGoal(44.6), 45); assert.equal(resolveGoal(GOAL_MIN), GOAL_MIN); assert.equal(resolveGoal(GOAL_MAX), GOAL_MAX);
  assert.equal(rec({}, 0).notice.code, 'invalid-goal', 'a bad goal wins over no data');
});

test('recommend: broken or missing summary never throws', () => {
  for (const s of [undefined, null, 5, 'x', [], {}, { bands: 'x' }, { bands: { modules: 3 } }, { bands: { modules: {} } }, { bands: { modules: { reading: null } }, vocab: 5, phrases: [] }]) {
    assert.doesNotThrow(() => recommend(s, 60)); const r = recommend(s, 60); assert.ok(r.notice || r.tasks.length === 0 || r.status === 'ok');
    assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
  }
  assert.equal(recommend({}, 60).notice.code, 'invalid-summary'); assert.equal(recommend(null, 60).notice.code, 'invalid-summary');
});

test('recommend: output is JSON-safe, deterministic, and the summary is not changed', () => {
  const s = deepFreeze(sum({ bands: eng({ writing: 5 }), vocab: words(8, 'Academic Writing'), phrases: phr(5) }));
  const a = recommend(s, 60), b = recommend(s, 60);
  assert.deepEqual(a, b); assert.deepEqual(JSON.parse(JSON.stringify(a)), a); assert.equal(a.generatedAt, s.generatedAt);
  const ids = a.tasks.map(t => t.id); assert.equal(new Set(ids).size, ids.length, 'task ids are unique'); assert.ok(ids.every(i => i.startsWith('rec-')));
});

test('recommend: every task is a valid planner task (store.normTask accepts it unchanged) with an existing route', () => {
  const sections = [...src('js/app.js').matchAll(/\['([a-z]+)','[^']*',\d/g)].map(m => m[1]);
  const o = { bands: eng({ speaking: 5, reading: 7, writing: 7, listening: 7 }), vocab: words(9, 'Speaking'), phrases: phr(7, 'Speaking') };
  for (const goal of [15, 60, 120]) for (const r of [rec(o, goal), rec({}, goal), rec({ bands: eng({ reading: 7 }, []), vocab: words(3, 'Travel') }, goal)])
    for (const t of r.tasks) {
      const n = normTask(t); assert.ok(n, t.id); assert.equal(n.isCustom, false); assert.equal(n.completed, false);
      for (const k of ['id', 'title', 'module', 'description', 'durationMin', 'route', 'createdAt']) assert.deepEqual(n[k], t[k], k);
      assert.ok(t.title.length <= TITLE_MAX && t.description.length <= DESC_MAX);
      const base = t.route.slice(1).split('-')[0]; assert.ok(sections.includes(base), 'route #' + base + ' exists in SECTIONS'); assert.ok(t.route === '#' + base || /^#tips-(listening|reading|writing|speaking)$/.test(t.route));
    }
});

test('drift guard: PRACTICE_BUILT matches the modules whose Practice page is built (SECTIONS stage 1 in app.js)', () => {
  const app = src('js/app.js'), built = MODULES.filter(m => new RegExp(`\\['${m}','[^']*',1[,\\]]`).test(app));
  assert.deepEqual([...PRACTICE_BUILT].sort(), built.sort());
});

test('drift guard: routes, registers and the recommend source stay pure', () => {
  const code = src('js/planner/recommend.js');
  assert.ok(!/document|window\.|localStorage|indexedDB|Date\.now|new Date\(|DB\./.test(code.replace(/\/\/.*$/gm, '')), 'no DOM, storage or clock');
  assert.deepEqual([...REGISTERS], ['Speaking', 'Neutral', 'Academic Writing']);
  assert.ok(/'sw\.js'|recommend\.js/.test(src('sw.js')), 'recommend.js is in the offline file list');
});
