// Study Planner part 2C-2: Regenerate recommendations (js/planner/regen.js + the "edited" flag in store.js). Pure Node tests, no browser.
// Loaded by tests/run.mjs; run it alone with:  node tests/planner-regen.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { regenerate, emptyDataNotice, isGenerated, isReplaceable, GEN_PREFIX } from '../js/planner/regen.js';
import { buildSummary } from '../js/planner/summary.js';
import { makeTask, normTask, normTasks, editTask, toggleTask, resetChecklist, taskStats } from '../js/planner/store.js';
import PHRASES from '../js/phrases-data.js';

const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const NOW = Date.UTC(2026, 11, 18, 12, 0, 0), HOUR = 36e5;
const eng = (scores, saved = [{ at: 1 }]) => ({ id: 'bands', tab: 'overall', scores: { listening: 6, reading: 6, writing: 6, speaking: 6, ...scores }, saved });
const words = (n, topic = 'Travel') => Array.from({ length: n }, (_, i) => ({ id: topic + i, word: 'w' + i, status: 'unfamiliar', due: 1, topic }));
const phr = n => ({ id: 'phrases', items: Object.fromEntries(PHRASES.slice(0, n).map(p => [p.phrase, { status: 'unfamiliar' }])) });
const S = (o = {}, now = NOW) => buildSummary({ bands: eng({ writing: 5, reading: 7, listening: 7, speaking: 7 }), vocab: words(10), phrases: phr(6), profile: { target: 8 }, ...o }, now);
const custom = (title, module = 'reading', min = 30, extra = {}) => ({ ...makeTask({ title, module, durationMin: min, description: '' }, 1), ...extra });
const total = ts => ts.reduce((n, t) => n + t.durationMin, 0);
const clone = o => JSON.parse(JSON.stringify(o));
const deepFreeze = o => { if (o && typeof o === 'object') { Object.freeze(o); Object.values(o).forEach(deepFreeze) } return o };

test('regen: an empty list gets the recommended tasks, sized inside the goal, all generated and unchecked', () => {
  const r = regenerate([], S(), 60);
  assert.equal(r.status, 'changed'); assert.equal(r.changed, true); assert.ok(r.added.length >= 2);
  assert.deepEqual(r.added, r.tasks.map(t => t.id)); assert.ok(total(r.tasks) <= 60);
  for (const t of r.tasks) { assert.equal(t.isCustom, false); assert.equal(t.completed, false); assert.ok(t.id.startsWith(GEN_PREFIX)); assert.ok(normTask(t)); assert.ok(t.route.startsWith('#')) }
  assert.match(r.message, /^Added \d+ recommended tasks?\.$/); assert.equal(r.notice, null);
});

test('regen: running it twice changes nothing the second time (no duplicates, no churn)', () => {
  const a = regenerate([], S(), 60), b = regenerate(a.tasks, S({}, NOW + 5 * HOUR), 60);
  assert.equal(b.changed, false); assert.equal(b.status, 'unchanged'); assert.equal(b.tasks, a.tasks); assert.match(b.message, /up to date/i);
  const ids = b.tasks.map(t => t.id); assert.equal(new Set(ids).size, ids.length);
  const c = regenerate(b.tasks, S({}, NOW + 9 * HOUR), 60); assert.equal(c.changed, false);
});

test('regen: custom tasks are never removed, edited or reordered', () => {
  const mine = [custom('My essay plan', 'writing', 20), custom('Mock paper', 'reading', 15, { completed: true }), custom('Listening drill', 'listening', 10)];
  const r = regenerate(deepFreeze(clone(mine)), S(), 90);
  assert.deepEqual(r.tasks.slice(0, 3), mine); assert.ok(r.tasks.length > 3);
  const r2 = regenerate(r.tasks, S({ bands: eng({ speaking: 4.5, writing: 7, reading: 7, listening: 7 }) }), 90);
  for (const t of mine) assert.deepEqual(r2.tasks.find(x => x.id === t.id), t, t.title);
  assert.deepEqual(r2.tasks.filter(t => t.isCustom !== false).map(t => t.id), mine.map(t => t.id), 'same order');
});

