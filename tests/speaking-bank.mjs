// Speaking Tests, Step 1B-1: offline question bank, catalogue wiring, filters and study view. Node only (no browser). Run: node tests/speaking-bank.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { validatePack } from '../js/qbank/schema.js';
import * as C from '../js/speaking-core.js';
import { cardHtml, emptyHtml, detailHtml, bankHtml } from '../js/speaking.js';
import cp1 from '../js/qbank/data/speaking-cp1.js';
import cp2 from '../js/qbank/data/speaking-cp2.js';

const packs = [cp1, cp2], BN = /[\u0980-\u09FF]/;
const root = new URL('../', import.meta.url), rd = p => readFileSync(new URL(p, root), 'utf8');
const mem = (init = {}) => { const m = new Map(Object.entries(init)); let writes = 0; return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { writes++; m.set(k, String(v)) }, get writes() { return writes }, m } };

// The real bank loader, in a fresh process (other test files register fixture speaking packs in this one).
const real = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
  import * as Bank from './js/qbank/index.js'; import { catalogFromBank, bankContent } from './js/speaking.js';
  await Bank.load('speaking'); const rows = catalogFromBank(Bank);
  console.log(JSON.stringify({ rows, content: bankContent(Bank, rows[0].id), tests: Bank.listTests({ module: 'speaking' }).length, items: Bank.query({ module: 'speaking' }).length }));
