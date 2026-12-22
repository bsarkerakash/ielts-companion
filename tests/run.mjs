// Stage 1 question-bank tests. Run from the project folder:  node tests/run.mjs   (Node 18+)
// Covers the bank itself (loading, retrieval, answer keys, marking, validation). Browser behaviour
// (Practice Mode, Exam Mode, reload, offline, saved attempts) is covered by tests/browser.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import * as Bank from '../js/qbank/index.js';
import { validatePack, typesFor, MODULES, TYPES } from '../js/qbank/schema.js';
import { PASSAGES as LEGACY } from './legacy/reading-bank.legacy.mjs';
import * as F from './fixtures/other-modules.mjs';
import { renderAnswer } from '../js/qbank/answer-ui.js';

const root = new URL('../', import.meta.url);
const L = LEGACY[0];
const legacyNorm = s => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.]$/, '');
const legacyRight = (q, a) => [].concat(q[3]).some(x => legacyNorm(x) === legacyNorm(a)); // copied from the original reading.js
const clone = o => JSON.parse(JSON.stringify(o));
const shipped = async () => (await import('../js/qbank/data/reading-01.js')).default;

test('schema: 13 Reading types and types for every module', () => {
  assert.equal(typesFor('reading').length, 13);
  for (const m of MODULES) assert.ok(typesFor(m).length > 0, m);
  assert.equal(typesFor('speaking').length, 3);
});

test('shipped Reading pack passes validation', async () => {
  assert.deepEqual(validatePack(await shipped()), []);
});

test('loading: manifest loads, is idempotent and safe when called concurrently', async () => {
  assert.equal(Bank.info().items, 0);
  await Promise.all([Bank.load('reading'), Bank.load('reading'), Bank.load()]);
  await Bank.load('reading');
  const i = Bank.info();
  assert.equal(i.items, 231); assert.equal(i.units, 32); assert.equal(i.tests, 12); // Reading 183 items, 14 passages, 6 tests + Speaking 48 items, 18 parts, 6 sets (Step 1B-1)
  assert.deepEqual(Object.keys(i.packs).sort(), ['c10-r1', 'c10-r2', 'c10-r3', 'c10-r4', 'reading-01', 'reading-02', 'speaking-cp1', 'speaking-cp2']);
});

test('migration: passage content is identical to the original', () => {
  const u = Bank.getUnit('reading-01.p1');
  assert.equal(u.title, L.title); assert.deepEqual(u.content.paragraphs, L.text);
  assert.equal(u.topic, L.topic); assert.equal(u.difficulty, L.difficulty);
  assert.equal(u.number, L.part); assert.equal(u.testId, L.test); assert.equal(u.legacyId, L.id);
});

test('migration: all 10 questions identical to the original (prompt, options, answers, explanation, hint, order)', () => {
  const qs = Bank.query({ unitId: 'reading-01.p1' });
  assert.equal(qs.length, 10); assert.equal(L.q.length, 10);
  L.q.forEach(([label, prompt, options, answer, explanation, hint], k) => {
    const q = qs[k], at = `question ${k + 1}`;
    assert.equal(q.id, `reading-01.p1.q${String(k + 1).padStart(2, '0')}`, at);
    assert.equal(q.meta.legacyIndex, k, at);
    assert.equal(q.typeLabel, label, at);
    assert.equal(q.prompt, prompt, at);
    assert.deepEqual(q.options ?? null, options, at);
    assert.deepEqual([q.answer, ...(q.alternatives || [])], [].concat(answer), at);
    assert.equal(q.explanation, explanation, at); assert.equal(q.hint, hint, at);
    assert.equal(q.marks, 1, at);
  });
});

