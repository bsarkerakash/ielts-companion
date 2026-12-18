// Pronunciation Academy parts 2B-1/2B-2: Articulation Guide content (js/pron-guide.js). Node only, no browser.  Run: node tests/pron-guide.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, MANNERS, PAIRS, CONTRASTS, VOWEL_HEIGHT, VOWEL_BACK, VOWEL_ROUND, AIRFLOW, symbolsIn, guideHtml } from '../js/pron-guide.js';
import { PHONEMES } from '../js/pron-data.js';

const ipa = t => PHONEMES.filter(p => p.type === t).map(p => p.ipa);
const all = l => l.flatMap(r => symbolsIn(r[r.length === 2 ? 1 : 2]));
const once = (list, expected) => assert.deepEqual([...list].sort(), [...expected].sort());

test('guide: 8 places, 6 manners; every consonant sits in exactly one place and one manner', () => {
  assert.equal(PLACES.length, 8); assert.equal(MANNERS.length, 6);
  once(all(PLACES), ipa('consonant')); once(all(MANNERS), ipa('consonant'));
});
test('guide: every vowel monophthong has exactly one height, one backness and one lip row', () => {
  const mono = PHONEMES.filter(p => p.group === 'monophthong').map(p => p.ipa);
  for (const l of [VOWEL_HEIGHT, VOWEL_BACK, VOWEL_ROUND]) once(all(l), mono);
});
test('guide: voiced/voiceless pairs are real consonants with the right voicing', () => {
  assert.equal(PAIRS.length, 8);
  const by = Object.fromEntries(PHONEMES.map(p => [p.ipa, p]));
  for (const [a, b] of PAIRS) { assert.equal(by[a]?.voicing, 'Voiceless'); assert.equal(by[b]?.voicing, 'Voiced'); }
});
test('guide: html is a collapsed <details> with 6 sections, Bengali hints, no storage', () => {
  const h = guideHtml();
  assert.match(h, /^<details class="card pn-gd"/); assert.doesNotMatch(h, /<details[^>]* open/);
  assert.equal((h.match(/<section /g) || []).length, 6); assert.match(h, /lang="bn"/); assert.equal(AIRFLOW.length, 5);
  assert.doesNotMatch(h, /<canvas|<img|<image|<script|localStorage|indexedDB|https?:|href=/i);
});
test('guide 2B-2: six contrasts, 12 inline SVGs, real symbols, voicing matches data, Bengali hint on each', () => {
  assert.deepEqual(CONTRASTS.map(c => `${c.a.ipa}/${c.b.ipa}`), ['θ/ð', 'v/w', 'ʃ/s', 'ʒ/dʒ', 'r/l', 'ɪ/iː']);
  const by = Object.fromEntries(PHONEMES.map(p => [p.ipa, p]));
  for (const c of CONTRASTS) { assert.match(c.bn, /[\u0980-\u09FF]/); for (const d of [c.a, c.b]) { assert.ok(by[d.ipa], d.ipa); assert.equal(d.voiced, by[d.ipa].voicing === 'Voiced', d.ipa); } }
  const h = guideHtml();
  assert.equal((h.match(/<svg class="pn-dg"/g) || []).length, 12); assert.equal((h.match(/lang="bn"/g) || []).length >= 6, true);
  assert.match(h, /role="img"/); assert.match(h, /id="pn-arr"/);
});
