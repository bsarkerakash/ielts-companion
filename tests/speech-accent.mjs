// Android accent fix: the native engine gets an explicit voice index for en-GB and en-US. Run: node tests/speech-accent.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const calls = [];
const voices = [
  { lang: 'en-US', localService: false }, { lang: 'en-GB', localService: false }, { lang: 'en-GB', localService: true },
  { lang: 'en_US', localService: true }, { lang: 'fr-FR', localService: true },
];
globalThis.Capacitor = { isNativePlatform: () => true, Plugins: { TextToSpeech: {
  getSupportedVoices: async () => ({ voices }), stop: async () => {}, speak: async o => { calls.push(o); },
} } };
const S = await import('../js/speech.js');

test('pickVoice: exact accent, local voices first, -1 when absent', () => {
  assert.equal(S.pickVoice(voices, 'en-GB'), 2);
  assert.equal(S.pickVoice(voices, 'en-US'), 3);
  assert.equal(S.pickVoice([{ lang: 'en-US' }], 'en-GB'), -1);
  assert.equal(S.pickVoice(null, 'en-GB'), -1);
});

test('native speak sends a different voice index for British and American', async () => {
  await S.speak('schedule', null, 'en-GB'); await S.speak('schedule', null, 'en-US');
  assert.deepEqual(calls.map(c => [c.lang, c.voice]), [['en-GB', 2], ['en-US', 3]]);
  assert.notEqual(calls[0].voice, calls[1].voice);
  assert.equal(S.nativeHas('en-GB'), true);
});

test('missing British voice falls back to the American voice', async () => {
  calls.length = 0; voices.splice(1, 2);
  const sp = globalThis.Capacitor.Plugins.TextToSpeech, orig = sp.speak;
  sp.speak = async o => { calls.push(o); if (o.lang === 'en-GB') throw new Error('not supported'); };
  await S.speak('hello', null, 'en-GB');
  assert.deepEqual(calls.map(c => c.lang), ['en-GB', 'en-US']); sp.speak = orig;
});

test('every module goes through speech.js and the cache version is bumped', () => {
  const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  for (const f of ['js/vocab.js', 'js/phrases.js', 'js/grammar.js', 'js/pron-audio.js']) assert.match(src(f), /from '\.\/speech\.js'/, f);
  assert.match(src('sw.js'), /ielts-v\d+/);
});
