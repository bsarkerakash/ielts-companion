// Stage 2 content tests: Reading Test 2, Passage 1 (reading-02). Loaded by tests/run.mjs, or run alone:  node tests/reading-02.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as Bank from '../js/qbank/index.js';
import { validatePack, TYPES } from '../js/qbank/schema.js';
import { slot, LEGACY_UNIT } from '../js/reading.js';

const U = 'reading-02.p1', ids = Array.from({ length: 13 }, (_, i) => `${U}.q${String(i + 1).padStart(2, '0')}`);
const pack = (await import('../js/qbank/data/reading-02.js')).default;
const paras = pack.units[0].content.paragraphs, letters = 'ABCDEF';
const words = s => s.split(/\s+/).filter(Boolean).length;
await Bank.load('reading');
const items = () => Bank.query({ unitId: U });

test('reading-02: pack passes the shared validator and is registered in the manifest', async () => {
  assert.deepEqual(validatePack(pack), []);
  assert.deepEqual(Bank.listTests({ module: 'reading' }).map(t => t.id).filter(x => x === 'reading-02'), ['reading-02']);
  assert.equal(Bank.getUnit(U).title, 'The Return of the River Engineers');
  assert.equal(Bank.getUnit(U).timeLimitMinutes, 20);
});

test('reading-02: passage is 700-850 words in six lettered paragraphs', () => {
  const total = paras.reduce((t, p) => t + words(p), 0);
  assert.ok(total >= 700 && total <= 850, `word count ${total}`);
  assert.equal(paras.length, 6); assert.equal(pack.units[0].sharedOptions.paragraphs.join(''), letters);
  for (const p of paras) assert.ok(words(p) >= 90 && words(p) <= 160);
});

test('reading-02: exactly 13 questions, numbered 1-13, unique ids, all retrievable through the API', () => {
  const qs = items();
  assert.equal(qs.length, 13); assert.deepEqual(qs.map(q => q.id), ids); assert.deepEqual(qs.map(q => q.order), ids.map((_, i) => i + 1));
  assert.equal(new Set(Bank.query({ module: 'reading' }).map(q => q.id)).size, Bank.query({ module: 'reading' }).length); // unique across the whole Reading bank
  for (const id of ids) { const q = Bank.getItem(id); assert.ok(q, id); assert.equal(q.unitId, U); assert.equal(q.testId, 'reading-02'); assert.ok(TYPES[`reading/${q.type}`]); assert.equal(q.marks, 1) }
  assert.deepEqual(Bank.query({ module: 'reading', testId: 'reading-02', part: 1 }).map(q => q.id), ids);
});

test('reading-02: realistic mix of types and grouped instructions', () => {
  assert.deepEqual(Bank.typesIn({ unitId: U }).map(t => [t.id, t.count]), [['matching-information', 4], ['true-false-not-given', 4], ['multiple-choice', 2], ['summary-completion', 3]]);
  const groups = { 'Questions 1–4': [1, 4], 'Questions 5–8': [5, 8], 'Questions 9–10': [9, 10], 'Questions 11–13': [11, 13] };
  for (const [name, [a, b]] of Object.entries(groups)) for (let n = a; n <= b; n++) assert.ok(items()[n - 1].instructions.startsWith(name), `q${n}`);
  for (const q of items().slice(10)) { assert.match(q.instructions, /NO MORE THAN ONE WORD/); assert.equal(q.wordLimit, 1) }
  assert.match(items()[0].instructions, /You may use any letter more than once/);
  assert.match(items()[4].instructions, /TRUE if the statement agrees[\s\S]*FALSE if the statement contradicts[\s\S]*NOT GIVEN if there is no information/);
});

test('reading-02: every answer has a key, an explanation and a located, quoted piece of evidence that really is in the passage', () => {
  for (const q of items()) {
    const key = Bank.answerKey(q.id); assert.ok(key.answer, q.id); assert.ok(Bank.explanation(q.id).length > 40, q.id);
    assert.ok(letters.includes(q.meta.paragraph), q.id);
    assert.ok(paras[letters.indexOf(q.meta.paragraph)].includes(q.meta.evidence), `${q.id}: evidence not found in paragraph ${q.meta.paragraph}`);
    assert.ok(Bank.explanation(q.id).includes(`Paragraph ${q.meta.paragraph}`), `${q.id}: explanation should name its paragraph`);
    assert.ok(q.hint, q.id);
  }
});

test('reading-02: expected answers (checked by hand against the passage)', () => {
  const expected = ['D', 'A', 'F', 'C', 'True', 'Not Given', 'False', 'True',
    'gave them a chance to see how rivers respond when a long-absent animal returns', 'A small number of beavers can have a large effect on their environment.', 'leaky', 'peak', 'clearer'];
  assert.deepEqual(items().map(q => q.answer), expected);
  assert.deepEqual(Bank.answerKey(ids[11]), { answer: 'peak', alternatives: ['height'], marks: 1 });
});

test('reading-02: True / False / Not Given explanations name the verdict and give the reason', () => {
  const tf = items().slice(4, 8), verdict = { True: /^TRUE\. /, False: /^FALSE\. /, 'Not Given': /^NOT GIVEN\. / };
  for (const q of tf) assert.match(q.explanation, verdict[q.answer], q.id);
  assert.deepEqual(tf.map(q => q.answer), ['True', 'Not Given', 'False', 'True']); // all three verdicts are used
  assert.match(tf[1].explanation, /never compares/); assert.match(tf[2].explanation, /contradicts/); assert.match(tf[0].explanation, /agrees/);
});