test('retrieval: by module, test, passage/part, type, difficulty, topic, ids, text', () => {
  assert.equal(Bank.query({ module: 'reading' }).length, 183);
  assert.equal(Bank.query({ module: 'listening' }).length, 0);
  assert.equal(Bank.query({ module: 'reading', testId: 'reading-01' }).length, 10);
  assert.equal(Bank.query({ module: 'reading', testId: 'reading-01', part: 1 }).length, 10);
  assert.equal(Bank.query({ module: 'reading', testId: 'reading-01', part: 2 }).length, 0);
  assert.equal(Bank.query({ testId: 'nope' }).length, 0);
  assert.equal(Bank.query({ testId: 'reading-01', type: 'true-false-not-given' }).length, 3);
  assert.equal(Bank.query({ testId: 'reading-01', type: 'multiple-choice' }).length, 2);
  assert.equal(Bank.query({ testId: 'reading-01', type: 'matching-headings' }).length, 2);
  assert.equal(Bank.query({ testId: 'reading-01', type: 'sentence-completion' }).length, 2);
  assert.equal(Bank.query({ testId: 'reading-01', type: 'short-answer' }).length, 1);
  assert.equal(Bank.query({ testId: 'reading-01', difficulty: 'Medium' }).length, 10); // inherited from the passage
  assert.equal(Bank.query({ topic: 'History' }).length, 10); assert.equal(Bank.query({ topic: 'Environment' }).length, 13);
  assert.equal(Bank.query({ module: 'reading', difficulty: 'Hard' }).length, 0);
  assert.deepEqual(Bank.query({ ids: ['reading-01.p1.q03', 'reading-01.p1.q01'] }).map(q => q.order), [1, 3]);
  assert.equal(Bank.query({ text: 'SUNDIAL' }).length, 2);
  assert.deepEqual(Bank.listTests({ module: 'reading' }).map(t => t.id).sort(), ['c10-r1', 'c10-r2', 'c10-r3', 'c10-r4', 'reading-01', 'reading-02']);
  assert.deepEqual(Bank.listUnits({ module: 'reading', testId: 'reading-01' }).map(u => u.id), ['reading-01.p1']);
  assert.deepEqual(Bank.typesIn({ unitId: 'reading-01.p1' }).map(t => [t.label, t.count]),
    [['True / False / Not Given', 3], ['Multiple Choice', 2], ['Matching Headings', 2], ['Sentence Completion', 2], ['Short-answer Questions', 1]]);
});

test('answer keys and explanations are available by id', () => {
  assert.deepEqual(Bank.answerKey('reading-01.p1.q08'), { answer: 'sundials', alternatives: ['sundial'], marks: 1 });
  assert.equal(Bank.answerKey('reading-01.p1.q06').answer, 'A shared clock for travel');
  assert.equal(Bank.explanation('reading-01.p1.q02'), 'Paragraph 1: hours stretched and shrank with the seasons.');
  assert.equal(Bank.answerKey('missing'), null); assert.equal(Bank.explanation('missing'), null); assert.equal(Bank.getItem('missing'), null);
});

test('resolved items are frozen and shared options are filled in', () => {
  const q = Bank.getItem('reading-01.p1.q06');
  assert.throws(() => { 'use strict'; q.answer = 'x'; }, TypeError);
  assert.equal(q.options.length, 4); assert.equal(q.optionsRef, undefined);
  assert.deepEqual(Bank.getItem('reading-01.p1.q01').options, ['True', 'False', 'Not Given']); // from the type's fixed options
});

test('marking matches the original marking for every question and a range of answers', () => {
  L.q.forEach((lq, k) => {
    const q = Bank.getItem(`reading-01.p1.q${String(k + 1).padStart(2, '0')}`);
    const accepted = [].concat(lq[3]);
    const answers = [...accepted, ...accepted.map(a => a.toUpperCase()), ...accepted.map(a => `  ${a}.  `), ...accepted.map(a => a.replace(/ /g, '   ')),
      '', '   ', undefined, 'zzz', 'True ', 'false', 'not given', ...(lq[2] || [])];
    for (const a of answers) assert.equal(Bank.mark(q, a).correct, legacyRight(lq, a), `q${k + 1} answer ${JSON.stringify(a)}`);
    assert.equal(Bank.mark(q, accepted[0]).score, 1);
    assert.equal(Bank.mark(q, 'zzz').score, 0);
  });
  assert.equal(Bank.mark('reading-01.p1.q08', 'Sundial.').correct, true);
  assert.equal(Bank.mark('reading-01.p1.q10', '1840s').expected, '1840s');
  assert.throws(() => Bank.mark('missing', 'a'));
});

