// Study Planner, parts 1 and 2A: settings, countdown, validation, today's task logic and wiring. Loaded by tests/run.mjs (node tests/run.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normSettings, effectiveGoal, daysUntil, minutesOn, isActiveDay, isoDay, greeting, validate, validDate, dayKey, KEY, DAYS,
  TASKS_KEY, TASK_MODULES, routeFor, validateTask, makeTask, normTask, normTasks, rollover, toggleTask, editTask, removeTask, resetChecklist, taskStats } from '../js/planner/store.js';

const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('planner settings: defaults, cleaning, at least one active day', () => {
  assert.deepEqual(normSettings(undefined), { id: KEY, dailyMinutes: null, activeDays: [1, 2, 3, 4, 5, 6, 7] });
  assert.deepEqual(normSettings({ activeDays: [7, 1, 1, 9, 0, 'x', 3], dailyMinutes: '45' }).activeDays, [1, 3, 7]);
  assert.equal(normSettings({ activeDays: [] }).activeDays.length, 7);
  assert.equal(normSettings({ dailyMinutes: 45 }).dailyMinutes, 45);
  for (const bad of [0, 4, 721, '', null, 'abc']) assert.equal(normSettings({ dailyMinutes: bad }).dailyMinutes, null, String(bad));
  assert.equal(DAYS.length, 7); assert.deepEqual(DAYS.map(d => d[0]), [1, 2, 3, 4, 5, 6, 7]); assert.equal(DAYS[0][1], 'Mon'); assert.equal(DAYS[6][1], 'Sun');
});

test('daily goal: planner value wins, else profile value, else none', () => {
  assert.equal(effectiveGoal({ dailyMinutes: 90 }, { dailyMinutes: 60 }), 90);
  assert.equal(effectiveGoal({ dailyMinutes: null }, { dailyMinutes: 60 }), 60);
  assert.equal(effectiveGoal({ dailyMinutes: null }, { dailyMinutes: '' }), null);
  assert.equal(effectiveGoal({ dailyMinutes: null }, undefined), null);
});

test('countdown: days to exam, today, passed, unset or invalid', () => {
  const now = new Date(2026, 11, 18, 23, 30).getTime(); // 18 Dec 2026, late evening: must not round into tomorrow
  assert.equal(daysUntil('2026-12-19', now), 1);
  assert.equal(daysUntil('2026-12-18', now), 0);
  assert.equal(daysUntil('2026-12-17', now), -1);
  assert.equal(daysUntil('2027-03-14', now), 86);
  assert.equal(daysUntil('', now), null); assert.equal(daysUntil(undefined, now), null); assert.equal(daysUntil('2026-02-31', now), null);
  assert.ok(validDate('2028-02-29')); assert.ok(!validDate('2027-02-29')); assert.ok(!validDate('18/12/2026'));
});

test('today minutes: only today, ignores bad rows', () => {
  const k = dayKey(Date.now());
  assert.equal(minutesOn([{ day: k, minutes: 20 }, { day: k, minutes: 25 }, { day: '2000-01-01', minutes: 99 }, { day: k, minutes: 'x' }, null], k), 45);
  assert.equal(minutesOn([], k), 0); assert.equal(minutesOn(undefined, k), 0);
});

test('active days: ISO weekday, rest days, greeting', () => {
  const sun = new Date(2026, 11, 20), mon = new Date(2026, 11, 21);
  assert.equal(isoDay(sun), 7); assert.equal(isoDay(mon), 1);
  const s = normSettings({ activeDays: [1, 2, 3, 4, 5] });
  assert.ok(isActiveDay(s, mon)); assert.ok(!isActiveDay(s, sun));
  assert.deepEqual([5, 12, 17, 18, 23].map(greeting), ['Good morning', 'Good afternoon', 'Good afternoon', 'Good evening', 'Good evening']);
});

test('quick controls validation', () => {
  const ok = validate({ target: '7.5', examDate: '2027-03-14', goal: '60' });
  assert.ok(ok.ok); assert.deepEqual(ok.values, { target: 7.5, examDate: '2027-03-14', goal: 60 });
  assert.deepEqual(validate({ target: '', examDate: '', goal: '30' }).values, { target: '', examDate: '', goal: 30 }); // empty target/date = not set
  for (const t of ['3.5', '9.5', '7.3', 'x']) assert.ok(validate({ target: t, examDate: '', goal: '30' }).errors.target, t);
  for (const g of ['', '4', '721', '30.5', 'x']) assert.ok(validate({ target: '', examDate: '', goal: g }).errors.goal, g);
  assert.ok(validate({ target: '', examDate: '2027-13-40', goal: '30' }).errors.examDate);
  assert.equal(validate({ target: '9', examDate: '', goal: '720' }).ok, true); assert.equal(validate({ target: '4', examDate: '', goal: '5' }).ok, true);
});

test('wiring: Soon badge gone, route live, files cached, no browser storage or other-section edits', () => {
  const app = src('js/app.js');
  assert.ok(app.includes("['planner','Study Planner',1,"), 'planner is stage 1 (no Soon badge, no placeholder screen)');
  assert.ok(/r==='planner'\)await \(await import\('\.\/planner\.js'\)\)\.planner\(el,\{toast,getProfile,onProfile:badge\}\)/.test(app));
  const sw = src('sw.js');
  for (const f of ['js/planner.js', 'js/planner/store.js', 'js/planner/header.js', 'js/planner/today.js']) assert.ok(sw.includes(`'${f}'`), f);
  for (const f of ['planner.js', 'planner/store.js', 'planner/header.js', 'planner/today.js']) assert.ok(!/localStorage|sessionStorage|indexedDB/.test(src('js/' + f)), f + ' must use js/db.js only');
});

