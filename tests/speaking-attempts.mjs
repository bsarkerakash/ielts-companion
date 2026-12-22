// Speaking Tests, Step 2A-1b-i: Recent attempts list, Review Attempt, Delete Attempt. Node only (no browser, no Playwright). Run: node tests/speaking-attempts.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as C from '../js/speaking-core.js';
import * as R from '../js/speaking-run-core.js';
import * as A from '../js/speaking-attempts.js';
import { catalogFromBank } from '../js/speaking.js';
import * as B from '../js/qbank/index.js';

await B.load('speaking');
const root = new URL('../', import.meta.url), rd = p => readFileSync(new URL(p, root), 'utf8');
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m } };
const catalog = C.buildCatalog(catalogFromBank(B), []), T1 = 'spk-cp1-s1', T2 = 'spk-cp2-s1';
const content = id => A.contentOf(B, id), items = R.itemsOf(content(T1));
const viewOf = r => A.attemptView(r.ses, B.getTest(r.ses.testId) ? content(r.ses.testId) : null);

// One completed Exam (all parts), one Practice in progress, one Exam in progress that never started, and one for a test that is not in the bank.
function seed() {
  const st = mem({ other_module_key: 'keep me' }), s = C.createSpeakingStore({ storage: st, notify() {} });
  const steps = R.buildSteps(content(T1), 'full'), ex = s.startSession({ testId: T1, mode: 'exam' }).session; let run = R.emptyRun('full');
  for (const it of items) run = R.addSecs(R.markSeen(run, it.id), it.id, 15);
  s.setRun(ex.id, { run: R.enterStep(run, steps, steps.length - 1, 0), part: 3 }); s.saveAnswer(ex.id, { itemId: items[0].id, part: 1, notes: 'pause <b>before</b> answering' });
  s.completeSession(ex.id); s.setSelfAssessment(ex.id, { fluency: 6.5, lexical: 7, grammar: 6, pronunciation: 7, comment: 'ok', notes: { grammar: 'tenses' } });
  const pr = s.startSession({ testId: T2, mode: 'practice' }).session; let pr0 = R.gotoItem(R.emptyRun(''), R.itemsOf(content(T2))[0].id, 1);
  s.setRun(pr.id, { run: pr0 }); s.saveAnswer(pr.id, { itemId: R.itemsOf(content(T2))[0].id, part: 1, text: 'typed answer', notes: 'scratch idea' });
  const idle = s.startSession({ testId: 'spk-cp1-s2', mode: 'exam' }).session;
  const orphan = s.startSession({ testId: 'gone-test', mode: 'practice' }).session; s.saveAnswer(orphan.id, { itemId: 'gone.p1.q01', part: 1, notes: 'orphan note' });
  return { st, s, ex: s.getSession(ex.id), pr: s.getSession(pr.id), idle: s.getSession(idle.id), orphan: s.getSession(orphan.id) };
}

