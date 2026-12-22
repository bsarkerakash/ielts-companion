// Speaking Tests, Step 1B-2: Exam and Practice runners. Node only (no browser, no Playwright). Run: node tests/speaking-run.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as C from '../js/speaking-core.js';
import * as R from '../js/speaking-run-core.js';
import { examScreen, practiceScreen, summaryHtml, reviewHtml, compareHtml, outlineHtml, frameHtml, practiceSummaryHtml, contentOf } from '../js/speaking-run.js';
import { cardHtml, detailHtml, startHtml } from '../js/speaking.js';
import cp1 from '../js/qbank/data/speaking-cp1.js';

const root = new URL('../', import.meta.url), rd = p => readFileSync(new URL(p, root), 'utf8');
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), m } };
const content = (pack, testId) => ({ title: 'T', attribution: '', units: pack.units.filter(u => u.testId === testId).sort((a, b) => a.number - b.number)
  .map(u => ({ number: u.number, title: u.title, topic: u.topic, items: pack.items.filter(i => i.unitId === u.id).sort((a, b) => a.order - b.order) })) });
const S1 = content(cp1, 'spk-cp1-s1'), items = R.itemsOf(S1), T0 = 1_800_000_000_000;

test('steps: full test = Part 1 questions, bridge, Part 2 intro/prep/speak, bridge, Part 3 questions, closing, review, summary', () => {
  const st = R.buildSteps(S1, 'full'), kinds = st.map(s => s.k);
  assert.deepEqual(kinds, ['intro', 'q', 'q', 'q', 'q', 'bridge', 'p2intro', 'prep', 'speak', 'bridge', 'q', 'q', 'q', 'closing', 'review', 'summary']);
  assert.equal(st.find(s => s.k === 'prep').ms, 60000); assert.equal(st.find(s => s.k === 'speak').ms, 120000);
  assert.deepEqual(st.filter(s => s.k === 'q').map(s => `${s.part}.${s.n}/${s.of}`), ['1.1/4', '1.2/4', '1.3/4', '1.4/4', '3.1/3', '3.2/3', '3.3/3']);
  assert.equal(st[0].full, true);
});
test('steps: single parts have their own intro and no bridge; empty content gives no steps', () => {
  assert.deepEqual(R.buildSteps(S1, '1').map(s => s.k), ['intro', 'q', 'q', 'q', 'q', 'closing', 'review', 'summary']);
  assert.deepEqual(R.buildSteps(S1, '2').map(s => s.k), ['p2intro', 'prep', 'speak', 'closing', 'review', 'summary']);
  assert.deepEqual(R.buildSteps(S1, '3').map(s => s.k), ['intro', 'q', 'q', 'q', 'closing', 'review', 'summary']);
  assert.deepEqual(R.buildSteps({ units: [] }, 'full'), []); assert.deepEqual(R.buildSteps(null, '1'), []);
  assert.equal(items.length, 8); assert.equal(items.find(i => i.part === 2).n, 1);
});
test('examiner script: introductions, Part 2 instructions, transitions, closing', () => {
  const st = R.buildSteps(S1, 'full'), L = s => R.examinerLines(s).join(' ');
  assert.match(L(st[0]), /Good morning.*full name.*first part.*hometown/is);
  assert.match(L(st.find(s => s.k === 'p2intro')), /one to two minutes.*one minute to think.*make some notes/is);
  assert.match(L(st.filter(s => s.k === 'bridge')[0]), /move on to Part 2/); assert.match(L(st.filter(s => s.k === 'bridge')[1]), /talking about education.*general questions/is);
  assert.match(L(st.find(s => s.k === 'closing')), /end of the Speaking test/); assert.match(R.P2_START_LINE, /start speaking now/); assert.equal(R.P2_END_LINE, 'Thank you.');
  assert.doesNotMatch(L(R.buildSteps(S1, '1')[0]), /full name/); assert.match(L(R.buildSteps(S1, '3')[0]), /Part 3/);
});
test('navigation: Previous stays inside the part and never enters Part 2; ids resolve to steps', () => {
  const st = R.buildSteps(S1, 'full');
  assert.equal(R.prevQuestion(st, 1), -1); assert.equal(R.prevQuestion(st, 3), 2); assert.equal(R.prevQuestion(st, 10), -1); assert.equal(R.prevQuestion(st, 7), -1);
  assert.equal(R.stepOfItem(st, 'spk-cp1-s1.p1.q03'), 3); assert.equal(R.nextStep(st, 99), st.length - 1);
});

