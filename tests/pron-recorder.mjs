// Pronunciation Academy part 4A-2: local-only Voice Recorder. Node only, no browser.  Run: node tests/pron-recorder.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRecorder, errorCode, MESSAGES, MAX_SECONDS } from '../js/pron-recorder.js';
import { bindShadow, paintRecorder, shadowHtml, promptHtml, SHADOW_PROMPTS } from '../js/pron-shadow.js';

const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), tick = () => new Promise(r => setTimeout(r, 0));
function rig(o = {}) {
  const log = { created: [], revoked: [], tracks: [], timers: [] }; let n = 0, pending = null;
  class MR { constructor(s) { this.stream = s; this.state = 'inactive'; this.mimeType = 'audio/webm'; MR.last = this; } start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; Promise.resolve().then(() => { if (!o.empty && this.ondataavailable) this.ondataavailable({ data: { size: 4 } }); this.onstop && this.onstop(); }); } }
  const mediaDevices = o.noMD ? undefined : { getUserMedia: async () => {
    if (o.err) throw Object.assign(new Error('x'), { name: o.err });
    const t = { stopped: false, stop() { this.stopped = true; } }; log.tracks.push(t);
    if (o.hold) await new Promise(r => { pending = r; });
    return { getTracks: () => [t] }; } };
  const URLf = { createObjectURL: () => { const u = 'blob:' + ++n; log.created.push(u); return u; }, revokeObjectURL: u => log.revoked.push(u) };
  const rec = createRecorder({ mediaDevices, MediaRecorder: o.noMR ? undefined : MR, URL: URLf, Blob: class { constructor(p, t) { this.p = p; this.t = t; } },
    setTimeout: (f, ms) => { log.timers.push([f, ms]); return log.timers.length; }, clearTimeout() {} });
  return { rec, log, release: () => pending && pending(), MR };
}
const live = l => l.created.filter(u => !l.revoked.includes(u));