test('validator rejects bad content (and says why)', async () => {
  const base = await shipped(), bad = f => { const p = clone(base); f(p); return validatePack(p) };
  const has = (errs, re) => assert.ok(errs.some(e => re.test(e)), `expected ${re} in:\n${errs.join('\n')}`);
  has(bad(p => { p.items[0].answer = 'Maybe' }), /not one of the options/);
  has(bad(p => { p.items[1].id = p.items[0].id }), /duplicate item id/);
  has(bad(p => { p.items[0].type = 'bogus' }), /unknown reading type/);
  has(bad(p => { p.items[0].unitId = 'reading-01.p9' }), /unitId .* does not exist/);
  has(bad(p => { p.items[1].order = 1 }), /order 1 is used twice/);
  has(bad(p => { p.items[0].cueCard = {} }), /not used by type/);
  has(bad(p => { delete p.items[7].answer }), /answer \(string\) is required/);
  has(bad(p => { p.items[5].optionsRef = 'nope' }), /optionsRef/);
  has(bad(p => { p.items[0].difficulty = 'Impossible' }), /difficulty/);
  has(bad(p => { p.items[0].marks = 0 }), /marks/);
  has(bad(p => { p.units[0].content.paragraphs = [] ; p.units[0].content.paragraphs = [1] }), /paragraphs/);
  has(bad(p => { p.schema = 2 }), /schema must be/);
  has(bad(p => { p.items[0].module = 'listening' }), /module differs/);
  has(bad(p => { p.units[0].testId = 'zzz' }), /testId .* does not exist/);
});

test('register is all-or-nothing and rejects invalid packs', () => {
  const before = Bank.info().items, p = clone(F.listening);
  p.items[1].answer = 'Z'; // not an option
  assert.throws(() => Bank.register(p), /invalid/);
  assert.equal(Bank.info().items, before); assert.equal(Bank.getUnit('fixture-listening.s1'), null);
});

test('one structure carries all four modules (synthetic packs)', () => {
  for (const p of [F.readingExtra, F.listening, F.writing, F.speaking]) assert.deepEqual(validatePack(p, { knownUnits: new Map(), knownTests: new Map(), knownItemIds: new Set() }), [], p.packId);
  for (const p of [F.readingExtra, F.listening, F.writing, F.speaking]) assert.equal(Bank.register(p).skipped, false);
  assert.equal(Bank.register(F.listening).skipped, true); // registering twice is harmless
  assert.equal(Bank.query({ module: 'listening' }).length, 2);
  assert.equal(Bank.query({ module: 'writing' }).length, 2);
  assert.equal(Bank.query({ module: 'speaking' }).length, 51); // 48 bank items (Step 1B-1) + 3 synthetic
  assert.equal(Bank.query({ module: 'reading' }).length, 187); // 63 + 4 synthetic
  assert.deepEqual(Bank.query({ module: 'listening', part: 2 }).map(q => q.type), ['map-plan-labelling']);
  assert.equal(Bank.getUnit('fixture-listening.s1').media.audio.src, 'audio/fixture-s1.mp3');
  assert.deepEqual(Bank.query({ module: 'speaking', unitId: 'fixture-speaking.p2' })[0].cueCard.points.length, 2);
  assert.deepEqual(Bank.query({ module: 'writing', type: 'task1-bar-chart' })[0].guidance, { minWords: 150, notes: 'Describe trends.' });
  assert.equal(Bank.query({ module: 'writing', topic: 'Education' }).length, 1);
  assert.equal(Bank.query({ module: 'reading', testId: 'fixture-reading', difficulty: 'Hard' }).length, 4);
  assert.equal(Bank.getItem('fixture-speaking.p3.q01').relatedTo, 'fixture-speaking.p2.q01');
});

test('marking for the other answer kinds (synthetic items)', () => {
  const multi = 'fixture-reading.p1.q01';
  assert.equal(Bank.getItem(multi).marks, 2);
  assert.deepEqual(Bank.mark(multi, ['Four', 'Two']), { status: 'marked', correct: true, score: 2, max: 2, expected: 'Two, Four' });
  assert.deepEqual([Bank.mark(multi, ['Two']).score, Bank.mark(multi, ['Two']).correct], [1, false]);
  assert.equal(Bank.mark(multi, ['Two', 'One', 'Four']).score, 0); // more choices than allowed
  assert.equal(Bank.mark(multi, []).score, 0); assert.equal(Bank.mark(multi, undefined).score, 0);
  assert.equal(Bank.mark('fixture-reading.p1.q02', 'Beta').correct, true);
  assert.equal(Bank.getItem('fixture-reading.p1.q03').options.join(), 'Yes,No,Not Given');
  assert.equal(Bank.mark('fixture-reading.p1.q03', 'not given').correct, true);
  assert.equal(Bank.mark('fixture-reading.p1.q04', 'Heating').correct, true);
  assert.equal(Bank.mark('fixture-listening.s1.q01', 'SMYTH').correct, true);
  assert.equal(Bank.mark('fixture-listening.s2.q01', 'B').correct, true);
  assert.equal(Bank.mark('fixture-writing.t1.q01', 'an essay').status, 'unmarked');
  assert.equal(Bank.mark('fixture-speaking.p1.q01', 'x').max, 0);
});

