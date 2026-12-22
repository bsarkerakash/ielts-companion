// Vocabulary Bank > Band Upgrades, Step 5A: deterministic spaced repetition, Weak queue, streak. Node only (no browser). Run: node tests/vocab-upgrades-srs.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/vocab-upgrades-srs.js';
import * as C from '../js/vocab-upgrades-core.js';
import * as S from '../js/vocab-upgrades-store.js';
import { VOCABULARY_UPGRADES as ITEMS } from '../js/vocab-upgrades-data.js';

const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), keys: () => [...m.keys()] } };
const T0 = new Date(2026, 11, 20, 21, 30); // evening: due dates are local midnights
const daysAfter = (iso, from = T0) => Math.round((new Date(iso) - new Date(from.getFullYear(), from.getMonth(), from.getDate())) / 864e5);

test('ladder: +1, +3, +7 (mastered at streak 3), +14, then +30; a miss resets to +1 and review_later', () => {
  let r = R.blankRow(); const seen = [];
  for (let i = 0; i < 6; i++) { r = R.applyRecall(r, 'success', T0); seen.push([r.status, daysAfter(r.nextReviewAt)]) }
  assert.deepEqual(seen, [['learning', 1], ['learning', 3], ['mastered', 7], ['mastered', 14], ['mastered', 30], ['mastered', 30]]);
  assert.equal(r.successCount, 6); assert.equal(r.totalAttempts, 6); assert.equal(r.incorrectCount, 0);
  r = R.applyRecall(r, 'miss', T0); assert.equal(r.status, 'review_later'); assert.equal(r.streak, 0); assert.equal(daysAfter(r.nextReviewAt), 1); assert.equal(r.incorrectCount, 1); assert.equal(r.totalAttempts, 7); assert.equal(r.successCount, 6);
  r = R.applyRecall(r, 'success', T0); assert.deepEqual([r.status, daysAfter(r.nextReviewAt)], ['learning', 1], 'the ladder restarts after a miss');
});

test('due: studied rows come due at their local midnight; New never; legacy Review Later with no date is due now', () => {
  const r = R.applyRecall(R.blankRow(), 'success', T0), next = Date.parse(r.nextReviewAt);
  assert.equal(R.isDue(r, next - 1), false); assert.equal(R.isDue(r, next), true); assert.equal(R.isDue({ status: 'new' }, next), false);
  assert.equal(R.isDue({ status: 'review' }, T0), true); assert.equal(R.isDue({ status: 'learning' }, T0), false);
  assert.equal(R.dueLabel(r.nextReviewAt, T0), 'Tomorrow'); assert.equal(R.dueLabel(R.applyRecall(r, 'success', T0).nextReviewAt, T0), 'In 3 days'); assert.equal(R.dueLabel(r.nextReviewAt, next), 'Due now');
});

test('manual Mark as reschedules but is not an attempt; Review Later routes to the next day', () => {
  const m = R.applyManual(R.blankRow(), 'review_later', T0); assert.deepEqual([m.status, daysAfter(m.nextReviewAt), m.totalAttempts, m.lastReviewedAt], ['review_later', 1, 0, null]);
  const g = R.applyManual(R.blankRow(), 'mastered', T0); assert.deepEqual([g.status, g.streak, daysAfter(g.nextReviewAt)], ['mastered', 3, 7]);
  assert.equal(R.applyManual(g, 'new', T0).nextReviewAt, null);
});

test('weak queue: Review Later, or 2+ misses (recall + drill) while not Mastered; ordered due first, then most missed', () => {
  const drills = { errors: { [ITEMS[3].id]: { best: { n: 2 } } } };
  const progress = { [ITEMS[0].id]: { status: 'review_later' }, [ITEMS[1].id]: { status: 'learning', incorrectCount: 2 }, [ITEMS[2].id]: { status: 'mastered', incorrectCount: 5 }, [ITEMS[4].id]: { status: 'learning', incorrectCount: 1 } };
  assert.deepEqual(R.weakIds(ITEMS.slice(0, 6), progress, drills), [ITEMS[0].id, ITEMS[1].id, ITEMS[3].id]);
  const due = { ...progress, [ITEMS[1].id]: { status: 'learning', incorrectCount: 2, nextReviewAt: '2026-12-01T00:00:00.000Z' } };
  assert.equal(R.pickWeak(ITEMS, due, drills, { now: T0.getTime() })[0], ITEMS[1].id);
  assert.equal(R.pickWeak(ITEMS, {}, null).length, 0);
  assert.ok(R.pickWeak(ITEMS, Object.fromEntries(ITEMS.slice(0, 9).map(u => [u.id, { status: 'review_later' }])), null).length === 5);
});