test('regen: completed tasks are never overwritten, removed or duplicated', () => {
  const first = regenerate([], S(), 60).tasks, focus = first.find(t => t.id.startsWith('rec-focus'));
  const done = first.map(t => t === focus ? { ...t, completed: true, title: focus.title } : t);
  const r = regenerate(done, S({ bands: eng({ writing: 5.5, reading: 7, listening: 7, speaking: 7 }) }), 60);
  assert.deepEqual(r.tasks.find(t => t.id === focus.id), { ...focus, completed: true }); assert.equal(r.tasks.filter(t => t.id === focus.id).length, 1);
  const again = regenerate(done, S(), 60); assert.deepEqual(again.tasks.find(t => t.id === focus.id), { ...focus, completed: true });
  assert.ok(again.skipped.some(s => s.id === focus.id && s.reason === 'already-done'));
  const doneAll = first.map(t => ({ ...t, completed: true })); const r3 = regenerate(doneAll, S(), 60); assert.equal(r3.changed, false); assert.deepEqual(r3.tasks, doneAll);
});

test('regen: a recommended task the learner edited is theirs (kept as is); editTask sets the flag only on generated tasks', () => {
  const first = regenerate([], S(), 60).tasks, id = first[0].id;
  const edited = editTask(first, id, { title: 'My own wording', durationMin: 15 });
  assert.equal(edited[0].edited, true); assert.ok(isGenerated(edited[0])); assert.ok(!isReplaceable(edited[0]));
  const c = custom('Plain', 'reading', 20); assert.equal('edited' in editTask([c], c.id, { title: 'Plain 2', durationMin: 20 })[0], false);
  const r = regenerate(edited, S({ bands: eng({ speaking: 4.5, writing: 7, reading: 7, listening: 7 }) }), 60);
  assert.deepEqual(r.tasks.find(t => t.id === id), edited[0]); assert.equal(normTask(edited[0]).edited, true); assert.equal('edited' in normTask(first[0]), false);
  assert.equal(normTasks({ day: '2026-12-18', tasks: edited }).tasks[0].edited, true);
});

test('regen: stale unchecked recommendations are replaced when the weakest module changes (no second focus task)', () => {
  const a = regenerate([], S(), 60).tasks, c = custom('Keep me', 'speaking', 10);
  const r = regenerate([c, ...a], S({ bands: eng({ speaking: 5, writing: 7, reading: 7, listening: 7 }) }), 60);
  assert.deepEqual(r.tasks[0], c); assert.ok(r.removed.includes('rec-focus-writing')); assert.ok(r.added.includes('rec-focus-speaking'));
  assert.equal(r.tasks.filter(t => t.id.startsWith('rec-focus')).length, 1);
  assert.match(r.message, /Added .*removed .*outdated recommendation/);
});

test('regen: a recommendation is skipped when the learner already has that task (same module and title)', () => {
  const probe = regenerate([], S(), 60).tasks, f = probe.find(t => t.id.startsWith('rec-focus'));
  const mine = custom(f.title.toUpperCase() + '!', f.module, 20);
  const r = regenerate([mine], S(), 60);
  assert.ok(r.skipped.some(s => s.id === f.id && s.reason === 'duplicate')); assert.ok(!r.tasks.some(t => t.id === f.id)); assert.deepEqual(r.tasks[0], mine);
});