test('Part 2 timers are timestamps: an inactive tab cannot make them drift or lose a phase', () => {
  const st = R.buildSteps(S1, '2'); let run = R.enterStep(R.emptyRun('2'), st, 1, T0);       // prep starts
  assert.equal(run.endsAt, T0 + 60000); assert.equal(R.remainingMs(run, T0 + 15000), 45000); assert.equal(R.clock(45000), '0:45'); assert.equal(R.clock(60000), '1:00'); assert.equal(R.clock(119001), '2:00');
  let r = R.advanceTimed(run, st, T0 + 59999); assert.equal(r.moved, false); assert.equal(r.run.step, 1);
  r = R.advanceTimed(run, st, T0 + 61000);                                              // tab was hidden for 61 s: prep over, speaking has 59 s left (chained from the real end time)
  assert.equal(r.moved, true); assert.equal(r.run.step, 2); assert.equal(r.run.endsAt, T0 + 180000); assert.equal(R.remainingMs(r.run, T0 + 61000), 119000);
  r = R.advanceTimed(run, st, T0 + 181000);                                             // hidden for 3 minutes: both phases are over, never past the closing step
  assert.equal(r.run.step, 3); assert.equal(st[r.run.step].k, 'closing'); assert.equal(r.run.endsAt, 0);
  assert.equal(R.advanceTimed(run, st, T0 + 9e9).run.step, 3);
  assert.equal(R.advanceTimed(R.enterStep(R.emptyRun('2'), st, 0, T0), st, T0 + 9e9).moved, false);   // not a timed step: nothing moves
});
test('interruption recovery: a running timer carries on, an expired one restarts from preparation with a notice', () => {
  const st = R.buildSteps(S1, 'full'), prep = st.findIndex(s => s.k === 'prep'), speak = prep + 1;
  const mid = R.enterStep(R.emptyRun('full'), st, speak, T0);
  let r = R.resumeRun({ ...mid, leftAt: T0 + 10 }, st, T0 + 50000); assert.equal(r.run.step, speak); assert.equal(r.run.endsAt, mid.endsAt); assert.equal(r.notice, ''); assert.equal(r.run.leftAt, 0);
  r = R.resumeRun(mid, st, T0 + 121000); assert.equal(r.run.step, prep); assert.equal(r.run.endsAt, T0 + 121000 + 60000); assert.match(r.notice, /ran out while you were away/);
  const q = R.enterStep(R.emptyRun('full'), st, 2, T0); r = R.resumeRun(q, st, T0 + 9e9); assert.equal(r.run.step, 2); assert.equal(r.notice, '');
  assert.equal(R.cueFor(0, 120000), 'Time is up.'); assert.equal(R.cueFor(9000, 60000), '10 seconds left.'); assert.equal(R.cueFor(29000, 120000), '30 seconds left.'); assert.equal(R.cueFor(29000, 60000), ''); assert.equal(R.cueFor(90000, 120000), '');
});
test('exam bookkeeping and the completion summary', () => {
  let run = R.emptyRun('full');
  run = R.markSeen(run, items[0].id); run = R.markSkipped(run, items[1].id); run = R.toggleFlag(run, items[1].id); run = R.addSecs(run, items[0].id, 22); run = R.addSecs(run, items[0].id, 0); run = R.addSecs(run, 'spk-cp1-s1.p2.q01', 95);
  run = R.markSeen(run, 'spk-cp1-s1.p2.q01'); run = R.markSeen(R.markSkipped(run, items[2].id), items[2].id);
  const sum = R.examSummary(items, run, [{ itemId: items[0].id, notes: 'my note' }], { startedAt: '2026-01-01T10:00:00.000Z', completedAt: '2026-01-01T10:14:30.000Z' });
  assert.equal(sum.total, 8); assert.equal(sum.answered, 3); assert.equal(sum.skipped, 1); assert.equal(sum.notReached, 4); assert.equal(sum.flagged, 1); assert.equal(sum.withNotes, 1);
  assert.equal(sum.totalSecs, 117); assert.equal(sum.part2Secs, 95); assert.equal(sum.elapsedSecs, 870); assert.equal(R.mmss(95), '1 min 35 s'); assert.equal(R.mmss(12), '12 s');
  assert.deepEqual(R.toggleFlag(R.toggleFlag(R.emptyRun(), 'a'), 'a').flags, []);
});

