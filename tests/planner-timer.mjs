// Study Planner part 3A: Focus Timer engine (js/planner/timer-core.js). Pure Node tests, no browser.  Run: node tests/planner-timer.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../js/planner/timer-core.js';

const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const T0 = Date.UTC(2026, 11, 18, 9, 0, 0), MIN = 6e4;
const cfg = (o = {}) => T.configure(T.idle(), { durationMin: 25, ...o });

test('timer: presets, custom range and module list', () => {
  assert.deepEqual(T.PRESETS, [25, 40, 60]);
  assert.deepEqual(T.MODULES.map(m => m[0]), ['listening', 'reading', 'writing', 'speaking', 'vocabulary', 'grammar', 'general']);
  for (const [v, ok] of [[1, 1], [240, 240], ['45', 45], [0, null], [241, null], [25.5, null], ['', null], ['abc', null], [null, null], [true, null], [-5, null]]) assert.equal(T.validMinutes(v), ok === null ? null : ok, String(v));
});

test('timer: start, tick by timestamps, finish exactly at the duration', () => {
  const s = T.start(cfg({ durationMin: 40 }), T0);
  assert.equal(s.status, 'running'); assert.equal(s.startTimestamp, T0);
  assert.equal(T.view(s, T0).remainingMs, 40 * MIN);
  assert.equal(T.view(s, T0 + 10 * MIN).remainingMs, 30 * MIN); assert.equal(T.view(s, T0 + 10 * MIN).pct, 25);
  assert.equal(T.view(s, T0 + 40 * MIN).status, 'done'); assert.equal(T.view(s, T0 + 999 * MIN).remainingMs, 0);
});

test('timer: pause freezes time; resume continues and accumulates paused time', () => {
  let s = T.start(cfg(), T0);
  s = T.pause(s, T0 + 5 * MIN); assert.equal(s.status, 'paused'); assert.equal(s.pausedAt, T0 + 5 * MIN);
  assert.equal(T.view(s, T0 + 500 * MIN).remainingMs, 20 * MIN);                       // frozen however long it stays paused
  s = T.resume(s, T0 + 15 * MIN); assert.equal(s.status, 'running'); assert.equal(s.accumulatedPausedMs, 10 * MIN); assert.equal(s.pausedAt, null);
  assert.equal(T.view(s, T0 + 15 * MIN).remainingMs, 20 * MIN); assert.equal(T.view(s, T0 + 35 * MIN).status, 'done');
  s = T.pause(s, T0 + 20 * MIN); s = T.resume(s, T0 + 22 * MIN); assert.equal(s.accumulatedPausedMs, 12 * MIN);   // pauses add up
});

test('timer: finish stores the real completion time, even if the page was closed; Reset keeps module and length', () => {
  const s = T.start(cfg({ module: 'writing', durationMin: 25 }), T0), d = T.finish(s);
  assert.equal(d.status, 'done'); assert.equal(d.completedAt, T0 + 25 * MIN); assert.equal(T.view(d, T0 + 900 * MIN).remainingMs, 0);
  const r = T.reset(d); assert.equal(r.status, 'idle'); assert.equal(r.module, 'writing'); assert.equal(r.durationMin, 25); assert.equal(r.startTimestamp, null); assert.equal(r.accumulatedPausedMs, 0);
  assert.equal(T.start(d, T0 + 1000 * MIN).status, 'running');                          // "Start again" after done
});

test('timer: actions that do not apply change nothing; configure is locked while active', () => {
  const i = T.idle(); assert.equal(T.pause(i, T0), i); assert.equal(T.resume(i, T0), i);
  const run = T.start(i, T0); assert.equal(T.start(run, T0 + 1), run); assert.equal(T.resume(run, T0 + 1), run);
  assert.equal(T.configure(run, { module: 'reading', durationMin: 60 }), run);
  assert.equal(T.configure(T.pause(run, T0 + 1), { durationMin: 60 }).status, 'paused');
  assert.equal(T.configure(i, { durationMin: 0 }), i); assert.equal(T.configure(i, { module: 'nope' }).module, i.module);
  const c = T.configure(i, { durationMin: 33, custom: true }); assert.equal(c.custom, true); assert.equal(T.configure(i, { durationMin: 40, custom: true }).custom, false);   // a preset length is never "custom"
});

