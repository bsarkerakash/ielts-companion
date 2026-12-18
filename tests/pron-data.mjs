// Pronunciation Academy part 2A-1a-i: phoneme data (js/pron-data.js) and Practiced/Difficult state (js/pron-state.js). Node only.  Run: node tests/pron-data.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/pron-data.js';
import { createPronState, KEY_PRACTICED, KEY_DIFFICULT } from '../js/pron-state.js';

const mem = (init = {}) => { const m = { ...init }; return { m, getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };

test('data: 12 monophthongs + 8 diphthongs + 24 consonants, unique ids, every field present', () => {
  assert.equal(D.PHONEMES.length, 44);
  assert.equal(new Set(D.PHONEMES.map(p => p.id)).size, 44);
  assert.deepEqual(D.listPhonemes({ group: 'plosive' }).map(p => p.ipa), ['p', 'b', 't', 'd', 'k', 'g']);
  assert.deepEqual(D.listPhonemes({ group: 'fricative' }).map(p => p.ipa), ['f', 'v', 'θ', 'ð', 's', 'z', 'ʃ', 'ʒ', 'h']);
  assert.deepEqual(D.listPhonemes({ group: 'affricate' }).map(p => p.ipa), ['tʃ', 'dʒ']);
  assert.deepEqual(D.listPhonemes({ group: 'nasal' }).map(p => p.ipa), ['m', 'n', 'ŋ']);
  assert.deepEqual(D.listPhonemes({ group: 'approximant' }).map(p => p.ipa), ['l', 'r', 'j', 'w']);
  assert.equal(D.listPhonemes({ type: 'consonant' }).length, 24);
  for (const p of D.listPhonemes({ type: 'consonant' })) assert.equal(p.voicing, (['p', 't', 'k', 'f', 'θ', 's', 'ʃ', 'h', 'tʃ'].includes(p.ipa) ? 'Voiceless' : 'Voiced'), p.id);
  assert.deepEqual(D.listPhonemes({ group: 'diphthong' }).map(p => p.ipa), ['eɪ', 'aɪ', 'ɔɪ', 'əʊ', 'aʊ', 'ɪə', 'eə', 'ʊə']);
  assert.deepEqual(D.listPhonemes({ group: 'monophthong' }).map(p => p.ipa), ['iː', 'ɪ', 'e', 'æ', 'ɑː', 'ɒ', 'ɔː', 'ʊ', 'uː', 'ʌ', 'ɜː', 'ə']);
  for (const p of D.PHONEMES) {
    assert.ok(['vowel', 'consonant'].includes(p.type)); assert.ok(['monophthong', 'diphthong', 'plosive', 'fricative', 'affricate', 'nasal', 'approximant'].includes(p.group)); assert.ok(['Voiced', 'Voiceless'].includes(p.voicing));
    if (p.type === 'vowel') assert.equal(p.voicing, 'Voiced');
    assert.equal(p.words.length, 3);
    for (const f of ['label', 'ame', 'artic', 'air', 'bn']) assert.ok(String(p[f]).trim().length >= 5, p.id + ' ' + f);
    assert.match(p.bn, /[\u0980-\u09FF]/, p.id + ' bn is Bengali');
  }
  assert.equal(D.getPhoneme('v-ə').label, 'schwa'); assert.equal(D.getPhoneme('nope'), null);
  assert.equal(D.listPhonemes({ group: 'trill' }).length, 0);
});

test('practiced: mark counts, clear, unknown id refused, survives reload', () => {
  const s = mem(), a = createPronState({ storage: s, now: () => 5 });
  assert.equal(a.isPracticed('v-iː'), false);
  assert.deepEqual(a.markPracticed('v-iː'), { ok: true, practiced: true, n: 1 });
  assert.equal(a.markPracticed('v-iː').n, 2);
  assert.equal(a.markPracticed('zzz').code, 'unknown-id');
  assert.equal(createPronState({ storage: s }).getPracticed()['v-iː'].last, 5);
  assert.equal(a.practicedCount(), 1);
  assert.equal(a.clearPracticed('v-iː').practiced, false); assert.equal(a.isPracticed('v-iː'), false);
});

test('difficult: toggle, set, list, no duplicates, unknown id refused', () => {
  const s = mem(), a = createPronState({ storage: s });
  assert.equal(a.toggleDifficult('v-æ').difficult, true); assert.equal(a.isDifficult('v-æ'), true);
  a.setDifficult('v-æ', true); a.setDifficult('v-ə', true);
  assert.deepEqual(a.listDifficult(), ['v-æ', 'v-ə']);
  assert.equal(a.toggleDifficult('v-æ').difficult, false); assert.deepEqual(a.listDifficult(), ['v-ə']);
  assert.equal(a.setDifficult('nope', true).ok, false);
});

test('damaged or unavailable storage: reads empty, writes report failure, nothing throws', () => {
  const bad = mem({ [KEY_PRACTICED]: '{oops', [KEY_DIFFICULT]: '{"ids":"x"}' }), a = createPronState({ storage: bad });
  assert.deepEqual(a.getPracticed(), {}); assert.deepEqual(a.listDifficult(), []);
  assert.equal(a.markPracticed('v-ɪ').ok, true);
  const dead = createPronState({ storage: { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } } });
  assert.equal(dead.markPracticed('v-ɪ').code, 'storage'); assert.equal(dead.isDifficult('v-ɪ'), false);
  assert.equal(createPronState({ storage: null }).setDifficult('v-ɪ', true).ok, false);
});

test('storage convention: only two localStorage keys, no IndexedDB use', async () => {
  const { readFileSync } = await import('node:fs');
  const src = f => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8').split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
  assert.deepEqual([KEY_PRACTICED, KEY_DIFFICULT], ['pron:practiced', 'pron:difficult']);
  assert.doesNotMatch(src('pron-state.js') + src('pron-data.js'), /indexedDB|from '\.\/db\.js'|document\./);
});
