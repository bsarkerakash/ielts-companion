// Pronunciation Academy part 4A-1: Shadowing Studio prompts. Node only, no browser.  Run: node tests/pron-shadow.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SHADOW_PROMPTS, SPEEDS, DEFAULT_SPEED } from '../js/pron-shadow-data.js';
import { parseSentence, plainText } from '../js/pron-stress-data.js';
import { shadowHtml, promptHtml, cueLineHtml, modelText, bindShadow } from '../js/pron-shadow.js';
import * as P from '../js/pron-audio.js';
import { createRecorder } from '../js/pron-recorder.js';

const bn = /[\u0980-\u09FF]/, src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('data: Parts 1-3 covered, unique ids, one nucleus per sentence = last stressed word, Bengali cue', () => {
  assert.deepEqual([...new Set(SHADOW_PROMPTS.map(p => p.part))], [1, 2, 3]);
  assert.equal(new Set(SHADOW_PROMPTS.map(p => p.id)).size, SHADOW_PROMPTS.length);
  assert.deepEqual(SPEEDS, [0.75, 1]); assert.equal(DEFAULT_SPEED, 1);
  for (const p of SHADOW_PROMPTS) { assert.match(p.q, /\?$|\.$/); assert.match(p.bn, bn); assert.ok(p.model.length >= 2);
    for (const s of p.model) { const t = parseSentence(s); assert.equal(t.filter(x => x.nuc).length, 1); assert.equal(t.findLast(x => x.st).nuc, true); assert.ok(!/[*^]/.test(plainText(s))); } }
});
test('cues: stressed word in capitals with big dot, nucleus arrow, accessible label, Play Model per prompt', () => {
  const h = cueLineHtml('I *like to *read ^novels.');
  assert.match(h, /<b>LIKE<\/b>/); assert.match(h, /<b>to<\/b>/); assert.match(h, /<b>NOVELS\.<\/b>/); assert.equal((h.match(/sh-w st/g) || []).length, 3); assert.equal((h.match(/↘/g) || []).length, 1);
  const p = promptHtml(SHADOW_PROMPTS[0]); assert.match(p, /role="img" aria-label="[^"]*Stressed words in capitals/); assert.match(p, /data-sh-play="p1-free"/); assert.match(p, />Play Model</); assert.match(p, /lang="bn"/);
  const all = shadowHtml(); assert.equal((all.match(/data-sh-play=/g) || []).length, SHADOW_PROMPTS.length);
  assert.match(all, /data-sh-spd="0.75"[^>]*aria-pressed="false"/); assert.match(all, /data-sh-spd="1"[^>]*aria-pressed="true"/);
  assert.match(all, /not available yet/); assert.match(all, /Nothing here is scored or saved/);
  for (const bad of ['MediaRecorder', '<audio', 'data-sw=', 'data-ss=']) assert.ok(!all.includes(bad), bad);
});
test('bind: Play Model sends the full model at the chosen speed; speed toggle updates aria-pressed; failure notice shown', async () => {
  const calls = [], fb = { textContent: '' }; let fn, stops = 0;
  const sp = [0.75, 1].map(r => { const o = { dataset: { shSpd: String(r) }, a: '', setAttribute: (_, v) => { o.a = String(v); } }; return o; });
  const root = { addEventListener: (_, f) => { fn = f; }, contains: () => true, querySelector: s => (s === '[data-shfb]' ? fb : null), querySelectorAll: s => (s === '[data-sh-spd]' ? sp : []) };
  const spd = r => ({ dataset: { shSpd: String(r) }, matches: s => s === '[data-sh-spd]' }), play = id => ({ dataset: { shPlay: id }, matches: s => s === '[data-sh-play]' });
  const click = b => fn({ target: { closest: () => b } });
  let ok = true; const au = { stop() { stops++; }, play: async r => { calls.push(r); return ok ? { ok: true } : { ok: false, notice: 'No voice.' }; } };
  const st = bindShadow(root, { au, rec: createRecorder({ mediaDevices: null, MediaRecorder: null }), win: {} });
  await click(play('p1-free')); await click(spd(0.75)); await click(play('p2-park'));
  assert.deepEqual(calls.map(c => [c.id, c.kind, c.rate]), [['sh-p1-free', 'sentence', 1], ['sh-p2-park', 'sentence', 0.75]]);
  assert.equal(calls[0].text, 'In my free time, I like to read novels. I also enjoy cooking with my family.'); assert.equal(calls[0].text, modelText(SHADOW_PROMPTS[0]));
  assert.equal(st.speed, 0.75); assert.deepEqual(sp.map(x => x.a), ['true', 'false']); assert.equal(stops, 1);
  await click(spd(1)); assert.deepEqual(sp.map(x => x.a), ['false', 'true']);
  ok = false; await click(play('p3-lang')); assert.equal(fb.textContent, 'No voice.'); ok = true; await click(play('p3-tech')); assert.equal(fb.textContent, '');
});
test('audio helper: rate reaches speech and bundled clips; callers without rate are unchanged; unavailable speech is honest', async () => {
  const spoken = [], mk = (o = {}) => P.createAudio({ canSpeak: true, native: false, voices: () => [{ lang: 'en-US', name: 'V' }], speak: async (...a) => { spoken.push(a); }, stop() {}, ...o });
  await mk().play({ id: 'x', kind: 'sentence', text: 'Hello there.', rate: 0.75 }); await mk().play({ id: 'x', kind: 'word', text: 'hello' });
  assert.equal(spoken[0][3], 0.75); assert.equal(spoken[1][3], undefined);
  let pbr; class A { constructor() { this.onended = null; } play() { setTimeout(() => this.onended(), 0); return Promise.resolve(); } pause() {} set playbackRate(v) { pbr = v; } }
  const r = await mk({ Audio: A, bundled: { s1: { any: 'a.mp3' } } }).play({ id: 's1', kind: 'sentence', text: 'Hi.', rate: 0.75 }); assert.equal(r.source, 'bundled'); assert.equal(pbr, 0.75);
  const n = await mk({ canSpeak: false }).play({ id: 'y', kind: 'sentence', text: 'Hi.', rate: 1 }); assert.equal(n.ok, false); assert.equal(n.code, 'no-speech'); assert.match(n.notice, /not available/);
});
test('speech.js: rate is optional with the old .9 default; scope: no IndexedDB or storage in the new files', () => {
  const sp = src('js/speech.js'); assert.match(sp, /speak\(text,btn,lang=getAccent\(\),rate=\.9\)/); assert.ok(!/rate:\.9/.test(sp));
  const code = f => src(f).split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
  for (const f of ['js/pron-shadow.js', 'js/pron-shadow-data.js']) assert.doesNotMatch(code(f), /localStorage|sessionStorage|indexedDB|MediaRecorder|getUserMedia|db\.js/);
  const sw = src('sw.js'); assert.match(sw, /'js\/pron-shadow-data\.js'/); assert.match(sw, /'js\/pron-shadow\.js'/); assert.match(sw, /ielts-v\d+/);
  assert.match(code('js/pronunciation.js'), /bindShadow\(/);
});