test('practice timer: start, pause, resume and reset use timestamps; countdowns stop at their limit', () => {
  let r = R.gotoItem(R.emptyRun(''), items[0].id, 1); assert.equal(R.timerState(r, 1, T0), 'idle'); assert.equal(r.ph, 'talk');
  r = R.timerStart(r, T0); assert.equal(R.timerState(r, 1, T0 + 5000), 'running'); assert.equal(R.timerMs(r, T0 + 12000), 12000);
  r = R.timerPause(r, T0 + 12000); assert.equal(R.timerState(r, 1, T0 + 99000), 'paused'); assert.equal(R.timerMs(r, T0 + 99000), 12000);   // paused time is not counted
  r = R.timerStart(r, T0 + 100000); assert.equal(R.timerMs(r, T0 + 108000), 20000);
  assert.equal(R.timerStart(r, T0 + 120000).since, T0 + 100000);                                                                          // Start twice does not restart
  r = R.timerReset(R.timerPause(r, T0 + 108000)); assert.equal(R.timerState(r, 1, T0 + 2e5), 'idle'); assert.equal(r.accMs, 0);
  const p2 = items.find(i => i.part === 2); let t = R.gotoItem(R.emptyRun(''), p2.id, 2); assert.equal(t.ph, 'think'); assert.equal(R.limitFor(2, 'think'), 60000); assert.equal(R.limitFor(2, 'talk'), 120000); assert.equal(R.limitFor(1, 'talk'), 0);
  t = R.timerStart(t, T0); assert.equal(R.timerSettle(t, 2, T0 + 59000).ended, false);
  const s = R.timerSettle(t, 2, T0 + 61000); assert.equal(s.ended, true); assert.equal(R.timerState(s.run, 2, T0 + 9e9), 'ended'); assert.equal(s.run.accMs, 60000);
  const talk = R.toTalk(s.run); assert.deepEqual([talk.ph, talk.accMs, talk.since], ['talk', 0, 0]); assert.equal(R.timerState(talk, 2, T0), 'idle');
  assert.equal(R.timerState(R.timerSettle(R.timerStart(talk, T0), 2, T0 + 130000).run, 2, T0 + 130000), 'ended');
});
test('practice: finish unlocks the outline, retry archives the attempt (last 4) and hides it again', () => {
  const id = items[0].id; let r = R.gotoItem(R.emptyRun(''), id, 1);
  assert.deepEqual(R.px(r, id), { a: 1, f: false, s: 0 });
  r = R.timerStart(r, T0); r = R.finishAttempt(r, id, 1, T0 + 31000); assert.deepEqual(R.px(r, id), { a: 1, f: true, s: 31 }); assert.equal(r.since, 0);
  r = R.retryAttempt(r, id, 1, 'first answer'); assert.deepEqual(R.px(r, id), { a: 2, f: false, s: 0 }); assert.deepEqual(r.attempts[id], [{ t: 'first answer', s: 31 }]);
  for (let i = 0; i < 6; i++) { r = R.finishAttempt(R.timerStart(r, T0), id, 1, T0 + 10000); r = R.retryAttempt(r, id, 1, 'a' + i) }
  assert.equal(r.attempts[id].length, 4); assert.equal(r.attempts[id].at(-1).t, 'a5'); assert.equal(R.px(r, id).a, 8);
  const p2 = items.find(i => i.part === 2).id; let t = R.finishAttempt(R.timerStart(R.gotoItem(R.emptyRun(''), p2, 2), T0), p2, 2, T0 + 50000); assert.equal(R.px(t, p2).s, 0);   // preparation time is not speaking time
});
test('answer comparison: words, speed and the useful phrases each attempt really used', () => {
  const sup = items[0].meta.support;
  assert.equal(R.wordCount('I grew up in a close-knit town, didn\u2019t I?'), 9); assert.equal(R.wordCount(''), 0);
  assert.deepEqual(R.usedPhrases('It is a Close-Knit, bustling place with a sense of community.', sup), ['close-knit', 'bustling', 'a sense of community']);
  assert.deepEqual(R.usedPhrases('Nothing relevant', sup), []); assert.deepEqual(R.usedPhrases('x', null), []);
  const rows = R.compareAttempts([{ t: 'a close-knit area', s: 20 }], { text: 'a close-knit area that is bustling and has a sense of community', secs: 30 }, sup);
  assert.deepEqual(rows.map(r => [r.label, r.words, r.used.length]), [['Attempt 1', 3, 1], ['Attempt 2', 12, 3]]); assert.equal(rows[1].wpm, 24); assert.equal(rows[0].wpm, 12 * 0 + 9);
  assert.equal(R.deltaText(3, 12, 'words'), '+9 words'); assert.equal(R.deltaText(5, 2, 'words'), '\u22123 words'); assert.equal(R.deltaText(2, 2, 'x'), 'no change');
  assert.equal(R.compareAttempts([], { text: '', secs: 0 }, sup)[0].wpm, null);
});

