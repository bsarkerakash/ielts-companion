// Study Planner part 3B: completed-session logging and study totals (js/planner/sessions-core.js + the sid/logged fields of timer-core.js). Pure Node tests.
// Run: node tests/planner-sessions.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../js/planner/timer-core.js';
import * as S from '../js/planner/sessions-core.js';
import { dayKey } from '../js/planner/store.js';

const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const MIN = 6e4, T0 = new Date(2026, 11, 18, 9, 0, 0).getTime();   // Fri 18 Dec 2026, local time
const done = (o = {}, at = T0) => T.finish(T.start(T.configure(T.idle(), { module: 'reading', durationMin: 25, ...o }), at, 'sid-1'));
const fakeDb = () => { const m = new Map(); return { rows: m, get: async (_, id) => m.get(id), put: async (_, v) => { m.set(v.id, v) }, all: async () => [...m.values()] } };

test('3B log row: only a finished, valid run produces a row, in the Dashboard shape plus timer fields', () => {
  const r = S.makeRow(done());
  assert.equal(r.id, 'timer:sid-1'); assert.equal(r.src, 'timer'); assert.equal(r.module, 'reading'); assert.equal(r.durationMin, 25); assert.equal(r.minutes, 25);
  assert.equal(r.completedAt, new Date(T0 + 25 * MIN).toISOString()); assert.equal(r.dateKey, dayKey(T0 + 25 * MIN)); assert.equal(r.day, r.dateKey);
  assert.equal(r.area, 'reading'); assert.equal(typeof r.note, 'string');                       // Dashboard fields {day, area, minutes, note} are all present
  assert.equal(S.makeRow(done({ module: 'general' })).area, 'other'); assert.equal(S.makeRow(done({ module: 'general' })).module, 'general');
  assert.equal(S.makeRow(done({ module: 'vocabulary' })).area, 'vocabulary');
});

test('3B never logs incomplete time: idle, running, paused and reset runs give no row', async () => {
  const idle = T.idle(), run = T.start(T.idle(), T0, 'a'), paused = T.pause(run, T0 + 10 * MIN), reset = T.reset(done());
  for (const s of [idle, run, paused, reset, null, undefined, {}]) assert.equal(S.makeRow(s), null);
  const db = fakeDb();
  for (const s of [idle, run, paused, reset]) { const r = await S.logSession(s, db); assert.equal(r.ok, false) }
  assert.equal(db.rows.size, 0);
  assert.equal(S.makeRow({ ...done(), sid: '' }), null); assert.equal(S.makeRow({ ...done(), completedAt: NaN }), null); assert.equal(S.makeRow({ ...done(), durationMin: 0 }), null);
});

test('3B duplicate guard: saving the same run twice (refresh, second tab, double completion) leaves one row', async () => {
  const db = fakeDb(), s = done();
  const a = await S.logSession(s, db), b = await S.logSession(s, db), c = await S.logSession({ ...s, logged: true }, db);
  assert.equal(a.duplicate, false); assert.equal(b.duplicate, true); assert.equal(c.duplicate, true); assert.equal(db.rows.size, 1);
  const other = done({}, T0 + 60 * MIN); await S.logSession({ ...other, sid: 'sid-2' }, db); assert.equal(db.rows.size, 2);   // a different run is a different row
  // two tabs racing both pass the "not found" check: the same id means put overwrites, never adds
  const racy = { rows: new Map(), get: async () => undefined, put: async (_, v) => { racy.rows.set(v.id, v) } };
  await Promise.all([S.logSession(s, racy), S.logSession(s, racy)]); assert.equal(racy.rows.size, 1);
});

test('3B timer state: every Start gets its own sid; logged only exists on a finished run; old 3A records still load', () => {
  const a = T.start(T.idle(), T0), b = T.start(T.idle(), T0); assert.ok(a.sid && b.sid && a.sid !== b.sid); assert.equal(a.logged, false);
  assert.equal(T.finish(a).logged, false); const m = T.markLogged(T.finish(a)); assert.equal(m.logged, true); assert.equal(T.markLogged(a).logged, false);
  assert.equal(T.canLeave(T.finish(a)), false); assert.equal(T.canLeave(m), true); assert.equal(T.canLeave(a), true); assert.equal(T.canLeave(T.idle()), true);
  assert.equal(T.reset(m).logged, false); assert.equal(T.reset(m).sid, null); assert.equal(T.start(m, T0 + 99, 'new').logged, false);
  const old = { status: 'running', module: 'reading', durationMin: 25, custom: false, startTimestamp: T0, pausedAt: null, accumulatedPausedMs: 0, completedAt: null };   // saved by 3A: no sid
  const n = T.normTimer(old); assert.equal(n.status, 'running'); assert.ok(n.sid); assert.equal(T.normTimer(old).sid, n.sid);                                          // stable fallback sid
  assert.equal(T.normTimer({ ...old, status: 'running', logged: true }).logged, false);
  assert.equal(T.normTimer({ ...old, status: 'done', completedAt: T0 + 25 * MIN, sid: 'x', logged: true }).logged, true);
});

