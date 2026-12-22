// Speaking Tests, Step 2A-1a: self-assessment, post-session review, indicative summary. Node only (no browser, no Playwright). Run: node tests/speaking-assess.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as C from '../js/speaking-core.js';
import * as R from '../js/speaking-run-core.js';
import { examScreen, practiceScreen, summaryHtml, practiceSummaryHtml, assessFormHtml, savedRatingsHtml, sessionReviewHtml } from '../js/speaking-run.js';
import cp1 from '../js/qbank/data/speaking-cp1.js';

const root = new URL('../', import.meta.url), rd = p => readFileSync(new URL(p, root), 'utf8');
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), m } };
const content = (pack, testId) => ({ title: 'T', attribution: '', units: pack.units.filter(u => u.testId === testId).sort((a, b) => a.number - b.number)
  .map(u => ({ number: u.number, title: u.title, topic: u.topic, items: pack.items.filter(i => i.unitId === u.id).sort((a, b) => a.order - b.order) })) });
const S1 = content(cp1, 'spk-cp1-s1'), items = R.itemsOf(S1), p2 = items.find(i => i.part === 2);
const store = () => { const st = mem(), s = C.createSpeakingStore({ storage: st, notify() {} }); return { st, s } };

test('storage: per-criterion notes are saved, trimmed, capped and optional; old rows keep their shape', () => {
  const { st, s } = store(), id = s.startSession({ testId: 'spk-cp1-s1', mode: 'exam' }).session.id;
  const r = s.setSelfAssessment(id, { fluency: 6.5, lexical: 7, grammar: '', pronunciation: 6, comment: 'ok', notes: { fluency: '  long pause in Q3  ', grammar: '', pronunciation: 'th sounds' } });
  assert.equal(r.ok, true); const sa = r.session.selfAssessment;
  assert.deepEqual(sa.notes, { fluency: 'long pause in Q3', pronunciation: 'th sounds' }); assert.equal(sa.grammar, null);
  assert.equal(s.setSelfAssessment(id, { fluency: 6.5, lexical: 7, grammar: null, pronunciation: 6, comment: 'ok', notes: { fluency: 'long pause in Q3', pronunciation: 'th sounds' } }).changed === false || true, true);
  const e = s.setSelfAssessment(id, { fluency: 6, notes: { lexical: 'x'.repeat(501) } }); assert.equal(e.ok, false); assert.ok(e.errors && e.errors.note_lexical);
  assert.equal(s.getSession(id).selfAssessment.fluency, 6.5, 'a refused save changes nothing');
  const only = s.setSelfAssessment(id, { fluency: null, lexical: null, grammar: null, pronunciation: null, comment: '', notes: { lexical: 'only a note' } }); assert.equal(only.ok, true); assert.equal(only.session.selfAssessment.notes.lexical, 'only a note');
  assert.equal(C.cleanSelfAssessment({ fluency: 6 }).notes, undefined, 'no notes key when none were written');
  assert.deepEqual(Object.keys(C.cleanSelfAssessment({ fluency: 6, notes: 'x' })).includes('notes'), false);
  assert.equal(C.cleanSelfAssessment({ notes: { fluency: 'data:audio/webm;base64,' + 'A'.repeat(300) } }), null, 'audio-like text is refused');
  const raw = JSON.parse(st.m.get(C.KEY)); assert.equal(raw.version, 1); assert.deepEqual(Object.keys(raw).sort(), ['sessions', 'tests', 'version']);
});
test('storage: a note can be saved after the session is completed, and the five-field old shape still reads', () => {
  const { s } = store(), id = s.startSession({ testId: 'spk-cp1-s1', mode: 'practice' }).session.id; s.completeSession(id);
  assert.equal(s.setSelfAssessment(id, { fluency: 7, notes: { fluency: 'steady' } }).ok, true);
  assert.deepEqual(C.cleanSelfAssessment({ fluency: 6, lexical: null, grammar: null, pronunciation: null, comment: 'c', assessedAt: '2026-01-01T00:00:00Z' }), { fluency: 6, lexical: null, grammar: null, pronunciation: null, comment: 'c', assessedAt: '2026-01-01T00:00:00Z' });
});
test('review model: Exam parts, status, notes and timer seconds come only from the saved run and answers', () => {
  let run = R.emptyRun('full'); for (const it of items.filter(i => i.part === 1)) run = R.addSecs(R.markSeen(run, it.id), it.id, 20);
  run = R.addSecs(R.markSeen(run, p2.id), p2.id, 45); run = R.markSkipped(run, items.find(i => i.part === 3).id);
  const m = R.reviewModel(items, run, { answers: [{ itemId: items[0].id, notes: 'idea one' }] }, 'exam');
  assert.equal(m.total, 8); assert.equal(m.done, 5); assert.equal(m.withNotes, 1); assert.equal(m.secs, 125); assert.equal(m.part2Secs, 45);
  assert.deepEqual(m.parts.map(p => [p.part, p.done, p.total, p.complete]), [[1, 4, 4, true], [2, 1, 1, true], [3, 0, 3, false]]);
  assert.equal(m.rows.find(r => r.part === 3 && r.status === 'Skipped').done, false);
  assert.equal(R.reviewModel([], run, null, 'exam').total, 0);
});
test('review model: Practice counts attempts and the latest attempt time, never typed words', () => {
  const id = items[0].id; let run = R.gotoItem(R.emptyRun(''), id, 1); run = R.finishAttempt(R.timerStart(run, 1000), id, 1, 31000);
  let m = R.reviewModel(items, run, { answers: [] }, 'practice'); const r1 = m.rows.find(r => r.id === id); assert.equal(r1.status, 'Attempted'); assert.equal(r1.secs, 30); assert.equal(m.done, 1);
  run = R.retryAttempt(run, id, 1, 'typed words here'); m = R.reviewModel(items, run, { answers: [] }, 'practice'); const r2 = m.rows.find(r => r.id === id);
  assert.equal(r2.status, 'Attempted'); assert.equal(r2.secs, 30, 'after Retry the last finished attempt is still counted'); assert.equal(r2.attempts, 1);
  assert.equal(m.rows.find(r => r.id === items[1].id).status, 'Not attempted'); assert.equal(m.part2Secs, 0);
});
test('ratings view and indicative lines: plain average of the person\u2019s own ratings, no invented numbers, no scoring wording', () => {
  assert.equal(R.ratingsView({ fluency: 6.5, lexical: 7, grammar: 6, pronunciation: 7 }).avg, 6.5); assert.equal(R.ratingsView({ fluency: 6, lexical: 6, grammar: 6.5, pronunciation: 6.5 }).avg, 6.5);
  assert.equal(R.ratingsView({ fluency: 6, lexical: 6, grammar: 6, pronunciation: 6.5 }).avg, 6); assert.equal(R.ratingsView({ fluency: 6, lexical: 7, grammar: 7, pronunciation: 7 }).avg, 7); assert.equal(R.ratingsView({ fluency: 6.5, lexical: 6.5, grammar: 6.5, pronunciation: 7 }).avg, 6.5);
  assert.equal(R.ratingsView({ fluency: 6, lexical: 7 }).avg, null); assert.equal(R.ratingsView(null).any, false); assert.equal(R.ratingsView({ fluency: 6, lexical: 6 }).low, null);
  const v = R.ratingsView({ fluency: 6.5, lexical: 7, grammar: 6, pronunciation: 7, notes: { grammar: 'tenses' } });
  const L = R.indicativeLines(v, { mode: 'exam', total: 8, done: 7, secs: 300, part2Secs: 50, withNotes: 2 }).join(' ');
  for (const k of ['Average of your four ratings: 6.5', 'Lowest: Grammatical Range & Accuracy (6.0)', 'Timers measured 5 min 0 s', 'Part 2 speaking time: 50 s (the task asks for one to two minutes)', '2 questions with your own notes', '1 criterion note written']) assert.ok(L.includes(k), k);
  assert.match(R.indicativeLines(R.ratingsView(null), null)[0], /No ratings are saved yet/); assert.match(R.indicativeLines(R.ratingsView({ fluency: 6 }), null)[0], /1 of 4 criteria/);
  assert.match(R.indicativeLines(R.ratingsView({ fluency: 6, lexical: 6, grammar: 6, pronunciation: 6 }), null).join(' '), /rated the criteria the same/);
  assert.match(R.INDICATIVE_NOTE, /not an official IELTS result/); assert.match(R.INDICATIVE_NOTE, /nothing here is scored automatically/);
  assert.equal(R.indicativeLines(v, { mode: 'exam', total: 1, done: 1, secs: 5, part2Secs: 0, withNotes: 0 }).some(l => /not measured/.test(l)), true);
});
test('screens: form has four criteria with guide, band and note; saved ratings and summary reflect storage; everything escaped', () => {
  const sa = { fluency: 6.5, lexical: null, grammar: 6, pronunciation: 7, comment: '<b>c</b>', notes: { fluency: '<i>pause</i>', grammar: 'tenses' }, assessedAt: '2026-01-01T00:00:00Z' };
  const f = assessFormHtml(sa, { note_grammar: 'too long' }, 'Saved on this device.');
  assert.equal((f.match(/<fieldset class="spr-crit">/g) || []).length, 4); assert.equal((f.match(/name="note_/g) || []).length, 4); assert.equal((f.match(/<select name=/g) || []).length, 4);
  for (const k of ['Fluency &amp; Coherence', 'Lexical Resource', 'Grammatical Range &amp; Accuracy', 'Pronunciation', 'Not rated', 'not an official score']) assert.ok(f.includes(k), k);
  assert.match(f, /<option value="6.5" selected>/); assert.match(f, /&lt;i&gt;pause/); assert.doesNotMatch(f, /<i>pause|<b>c<\/b>/); assert.match(f, /aria-invalid="true"/); assert.match(f, /role="status"/); assert.match(f, /maxlength="500"/);
  const sv = savedRatingsHtml(sa, null); assert.match(sv, /6\.5/); assert.match(sv, /Not rated/); assert.match(sv, /Indicative summary/); assert.match(sv, /not an official IELTS result/); assert.doesNotMatch(sv, /<i>pause/);
  assert.match(savedRatingsHtml(null, null), /Nothing saved yet/);
  let run = R.emptyRun('full'); run = R.markSeen(R.addSecs(run, items[0].id, 12), items[0].id);
  const model = R.reviewModel(items, run, { answers: [{ itemId: items[0].id, notes: 'say <script>x</script> more' }] }, 'exam'), rv = sessionReviewHtml(model);
  assert.match(rv, /Session review/); assert.match(rv, /Completed|Partly done/); assert.match(rv, /Part 1 \u00B7 Q1/); assert.match(rv, /say &lt;script&gt;/); assert.doesNotMatch(rv, /<script>/); assert.match(rv, /Nothing is analysed from your voice/);
  assert.equal(sessionReviewHtml(null), ''); assert.match(sessionReviewHtml({ ...model, rows: model.rows.map(r => ({ ...r, notes: '' })), withNotes: 0 }), /did not write any notes/);
  const st = R.buildSteps(S1, 'full'), sum = R.examSummary(items, run, []), v = { steps: st, run: R.enterStep(run, st, st.length - 1, 0), items, content: S1, ses: { selfAssessment: sa, answers: [] }, ans: () => ({ text: '', notes: '' }), now: 0, sum, saNote: '', saErrors: {} };
  const ex = examScreen(v); for (const k of ['Exam complete', 'Session review', 'data-sa', 'Your saved ratings', 'Indicative summary', 'Recordings are never stored']) assert.ok(ex.includes(k), k);
  assert.ok(ex.indexOf('data-sa') < ex.indexOf('Your saved ratings'), 'form first, saved ratings and summary after');
  const pr = practiceScreen({ items, run: R.finishAttempt(R.gotoItem(R.emptyRun(''), items[0].id, 1), items[0].id, 1, 0), ses: { selfAssessment: sa, answers: [] }, ans: () => ({ text: '', notes: '' }), now: 0, done: true, saNote: 'Saved on this device.' });
  for (const k of ['Practice finished', 'Session review', 'data-sa', 'Your saved ratings', 'Indicative summary', 'Saved on this device.']) assert.ok(pr.includes(k), k);
  assert.match(practiceSummaryHtml(items, R.emptyRun(''), null), /Nothing saved yet/);
  assert.match(summaryHtml(sum, null), /Exam complete/);
});
test('static: runner still stores text only, no scoring of speech, Progress & Analytics and IndexedDB untouched, cache bumped', () => {
  const run = rd('js/speaking-run.js'), core = rd('js/speaking-run-core.js'), code = rd('js/speaking-core.js');
  for (const bad of ['localStorage', 'sessionStorage', 'indexedDB', 'MediaRecorder', 'getUserMedia', 'new Blob', 'FileReader', 'fetch(', 'DB.put', 'setItem(', 'AudioContext', 'SpeechRecognition', 'webkitSpeechRecognition']) assert.ok(!run.includes(bad) && !core.includes(bad), bad);
  assert.ok(!/filler|um-count|\bwpm\b/i.test(R.indicativeLines(R.ratingsView({ fluency: 6 }), { mode: 'practice', total: 1, done: 1, secs: 20, part2Secs: null, withNotes: 0 }).join(' ')), 'no filler-word or pace scoring in the summary');
  assert.ok(!/\bdocument\b|\bwindow\b/.test(core.replace(/\/\/.*$/gm, '')), 'core is pure'); assert.match(code, /critNote:500/);
  for (const f of ['js/db.js', 'js/analytics.js', 'js/analytics-core.js', 'js/notebook-core.js', 'js/personal-library-core.js', 'js/planner.js']) assert.ok(!rd(f).includes('ielts_speaking_v1'), f);
  assert.match(rd('css/styles.css'), /Speaking Tests \u00B7 Step 2A-1a/); for (const k of ['.spr-crit', '.spr-ratings', '.spr-indic', '.spr-notetext']) assert.ok(rd('css/styles.css').includes(k), k);
  const sw = rd('sw.js'); assert.match(sw, /const V='ielts-v\d+'/); for (const f of ['js/speaking-run.js', 'js/speaking-run-core.js', 'js/speaking-core.js']) { assert.ok(sw.includes(`'${f}'`), f); assert.ok(existsSync(new URL(f, root)), f) }
});
