// Pronunciation Academy part 1B: audio helper (js/pron-audio.js). Pure Node tests, no browser.  Run: node tests/pron-audio.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from '../js/pron-audio.js';

const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const code = f => src(f).split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
const mk = (o = {}) => { const spoken = []; const a = P.createAudio({ canSpeak: true, native: false, speak: async (t, b, l) => { spoken.push([t, l]); }, stop() {}, ...o }); return { a, spoken }; };
const V = (...l) => l.map(x => ({ lang: x, name: 'Voice ' + x }));

test('accents: British en-GB and American en-US; 44 single-sound clips are bundled', () => {
  assert.deepEqual(Object.keys(P.ACCENTS), ['en-GB', 'en-US']);
  assert.equal(Object.keys(P.BUNDLED).length, 44);
  assert.equal(P.bundledPath('x', 'en-GB', { x: { 'en-US': 'a.mp3', any: 'b.mp3' } }), 'b.mp3');
  assert.equal(P.bundledPath('x', 'en-US', { x: { 'en-US': 'a.mp3' } }), 'a.mp3');
  assert.equal(P.bundledPath('nope', 'en-US', {}), null);
});

test('status: exact voice, accent fallback, no English voice, no speech API', () => {
  assert.equal(mk({ voices: () => V('en-GB') }).a.status('en-GB').code, 'ok');
  const fb = mk({ voices: () => V('en_US') }).a.status('en-GB');
  assert.equal(fb.code, 'accent-fallback'); assert.match(fb.message, /No British English voice/);
  assert.equal(mk({ voices: () => V('fr-FR') }).a.status('en-US').code, 'no-english-voice');
  assert.equal(mk({ voices: () => [] }).a.status('en-US').code, 'voices-pending');
  assert.equal(mk({ canSpeak: false }).a.status('en-GB').code, 'no-speech');
  assert.equal(mk({ native: true }).a.status('en-GB').code, 'native');
});

test('play: words and sentences use speech in the chosen accent and say it is synthetic', async () => {
  const { a, spoken } = mk({ voices: () => V('en-GB') });
  const r = await a.play({ kind: 'word', text: 'schedule', accent: 'en-GB' });
  assert.deepEqual([r.ok, r.source, r.synthetic], [true, 'speech', true]);
  assert.deepEqual(spoken, [['schedule', 'en-GB']]); assert.match(r.notice, /not an authoritative model/);
  const fb = await mk({ voices: () => V('en-US') }).a.play({ kind: 'sentence', text: 'Hello there.', accent: 'en-GB' });
  assert.equal(fb.ok, true); assert.match(fb.notice, /No British English voice/);
});

test('play: an isolated phoneme is never sent to speech', async () => {
  const { a, spoken } = mk({ voices: () => V('en-GB') });
  const r = await a.play({ id: 'ipa-theta', kind: 'phoneme', text: 'θ', accent: 'en-GB' });
  assert.deepEqual([r.ok, r.source, r.code], [false, null, 'phoneme-no-audio']); assert.equal(spoken.length, 0);
  assert.match(r.notice, /cannot say a lone IPA sound reliably/);
});

test('play: bundled audio is tried first; a missing or failing file falls back to speech (words) or a notice (phonemes)', async () => {
  const ok = class { constructor(p) { this.p = p; } play() { queueMicrotask(() => this.onended()); return Promise.resolve(); } pause() {} };
  const bad = class { constructor() {} play() { return Promise.reject(new Error('404')); } pause() {} };
  const t = { w1: { 'en-GB': 'audio/w1-gb.mp3' }, ph: { any: 'audio/ph.mp3' } };
  const g = await mk({ bundled: t, Audio: ok, voices: () => V('en-GB') }).a.play({ id: 'w1', kind: 'word', text: 'x', accent: 'en-GB' });
  assert.deepEqual([g.ok, g.source, g.synthetic], [true, 'bundled', false]);
  assert.equal((await mk({ bundled: t, Audio: ok }).a.play({ id: 'ph', kind: 'phoneme', accent: 'en-US' })).source, 'bundled');
  const m = mk({ bundled: t, Audio: bad, voices: () => V('en-GB') });
  assert.equal((await m.a.play({ id: 'w1', kind: 'word', text: 'x', accent: 'en-GB' })).source, 'speech');
  assert.equal((await m.a.play({ id: 'ph', kind: 'phoneme' })).code, 'clip-failed');
  assert.equal((await m.a.play({ id: 'none', kind: 'phoneme' })).code, 'phoneme-no-audio'); // no clip registered at all
});

test('play: a phoneme clip that cannot load says whether the file is missing (404) or unplayable', async () => {
  const bad = class { play() { return Promise.reject(new Error('x')); } pause() {} };
  const t = { ph: { any: 'audio/sounds/ph.mp3' } };
  const miss = await mk({ bundled: t, Audio: bad, fetch: async () => ({ ok: false, status: 404 }) }).a.play({ id: 'ph', kind: 'phoneme' });
  assert.equal(miss.ok, false); assert.match(miss.notice, /was not found.*audio folder/);
  const dead = await mk({ bundled: t, Audio: bad, fetch: async () => ({ ok: true, status: 200 }) }).a.play({ id: 'ph', kind: 'phoneme' });
  assert.match(dead.notice, /could not be played/);
});

test('play: no speech API, empty text and a throwing speaker give notices, never exceptions', async () => {
  assert.equal((await mk({ canSpeak: false }).a.play({ kind: 'word', text: 'x', accent: 'en-US' })).code, 'no-speech');
  assert.equal((await mk().a.play({ kind: 'word', text: '  ' })).code, 'bad-request');
  const r = await mk({ voices: () => V('en-US'), speak: async () => { throw new Error('x'); } }).a.play({ kind: 'word', text: 'x', accent: 'en-US' });
  assert.deepEqual([r.ok, r.code], [false, 'speech-failed']);
});

test('wiring: shared localStorage accent, no IndexedDB in the page or helper, cached, no audio fabricated', () => {
  assert.match(src('js/speech.js'), /localStorage\.getItem\('vocabAccent'\)/);
  for (const f of ['js/pronunciation.js', 'js/pron-audio.js']) { assert.ok(!/db\.js|indexedDB|DB\./.test(code(f)), f + ' must not use IndexedDB'); assert.ok(!/localStorage/.test(code(f)), f + ' uses speech.js for the accent'); }
  assert.match(src('sw.js'), /'js\/pron-audio\.js'/); assert.match(src('js/pronunciation.js'), /data-acc/);
});