// ---- Part 2A: Today's Study Plan ----
const good = { title: '  Reading   passage 2 ', module: 'reading', durationMin: '30', description: ' timed ' };
const mk = (o = {}) => makeTask({ ...validateTask(good).values, ...o }, 1000);

test('task: add-form validation (title, module, minutes, note)', () => {
  const ok = validateTask(good);
  assert.ok(ok.ok); assert.deepEqual(ok.values, { title: 'Reading passage 2', module: 'reading', durationMin: 30, description: 'timed' }); // spaces tidied
  assert.ok(validateTask({ ...good, title: '   ' }).errors.title);
  assert.ok(validateTask({ ...good, title: 'x'.repeat(81) }).errors.title); assert.ok(validateTask({ ...good, title: 'x'.repeat(80) }).ok);
  for (const m of ['', 'vocabulary', undefined]) assert.ok(validateTask({ ...good, module: m }).errors.module, String(m));
  for (const d of ['', '4', '241', '30.5', 'x', '-5']) assert.ok(validateTask({ ...good, durationMin: d }).errors.durationMin, d);
  for (const d of ['5', '240', 45]) assert.ok(!validateTask({ ...good, durationMin: d }).errors.durationMin, String(d));
  assert.ok(validateTask({ ...good, description: 'x'.repeat(201) }).errors.description);
  assert.equal(validateTask({ ...good, description: '' }).values.description, '');
  const e = validateTask({ title: 'New', durationMin: '20' }, { edit: true }); // edit checks only title + minutes
  assert.ok(e.ok); assert.deepEqual(e.values, { title: 'New', durationMin: 20 });
  assert.ok(validateTask({ title: '', durationMin: '20' }, { edit: true }).errors.title);
});

test('task: structure of a new custom task', () => {
  const t = mk();
  assert.deepEqual(Object.keys(t).sort(), ['completed', 'createdAt', 'description', 'durationMin', 'id', 'isCustom', 'module', 'route', 'title'].sort());
  assert.equal(t.completed, false); assert.equal(t.isCustom, true); assert.equal(t.createdAt, 1000); assert.equal(t.route, '#reading');
  assert.deepEqual(TASK_MODULES.map(m => m[0]), ['listening', 'reading', 'writing', 'speaking']);
  for (const [m] of TASK_MODULES) assert.equal(routeFor(m), '#' + m);
  assert.notEqual(mk().id, mk().id);
});

test('task: manual actions are pure (check, edit, delete, reset)', () => {
  const a = mk({ title: 'A' }), b = mk({ title: 'B', module: 'writing' }), list = [a, b], snap = JSON.stringify(list);
  const t1 = toggleTask(list, a.id); assert.equal(t1[0].completed, true); assert.equal(t1[1].completed, false);
  assert.equal(toggleTask(t1, a.id)[0].completed, false); // uncheck
  const ed = editTask(list, b.id, { title: 'B2', durationMin: 50 });
  assert.deepEqual([ed[1].title, ed[1].durationMin, ed[1].module, ed[1].id], ['B2', 50, 'writing', b.id]); assert.equal(ed[0], a);
  assert.deepEqual(removeTask(list, a.id).map(t => t.id), [b.id]); assert.equal(removeTask(list, 'nope').length, 2);
  const all = list.map(t => ({ ...t, completed: true }));
  assert.ok(resetChecklist(all).every(t => !t.completed)); assert.equal(resetChecklist(all).length, 2); // reset keeps the tasks
  assert.equal(JSON.stringify(list), snap); // nothing was mutated
});

test('task: summary counts', () => {
  const a = { ...mk({ durationMin: 30 }), completed: true }, b = mk({ durationMin: 45 });
  assert.deepEqual(taskStats([a, b]), { total: 2, done: 1, plannedMin: 75, doneMin: 30 });
  assert.deepEqual(taskStats([]), { total: 0, done: 0, plannedMin: 0, doneMin: 0 });
});

test('task: stored record is cleaned, bad rows dropped, repeats ignored', () => {
  const a = mk();
  const r = normTasks({ day: '2026-12-18', tasks: [a, a, null, 'x', { id: 'q', title: '', module: 'reading', durationMin: 30 }, { ...a, id: 'z1', module: 'cooking' },
    { ...a, id: 'z2', durationMin: 1 }, { ...a, id: 'z3', completed: 'yes', route: 'javascript:1', isCustom: false, title: 'y'.repeat(100) }] });
  assert.equal(r.id, TASKS_KEY); assert.equal(r.day, '2026-12-18');
  assert.deepEqual(r.tasks.map(t => t.id), [a.id, 'z3']);
  const z = r.tasks[1]; assert.equal(z.completed, false); assert.equal(z.route, '#reading'); assert.equal(z.isCustom, false); assert.equal(z.title.length, 80);
  assert.deepEqual(normTasks(undefined), { id: TASKS_KEY, day: '', tasks: [] }); assert.equal(normTasks({ day: 'x', tasks: 5 }).tasks.length, 0);
  assert.equal(normTask(undefined), null);
});

test('task: a new day unchecks the list but keeps every task; the same day changes nothing', () => {
  const a = { ...mk({ title: 'A' }), completed: true }, b = mk({ title: 'B' }), rec = { id: TASKS_KEY, day: '2026-12-17', tasks: [a, b] };
  const next = rollover(rec, '2026-12-18');
  assert.equal(next.day, '2026-12-18'); assert.deepEqual(next.tasks.map(t => [t.title, t.completed]), [['A', false], ['B', false]]);
  assert.equal(rollover(next, '2026-12-18'), next);
  const same = { ...rec, day: '2026-12-18' }; assert.equal(rollover(same, '2026-12-18'), same);
  assert.equal(rollover(normTasks(undefined), '2026-12-18').tasks.length, 0); // first run
});