`], { cwd: new URL('../', import.meta.url), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));

test('both packs are valid and hold 6 complete sets (Parts 1, 2 and 3) with stable ids', () => {
  for (const p of packs) assert.deepEqual(validatePack(p), [], p.packId);
  const tests = packs.flatMap(p => p.tests), units = packs.flatMap(p => p.units), items = packs.flatMap(p => p.items);
  assert.deepEqual(tests.map(t => t.id), ['spk-cp1-s1', 'spk-cp1-s2', 'spk-cp1-s3', 'spk-cp2-s1', 'spk-cp2-s2', 'spk-cp2-s3']);
  for (const t of tests) {
    assert.deepEqual(units.filter(u => u.testId === t.id).map(u => u.number), [1, 2, 3], t.id);
    const mine = items.filter(i => i.testId === t.id), by = n => mine.filter(i => i.unitId === `${t.id}.part${n}`);
    assert.equal(by(1).length, 4); assert.equal(by(2).length, 1); assert.equal(by(3).length, 3);
    assert.equal(by(2)[0].id, `${t.id}.p2.q01`); assert.ok(by(3).every(i => i.relatedTo === `${t.id}.p2.q01`));
    assert.equal(by(2)[0].cueCard.points.length, 4);
  }
  assert.equal(new Set(items.map(i => i.id)).size, 48); assert.equal(items[0].id, 'spk-cp1-s1.p1.q01'); assert.equal(items.at(-1).id, 'spk-cp2-s3.p3.q03');
  assert.equal(real.tests, 6); assert.equal(real.items, 48);
});

test('metadata: topic, book, test number and part on every record; origin is never presented as Cambridge', () => {
  for (const t of packs.flatMap(p => p.tests)) {
    assert.match(t.meta.book, /^IELTS Companion Pack [12]$/); assert.ok(Number.isInteger(t.meta.testNo)); assert.equal(t.meta.official, false);
    assert.ok(t.meta.topics.length >= 3); assert.match(t.meta.attribution, /not taken from Cambridge IELTS/i); assert.match(t.meta.attribution, /not affiliated with or endorsed by/i);
    assert.doesNotMatch(JSON.stringify([t.title, t.meta.book, t.meta.source]), /cambridge/i);
  }
  for (const u of packs.flatMap(p => p.units)) { assert.ok(u.topic); assert.equal(u.meta.part, u.number); assert.ok(u.difficulty) }
});

test('every item carries Bengali hint, difficult words, vocabulary, collocations, ideas and a Band 7-8+ outline', () => {
  for (const q of packs.flatMap(p => p.items)) {
    const s = q.meta.support, w = q.id;
    assert.ok(s.hint.en.length > 20 && BN.test(s.hint.bn), w);
    assert.ok(s.hard.length >= 1 && s.hard.every(x => x.w && BN.test(x.bn)), w + ' hard');
    assert.ok(s.vocab.length >= 3 && s.vocab.every(x => x.w && BN.test(x.bn)), w + ' vocab');
    assert.ok(s.coll.length >= 3 && s.ideas.length >= 3 && s.outline.length >= 3, w);
    assert.equal(s.level, 'Band 7\u20138+');
    assert.doesNotMatch(s.outline.join(' '), /\b(i think that|in my opinion,? i believe)\b/i, w + ' outline must not be a script');
  }
});

test('catalogue rows from the real bank: 6 sets, Part 2 theme as topic, book as source, counts, search text', () => {
  assert.equal(real.rows.length, 6);
  const r = real.rows.find(x => x.id === 'spk-cp1-s1');
  assert.equal(r.source, 'IELTS Companion Pack 1'); assert.equal(r.topic, 'Education'); assert.deepEqual(r.counts, { 1: 4, 2: 1, 3: 3 }); assert.deepEqual(r.parts, [1, 2, 3]);
  assert.deepEqual(r.topics, ['Hometown', 'Education', 'Learning and Teaching']); assert.equal(r.testNo, 1); assert.equal(r.official, false);
  assert.match(r.search, /grew up/); assert.match(r.search, /close-knit/);
  assert.equal(real.content.units.length, 3); assert.equal(real.content.units[1].items[0].cueCard.points.length, 4); assert.match(real.content.attribution, /Original practice material/);
});

const cat = C.buildCatalog(real.rows, []);
const ids = (ui, ses = []) => C.filterCatalog(cat, ses, { mode: 'exam', ...ui }).map(r => r.test.id);

test('search, topic/book/status filters combine with AND and use the bank content', () => {
  assert.equal(cat.length, 6); assert.equal(ids({}).length, 6);
  assert.equal(ids({ src: 'IELTS Companion Pack 1' }).length, 3); assert.equal(ids({ src: 'IELTS Companion Pack 2' }).length, 3);
  assert.deepEqual(ids({ src: 'Hometown' }), ['spk-cp1-s1']);                 // a Part 1 topic filters too
  assert.deepEqual(ids({ src: 'Food and Culture' }), ['spk-cp1-s3']);
  assert.deepEqual(ids({ q: 'travel' }).sort(), ['spk-cp1-s2']);
  assert.deepEqual(ids({ q: 'close-knit' }), ['spk-cp1-s1']);                 // a vocabulary word in the support data
  assert.deepEqual(ids({ q: 'tranquil scenery' }), ['spk-cp2-s3']);          // every word must match, in any order
  assert.deepEqual(ids({ q: '\u09A8\u09BF\u09B0\u09CD\u099C\u09A8\u09A4\u09BE' }), ['spk-cp1-s2']); // Bengali word in a meaning
  assert.ok(['spk-cp1-s2', 'spk-cp2-s2'].every(x => ids({ q: 'set 2' }).includes(x)));          // words match anywhere, as in Step 1A
  assert.deepEqual(ids({ q: 'volunteer', src: 'IELTS Companion Pack 1' }), []);
  assert.deepEqual(ids({ q: 'zzzz' }), []);
  const g = C.facetGroups(cat); assert.deepEqual(g.books, ['IELTS Companion Pack 1', 'IELTS Companion Pack 2']); assert.ok(g.topics.includes('Hometown') && g.topics.includes('Education'));
  const ses = [{ id: 'a', testId: 'spk-cp1-s2', mode: 'exam', status: 'in-progress', updatedAt: 'x', completedAt: '', answers: [], selfAssessment: null },
               { id: 'b', testId: 'spk-cp2-s1', mode: 'exam', status: 'completed', updatedAt: 'x', completedAt: 'x', answers: [], selfAssessment: null }];
  assert.deepEqual(ids({ status: 'In progress' }, ses), ['spk-cp1-s2']); assert.deepEqual(ids({ status: 'Completed' }, ses), ['spk-cp2-s1']); assert.equal(ids({ status: 'Available' }, ses).length, 4);
  assert.deepEqual(ids({ cat: 'recent' }, ses).sort(), ['spk-cp1-s2', 'spk-cp2-s1']); assert.deepEqual(ids({ cat: 'recent' }, []), []);
  assert.deepEqual(C.overview(cat, ses), { tests: 6, inProgress: 1, completed: 1, selfAssessed: 0 });
});

test('Step 1A catalogue behaviour is unchanged for tests without bank metadata', () => {
  const old = C.buildCatalog([{ id: 'speaking-02', title: 'Original Speaking 2', topic: 'Travel', parts: [1, 2, 3] }], [{ id: 'mine', title: 'My own test', topic: 'Health', source: 'Teacher' }]);
  assert.equal(old.length, 2); assert.deepEqual(C.facets(old), ['Health', 'Original practice', 'Teacher', 'Travel']);
  assert.deepEqual(C.filterCatalog(old, [], { mode: 'exam', src: 'Teacher' }).map(r => r.test.id), ['mine']); assert.deepEqual(C.filterCatalog(old, [], { mode: 'exam', q: 'health' }).map(r => r.test.id), ['mine']);
});

test('attempt history is untouched: reading the bank, filtering and rendering never write ielts_speaking_v1', () => {
  const raw = JSON.stringify({ version: 1, tests: [], sessions: [{ id: 's1', testId: 'spk-cp1-s1', mode: 'exam', status: 'in-progress', part: 2, itemIndex: 0, startedAt: '2026-12-01T10:00:00Z', answers: [{ itemId: 'spk-cp1-s1.p1.q01', part: 1, text: 'my notes' }] }] });
  const storage = mem({ [C.KEY]: raw }), s = C.createSpeakingStore({ storage, notify: () => {} }), st = s.read();
  const c = C.buildCatalog(real.rows, st.tests), rows = C.filterCatalog(c, st.sessions, { mode: 'exam' });
  const row = rows.find(r => r.test.id === 'spk-cp1-s1'); assert.equal(row.status, 'In progress');                 // the old session attaches to the stable id
  const html = cardHtml(row, 'exam'); assert.match(html, /Part 2, question 1/); detailHtml(row, 'exam', real.content);
  assert.equal(storage.writes, 0); assert.equal(storage.getItem(C.KEY), raw); assert.equal(s.read().tests.length, 0);   // no test metadata was registered either
  const page = rd('js/speaking.js'); for (const call of ['registerTest(', 'startSession(', 'saveAnswer(', 'setProgress(', 'completeSession(', 'removeSession(', 'setSelfAssessment(', 'setItem(']) assert.ok(!page.includes(call), call);
});

test('cards and the study view: bank facts, Bengali class, attribution, escaping', () => {
  const row = { test: cat.find(t => t.id === 'spk-cp1-s1'), status: 'Available', sessions: [] }, card = cardHtml(row, 'practice');
  assert.match(card, /Part 1 \u00B7 4 questions/); assert.match(card, /Part 2 \u00B7 cue card/); assert.match(card, /Part 3 \u00B7 3 questions/); assert.match(card, /Bengali support/); assert.match(card, /Also covers: Hometown/);
  const d = detailHtml(row, 'practice', real.content);
  for (const k of ['Question bank', 'Original practice material', 'Origin', 'not official IELTS material', 'Prompt hint', 'Difficult words', 'Useful vocabulary', 'Collocations', 'Idea prompts', 'Band 7\u20138+ outline', 'You should say:', 'class="bn"', '1 minute to prepare', 'not a script to memorise']) assert.ok(d.includes(k), k);
  assert.equal((d.match(/<details class="sp-q"/g) || []).length, 8); assert.doesNotMatch(d, /Cambridge IELTS \d/);
  const evil = { units: [{ number: 1, title: 'Part 1: X', topic: '<b>t</b>', items: [{ id: 'a"b', prompt: '<img src=x onerror=1>', meta: { support: { hint: { en: '<script>', bn: '<i>' }, hard: [{ w: '<u>', bn: '"' }] } } }] }], attribution: '<svg>' };
  const h = bankHtml(evil); assert.doesNotMatch(h, /<img|<script|<svg|<u>|<b>t/); assert.match(h, /&lt;img/);
  assert.equal(bankHtml(null), ''); assert.equal(bankHtml({ units: [] }), '');
  const bare = detailHtml(row, 'practice'); assert.doesNotMatch(bare, /Question bank/); assert.match(bare, /Anything saved for this test stays on this device/);
});

test('empty states: no bank, bank failed, no match, nothing recent', () => {
  assert.match(emptyHtml('exam'), /No Speaking tests yet/); assert.match(emptyHtml('exam'), /Speaking tests will appear here/);
  const f = emptyHtml('practice', true); assert.match(f, /could not be loaded/); assert.match(f, /Part 2/);
  const page = rd('js/speaking.js');
  for (const k of ['No tests match these filters.', 'data-all', 'data-clear', 'could not be fully loaded', 'Bank.load(\'speaking\')']) assert.ok(page.includes(k), k);
  assert.ok(rd('js/speaking-attempts.js').includes('No attempts yet'), 'Recent empty state (Step 2A-1b-i)'); assert.deepEqual(C.buildCatalog([], []), []); assert.deepEqual(C.facetGroups([]), { books: [], topics: [] });
});

test('offline wiring: manifest lines, service-worker cache list, files present, cache bumped', () => {
  const man = rd('js/qbank/manifest.js'), sw = rd('sw.js');
  for (const id of ['speaking-cp1', 'speaking-cp2']) assert.ok(man.includes(`id: '${id}', module: 'speaking'`), id);
  for (const f of ['js/qbank/speaking-build.js', 'js/qbank/data/speaking-cp1.js', 'js/qbank/data/speaking-cp2.js']) { assert.ok(sw.includes(`'${f}'`), f); assert.ok(existsSync(new URL(f, root)), f) }
  for (const f of [...sw.matchAll(/'((?:js|css)\/[^']+)'/g)].map(m => m[1])) assert.ok(existsSync(new URL(f, root)), f);
  assert.match(sw, /const V='ielts-v\d+'/);
});