test('regen: new tasks fit what the goal leaves free; a full list adds nothing and says so', () => {
  const mine = [custom('Big block', 'reading', 40)];
  const r = regenerate(mine, S(), 60); assert.ok(total(r.tasks) <= 60); assert.equal(r.remainingMin, 20);
  const full = regenerate([custom('All day', 'reading', 60)], S(), 60);
  assert.equal(full.changed, false); assert.equal(full.notice.code, 'goal-full'); assert.equal(full.notice.level, 'info'); assert.match(full.message, /already fill your 60-minute goal/);
  const over = regenerate([custom('Too much', 'reading', 90)], S(), 60); assert.equal(over.notice.code, 'goal-full'); assert.equal(over.changed, false);
  for (const goal of [5, 10, 15, 25, 45, 60, 90, 240]) { const x = regenerate([custom('c', 'reading', 10)], S(), goal); assert.ok(total(x.tasks) <= Math.max(goal, 10), 'goal ' + goal) }
});

test('regen: a full list removes only unchecked unedited recommendations that no longer fit', () => {
  const a = regenerate([], S(), 60).tasks, mine = custom('Everything', 'reading', 60), done = { ...a[0], completed: true };
  const r = regenerate([mine, done, ...a.slice(1)], S(), 60);
  assert.deepEqual(r.tasks.slice(0, 2), [mine, done]); assert.deepEqual(r.removed.sort(), a.slice(1).map(t => t.id).sort()); assert.equal(r.notice.code, 'goal-full');
});

test('regen: warnings change nothing (bad goal, unreadable data, broken summary) and the list is returned untouched', () => {
  const a = regenerate([], S(), 60).tasks, mine = [custom('Mine'), ...a];
  for (const [sum, goal, code] of [[S(), 0, 'invalid-goal'], [S(), null, 'invalid-goal'], [S(), 'abc', 'invalid-goal'], [{}, 60, 'invalid-summary'], [null, 60, 'invalid-summary'],
    [buildSummary({ errors: [{ source: 'bands', message: 'x' }] }, NOW), 60, 'module-data-unavailable']]) {
    const r = regenerate(mine, sum, goal); assert.equal(r.status, 'blocked', code); assert.equal(r.changed, false); assert.equal(r.tasks, mine); assert.equal(r.notice.code, code); assert.equal(r.notice.level, 'warning'); assert.ok(r.message);
  }
  assert.doesNotThrow(() => regenerate(undefined, undefined, undefined)); assert.doesNotThrow(() => regenerate([null, 5, 'x'], S(), 60));
});

test('regen: no module data -> initial assessment task is added with an info notice; repeated runs add nothing', () => {
  const s = buildSummary({}, NOW), r = regenerate([], s, 60);
  assert.deepEqual(r.tasks.map(t => t.id), ['rec-assessment']); assert.equal(r.notice.code, 'no-module-data'); assert.equal(r.notice.level, 'info'); assert.equal(r.notice.action.route, '#bands');
  const again = regenerate(r.tasks, s, 60); assert.equal(again.changed, false); assert.equal(again.notice.code, 'no-module-data');
});

test('regen: progress made later refreshes an unchecked recommendation in place (position and creation time kept)', () => {
  const a = regenerate([], S({ vocab: words(4) }), 60).tasks, i = a.findIndex(t => t.id.startsWith('rec-vocabulary'));
  const r = regenerate(a, S({ vocab: words(30) }, NOW + HOUR), 60);
  assert.ok(r.refreshed.includes(a[i].id)); assert.equal(r.tasks[i].id, a[i].id); assert.equal(r.tasks[i].createdAt, a[i].createdAt); assert.notEqual(r.tasks[i].title, a[i].title);
  assert.equal(r.tasks.length, a.length);
});

test('regen: input list is never changed, output is JSON-safe and every task still passes store.normTask unchanged', () => {
  const input = deepFreeze(clone([custom('Mine', 'writing', 20), ...regenerate([], S(), 60).tasks.slice(0, 1)]));
  const r = regenerate(input, S(), 90); assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
  for (const t of r.tasks) { const n = normTask(t); for (const k of ['id', 'title', 'module', 'description', 'durationMin', 'route', 'completed', 'isCustom']) assert.deepEqual(n[k], t[k], k) }
  assert.equal(taskStats(r.tasks).total, r.tasks.length);
});