test('offline cache list covers every app file, and every listed file exists', () => {
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  const files = eval(sw.match(/const FILES=(\[.*?\]);/s)[1]);
  for (const f of files) if (f !== './') assert.ok(existsSync(new URL(f, root)), `sw.js lists missing file ${f}`);
  const walk = d => readdirSync(new URL(d, root), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}${e.name}/`) : [`${d}${e.name}`]);
  for (const f of walk('js/')) assert.ok(files.includes(f), `${f} is not in the offline cache list`);
  const manifest = readFileSync(new URL('js/qbank/manifest.js', root), 'utf8');
  for (const m of manifest.matchAll(/import\('\.\/(data\/[^']+)'\)/g)) assert.ok(files.includes(`js/qbank/${m[1]}`), `${m[1]} missing from cache list`);
  assert.ok(/const V='ielts-v\d+'/.test(sw), 'cache version constant should exist');
});

test('no leftover references to the removed js/reading-bank.js in app code', () => {
  for (const f of ['js/app.js', 'js/library.js', 'js/reading.js', 'sw.js', 'index.html']) assert.ok(!readFileSync(new URL(f, root), 'utf8').includes('reading-bank'), f);
});

test('answer interfaces: markup per answer kind (original markup kept for choice and text)', () => {
  const tfng = Bank.getItem('reading-01.p1.q01'), text = Bank.getItem('reading-01.p1.q08'), multi = Bank.getItem('fixture-reading.p1.q01');
  assert.equal(renderAnswer(tfng, 'False'),
    '<label><input type="radio" name="a" value="True" > True</label><label><input type="radio" name="a" value="False" checked> False</label><label><input type="radio" name="a" value="Not Given" > Not Given</label>');
  assert.equal(renderAnswer(text, 'a "b"'), '<input name="a" aria-label="Answer" autocomplete="off" spellcheck="false" value="a &quot;b&quot;">');
  const m = renderAnswer(multi, ['Two']);
  assert.equal((m.match(/type="checkbox"/g) || []).length, 4); assert.equal((m.match(/checked/g) || []).length, 1); assert.match(m, /Choose 2 answers/);
  assert.equal(renderAnswer(Bank.getItem('fixture-writing.t1.q01'), ''), ''); // Writing has its own interface later
});

// Stage 2: Reading Test 2 content tests (run here so one command covers everything).
await import('./reading-02.mjs');
await import('./grammar.mjs');
await import('./bands.mjs');
await import('./planner.mjs');
await import('./planner-summary.mjs');
await import('./planner-recommend.mjs');
await import('./planner-regen.mjs');
await import('./planner-timer.mjs');
await import('./planner-sessions.mjs');
await import('./planner-week.mjs');
await import('./pron-audio.mjs');
await import('./pron-data.mjs');
await import('./pron-board.mjs');
await import('./pron-guide.mjs');
await import('./pron-pairs.mjs');
await import('./pron-stress.mjs');
await import('./pron-shadow.mjs');
await import('./pron-recorder.mjs');
await import('./pron-overview.mjs');
await import('./speaking.mjs');
await import('./speaking-bank.mjs');
await import('./speaking-run.mjs');
await import('./speaking-record.mjs');
await import('./speaking-assess.mjs');
await import('./speaking-attempts.mjs');
await import('./speaking-bridge.mjs');
await import('./vocab-upgrades.mjs');
await import('./vocab-upgrades-data.mjs');
await import('./vocab-upgrades-browse.mjs');
await import('./vocab-upgrades-srs.mjs');
await import('./vocab-upgrades-bridge.mjs');