test('storage: run state is an additive field of ielts_speaking_v1 (version 1), text and numbers only', () => {
  const storage = mem(), s = C.createSpeakingStore({ storage, notify() {} }), id = s.startSession({ testId: 'spk-cp1-s1', mode: 'exam' }).session.id;
  assert.equal('run' in s.getSession(id), false);                                        // untouched sessions look exactly as before
  const run = { ...R.emptyRun('full'), step: 8, endsAt: T0 + 5, cur: 'spk-cp1-s1.p2.q01', seen: ['a', 'a', 'b'], flags: ['b'], secs: { a: 12.9, b: -3, 'bad id': 5 }, px: { a: { a: 2, f: true, s: 33 } }, attempts: { a: [{ t: 'one', s: 4 }] } };
  const r = s.setRun(id, { run, part: 2, itemIndex: 0 }); assert.equal(r.ok, true); const g = s.getSession(id);
  assert.equal(g.run.step, 8); assert.equal(g.run.endsAt, T0 + 5); assert.deepEqual(g.run.seen, ['a', 'b']); assert.deepEqual(g.run.secs, { a: 12 }); assert.equal(g.part, 2); assert.equal(JSON.parse(storage.getItem(C.KEY)).version, 1);
  assert.equal(s.setRun(id, { run }).unchanged, true); assert.equal(s.setRun(id, { run: 'x' }).code, 'invalid'); assert.equal(s.setRun('nope', { run }).code, 'not-found');
  const evil = s.setRun(id, { run: { ...run, scope: 'zzz', step: 9999, accMs: -1, since: 'x', attempts: { a: [{ t: 'data:audio/webm;base64,' + 'A'.repeat(300), s: 1 }, { t: 'ok;base64,' + 'A'.repeat(300), s: 2 }] }, audio: new Uint8Array(4), blob: 'blob:x' } });
  assert.equal(evil.ok, true); const e = s.getSession(id).run; assert.equal(e.scope, ''); assert.equal(e.step, 500); assert.equal(e.accMs, 0); assert.equal(e.since, 0); assert.deepEqual(e.attempts.a, [{ t: '', s: 1 }, { t: '', s: 2 }]);   // audio-like text is blanked, never kept
  assert.doesNotMatch(storage.getItem(C.KEY), /data:|blob:|;base64,AAAA|audio/);
  s.saveAnswer(id, { itemId: 'q1', part: 1, notes: 'scratch' }); assert.equal(s.completeSession(id).ok, true);
  assert.equal(s.setRun(id, { run }).code, 'completed'); assert.equal(s.getSession(id).run.step, 500);       // finished sessions refuse new progress
  assert.equal(s.setSelfAssessment(id, { fluency: 6.5, comment: 'ok' }).ok, true);
  assert.deepEqual(C.cleanSession({ id: 'a', testId: 't', mode: 'exam', status: 'in-progress', startedAt: '2026-01-01T00:00:00Z', run: 5 }).run, undefined);
});
test('storage: newer-version, unavailable and full storage refuse run writes without throwing', () => {
  const mk = st => C.createSpeakingStore({ storage: st, notify() {} });
  const newer = mem({ [C.KEY]: JSON.stringify({ version: 2, tests: [], sessions: [] }) }); assert.equal(mk(newer).startSession({ testId: 'a', mode: 'exam' }).code, 'newer-version');
  const s = mk(mem()), id = s.startSession({ testId: 'a', mode: 'practice' }).session.id;
  const full = mem(); const ok = mk(full); const id2 = ok.startSession({ testId: 'a', mode: 'exam' }).session.id; full.setItem = () => { throw new Error('quota') };
  assert.equal(ok.setRun(id2, { run: R.emptyRun('1') }).code, 'write-failed'); assert.equal(s.setRun(id, { run: R.emptyRun('') }).ok, true);
});