test('regen: the checklist reset and the daily rollover keep recommendations replaceable and custom tasks intact', () => {
  const a = regenerate([custom('Mine')], S(), 90).tasks, ticked = toggleTask(a, a[1].id), reset = resetChecklist(ticked);
  assert.equal(isReplaceable(ticked[1]), false); assert.equal(isReplaceable(reset[1]), true);
  assert.equal(regenerate(reset, S(), 90).changed, false);
});

test('wiring: Today\'s Study Plan has the button, uses regen.js on demand, and the service worker caches the new file', () => {
  const t = src('js/planner/today.js'), sw = src('sw.js'), pl = src('js/planner.js');
  assert.match(t, /data-a="regen"/); assert.match(t, /Regenerate recommendations/); assert.match(t, /import\('\.\/regen\.js'\)/); assert.match(t, /import\('\.\/summary\.js'\)/);
  assert.match(t, /regenerate\(st\.rec\.tasks,summary,effectiveGoal\(settings,profile\)\)/);
  assert.match(pl, /today\(el\.querySelector\('\[data-slot="today"\]'\),\{toast,getProfile\}\)/);
  assert.ok(sw.includes("'js/planner/regen.js'")); assert.ok(sw.includes("'js/planner/recommend.js'"));
  assert.ok(!/localStorage|sessionStorage|indexedDB|document\.|window\.|Date\.now|new Date\(/.test(src('js/planner/regen.js').replace(/\/\/.*$/gm, '')), 'regen.js stays pure');
});

// ---- Part 2C-3: empty-data notice (pure helper; the page wiring is read-only and checked by syntax only) ----
test('empty-data notice: shown only when no module has a saved band; no invented numbers or dates', () => {
  const none = buildSummary({ bands: null, vocab: [], phrases: { id: 'phrases', items: {} }, profile: {} }, NOW);
  const n = emptyDataNotice(none);
  assert.equal(n.code, 'no-module-data'); assert.equal(n.level, 'info'); assert.equal(n.action.route, '#bands');
  assert.doesNotMatch(JSON.stringify(n), /\d{4}-\d{2}|\b\d+(\.\d)? ?(words|phrases|due)\b/);
  assert.equal(emptyDataNotice(S()), null);                       // data exists -> no notice (re-check clears it)
  assert.equal(emptyDataNotice(null), null); assert.equal(emptyDataNotice('x'), null);   // bad summary never throws, never shows
});

test('empty-data notice: untouched default sliders still count as no data; unreadable bands never show it', () => {
  const untouched = buildSummary({ bands: { id: 'bands', tab: 'overall', scores: { listening: 6, reading: 6, writing: 6, speaking: 6 }, saved: [] }, vocab: [], phrases: { id: 'phrases', items: {} }, profile: {} }, NOW);
  assert.equal(emptyDataNotice(untouched)?.code, 'no-module-data');
  const broken = buildSummary({ bands: { id: 'bands', scores: 'oops' }, vocab: [], phrases: { id: 'phrases', items: {} }, profile: {} }, NOW);
  assert.equal(emptyDataNotice(broken)?.code === 'no-module-data' && broken.bands.assessed.length === 0 && Object.values(broken.bands.modules).some(m => m.reason === 'read-failed'), false);
});

test('empty-data notice: today.js wiring is read-only (no save in recheck) and Dismiss/Check again exist', () => {
  const t = src('js/planner/today.js'), r = t.slice(t.indexOf('const recheck='), t.indexOf('const find='));
  assert.ok(r.length > 100); assert.doesNotMatch(r, /saveTasks|commit\(|DB\.put/);
  assert.match(t, /data-a="recheck"/); assert.match(t, /dismiss-notice/);
});
