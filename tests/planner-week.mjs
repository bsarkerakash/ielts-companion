// Study Planner part 4: weekly overview, weekly targets, quick navigation (pure logic in js/planner/week-core.js). Pure Node tests.
// Run: node tests/planner-week.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as W from '../js/planner/week-core.js';
import { normSettings } from '../js/planner/store.js';

const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const FRI = '2026-12-18';                                  // Friday; its week is Mon 14 - Sun 20 Dec 2026
const settings = normSettings(null);
const task = (id, module, durationMin, completed = false) => ({ id, title: 'T ' + id, module, durationMin, completed });
const ctx = (o = {}) => ({ today: FRI, settings, goal: 60, rows: [], liveTasks: [], hist: W.normHist(null), ...o });

test('4 week maths: Monday start, 7 keys, month/year edges, offsets', () => {
  assert.equal(W.weekStart(FRI), '2026-12-14'); assert.equal(W.weekStart('2026-12-20'), '2026-12-14'); assert.equal(W.weekStart('2026-12-14'), '2026-12-14');
  assert.deepEqual(W.weekDays('2026-12-28'), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  assert.equal(W.shiftWeek('2026-12-14', 1), '2026-12-21'); assert.equal(W.shiftWeek('2026-12-14', -1), '2026-12-07');
  assert.equal(W.weekOffset('2026-12-14', FRI), 0); assert.equal(W.weekOffset('2026-12-07', FRI), -1); assert.equal(W.weekOffset('2027-01-04', FRI), 3);
  assert.equal(W.offsetLabel(0), 'Current week'); assert.equal(W.offsetLabel(-1), 'Last week'); assert.equal(W.offsetLabel(1), 'Next week');
  assert.match(W.rangeLabel('2026-12-28'), /28 Dec 2026 – 3 Jan 2027/);
});

test('4 status rules: rest, completed, partial, not started', () => {
  const s = W.dayStatus;
  assert.equal(s({ active: false, studiedMin: 90, total: 2, done: 2, goal: 60 }), 'rest');
  assert.equal(s({ active: true, studiedMin: 0, total: 2, done: 2, goal: 60 }), 'completed');
  assert.equal(s({ active: true, studiedMin: 70, total: 0, done: 0, goal: 60 }), 'completed');
  assert.equal(s({ active: true, studiedMin: 70, total: 0, done: 0, goal: null }), 'partial');     // no goal, no tasks: activity only
  assert.equal(s({ active: true, studiedMin: 20, total: 3, done: 1, goal: 60 }), 'partial');
  assert.equal(s({ active: true, studiedMin: 0, total: 3, done: 1, goal: 60 }), 'partial');
  assert.equal(s({ active: true, studiedMin: 0, total: 3, done: 0, goal: 60 }), 'none');
  assert.equal(s({ active: true, studiedMin: 0, total: 0, done: 0, goal: null }), 'none');
});

test('4 day model uses only real data: empty week has no plan, no focus, no invented minutes', () => {
  const wm = W.weekModel('2026-12-14', ctx());
  assert.equal(wm.studiedMin, 0); assert.equal(wm.plannedMin, 0); assert.equal(wm.tasksTotal, 0);
  for (const d of wm.days) { assert.equal(d.focus, null); assert.equal(d.plannedMin, null); assert.equal(d.status, 'none') }
});

test('4 day model: today = live tasks, past = saved record, future = nothing; focus and minutes come from sessions', () => {
  const rows = [{ id: 'a', day: '2026-12-16', area: 'reading', minutes: 30 }, { id: 'b', day: '2026-12-16', area: 'writing', minutes: 50 }, { id: 'c', day: FRI, area: 'other', module: 'general', minutes: 20 }];
  const hist = W.normHist({ days: { '2026-12-15': [task('x', 'speaking', 30, true), task('y', 'speaking', 15)] } });
  const wm = W.weekModel('2026-12-14', ctx({ rows, hist, liveTasks: [task('l', 'listening', 25, true)] }));
  const [mon, tue, wed, thu, fri, sat] = wm.days;
  assert.equal(tue.plannedMin, 45); assert.equal(tue.done, 1); assert.equal(tue.status, 'partial'); assert.equal(tue.focus.key, 'speaking'); assert.equal(tue.focus.source, 'planned');
  assert.equal(wed.studiedMin, 80); assert.equal(wed.focus.key, 'writing'); assert.equal(wed.focus.source, 'studied');           // most minutes wins
  assert.equal(fri.plannedMin, 25); assert.equal(fri.status, 'completed'); assert.equal(fri.focus.key, 'general'); assert.equal(fri.isToday, true);
  assert.equal(mon.plannedMin, null); assert.equal(sat.plannedMin, null); assert.equal(sat.isFuture, true); assert.equal(sat.status, 'none');
  assert.equal(wm.studiedMin, 100); assert.equal(wm.plannedMin, 70); assert.equal(wm.tasksTotal, 3); assert.equal(wm.tasksDone, 2);
});

test('4 rest days follow Active study days and keep real minutes', () => {
  const s = normSettings({ activeDays: [1, 2, 3, 4, 5] });
  const wm = W.weekModel('2026-12-14', ctx({ settings: s, rows: [{ id: 'z', day: '2026-12-20', area: 'reading', minutes: 15 }] }));
  assert.equal(wm.days[5].status, 'rest'); assert.equal(wm.days[6].status, 'rest'); assert.equal(wm.days[6].studiedMin, 15);
  assert.equal(wm.activeDays, 5);
});

test('4 focus: colours map to module classes; Vocabulary/Grammar use accent, General Study neutral; ties go to module order', () => {
  assert.deepEqual(['listening', 'reading', 'writing', 'speaking'].map(W.focusClass), ['listening', 'reading', 'writing', 'speaking']);
  assert.equal(W.focusClass('vocabulary'), 'tm-accent'); assert.equal(W.focusClass('general'), 'tm-general');
  assert.equal(W.rowFocus({ area: 'other' }), 'general'); assert.equal(W.rowFocus({ area: 'Reading' }), 'reading'); assert.equal(W.rowFocus({ area: '??' }), null);
  assert.equal(W.primaryFocus([{ area: 'reading', minutes: 20 }, { area: 'listening', minutes: 20 }], []).key, 'listening');
});

test('4 history: cleaned on load, empty list removes the day, capped, damaged rows never fatal', () => {
  const h = W.normHist({ days: { '2026-12-15': [task('a', 'reading', 20), { bad: 1 }, null, task('a', 'reading', 20)], 'nope': [task('b', 'reading', 20)], '2026-12-16': 'x' } });
  assert.deepEqual(Object.keys(h.days), ['2026-12-15']); assert.equal(h.days['2026-12-15'].length, 1);
  assert.deepEqual(Object.keys(W.setDay(h, '2026-12-15', []).days), []);
  let big = W.normHist(null); for (let i = 0; i < W.HIST_KEEP + 5; i++) big = W.setDay(big, W.addDays('2025-01-01', i), [task('t' + i, 'reading', 10)]);
  assert.equal(Object.keys(big.days).length, W.HIST_KEEP); assert.ok(!('2025-01-01' in big.days));
  assert.equal(W.normHist(undefined).id, 'planner:history'); assert.equal(W.sameDay(h.days['2026-12-15'], W.normHist(h).days['2026-12-15']), true);
});

test('4 goals: empty = no target, whole numbers in range, nothing saved when invalid', () => {
  assert.equal(W.validateGoals({}).ok, true); assert.equal(W.validateGoals({}).goals.minutes, null);
  const ok = W.validateGoals({ minutes: '300', listening: '2', reading: '3', writing: '', speaking: '1', vocab: '50' });
  assert.equal(ok.ok, true); assert.deepEqual(ok.goals, { id: 'planner:weekly', minutes: 300, sessions: { listening: 2, reading: 3, writing: null, speaking: 1 }, vocab: 50 });
  for (const bad of [{ minutes: '5' }, { minutes: '12.5' }, { reading: '0' }, { speaking: '51' }, { vocab: 'abc' }, { vocab: '-3' }]) assert.equal(W.validateGoals(bad).ok, false, JSON.stringify(bad));
  assert.deepEqual(W.normGoals({ minutes: 'x', sessions: { reading: 99 } }), W.normGoals(null));
});

test('4 progress: from saved sessions only, no double counting', () => {
  const t = k => new Date(k + 'T12:00').getTime();
  const rows = [
    { id: 'timer:1', day: '2026-12-15', area: 'reading', module: 'reading', minutes: 25, src: 'timer' },
    { id: 'timer:1', day: '2026-12-15', area: 'reading', module: 'reading', minutes: 25, src: 'timer' },      // same id twice (bad restore): counted once
    { id: 5, day: '2026-12-16', area: 'reading', minutes: 30 }, { id: 6, day: '2026-12-17', area: 'vocabulary', minutes: 10 },
    { id: 7, day: '2026-12-13', area: 'writing', minutes: 99 }, { id: 8, day: '2026-12-21', area: 'writing', minutes: 99 },   // outside the week
    { id: 9, day: '2026-12-19', area: 'other', module: 'general', minutes: 5 }];
  const vocab = [{ lastReview: t('2026-12-14'), reviews: 9 }, { lastReview: t('2026-12-20') }, { lastReview: t('2026-12-13') }, { lastReview: t('2026-12-21') }, {}, { lastReview: 'x' }];
  const p = Object.fromEntries(W.weeklyProgress('2026-12-14', rows, vocab, { minutes: 60, sessions: { reading: 2 }, vocab: 5 }).map(x => [x.id, x]));
  assert.equal(p.minutes.done, 70); assert.equal(p.minutes.pct, 100); assert.equal(p.minutes.reached, true);
  assert.equal(p.reading.done, 2); assert.equal(p.reading.pct, 100); assert.equal(p.writing.done, 0); assert.equal(p.writing.target, null); assert.equal(p.writing.pct, null);
  assert.equal(p.listening.done, 0); assert.equal(p.vocab.done, 2); assert.equal(p.vocab.pct, 40); assert.equal(p.vocab.reached, false);   // a word counts once, 9 reviews or not
  const none = W.weeklyProgress('2026-12-14', [], [], null); assert.ok(none.every(x => x.done === 0 && x.target === null && x.pct === null));
});

test('4 quick navigation uses existing routes only, and the sidebar keeps no Soon badge on the planner', () => {
  const app = src('js/app.js'), routes = [...app.matchAll(/^\['([a-z]+)','[^']+',(\d)/gm)].map(m => [m[1], +m[2]]);
  for (const [r] of W.QUICK) assert.ok(routes.some(([k]) => '#' + k === r), r + ' is not a route');
  assert.deepEqual(W.QUICK.map(q => q[0]), ['#vocabulary', '#tips', '#bands', '#history', '#listening', '#reading', '#writing', '#speaking', '#pronunciation']);
  assert.equal(routes.find(([k]) => k === 'planner')[1], 1);
});

test('4 files: cached for offline, the slot is wired, storage keys do not collide, nothing touches database version or localStorage', () => {
  const sw = src('sw.js'), files = eval(sw.match(/const FILES=(\[.*?\]);/s)[1]);
  for (const f of ['js/planner/week-core.js', 'js/planner/week.js']) assert.ok(files.includes(f), f + ' missing from cache list');
  assert.match(src('js/planner.js'), /week\(el\.querySelector\('\[data-slot="week"\]'\)/);
  assert.notEqual(W.WEEKLY_KEY, 'planner:settings'); assert.notEqual(W.HIST_KEY, 'planner:tasks');
  for (const f of ['js/planner/week-core.js', 'js/planner/week.js']) assert.ok(!/localStorage|indexedDB|VERSION/.test(src(f).replace(/\/\/.*$/gm, '')), f);
  assert.match(src('js/db.js'), /VERSION=1/);
});