test('3B a run that finished while the page was closed is logged on the day it really finished', async () => {
  const late = new Date(2026, 11, 18, 23, 50).getTime(), s = T.start(T.configure(T.idle(), { module: 'writing', durationMin: 40 }), late, 'late');
  const d = T.finish(s), r = S.makeRow(d);
  assert.equal(r.dateKey, dayKey(new Date(2026, 11, 19, 0, 30).getTime())); assert.equal(r.dateKey, '2026-12-19');   // finished after midnight: counts for the 19th
});

test('3B week = Monday to Sunday of the current week, in local time', () => {
  assert.deepEqual(S.weekKeys(new Date(2026, 11, 18, 12).getTime()), ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);   // Friday
  assert.equal(S.weekKeys(new Date(2026, 11, 20, 23, 59).getTime())[0], '2026-12-14'); assert.equal(S.weekKeys(new Date(2026, 11, 20, 23, 59).getTime())[6], '2026-12-20');   // Sunday stays in its week
  assert.equal(S.weekKeys(new Date(2026, 11, 21, 0, 1).getTime())[0], '2026-12-21');                                                                                    // Monday starts a new one
  assert.deepEqual(S.weekKeys(new Date(2026, 0, 1, 12).getTime()).slice(0, 1), ['2025-12-29']);                                                                          // across a year boundary
});

test('3B totals: today, week and goal progress; Dashboard rows count too; bad rows and other weeks do not', () => {
  const now = new Date(2026, 11, 18, 15).getTime();
  const rows = [{ day: '2026-12-18', minutes: 25 }, { day: '2026-12-18', minutes: 30, src: 'timer' }, { day: '2026-12-15', minutes: 40 }, { day: '2026-12-13', minutes: 99 }, { day: '2026-12-21', minutes: 99 },
    { day: '2026-12-18', minutes: 'x' }, { day: '2026-12-18', minutes: -5 }, null, { minutes: 10 }];
  const t = S.totals(rows, now, 60);
  assert.equal(t.todayMin, 55); assert.equal(t.weekMin, 95); assert.equal(t.pct, 92); assert.equal(t.reached, false); assert.equal(t.leftMin, 5);
  const full = S.totals([{ day: '2026-12-18', minutes: 90 }], now, 60); assert.equal(full.pct, 100); assert.equal(full.reached, true); assert.equal(full.leftMin, 0);
  const none = S.totals([], now, null); assert.equal(none.goal, null); assert.equal(none.pct, null); assert.equal(none.todayMin, 0); assert.equal(none.weekMin, 0);
  assert.equal(S.totals(undefined, now, 0).goal, null);
  const header = rows.filter(r => r && r.day === '2026-12-18' && Number.isFinite(+r.minutes) && r.minutes > 0).reduce((n, r) => n + r.minutes, 0);
  assert.equal(t.todayMin, header);   // same rule as the header's "Studied today"
});

test('3B focus-session list: timer rows only, newest first, damaged rows skipped', () => {
  const a = S.makeRow(done({ module: 'speaking', durationMin: 40 }, T0)), b = S.makeRow({ ...done({ module: 'writing' }, T0 + 120 * MIN), sid: 'b' });
  const rows = [a, { day: '2026-12-18', area: 'reading', minutes: 30, note: '' }, b, { ...a, id: 'x', module: 'nope' }, { ...a, id: 'y', completedAt: 'garbage' }, { ...a, id: 'z', durationMin: 0 }, null];
  const l = S.focusSessions(rows);
  assert.deepEqual(l.map(r => r.module), ['writing', 'speaking']); assert.equal(l[1].minutes, 40); assert.deepEqual(S.focusSessions(null), []);
});

test('3B scope guards: existing sessions store, DB still v1, no localStorage log, files registered, UI is wired', () => {
  assert.match(src('js/db.js'), /VERSION=1/);
  assert.match(src('js/planner/sessions-core.js'), /sessions/); assert.doesNotMatch(src('js/planner/sessions-core.js'), /localStorage/);
  assert.doesNotMatch(src('js/planner/timer-core.js'), /DB\.|db\.js|indexedDB/);
  assert.doesNotMatch(src('js/planner/focuslog.js'), /DB\.put|DB\.del/);                          // the log view only reads
  const sw = src('sw.js'); assert.match(sw, /js\/planner\/sessions-core\.js/); assert.match(sw, /js\/planner\/focuslog\.js/);
  assert.match(src('js/planner.js'), /focusLog\(/); assert.match(src('js/planner.js'), /planner:sessions/); assert.match(src('js/planner/header.js'), /refresh:/);
  const t = src('js/planner/timer.js'); assert.match(t, /logSession/); assert.match(t, /canLeave/); assert.match(t, /logDone\(/);
  assert.equal((t.match(/logSession\(/g) || []).length, 1);                                         // one write path only
});