test('list: every saved attempt in every mode, newest first, orphans kept, filters match the attempt', () => {
  const { s, ex, pr, idle, orphan } = seed(), sessions = s.read().sessions;
  const rows = A.attemptRows(sessions, catalog, {}); assert.equal(rows.length, 4); assert.deepEqual(new Set(rows.map(r => r.ses.mode)), new Set(['exam', 'practice']));
  const stamps = rows.map(r => Date.parse(A.stampOf(r.ses))); assert.deepEqual(stamps, [...stamps].sort((a, b) => b - a));
  assert.match(rows.find(r => r.ses.id === orphan.id).title, /Test not found \(gone-test\)/);
  assert.deepEqual(A.attemptRows(sessions, catalog, { status: 'Completed' }).map(r => r.ses.id), [ex.id]); assert.equal(A.attemptRows(sessions, catalog, { status: 'In progress' }).length, 3);
  assert.equal(A.attemptRows(sessions, catalog, { status: 'Available' }).length, 0);
  const t2 = catalog.find(t => t.id === T2); assert.deepEqual(A.attemptRows(sessions, catalog, { src: t2.source, q: 'practice' }).map(r => r.ses.id), [pr.id]);
  assert.deepEqual(A.attemptRows(sessions, catalog, { q: 'zzz-nothing' }), []); assert.equal(A.attemptRows(null, null, {}).length, 0);
  assert.ok(A.attemptRows(sessions, catalog, { q: 'exam completed' }).every(r => r.ses.id === ex.id));
});
test('card: title, date, mode, completed parts, self-assessment summary and scratchpad notes, all escaped', () => {
  const { s, ex, pr, idle } = seed(), rows = A.attemptRows(s.read().sessions, catalog, {}), card = id => { const r = rows.find(x => x.ses.id === id); return A.attemptCardHtml(r, viewOf(r)) };
  const c = card(ex.id); const t1 = catalog.find(t => t.id === T1).title;
  for (const k of [t1.replace(/&/g, '&amp;'), 'Exam \u00B7 Speaking', 'Completed', 'Part 1 \u00B7 completed (4/4)', 'Part 2 \u00B7 completed (1/1)', 'Part 3 \u00B7 completed (3/3)', 'Average 6.5', 'title="Fluency &amp; Coherence">F</abbr> 6.5', '1 question with notes', 'data-review="' + ex.id, 'data-del="' + ex.id]) assert.ok(c.includes(k), k);
  assert.doesNotMatch(c, /<b>before<\/b>/); assert.match(c, /&lt;b&gt;before&lt;\/b&gt;/);
  const p = card(pr.id); assert.match(p, /Practice \u00B7 Speaking/); assert.match(p, /In progress/); assert.match(p, /Last saved/); assert.match(p, /Not self-assessed/); assert.match(p, /scratch idea/); assert.doesNotMatch(p, /typed answer/);
  assert.match(card(idle.id), /No part progress saved yet/); assert.match(card(rows.find(r => r.ses.testId === 'gone-test').ses.id), /Part details are not available/);
  assert.match(A.attemptCardHtml(rows[0], { ...viewOf(rows[0]), ratings: R.ratingsView({ fluency: 6 }) }), /1 of 4 rated/);
  assert.match(A.attemptCardHtml(rows[0], { ...viewOf(rows[0]), ratings: R.ratingsView({ notes: { fluency: 'x' } }) }), /Notes saved, no ratings/);
  const evil = { ses: { ...ex, id: 'x"><i>', mode: 'exam' }, test: null, title: '<script>t</script>' }; assert.doesNotMatch(A.attemptCardHtml(evil, A.attemptView(evil.ses, null)), /<script>|<i>/);
});
test('list html: count line, paging with Show more, and both empty states', () => {
  const { s } = seed(), rows = A.attemptRows(s.read().sessions, catalog, {}), h = A.attemptsListHtml(rows, viewOf, 2);
  assert.match(h, /4 saved attempts, newest first/); assert.equal((h.match(/class="tc sp-att"/g) || []).length, 2); assert.match(h, /data-more>Show more \(2 left\)/);
  assert.doesNotMatch(A.attemptsListHtml(rows, viewOf, 20), /data-more/); assert.match(A.attemptsListHtml(rows.slice(0, 1), viewOf), /1 saved attempt,/);
  const e = A.emptyAttemptsHtml(false); assert.match(e, /No attempts yet/); assert.match(e, /data-all/); assert.doesNotMatch(e, /data-clear/);
  const f = A.emptyAttemptsHtml(true); assert.match(f, /No attempts match these filters/); assert.match(f, /data-clear/);
});
test('review: read-only dialog with session review, notes, typed answers, saved ratings and the Delete button', () => {
  const { s, ex, pr, orphan } = seed(), rows = A.attemptRows(s.read().sessions, catalog, {}), rev = id => { const r = rows.find(x => x.ses.id === id); return A.attemptReviewHtml(r, viewOf(r)) };
  const h = rev(ex.id);
  for (const k of ['id="dt"', 'Exam Mode', 'Session review', 'Completed', 'Part 1', 'say', 'Saved ratings', 'Indicative summary', 'Average of your four ratings: 6.5', 'tenses', 'data-del="' + ex.id, 'Delete attempt', 'data-x', 'Voice recordings are never saved', 'Full test']) assert.ok(h.includes(k) || h.includes(k.replace('say', 'pause')), k);
  assert.doesNotMatch(h, /<b>before<\/b>/); assert.doesNotMatch(h, /<form|data-sa|<textarea|type="submit"/, 'read-only'); assert.doesNotMatch(h, /<audio|blob:/);
  const p = rev(pr.id); assert.match(p, /Typed answers \(1\)/); assert.match(p, /typed answer/); assert.match(p, /scratch idea/); assert.match(p, /No ratings were saved for this attempt/); assert.doesNotMatch(p, /press Save/); assert.match(p, /In progress \(not finished\)/);
  const o = rev(orphan.id); assert.match(o, /Part details are not available/); assert.match(o, /orphan note/); assert.match(o, /Delete attempt/);
  assert.match(A.confirmText(rows[0]), /permanently deleted from this device/); assert.match(A.confirmText(rows[0]), /Other attempts are not affected/);
});
test('delete: removes only the chosen attempt, survives a reload, leaves other keys and tests alone, and fails safely', () => {
  const { st, s, ex, pr } = seed(); s.registerTest({ id: 'mine', title: 'My test' }); const before = JSON.parse(st.m.get(C.KEY));
  const r = A.deleteAttempt(s, ex.id); assert.equal(r.ok, true);
  const again = C.createSpeakingStore({ storage: st, notify() {} }).read();  // "reload": a fresh store on the same storage
  assert.deepEqual(again.sessions.map(x => x.id).sort(), before.sessions.map(x => x.id).filter(id => id !== ex.id).sort());
  assert.deepEqual(again.tests.map(t => t.id), ['mine']); assert.equal(st.m.get('other_module_key'), 'keep me'); assert.equal(JSON.parse(st.m.get(C.KEY)).version, 1);
  assert.deepEqual(again.sessions.find(x => x.id === pr.id), before.sessions.find(x => x.id === pr.id), 'other attempts are byte-for-byte the same');
  assert.deepEqual([...st.m.keys()].sort(), ['ielts_speaking_v1', 'other_module_key']);
  const twice = A.deleteAttempt(s, ex.id); assert.equal(twice.ok, false); assert.match(twice.message, /already deleted/);
  const full = mem(); const s2 = C.createSpeakingStore({ storage: full, notify() {} }), id = s2.startSession({ testId: T1, mode: 'exam' }).session.id; full.setItem = () => { throw new Error('quota') };
  const bad = A.deleteAttempt(s2, id); assert.equal(bad.ok, false); assert.ok(bad.message); assert.equal(s2.read().sessions.length, 1, 'nothing changed');
  const newer = mem({ [C.KEY]: JSON.stringify({ version: 2, tests: [], sessions: [{ id: 'a', testId: 't', mode: 'exam', status: 'completed', startedAt: '2026-01-01T00:00:00Z' }] }) });
  const n = A.deleteAttempt(C.createSpeakingStore({ storage: newer, notify() {} }), 'a'); assert.equal(n.ok, false); assert.match(n.message, /newer version/);
});
test('delete fires the change event so the page repaints', () => {
  const seen = []; const st = mem(), s = C.createSpeakingStore({ storage: st, notify: d => seen.push(d) }), id = s.startSession({ testId: T1, mode: 'exam' }).session.id;
  A.deleteAttempt(s, id); assert.deepEqual(seen.at(-1), { type: 'remove', id });
});
test('static: page wiring, writes confined, files cached, styles present, other modules untouched', () => {
  const page = rd('js/speaking.js'), att = rd('js/speaking-attempts.js');
  for (const call of ['registerTest(', 'startSession(', 'saveAnswer(', 'setProgress(', 'setRun(', 'completeSession(', 'removeSession(', 'setSelfAssessment(', 'setItem(']) assert.ok(!page.includes(call), call);
  for (const k of ["from './speaking-attempts.js'", 'Att.deleteAttempt(', 'confirm(Att.confirmText', 'data-review', 'data-more', 'Att.attemptRows', 'drawRecent']) assert.ok(page.includes(k), k);
  for (const call of ['registerTest(', 'startSession(', 'saveAnswer(', 'setProgress(', 'setRun(', 'completeSession(', 'setSelfAssessment(', 'setItem(', 'localStorage', 'indexedDB', 'MediaRecorder', 'fetch(', 'DB.']) assert.ok(!att.includes(call), call);
  assert.equal((att.match(/\.removeSession\(/g) || []).length, 1);
  const sw = rd('sw.js'); assert.ok(sw.includes("'js/speaking-attempts.js'")); assert.ok(existsSync(new URL('js/speaking-attempts.js', root))); assert.match(sw, /const V='ielts-v\d+'/);
  const css = rd('css/styles.css'); assert.match(css, /Speaking Tests \u00B7 Step 2A-1b-i/); for (const k of ['.sp-att-head', '.sp-flash', '.sp-att-parts']) assert.ok(css.includes(k), k);
  for (const f of ['js/db.js', 'js/analytics.js', 'js/analytics-core.js', 'js/notebook-core.js', 'js/personal-library-core.js', 'js/planner.js']) assert.ok(!rd(f).includes('ielts_speaking_v1'), f);
});

// ---- Step 2A-1b-ii: read-only overview strip ----
test('overview: real counts, timer-measured minutes, rated-only averages, and "Not enough data" instead of fake zeros', () => {
  const none = A.speakingStats([]); assert.deepEqual([none.exam, none.practice, none.secs, none.rated, none.attempts], [0, 0, null, 0, 0]); assert.ok(R.CRIT_KEYS.every(k => none.crit[k] === null));
  const h0 = A.statsHtml(none); assert.equal((h0.match(/Not enough data/g) || []).length >= 5, true); assert.doesNotMatch(h0, /0\.0|0 min/); assert.match(h0, /Exam tests completed/); assert.match(h0, /Practice sessions completed/);
  const { s } = seed(), st = A.speakingStats(s.read().sessions);
  assert.equal(st.exam, 1); assert.equal(st.practice, 0); assert.equal(st.attempts, 4); assert.equal(st.rated, 1); assert.equal(st.secs, 120, 'seed exam: 8 questions x 15 s');
});
test('overview: practice time counts every finished attempt; averages use only rated attempts per criterion', () => {
  const id = items[0].id; let run = R.gotoItem(R.emptyRun(''), id, 1); run = R.finishAttempt(R.timerStart(run, 1000), id, 1, 31000); run = R.retryAttempt(run, id, 1, 'x'); run = R.finishAttempt(R.timerStart(run, 1000), id, 1, 21000);
  const pr = { mode: 'practice', status: 'completed', run, selfAssessment: null }; assert.equal(A.speakingSecs(pr), 50);
  assert.equal(A.speakingSecs({ mode: 'exam', run: { secs: { a: 30, b: 45 } } }), 75); assert.equal(A.speakingSecs({ mode: 'exam' }), 0); assert.equal(A.speakingSecs(null), 0);
  const mk = sa => ({ mode: 'exam', status: 'completed', run: null, selfAssessment: sa });
  const st = A.speakingStats([mk({ fluency: 6, lexical: null, grammar: 7, pronunciation: null }), mk({ fluency: 7, lexical: 6.5 }), mk(null), pr]);
  assert.deepEqual(st.crit.fluency, { avg: 6.5, n: 2 }); assert.deepEqual(st.crit.lexical, { avg: 6.5, n: 1 }); assert.deepEqual(st.crit.grammar, { avg: 7, n: 1 }); assert.equal(st.crit.pronunciation, null);
  assert.equal(st.exam, 3); assert.equal(st.practice, 1); assert.equal(st.rated, 2); assert.equal(st.secs, 50);
  const h = A.statsHtml(st); assert.match(h, /6\.5<\/b><small>2 ratings/); assert.match(h, /1 rating</); assert.match(h, /Not enough data<\/b>/); assert.match(h, /across 2 rated attempts/); assert.match(h, /Not an official score/); assert.match(h, /50 s|Under 1 min|1 min/);
  assert.equal(A.minutesText(null), 'Not enough data'); assert.equal(A.minutesText(45), 'Under 1 min'); assert.equal(A.minutesText(600), '10 min'); assert.equal(A.speakingStats(null).attempts, 0);
});
test('overview is read-only: drawing it writes nothing, adds no storage key, and Analytics stays unaware of the Speaking key', () => {
  const { st, s } = seed(), before = JSON.stringify([...st.m.entries()]); let writes = 0; const sp = { getItem: k => st.getItem(k), setItem: () => { writes++ }, removeItem: () => { writes++ } };
  const ro = C.createSpeakingStore({ storage: sp, notify() {} }); A.statsHtml(A.speakingStats(ro.read().sessions)); A.attemptRows(ro.read().sessions, catalog, {}); assert.equal(writes, 0);
  assert.equal(JSON.stringify([...st.m.entries()]), before);
  const att = rd('js/speaking-attempts.js'), page = rd('js/speaking.js');
  assert.ok(page.includes('Att.statsHtml(Att.speakingStats(state.sessions))')); assert.ok(page.includes('sp-ovwrap'));
  assert.doesNotMatch(att.slice(att.indexOf('Step 2A-1b-ii: read-only overview')), /setItem|localStorage|indexedDB|removeSession/);
  for (const f of ['js/analytics.js', 'js/analytics-core.js', 'js/analytics-modules.js', 'js/analytics-trends.js', 'js/analytics-focus.js', 'js/analytics-range.js', 'js/analytics-charts.js', 'js/db.js']) assert.ok(!rd(f).includes('ielts_speaking_v1') && !rd(f).includes('speaking-attempts'), f);
  assert.match(rd('css/styles.css'), /Speaking Tests \u00B7 Step 2A-1b-ii/); assert.ok(rd('css/styles.css').includes('.sp-ov-crit'));
});