test('timer: a pause or tick with the clock moved backwards never gives negative or growing time', () => {
  const s = T.start(cfg(), T0);
  assert.equal(T.view(s, T0 - 5 * MIN).remainingMs, 25 * MIN);
  const p = T.pause(s, T0 - 5 * MIN); assert.ok(p.pausedAt >= T0); assert.equal(T.view(p, T0).remainingMs, 25 * MIN);
  const r = T.resume(p, T0 - 9 * MIN); assert.ok(r.accumulatedPausedMs >= 0);
});

test('timer: storage round trip keeps running, paused and done state across a "refresh"', () => {
  const mem = new Map(), store = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  let s = T.start(cfg({ module: 'speaking', durationMin: 60 }), T0); assert.ok(T.saveTimer(s, store));
  assert.deepEqual(T.loadTimer(store), s); assert.equal(T.view(T.loadTimer(store), T0 + 20 * MIN).remainingMs, 40 * MIN);
  s = T.pause(s, T0 + 20 * MIN); T.saveTimer(s, store); assert.deepEqual(T.loadTimer(store), s);
  s = T.finish(T.resume(s, T0 + 30 * MIN)); T.saveTimer(s, store); assert.equal(T.loadTimer(store).status, 'done');
  assert.ok(mem.has(T.KEY)); assert.equal(T.KEY, 'planner:timer');
});

test('timer: damaged or hostile stored data falls back safely and never throws', () => {
  const bad = [null, 5, 'x', [], {}, { status: 'running' }, { status: 'running', durationMin: 25, startTimestamp: 'a', accumulatedPausedMs: 0 },
    { status: 'paused', durationMin: 25, startTimestamp: T0, accumulatedPausedMs: 0, pausedAt: T0 - 1 }, { status: 'running', durationMin: 9999, startTimestamp: T0, accumulatedPausedMs: 0 },
    { status: 'running', durationMin: 25, startTimestamp: T0, accumulatedPausedMs: -5 }, { status: 'idle', module: '<script>', durationMin: 'zz' }];
  for (const b of bad) { const n = T.normTimer(b); assert.ok(['idle'].includes(n.status), JSON.stringify(b)); assert.ok(T.MODULE_LABEL[n.module]); assert.ok(T.validMinutes(n.durationMin)) }
  const broken = { getItem: () => '{not json', setItem: () => { throw new Error('full') } };
  assert.equal(T.loadTimer(broken).status, 'idle'); assert.equal(T.saveTimer(T.idle(), broken), false); assert.equal(T.loadTimer(null).status, 'idle');
});

test('timer: formatting rounds up so 00:00 means finished', () => {
  assert.equal(T.fmt(25 * MIN), '25:00'); assert.equal(T.fmt(1), '00:01'); assert.equal(T.fmt(0), '00:00'); assert.equal(T.fmt(-50), '00:00'); assert.equal(T.fmt(125 * MIN), '125:00'); assert.equal(T.fmt(59001), '01:00');
});

test('timer: scope guards (no IndexedDB, no history/totals; files registered; slot wired)', () => {
  for (const f of ['js/planner/timer-core.js']) { const t = src(f); assert.doesNotMatch(t, /indexedDB|'sessions'/); }
  assert.match(src('js/planner/timer.js'), /localStorage|loadTimer/); assert.match(src('js/planner.js'), /timer\(ts,\{toast\}\)/); assert.match(src('js/planner.js'), /data-slot="timer"/);
  const sw = src('sw.js'); assert.match(sw, /js\/planner\/timer-core\.js/); assert.match(sw, /js\/planner\/timer\.js/);
  assert.match(src('js/planner/timer.js'), /planner:timer/);
});
