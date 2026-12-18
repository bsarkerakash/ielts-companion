// Pronunciation Academy part 3A: Minimal Pairs. Node only, no browser.  Run: node tests/pron-pairs.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAIRS } from '../js/pron-pairs-data.js';
import { createPairState, makeQuestion, judge, feedbackText, practiceHtml, statsHtml, KEY_PAIRS } from '../js/pron-pairs.js';

const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };

test('data: the six requested pairs, 8 distinct word pairs each, bilingual hint', () => {
  assert.deepEqual(PAIRS.map(p => `${p.a}|${p.b}`), ['ɪ|iː', 'v|w', 'θ|s', 'ʃ|s', 'æ|e', 'r|l']);
  for (const p of PAIRS) {
    assert.equal(p.items.length, 8); assert.equal(new Set(p.items.map(i => i.join())).size, 8);
    for (const [x, y] of p.items) { assert.ok(x && y && x !== y); assert.match(x + y, /^[a-z]+$/); }
    assert.match(p.bn, /[\u0980-\u09FF]/); assert.ok(p.tip.length > 20);
  }
});
test('question: valid item, shuffled order, target is one of the shown words, no immediate repeat', () => {
  const p = PAIRS[0];
  for (let k = 0; k < 40; k++) {
    const q = makeQuestion(p, Math.random, 3);
    assert.notEqual(q.idx, 3); assert.deepEqual([...q.words].sort(), [...p.items[q.idx]].sort());
    assert.ok(q.target === 0 || q.target === 1); assert.deepEqual([...q.sounds].sort(), [p.a, p.b].sort());
  }
  const q = makeQuestion(p, seq(0, 0.9, 0.2)); assert.deepEqual(q.words, ['ship', 'sheep']); assert.deepEqual(q.sounds, ['ɪ', 'iː']);
});
test('judge: correct and wrong answers give clear feedback with both words and sounds', () => {
  const q = { pairId: PAIRS[0].id, idx: 0, words: ['ship', 'sheep'], sounds: ['ɪ', 'iː'], target: 1 };
  assert.equal(judge(q, 1).correct, true); assert.match(feedbackText(judge(q, 1)), /^Correct.*sheep.*iː/);
  const w = judge(q, 0); assert.equal(w.correct, false); assert.match(feedbackText(w), /Not quite.*sheep.*iː.*ship.*ɪ/);
});
test('state: records real answers, per pair and total, persisted in localStorage only', () => {
  const s = mem(), st = createPairState({ storage: s, now: () => 5 });
  assert.deepEqual(st.total(), { n: 0, c: 0, pct: null });
  st.record('mp-i-ii', true); st.record('mp-i-ii', false); st.record('mp-r-l', true);
  assert.deepEqual(st.stats('mp-i-ii'), { n: 2, c: 1, pct: 50 }); assert.deepEqual(st.total(), { n: 3, c: 2, pct: 67 });
  assert.deepEqual(createPairState({ storage: s }).total(), { n: 3, c: 2, pct: 67 }); // survives a "reload"
  assert.deepEqual(Object.keys(s.m), [KEY_PAIRS]); assert.equal(KEY_PAIRS, 'pron:pairs');
  assert.equal(st.record('nope', true).ok, false); assert.equal(st.total().n, 3);
  assert.equal(st.reset().ok, true); assert.equal(st.total().n, 0);
});
test('state: damaged data reads as empty; storage failure is reported, never thrown', () => {
  const bad = mem(); bad.setItem(KEY_PAIRS, '{oops'); assert.equal(createPairState({ storage: bad }).total().n, 0);
  const odd = mem(); odd.setItem(KEY_PAIRS, JSON.stringify({ v: 1, pairs: { 'mp-v-w': { n: 3, c: 99 }, ghost: { n: 4, c: 4 }, 'mp-r-l': { n: -1, c: 0 } } }));
  assert.deepEqual(createPairState({ storage: odd }).total(), { n: 3, c: 3, pct: 100 });
  const ro = { getItem: () => null, setItem() { throw new Error('quota'); } };
  assert.deepEqual(createPairState({ storage: ro }).record('mp-v-w', true), { ok: false, code: 'storage' });
  assert.equal(createPairState({ storage: null }).record('mp-v-w', true).ok, false);
});
test('markup: no dummy stats at zero, pills for all six pairs, answers start disabled, Bengali hint present', () => {
  const st = createPairState({ storage: mem() }), h = practiceHtml(st);
  assert.equal((h.match(/data-pair="/g) || []).length, 6); assert.match(h, /<strong>—<\/strong>/); assert.match(h, /No answers yet/);
  assert.equal((h.match(/data-ans="\d" disabled/g) || []).length, 2); assert.match(h, /data-play/); assert.match(h, /lang="bn"/);
  st.record('mp-v-w', true); assert.match(statsHtml(st), /<strong>100%<\/strong>/); assert.match(statsHtml(st), /1 of 1 correct/);
});
test('wiring: pronunciation.js mounts the panel; storage, IndexedDB, Planner and backup untouched', () => {
  const p = readFileSync(new URL('../js/pronunciation.js', import.meta.url), 'utf8');
  assert.match(p, /bindPairs\(/); assert.match(p, /pn-p-practice/);
  for (const f of ['pron-pairs.js', 'pron-pairs-data.js']) assert.doesNotMatch(readFileSync(new URL('../js/' + f, import.meta.url), 'utf8').replace(/^\/\/.*$/gm, ''), /indexedDB|from '\.\/db\.js'|planner/i);
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'); assert.match(sw, /pron-pairs\.js/); assert.match(sw, /pron-pairs-data\.js/);
});