test('streak is computed only from real review days (activity + lastReviewedAt), never from manual marks', () => {
  const now = T0.getTime(), y = new Date(2026, 11, 19, 9).toISOString(), d2 = new Date(2026, 11, 18, 9).toISOString();
  const st = { progress: { a: { status: 'learning', lastReviewedAt: y }, b: { status: 'learning', lastReviewedAt: d2 }, c: { status: 'mastered' } }, activity: {} };
  assert.equal(C.overview(ITEMS, st, now).streak, 2, 'yesterday and the day before; today not yet reviewed');
  assert.equal(C.overview(ITEMS, { progress: { c: { status: 'mastered' } }, activity: {} }, now).streak, null);
});

test('migration: legacy rows read with safe defaults; reading never writes; the next save writes the new shape', () => {
  const old = JSON.stringify({ version: 1, progress: { 'a.1': { status: 'review', bookmarked: true, updatedAt: '2026-01-01T00:00:00.000Z' }, 'a.2': { status: 'mastered', bookmarked: false, updatedAt: '2026-01-01T00:00:00.000Z', dueAt: '2026-02-01T00:00:00.000Z' }, 'a.3': { status: 'learning' } } });
  const st = mem({ [S.KEY]: old }), s = S.createUpgradesStore({ storage: st, notify: () => {} }), r = s.read();
  assert.equal(st.getItem(S.KEY), old); assert.deepEqual([r.progress['a.1'].status, r.progress['a.1'].bookmarked, r.progress['a.1'].totalAttempts, r.progress['a.1'].nextReviewAt], ['review_later', true, 0, null]);
  assert.deepEqual([r.progress['a.2'].streak, r.progress['a.2'].nextReviewAt], [3, '2026-02-01T00:00:00.000Z']); assert.equal(r.progress['a.3'].streak, 0);
  assert.equal(s.setProgress('a.3', { bookmarked: true }).ok, true); const w = JSON.parse(st.getItem(S.KEY)); assert.equal(w.progress['a.1'].status, 'review_later'); assert.ok(!('dueAt' in w.progress['a.2'])); assert.equal(w.progress['a.1'].bookmarked, true, 'favourites survive migration');
});

test('favourites persist across reads, toggle off, and filter + search combine (all offline, localStorage only)', () => {
  const st = mem(), s = S.createUpgradesStore({ storage: st, notify: () => {} }), id = ITEMS[0].id;
  assert.equal(s.setProgress(id, { bookmarked: true }).ok, true);
  const p = S.createUpgradesStore({ storage: st }).read().progress; assert.equal(p[id].bookmarked, true); assert.equal(p[id].status, 'new');
  const f = o => C.filterItems(ITEMS, { ...C.defaultFilters(), ...o }, p, null);
  assert.deepEqual(f({ fav: true }).map(u => u.id), [id]); assert.deepEqual(f({ fav: true, q: ITEMS[0].upgradeWord }).map(u => u.id), [id]); assert.equal(f({ fav: true, q: 'zzzzqq' }).length, 0);
  assert.equal(s.setProgress(id, { bookmarked: false }).ok, true); assert.equal(C.filterItems(ITEMS, { ...C.defaultFilters(), fav: true }, s.read().progress).length, 0);
});

test('rateCard: one write runs the rules; a rated card cannot be rated twice in one session', () => {
  const st = mem(), s = S.createUpgradesStore({ storage: st, notify: () => {} }), ids = ITEMS.slice(0, 5).map(u => u.id);
  s.startSession(ids, undefined, 'weak'); assert.equal(s.read().session.kind, 'weak');
  const a = s.rateCard(ids[0], { result: 'got' }, '2026-12-20', T0); assert.equal(a.ok, true); assert.equal(a.progress.successCount, 1); assert.equal(daysAfter(a.progress.nextReviewAt), 1);
  assert.equal(s.rateCard(ids[0], { result: 'review' }, '2026-12-20', T0).unchanged, true); assert.equal(s.read().progress[ids[0]].totalAttempts, 1);
  const b = s.rateCard(ids[1], { result: 'review' }, '2026-12-20', T0); assert.deepEqual([b.progress.status, b.progress.incorrectCount], ['review_later', 1]);
  assert.deepEqual(s.read().activity, { '2026-12-20': [ids[0], ids[1]] });
});