test('reading-02: matching items use the paragraph letters, each statement has one correct paragraph', () => {
  for (const q of items().slice(0, 4)) { assert.deepEqual(q.options, ['A', 'B', 'C', 'D', 'E', 'F']); assert.equal(q.optionsRef, undefined) }
  // The key phrase of each statement occurs in exactly the paragraph that is the answer.
  assert.deepEqual(paras.map((p, n) => /predators/.test(p) ? letters[n] : '').join(''), 'C');
  assert.deepEqual(paras.map((p, n) => /wire mesh/.test(p) ? letters[n] : '').join(''), 'F');
  assert.deepEqual(paras.map((p, n) => /castoreum/.test(p) ? letters[n] : '').join(''), 'A');
  assert.deepEqual(paras.map((p, n) => /In dry periods/.test(p) ? letters[n] : '').join(''), 'D');
});

test('reading-02: multiple-choice items have four distinct options and exactly one correct answer', () => {
  for (const q of items().slice(8, 10)) {
    assert.equal(q.options.length, 4); assert.equal(new Set(q.options).size, 4);
    assert.deepEqual(q.options.filter(o => Bank.mark(q, o).correct), [q.answer]);
    const lens = q.options.map(o => o.length); assert.ok(Math.max(...lens) / Math.min(...lens) < 1.8, 'options should be of similar length so the answer is not obvious');
  }
});

test('reading-02: completion answers are single words from the passage and fit the stated word limit', () => {
  const text = paras.join(' ').toLowerCase();
  for (const q of items().slice(10)) for (const a of [q.answer, ...(q.alternatives || [])]) { assert.equal(a.split(' ').length, 1); assert.ok(text.includes(a), `${q.id}: "${a}" not in passage`) }
  for (const q of items().slice(10)) { assert.equal((q.prompt.match(/\(\d+\) ______/g) || []).length, 3); assert.ok(q.prompt.includes(`Write the answer for gap ${q.order}.`)) }
});

test('reading-02 marking: correct answers score, every wrong option scores 0, spelling/case/spacing/alternatives handled', () => {
  for (const q of items()) {
    assert.deepEqual([Bank.mark(q.id, q.answer).correct, Bank.mark(q.id, q.answer).score, Bank.mark(q.id, q.answer).max], [true, 1, 1], q.id);
    for (const bad of [undefined, '', '   ', 'zzz']) assert.equal(Bank.mark(q.id, bad).correct, false, `${q.id} ${bad}`);
    if (q.options) for (const o of q.options) assert.equal(Bank.mark(q.id, o).correct, o === q.answer, `${q.id} ${o}`);
  }
  const m = (n, a) => Bank.mark(ids[n - 1], a).correct;
  assert.ok(m(11, 'LEAKY') && m(11, '  leaky.  ') && m(11, 'Leaky')); assert.ok(!m(11, 'leak') && !m(11, 'leaking') && !m(11, 'not watertight'));
  assert.ok(m(12, 'peak') && m(12, 'Height') && m(12, 'height.')); assert.ok(!m(12, 'flood peak') && !m(12, 'peaks'));
  assert.ok(m(13, 'CLEARER') && !m(13, 'clear') && !m(13, 'clean'));
  assert.ok(m(1, 'd') && !m(1, 'A')); assert.ok(m(5, 'true') && !m(5, 'false') && !m(5, 'Not Given')); assert.ok(m(6, 'not given') && !m(6, 'False'));
  assert.equal(Bank.mark(ids[12], 'clearer').expected, 'clearer');
});

test('reading-02: shared options are resolved and the items are frozen (the same as other passages)', () => {
  const q = Bank.getItem(ids[0]); assert.throws(() => { 'use strict'; q.answer = 'X' }, TypeError);
  assert.equal(Bank.getItem(ids[4]).options.join(), 'True,False,Not Given');
  assert.equal(Bank.getItem(ids[0]).difficulty, 'Medium'); assert.equal(Bank.getItem(ids[0]).topic, 'Environment');
});

test('reading-01 is untouched: file identical to Stage 1, ids and legacy positions unchanged', () => {
  const sha = createHash('sha256').update(readFileSync(new URL('../js/qbank/data/reading-01.js', import.meta.url))).digest('hex');
  assert.equal(sha, 'ed34ca0d23a4ca9c9d2da33d4a6d4c27cf0407f309bda087910a026521692d87');
  const qs = Bank.query({ unitId: 'reading-01.p1' });
  assert.deepEqual(qs.map(q => q.id), Array.from({ length: 10 }, (_, i) => `reading-01.p1.q${String(i + 1).padStart(2, '0')}`));
  assert.deepEqual(qs.map(q => q.meta.legacyIndex), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(Bank.getUnit('reading-01.p1').legacyId, 'p1');
  assert.deepEqual(Bank.listUnits({ module: 'reading' }).map(u => u.id).filter(id => !id.startsWith('c10')).filter(id => !id.startsWith('fixture')), ['reading-01.p1', 'reading-02.p1']); // Test 1 stays first
});

test('saved-attempt slots: the original passage keeps its original keys; other passages get their own', () => {
  assert.equal(LEGACY_UNIT, 'reading-01.p1');
  assert.equal(slot('exam', 'reading-01.p1'), 'read:exam'); assert.equal(slot('practice', 'reading-01.p1'), 'read:practice');
  assert.equal(slot('exam', undefined), 'read:exam');
  assert.equal(slot('exam', U), 'read:exam:reading-02.p1'); assert.equal(slot('practice', U), 'read:practice:reading-02.p1');
  assert.ok(slot('exam', U).startsWith('read:exam') && slot('practice', U).startsWith('read:practice'));
});
