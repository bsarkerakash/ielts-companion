// Pronunciation Academy part 3B: Word Stress and Sentence Stress & Intonation. Node only, no browser.  Run: node tests/pron-stress.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRESS_GROUPS, PATTERNS, CONTOURS, allWords, wordOf, parseSentence, plainText, pitchLevels, columnPath } from '../js/pron-stress-data.js';
import { stressHtml, wordCardHtml, sentenceHtml, sentenceIds, stressedText, wordPlay, bindStress } from '../js/pron-stress.js';

const bn = /[\u0980-\u09FF]/;
test('word data: photograph family is first; stress index valid; every group has tip and Bengali hint', () => {
  const [fam] = STRESS_GROUPS;
  assert.deepEqual(fam.sets[0].items.map(i => [wordOf(i), i.s]), [['photograph', 0], ['photography', 1], ['photographic', 2]]);
  assert.equal(new Set(allWords().map(w => w.id)).size, allWords().length);
  for (const g of STRESS_GROUPS) { assert.match(g.bn, bn); assert.ok(g.tip.length > 20); }
  for (const w of allWords()) { assert.ok(Number.isInteger(w.s) && w.s >= 0 && w.s < w.syl.length); assert.ok(w.syl.length >= 2); assert.match(wordOf(w), /^[a-z]+$/); }
});
test('noun/verb pairs: same spelling, noun stresses syllable 1, verb syllable 2, sentence contains the word', () => {
  const nv = STRESS_GROUPS.find(g => g.id === 'nv');
  assert.ok(nv.sets.length >= 5);
  for (const s of nv.sets) {
    const [n, v] = s.items; assert.equal(wordOf(n), wordOf(v)); assert.deepEqual([n.tag, v.tag], ['noun', 'verb']); assert.deepEqual([n.s, v.s], [0, 1]);
    for (const i of s.items) assert.match(i.say.toLowerCase(), new RegExp(wordOf(i)));
  }
});
test('word card: stressed syllable in capitals, one big dot, accessible label, play button', () => {
  const it = STRESS_GROUPS[0].sets[0].items[0], h = wordCardHtml(it);
  assert.equal(stressedText(it), 'PHO-to-graph'); assert.match(h, /<b>PHO<\/b>/); assert.match(h, /<b>to<\/b>/);
  assert.equal((h.match(/ps-sy on/g) || []).length, 1); assert.match(h, /aria-label="photograph: stress on syllable 1 of 3, PHO-to-graph"/); assert.match(h, /data-sw="photograph"/);
  assert.deepEqual(wordPlay(it), { kind: 'word', text: 'photograph' });
  const v = STRESS_GROUPS[1].sets[0].items[1]; assert.deepEqual(wordPlay(v), { kind: 'sentence', text: 'I will present my results.' });
});
test('sentence data: rising, falling and fall-rise; one nucleus each, last stressed word; Bengali hints', () => {
  assert.deepEqual(PATTERNS.map(p => p.id), ['fall', 'rise', 'fallrise']);
  for (const p of PATTERNS) { assert.match(p.bn, bn); assert.ok(p.items.length >= 3);
    for (const s of p.items) { const t = parseSentence(s); assert.equal(t.filter(x => x.nuc).length, 1); assert.ok(t.filter(x => x.st).length >= 1); assert.equal(t.findLast(x => x.st).nuc, true); assert.ok(!/[*^]/.test(plainText(s))); } }
  assert.equal(plainText('What do you *do in your *free ^time?'), 'What do you do in your free time?');
});
test('pitch levels: fall glides high to low, rise low to high, fall-rise ends mid; stressed words above unstressed', () => {
  const lv = type => pitchLevels(parseSentence('Do you *enjoy ^cooking?'), type);
  assert.deepEqual(lv('fall').at(-1), [2, 0]); assert.deepEqual(lv('rise').at(-1), [0, 2]); assert.deepEqual(lv('fallrise').at(-1), [2, 0, 1]);
  const f = pitchLevels(parseSentence('I *live in a *small ^town.'), 'fall'); assert.ok(f[1][0] > f[0][0] && f[4][0] > f[3][0]);
  const t = pitchLevels(parseSentence('*Go ^now please'), 'fall'); assert.deepEqual(t[2], [0]);
});
test('column paths are continuous at column joints and stay inside the viewBox', () => {
  const lv = pitchLevels(parseSentence('I *live in a *small ^town.'), 'fall');
  const nums = d => d.match(/-?\d+(\.\d+)?/g).map(Number);
  for (let i = 0; i < lv.length; i++) { const d = nums(columnPath(lv, i)); assert.ok(d.every(v => v >= 0 && v <= 100)); if (i) assert.equal(d[1], nums(columnPath(lv, i - 1)).at(-1)); }
});
test('sentence markup: caps for stressed words, nucleus arrow, aria label, play button, no external refs', () => {
  const h = sentenceHtml('I *live in a *small ^town.', 'fall', 'fall-0');
  assert.match(h, />LIVE</); assert.match(h, />SMALL</); assert.match(h, /TOWN\.<em aria-hidden="true">↘<\/em>/); assert.match(h, /Falling pattern\. Stressed words in capitals: I LIVE in a SMALL TOWN\. Pitch falling on town\./);
  assert.match(h, /data-ss="fall-0"/); assert.match(sentenceHtml('Do you *enjoy ^cooking?', 'rise', 'rise-0'), /↗/); assert.match(sentenceHtml('Well, it ^depends.', 'fallrise', 'fallrise-0'), /↘↗/);
  assert.ok(!/https?:|<img|<script/i.test(stressHtml()));
});
test('panel: Word Stress, Sentence Stress & Intonation, 3 contours, honest audio note, nothing saved, no pairs-selector clashes', () => {
  const h = stressHtml();
  assert.match(h, /Word Stress/); assert.match(h, /Sentence Stress &amp; Intonation/); assert.match(h, /Falling/); assert.match(h, /Rising/); assert.match(h, /Fall-rise/);
  assert.match(h, /lang="bn"/); assert.match(h, /Nothing here is scored or saved/); assert.equal((h.match(/data-ss=/g) || []).length, sentenceIds().length);
  assert.equal((h.match(/data-sw=/g) || []).length, allWords().length);
  for (const bad of ['data-play', 'data-ans', 'data-next', 'data-pair', 'data-fb', 'data-reset-stats', 'pp-list', 'data-w=']) assert.ok(!h.includes(bad), bad);
  const src = readFileSync(new URL('../js/pron-stress.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/pron-stress-data.js', import.meta.url), 'utf8');
  assert.ok(!/localStorage|indexedDB|sessionStorage/.test(src.replace(/^\/\/.*$/gm, '')));
});
test('bind: word and sentence buttons call the audio helper with the right item; failure notice is shown', async () => {
  const calls = []; let fn; const fb = { textContent: '' };
  const root = { addEventListener: (_, f) => { fn = f; }, contains: () => true, querySelector: s => (s === '[data-sfb]' ? fb : null) };
  const btn = (attr, v) => ({ dataset: { [attr]: v }, matches: s => s === `[data-${attr === 'sw' ? 'sw' : 'ss'}]` });
  const click = b => fn({ target: { closest: () => b } });
  let ok = true; const au = { play: async r => { calls.push(r); return ok ? { ok: true } : { ok: false, notice: 'No voice.' }; } };
  bindStress(root, { au });
  await click(btn('sw', 'photography')); await click(btn('sw', 'present-v')); await click(btn('ss', 'rise-0'));
  assert.deepEqual(calls.map(c => [c.id, c.kind, c.text]), [['ws-photography', 'word', 'photography'], ['ws-present-v', 'sentence', 'I will present my results.'], ['ss-rise-0', 'sentence', 'Do you enjoy cooking?']]);
  ok = false; await click(btn('ss', 'fall-0')); assert.equal(fb.textContent, 'No voice.');
  ok = true; await click(btn('ss', 'fall-1')); assert.equal(fb.textContent, '');
});
