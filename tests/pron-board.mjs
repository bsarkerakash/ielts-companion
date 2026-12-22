// Pronunciation Academy part 2A-1a-ii: vowel cards on the IPA Sound Board (js/pronunciation.js). Node only, no browser.  Run: node tests/pron-board.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { vowelBoard, vowelCard, sndLabel, bindBoard, filterSounds, emptyMessage, overviewCounts, overviewHtml } from '../js/pronunciation.js';
import { PHONEMES } from '../js/pron-data.js';
import { createPronState } from '../js/pron-state.js';

const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('board: 12 vowel + 8 diphthong + 24 consonant cards, filter pills + search present', () => {
  const h = vowelBoard(createPronState({ storage: mem() }), 'en-GB');
  assert.equal((h.match(/class="card pn-vc"/g) || []).length, 44);
  assert.equal((h.match(/British · diphthong/g) || []).length, 8);
  assert.equal((h.match(/Consonant · plosive/g) || []).length, 6);
  assert.equal((h.match(/Consonant · fricative/g) || []).length, 9);
  assert.equal((h.match(/Consonant · affricate/g) || []).length, 2);
  assert.equal((h.match(/Consonant · nasal/g) || []).length, 3);
  assert.equal((h.match(/Consonant · approximant/g) || []).length, 4);
  assert.equal(new Set(h.match(/id="pn-vn-\d+"/g)).size, 44);
  for (const p of PHONEMES) assert.ok(h.includes(`data-id="${p.id}"`));
  assert.match(h, /type="search"/); assert.equal((h.match(/data-f="/g) || []).length, 6); assert.equal((h.match(/data-sec/g) || []).length, 7);
  assert.doesNotMatch(h, /<select/i); assert.match(h, /<details class="card pn-gd"/); assert.equal((h.match(/Articulation Guide/g) || []).length, 1);
  assert.match(h, /All 24 consonants/);
});

test('card: example words, honest sound label, Bengali, both toggles with saved state', () => {
  const p = PHONEMES[0], c = vowelCard(p, 0, { practiced: true, difficult: false, accent: 'en-US' });
  for (const w of p.words) assert.ok(c.includes(`data-w="${w}"`));
  assert.match(c, />Play sound</); assert.match(c, /class="pn-ipa pn-ipab" data-snd/); assert.match(c, /lang="bn"/); assert.match(c, /American English/);
  assert.match(c, /data-practiced aria-pressed="true"/); assert.match(c, /data-difficult aria-pressed="false"/);
  assert.equal(sndLabel('x', 'en-GB', { x: { any: 'a.mp3' } }), 'Play sound');
  assert.equal(sndLabel('x', 'en-GB', {}), 'Sound: no recording yet');
});

// minimal fake DOM node for the delegated click handler
function fakeRoot(id, attrs) {
  const status = { textContent: '' };
  const btn = { _a: { ...attrs.aria }, dataset: attrs.data || {}, matches: s => s.split(',').some(x => attrs.m.includes(x.trim())), getAttribute(k) { return this._a[k]; }, setAttribute(k, v) { this._a[k] = String(v); }, closest: s => (s === 'button' ? btn : card) };
  const card = { dataset: { id }, querySelector: () => status };
  let h; const root = { contains: () => true, addEventListener: (_, f) => { h = f; } };
  return { root, btn, status, click: () => h({ target: btn }) };
}

test('toggles: Practiced and Difficult save, undo and report a failed save', async () => {
  const st = createPronState({ storage: mem() }), id = PHONEMES[3].id;
  let f = fakeRoot(id, { aria: { 'aria-pressed': 'false' }, m: ['[data-practiced]'] });
  bindBoard(f.root, { st }); await f.click();
  assert.equal(st.isPracticed(id), true); assert.equal(f.btn._a['aria-pressed'], 'true');
  await f.click(); assert.equal(st.isPracticed(id), false);
  f = fakeRoot(id, { aria: { 'aria-pressed': 'false' }, m: ['[data-difficult]'] });
  bindBoard(f.root, { st }); await f.click(); assert.equal(st.isDifficult(id), true);
  const dead = createPronState({ storage: { getItem() { throw 1; }, setItem() { throw 1; } } });
  f = fakeRoot(id, { aria: { 'aria-pressed': 'false' }, m: ['[data-difficult]'] });
  bindBoard(f.root, { st: dead }); await f.click();
  assert.equal(f.btn._a['aria-pressed'], 'false'); assert.match(f.status.textContent, /not kept/);
});

test('audio: sound button asks for a phoneme (honest notice), word button asks for a word', async () => {
  const calls = [], au = { play: async i => { calls.push(i); return { notice: i.kind === 'phoneme' ? 'No recorded audio for this sound yet.' : 'Computer-generated voice.' }; } };
  let f = fakeRoot('v-ə', { aria: {}, m: ['[data-snd]'] });
  bindBoard(f.root, { au }); await f.click();
  assert.deepEqual(calls[0], { id: 'v-ə', kind: 'phoneme' }); assert.match(f.status.textContent, /No recorded audio/);
  f = fakeRoot('v-ə', { aria: {}, m: ['[data-w]'], data: { w: 'about' } });
  bindBoard(f.root, { au }); await f.click();
  assert.equal(calls[1].kind, 'word'); assert.equal(calls[1].text, 'about'); assert.match(f.status.textContent, /Computer-generated/);
});

test('scope: no IndexedDB or direct localStorage in the page; sw cache bumped', () => {
  const code = src('js/pronunciation.js').split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
  assert.doesNotMatch(code, /indexedDB|db\.js|localStorage/);
  assert.match(src('sw.js'), /ielts-v\d+/);
});

test('filters: pills and search (symbol, word, label), Practiced/Difficult from saved state', () => {
  const st = createPronState({ storage: mem() }), n = k => filterSounds(k, st).length;
  assert.equal(n({}), 44); assert.equal(n({ cat: 'vowel' }), 12); assert.equal(n({ cat: 'diphthong' }), 8); assert.equal(n({ cat: 'consonant' }), 24);
  assert.equal(n({ cat: 'practiced' }), 0); assert.equal(n({ cat: 'difficult' }), 0);
  st.markPracticed('v-ɪ'); st.markPracticed('v-ɪ'); st.markPracticed('c-θ'); st.setDifficult('c-θ', true); st.setDifficult('v-iː', true);
  assert.deepEqual(filterSounds({ cat: 'practiced' }, st), ['v-ɪ', 'c-θ']); assert.deepEqual(filterSounds({ cat: 'difficult' }, st), ['v-iː', 'c-θ']);
  assert.deepEqual(filterSounds({ cat: 'difficult', q: ' /θ/ ' }, st), ['c-θ']);
  assert.ok(filterSounds({ q: 'ship' }, st).includes('v-ɪ')); assert.ok(filterSounds({ q: 'SHIP' }, st).includes('v-ɪ'));
  assert.ok(filterSounds({ q: PHONEMES[0].label }, st).includes(PHONEMES[0].id));
  assert.equal(n({ q: 'zzzqq' }), 0); assert.equal(n({ cat: 'vowel', q: 'θ' }), 0);
  assert.match(emptyMessage({ cat: 'all', q: 'zzz' }), /No sounds match/); assert.match(emptyMessage({ cat: 'practiced', q: '' }), /Practiced yet/);
});

test('overview: real persisted counts, no double counting, unknown/duplicate ids ignored', () => {
  const m = mem(), st = createPronState({ storage: m });
  const none = { total: () => ({ n: 0, c: 0, pct: null }) };
  assert.deepEqual(overviewCounts(st, none), { practiced: 0, difficult: 0, total: 44, pairAttempts: 0, pairCorrect: 0, pairPct: null }); assert.match(overviewHtml(st, none), /Nothing recorded yet/);
  st.markPracticed('v-ɪ'); st.markPracticed('v-ɪ'); st.markPracticed('c-p'); st.setDifficult('c-p', true); st.setDifficult('c-p', true);
  m.setItem('pron:difficult', JSON.stringify({ v: 1, ids: ['c-p', 'c-p', 'v-ɪ', 'gone'] })); // duplicate + stale id on disk
  assert.deepEqual(overviewCounts(st, none), { practiced: 2, difficult: 2, total: 44, pairAttempts: 0, pairCorrect: 0, pairPct: null });
  st.setDifficult('v-ɪ', false); assert.equal(overviewCounts(st, none).difficult, 1); assert.equal(overviewCounts(st, none).practiced, 2);
  assert.doesNotMatch(overviewHtml(st, none), /Shadowing|Practice attempts/);
});