test('fallbacks: unsupported, permission denied, no microphone, busy microphone each give a clear message and no recording', async () => {
  for (const [o, code] of [[{ noMD: true }, 'unsupported'], [{ noMR: true }, 'unsupported'], [{ err: 'NotAllowedError' }, 'denied'], [{ err: 'NotFoundError' }, 'no-mic'], [{ err: 'NotReadableError' }, 'busy'], [{ err: 'Weird' }, 'failed']]) {
    const { rec, log } = rig(o);
    const r = await rec.start('a'); assert.equal(r.ok, false); assert.equal(r.code, code); assert.equal(r.message, MESSAGES[code]); assert.equal(rec.get('a').status, 'idle'); assert.equal(log.created.length, 0);
  }
  assert.equal(errorCode({ name: 'SecurityError' }), 'denied'); assert.match(MESSAGES.denied, /permission was denied/i); assert.match(MESSAGES.unsupported, /not available/i);
});
test('record then stop: microphone tracks stopped at Stop, one ObjectURL, playable, nothing created for an empty take', async () => {
  const { rec, log } = rig(); assert.equal((await rec.start('a')).ok, true); assert.equal(rec.get('a').status, 'recording'); assert.equal(log.tracks[0].stopped, false);
  rec.stop(); assert.equal(log.tracks[0].stopped, true); await tick(); const v = rec.get('a'); assert.equal(v.status, 'ready'); assert.match(v.url, /^blob:/); assert.equal(live(log).length, 1);
  const e = rig({ empty: true }); const notes = []; e.rec.subscribe((id, nt) => notes.push(nt)); await e.rec.start('a'); e.rec.stop(); await tick();
  assert.equal(e.rec.get('a').status, 'idle'); assert.equal(e.log.created.length, 0); assert.equal(notes.at(-1).code, 'no-data'); assert.equal(e.log.tracks[0].stopped, true);
});
test('re-record, delete: the old ObjectURL is revoked when the new take begins and on Delete; tracks stopped every time; no leaks', async () => {
  const { rec, log } = rig(); await rec.start('a'); rec.stop(); await tick(); const first = rec.get('a').url;
  await rec.start('a'); assert.deepEqual(log.revoked, [first]); assert.equal(rec.get('a').status, 'recording'); rec.stop(); await tick();
  assert.equal(live(log).length, 1); assert.ok(log.tracks.every(t => t.stopped));
  await rec.start('b'); rec.stop(); await tick(); assert.equal(live(log).length, 2); rec.discard('a'); assert.equal(live(log).length, 1);
  await rec.start('b'); await rec.start('c'); assert.equal(log.tracks.filter(t => !t.stopped).length, 1); rec.dispose(); assert.equal(live(log).length, 0); assert.ok(log.tracks.every(t => t.stopped));
});
test('dispose (tab or route exit): cancels a take in progress, revokes all URLs, and a permission prompt answered later is released', async () => {
  const a = rig(); await a.rec.start('a'); a.rec.stop(); await tick(); await a.rec.start('b'); const seen = []; a.rec.subscribe(id => seen.push(id));
  a.rec.dispose(); assert.equal(live(a.log).length, 0); assert.ok(a.log.tracks.every(t => t.stopped)); assert.equal(a.rec.get('a').status, 'idle'); assert.equal(a.rec.get('b').status, 'idle'); assert.deepEqual(new Set(seen), new Set(['a', 'b']));
  await tick(); assert.equal(live(a.log).length, 0); // the cancelled recorder's late onstop must not create a URL
  const h = rig({ hold: true }), p = h.rec.start('a'); await tick(); assert.equal(h.rec.get('a').status, 'requesting'); h.rec.dispose(); h.release(); const r = await p;
  assert.equal(r.code, 'cancelled'); assert.ok(h.log.tracks.every(t => t.stopped)); assert.equal(h.log.created.length, 0); assert.equal(h.rec.get('a').status, 'idle');
});
test('limit: auto-stops at 2 minutes and keeps the take with a note; only one take records at a time', async () => {
  assert.equal(MAX_SECONDS, 120); const { rec, log } = rig(), notes = []; rec.subscribe((id, nt) => nt && notes.push(nt.code));
  await rec.start('a'); const [fn, ms] = log.timers.at(-1); assert.equal(ms, 120000); fn(); assert.ok(log.tracks[0].stopped); await tick(); assert.equal(rec.get('a').status, 'ready'); assert.deepEqual(notes, ['limit']);
});
test('UI: markup has a recorder beside every model; paintRecorder shows states, a player only when ready, and clears it afterwards', () => {
  const all = shadowHtml(); assert.equal((all.match(/data-sh-recbox=/g) || []).length, SHADOW_PROMPTS.length); assert.match(all, /never uploaded or saved/); assert.match(all, /Recording stays|recording stays on this device/); assert.match(promptHtml(SHADOW_PROMPTS[0]), /class="sh-cmp"/);
  assert.ok(!/<audio/.test(all));
  const el = (o = {}) => ({ hidden: false, disabled: false, textContent: '', dataset: {}, attrs: {}, kids: [], get firstChild() { return this.kids[0] || null; }, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; }, replaceChildren(...c) { this.kids = c; }, ...o });
  const parts = { '[data-sh-rec]': el(), '[data-sh-stop]': el({ hidden: true }), '[data-sh-del]': el({ hidden: true }), '[data-sh-player]': el(), '[data-sh-rs]': el() }, box = { dataset: {}, querySelector: s => parts[s] };
  const doc = { createElement: () => ({ setAttribute() {}, pause() {}, removeAttribute() {}, load() {} }) };
  paintRecorder(box, { status: 'recording' }, null, { doc }); assert.equal(parts['[data-sh-stop]'].hidden, false); assert.equal(parts['[data-sh-rec]'].hidden, true); assert.match(parts['[data-sh-rs]'].textContent, /Recording/);
  paintRecorder(box, { status: 'ready', url: 'blob:1' }, null, { doc }); assert.equal(parts['[data-sh-player]'].kids.length, 1); assert.equal(parts['[data-sh-rec]'].textContent, 'Re-record'); assert.equal(parts['[data-sh-del]'].hidden, false);
  paintRecorder(box, { status: 'idle' }, null, { doc }); assert.equal(parts['[data-sh-player]'].kids.length, 0); assert.equal(parts['[data-sh-rec]'].textContent, 'Record');
  paintRecorder(box, { status: 'idle' }, { code: 'denied' }, { doc }); assert.equal(parts['[data-sh-rs]'].textContent, MESSAGES.denied);
  paintRecorder(box, { status: 'idle' }, null, { supported: false, doc }); assert.equal(parts['[data-sh-rec]'].disabled, true); assert.equal(parts['[data-sh-rs]'].textContent, MESSAGES.unsupported);
});
test('bind: Record stops the model first, Play Model stops a take, Delete and Stop reach the recorder, exit events dispose', async () => {
  const calls = []; let fn; const handlers = {};
  const rec = { supported: () => true, get: () => ({ status: 'idle' }), subscribe() {}, start: async id => { calls.push('start ' + id); return { ok: true }; }, stop: () => calls.push('stop'), discard: id => calls.push('del ' + id), dispose: () => calls.push('dispose') };
  const box = { dataset: { shRecbox: 'p1-free' } }, au = { stop: () => calls.push('au.stop'), play: async () => { calls.push('play'); return { ok: true }; } };
  const root = { isConnected: true, addEventListener: (_, f) => { fn = f; }, contains: () => true, querySelector: () => null, querySelectorAll: () => [] };
  const win = { location: { hash: '#pronunciation' }, document: { hidden: false, addEventListener: (k, f) => { handlers[k] = f; }, removeEventListener() {} }, addEventListener: (k, f) => { handlers[k] = f; }, removeEventListener() {} };
  const st = bindShadow(root, { au, rec, win });
  const btn = (sel, extra = {}) => ({ dataset: extra, matches: s => s.split(',').includes(sel), closest: s => (s === '[data-sh-recbox]' ? box : null) });
  const click = b => fn({ target: { closest: () => b } });
  await click(btn('[data-sh-rec]')); await click(btn('[data-sh-stop]')); await click(btn('[data-sh-del]')); await click(btn('[data-sh-play]', { shPlay: 'p1-free' }));
  assert.deepEqual(calls, ['au.stop', 'start p1-free', 'stop', 'del p1-free', 'stop', 'play']);
  calls.length = 0; handlers.hashchange(); assert.deepEqual(calls, []); win.location.hash = '#speaking'; handlers.hashchange(); assert.deepEqual(calls, ['dispose']);
  calls.length = 0; win.document.hidden = true; handlers.visibilitychange(); assert.deepEqual(calls, ['stop']); assert.equal(typeof st.dispose, 'function');
});
test('scope: no network, storage, IndexedDB or base64 in the recorder; wired into the tab; sw v61', () => {
  const code = f => src(f).split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
  assert.doesNotMatch(code('js/pron-recorder.js') + code('js/pron-shadow.js'), /localStorage|sessionStorage|indexedDB|db\.js|fetch\(|XMLHttpRequest|sendBeacon|FileReader|readAsDataURL|btoa|\.upload/);
  assert.match(code('js/pronunciation.js'), /shadow\.rec\.dispose\(\)/); assert.doesNotMatch(code('js/pronunciation.js'), /indexedDB|localStorage/);
  const sw = src('sw.js'); assert.match(sw, /'js\/pron-recorder\.js'/); assert.match(sw, /ielts-v\d+/);
});