const base = (o = {}) => ({ steps: R.buildSteps(S1, 'full'), run: R.emptyRun('full'), items, content: S1, ses: { selfAssessment: null, answers: [] }, ans: () => ({ text: '', notes: '' }), now: T0, canSay: true, sum: R.examSummary(items, R.emptyRun('full'), []), ...o });
test('exam screens: every step renders, with the right controls and escaped text', () => {
  const st = R.buildSteps(S1, 'full'), at = k => { const i = st.findIndex(s => s.k === k); return base({ run: R.enterStep(R.emptyRun('full'), st, i, T0), steps: st }) };
  assert.match(examScreen(at('intro')), /Examiner.*Begin Part 1/s); assert.match(examScreen(at('bridge')), /Continue to Part 2/); assert.match(examScreen(at('closing')), /Review my exam/);
  const q = examScreen(at('q')); assert.match(q, /Question 1 of 4/); assert.match(q, /data-act="next">Next question/); assert.match(q, /data-act="prev" disabled/); assert.match(q, /data-act="skip"/); assert.match(q, /data-act="flag"/); assert.match(q, /data-goq/); assert.match(q, /data-say/);
  const p2 = examScreen(at('p2intro')); assert.match(p2, /You should say/); assert.match(p2, /Start 1 minute of preparation/);
  const pr = examScreen(at('prep')); assert.match(pr, /Preparation time/); assert.match(pr, /role="timer"/); assert.match(pr, /1:00/); assert.match(pr, /data-f="notes"/);
  const sp = examScreen(at('speak')); assert.match(sp, /Speaking time/); assert.match(sp, /2:00/); assert.match(sp, /start speaking now/); assert.match(sp, /Finish speaking/);
  assert.match(examScreen(at('review')), /Review your exam/); assert.match(examScreen(at('summary')), /Exam complete/);
  const lastQ = st.map((s, i) => [s, i]).filter(x => x[0].k === 'q' && x[0].part === 1).at(-1)[1]; assert.match(examScreen(base({ run: R.enterStep(R.emptyRun('full'), st, lastQ, T0) })), /Finish Part 1/);
  assert.match(examScreen(base({ run: R.enterStep(R.emptyRun('full'), st, 2, T0), canSay: false })), /^(?:(?!data-say)[\s\S])*$/);
  assert.match(examScreen(base({ look: items[0].id })), /Back to review/);
  const evil = [{ ...items[0], id: 'x', prompt: '<img src=x onerror=1>', part: 1, n: 1, of: 1 }], es = R.buildSteps({ units: [{ number: 1, topic: '<b>t</b>', items: evil }] }, '1');
  const h = examScreen(base({ steps: es, items: evil, run: R.enterStep(R.emptyRun('1'), es, 1, T0), ans: () => ({ text: '', notes: '<script>' }) })); assert.doesNotMatch(h, /<img|<script/); assert.match(h, /&lt;img/);
  assert.match(frameHtml({ title: '<i>', mode: 'exam', voice: true, canSay: true }), /Examiner voice: On[\s\S]*&lt;i&gt;|&lt;i&gt;[\s\S]*Examiner voice: On/);
});
test('review and completion summary: counts, open buttons, self-assessment form, nothing recorded', () => {
  let run = R.markSeen(R.emptyRun('full'), items[0].id); run = R.markSkipped(run, items[1].id); run = R.toggleFlag(run, items[1].id);
  const sum = R.examSummary(items, run, [{ itemId: items[0].id, notes: 'x'.repeat(200) }]), rv = reviewHtml(sum);
  assert.equal((rv.match(/data-look=/g) || []).length, 8); assert.match(rv, /1<\/b> answered/); assert.match(rv, /Flagged/); assert.match(rv, /Finish exam/); assert.match(rv, /\u2026/);
  const sm = summaryHtml(sum, { selfAssessment: { fluency: 6.5, lexical: null, grammar: null, pronunciation: null, comment: '<b>c</b>' } }, 'Saved on this device.', { lexical: 'Use a band' });
  for (const k of ['Exam complete', 'Fluency &amp; Coherence', 'Lexical Resource', 'Grammatical Range', 'Pronunciation', 'Not rated', 'Practise this set', 'Recordings are never stored']) assert.ok(sm.includes(k), k);
  assert.match(sm, /<option value="6.5" selected>/); assert.match(sm, /&lt;b&gt;c/); assert.match(sm, /aria-invalid="true"/); assert.match(sm, /role="status"/);
});
test('practice screen: tabs, timer buttons, scratchpad; outline only after the attempt; comparison and retry', () => {
  const id = items[0].id, run0 = R.gotoItem(R.emptyRun(''), id, 1), v = (run, ans) => ({ items, run, ses: { answers: [] }, ans: () => ans || { text: '', notes: '' }, now: T0, canSay: true });
  const a = practiceScreen(v(run0)); assert.match(a, /role="tablist"/); assert.match(a, /data-part="3"/); assert.match(a, /data-t="start">Start/); assert.match(a, /data-t="reset" disabled/); assert.match(a, /Scratchpad/); assert.match(a, /data-f="notes"/); assert.match(a, /data-f="text"/); assert.match(a, /Prompt help/);
  assert.doesNotMatch(a, /Band 8\+ outline<\/h4>/); assert.match(a, /unlocks after you finish/); assert.match(a, /data-act="finish-attempt"/); assert.doesNotMatch(a, /data-act="retry"/);
  assert.match(practiceScreen(v(R.timerStart(run0, T0))), /data-t="pause">Pause/); assert.match(practiceScreen(v(R.timerPause(R.timerStart(run0, T0), T0 + 5000))), /data-t="start">Resume/);
  const fin = R.finishAttempt(R.timerStart(run0, T0), id, 1, T0 + 20000), b = practiceScreen(v(fin, { text: 'a close-knit area', notes: 'idea' }));
  assert.match(b, /Band 8\+ outline<\/h4>/); assert.match(b, /Compare your answers/); assert.match(b, /data-act="retry"/); assert.match(b, /Next question/); assert.doesNotMatch(b, /data-act="finish-attempt"/); assert.match(b, /idea/);
  const again = R.retryAttempt(fin, id, 1, 'a close-knit area'), c = practiceScreen(v(R.finishAttempt(again, id, 1, T0), { text: 'close-knit and bustling', notes: '' }));
  assert.match(c, /Attempt 1<\/th><th scope="col">Attempt 2/); assert.match(c, /Since Attempt 1/); assert.match(c, /attempt 2/);
  const p2 = items.find(i => i.part === 2).id, t = practiceScreen(v(R.gotoItem(R.emptyRun(''), p2, 2))); assert.match(t, />Preparation</); assert.match(t, /data-t="skipprep"/); assert.match(t, /1:00/); assert.match(t, /You should say/);
  assert.match(practiceScreen(v(R.toTalk(R.gotoItem(R.emptyRun(''), p2, 2)))), /2:00/);
  assert.match(practiceScreen(v(R.timerSettle(R.timerStart(R.toTalk(R.gotoItem(R.emptyRun(''), p2, 2)), T0), 2, T0 + 130000).run)), /Time is up/);
  assert.match(practiceScreen({ ...v(fin), done: true, ses: { answers: [1, 2] } }), /Practice finished[\s\S]*1 of 8 questions attempted/);
  assert.match(outlineHtml(items[0].meta.support), /not a script to memorise/); assert.equal(outlineHtml(null), ''); assert.equal(compareHtml([], null), '');
});
test('hub: Start / Resume buttons and the start panel (scope for Exam, none for Practice) without write calls on the page', () => {
  const t = { id: 'spk-cp1-s1', title: 'T', topic: 'x', source: 's', parts: [1, 2, 3] }, row = { test: t, status: 'Available', sessions: [] };
  assert.match(cardHtml(row, 'exam'), /data-start>Start Exam/); assert.match(cardHtml(row, 'practice'), /data-start>Start Practice/); assert.match(cardHtml(row, 'exam'), /data-open>View details/);
  const open = { ...row, status: 'In progress', sessions: [{ id: 's', mode: 'exam', status: 'in-progress', part: 2, itemIndex: 0, updatedAt: 'x', completedAt: '', answers: [], run: { scope: '2' } }] };
  assert.match(cardHtml(open, 'exam'), /data-start>Resume Exam/);
  const ex = startHtml(row, 'exam'); assert.equal((ex.match(/name="scope"/g) || []).length, 4); assert.match(ex, /value="full" checked/); assert.match(ex, /Start Exam/); assert.doesNotMatch(ex, /data-restart/); assert.match(ex, /Nothing is recorded/);
  const ro = startHtml(open, 'exam'); assert.match(ro, /data-restart/); assert.match(ro, /Resume Exam/); assert.match(ro, /value="2" checked/); assert.match(ro, /Part 2, question 1/);
  const p = startHtml(row, 'practice'); assert.doesNotMatch(p, /name="scope"/); assert.match(p, /Start Practice/); assert.match(p, /Band 8\+ outline unlocks/);
  assert.equal((startHtml({ test: { ...t, parts: [2] }, status: 'Available', sessions: [] }, 'exam').match(/name="scope"/g) || []).length, 1);
  assert.match(detailHtml(row, 'exam'), /class="sp-start"/); assert.match(detailHtml(row, 'exam'), /Anything saved for this test stays on this device/);
  const page = rd('js/speaking.js'); for (const call of ['registerTest(', 'startSession(', 'saveAnswer(', 'setProgress(', 'setRun(', 'completeSession(', 'removeSession(', 'setSelfAssessment(', 'setItem(']) assert.ok(!page.includes(call), call);
});
test('real bank: contentOf feeds the runners; every set builds a full exam with a Part 2 cue card', async () => {
  const B = await import('../js/qbank/index.js'); await B.load('speaking');
  const ids = B.listTests({ module: 'speaking' }).filter(t => t.id.startsWith('spk-')).map(t => t.id); assert.equal(ids.length, 6);
  for (const id of ids) { const c = contentOf(B, id), st = R.buildSteps(c, 'full'); assert.equal(st.filter(s => s.k === 'q').length, 7, id); assert.ok(R.itemsOf(c).find(i => i.part === 2).cueCard.points.length === 4); assert.ok(R.itemsOf(c).every(i => i.meta.support.outline.length >= 3)) }
  assert.equal(contentOf(B, 'nope'), null);
});
test('static: runner stores text only (no recording, no direct storage), files cached, Step 1B-2 styles in place', () => {
  const run = rd('js/speaking-run.js'), core = rd('js/speaking-run-core.js');
  for (const bad of ['localStorage', 'sessionStorage', 'indexedDB', 'MediaRecorder', 'getUserMedia', 'new Blob', 'FileReader', 'fetch(', 'XMLHttpRequest', 'DB.put', 'ielts_error_notebook_v1', 'ielts_personal_library_v1', 'setItem(']) { assert.ok(!run.includes(bad), 'runner: ' + bad); assert.ok(!core.includes(bad), 'core: ' + bad) }
  assert.ok(!/\bdocument\b|\bwindow\b/.test(core.replace(/\/\/.*$/gm, '')), 'core is pure');
  const sw = rd('sw.js'); for (const f of ['js/speaking-run-core.js', 'js/speaking-run.js']) { assert.ok(sw.includes(`'${f}'`), f); assert.ok(existsSync(new URL(f, root)), f) }
  assert.match(sw, /const V='ielts-v\d+'/);
  const css = rd('css/styles.css'); assert.match(css, /Speaking Tests \u00B7 Step 1B-2/); for (const k of ['.spr-card', '.spr-clock', '.spr-compare', '.sp-start']) assert.ok(css.includes(k), k);
  assert.ok(!rd('js/db.js').includes('ielts_speaking_v1'), 'db.js does not know the Speaking key');
  for (const f of ['js/analytics.js', 'js/analytics-core.js', 'js/notebook-core.js', 'js/personal-library-core.js']) assert.ok(!rd(f).includes('ielts_speaking_v1'), f + ' does not read the Speaking key');
});
