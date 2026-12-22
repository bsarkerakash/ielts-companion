// Speaking Tests, Step 1B-3: optional session audio recording. Node only (no browser, no Playwright). Run: node tests/speaking-record.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as K from '../js/speaking-record.js';
import * as R from '../js/speaking-run-core.js';
import * as C from '../js/speaking-core.js';
import { examScreen, practiceScreen, summaryHtml, practiceSummaryHtml, compareHtml } from '../js/speaking-run.js';
import cp1 from '../js/qbank/data/speaking-cp1.js';

const root = new URL('../', import.meta.url), rd = p => readFileSync(new URL(p, root), 'utf8');
const unit = n => cp1.units.find(u => u.id === `spk-cp1-s1.part${n}`);
const content = { title: 'T', units: [1, 2, 3].map(n => ({ number: n, title: unit(n).title, topic: unit(n).topic, items: cp1.items.filter(i => i.unitId === unit(n).id).sort((a, b) => a.order - b.order) })) };
const items = R.itemsOf(content), steps = R.buildSteps(content, 'full'), T0 = 1_800_000_000_000;

// A fake microphone and MediaRecorder, so the real recorder code can run in Node.
function fake({ fail, noData } = {}) {
  const st = { stopped: 0, urls: 0, revoked: 0, live: new Set() };
  const mediaDevices = { getUserMedia: async () => { if (fail) { const e = new Error('x'); e.name = fail; throw e } const t = { stop: () => { st.stopped++ } }; return { getTracks: () => [t] } } };
  class MR { constructor() { this.state = 'inactive'; this.mimeType = 'audio/webm' } start() { this.state = 'recording' } stop() { this.state = 'inactive'; if (!noData) this.ondataavailable?.({ data: new Blob(['abc']) }); queueMicrotask(() => this.onstop?.()) } }
  const URLx = { createObjectURL: () => { const u = `blob:test/${++st.urls}`; st.live.add(u); return u }, revokeObjectURL: u => { st.revoked++; st.live.delete(u) } };
  const timers = []; return { st, deps: { mediaDevices, MediaRecorder: MR, URL: URLx, setTimeout: (f, ms) => { timers.push([f, ms]); return timers.length }, clearTimeout() {} }, timers };
}
const tick = () => new Promise(r => setTimeout(r, 0));

test('recorder wrapper: start, stop, playback URL, re-record revokes the old take, delete, dispose releases everything', async () => {
  const f = fake(), rec = K.speakingRecorder(f.deps), key = K.recKey('exam', 'q1'), seen = [];
  rec.subscribe((k, n) => seen.push([k, n && n.code]));
  assert.equal(rec.supported(), true); assert.equal(rec.get(key).status, 'idle');
  assert.equal((await rec.start(key)).ok, true); assert.equal(rec.get(key).status, 'recording');
  rec.stop(); await tick(); assert.ok(f.st.stopped >= 1);                       // microphone released at once (stop is idempotent)
  const a = rec.get(key); assert.equal(a.status, 'ready'); assert.match(a.url, /^blob:test\/1$/);
  await rec.start(key); assert.equal(f.st.revoked, 1); rec.stop(); await tick(); assert.match(rec.get(key).url, /\/2$/);     // re-record: old URL revoked
  rec.discard(key); assert.equal(rec.get(key).status, 'idle'); assert.equal(f.st.live.size, 0);
  await rec.start(key); rec.stop(); await tick(); await rec.start('other'); rec.stop(); await tick(); assert.equal(f.st.live.size, 2);
  rec.dispose(); assert.equal(f.st.live.size, 0); assert.equal(rec.get(key).status, 'idle');
  assert.ok(f.timers.some(t => t[1] === K.MAX_SECONDS * 1000)); assert.equal(K.MAX_SECONDS, 150);
});
test('failures are graceful: denied, no microphone, busy, unsupported, nothing captured, time limit', async () => {
  for (const [name, code] of [['NotAllowedError', 'denied'], ['NotFoundError', 'no-mic'], ['NotReadableError', 'busy'], ['Weird', 'failed']]) {
    const f = fake({ fail: name }), rec = K.speakingRecorder(f.deps), seen = [];
    rec.subscribe((k, n) => n && seen.push(n.code)); const r = await rec.start('k');
    assert.equal(r.ok, false); assert.equal(r.code, code); assert.deepEqual(seen, [code]); assert.equal(rec.get('k').status, 'idle'); assert.ok(K.messageOf(code).length > 30);
  }
  const none = K.speakingRecorder({ mediaDevices: undefined, MediaRecorder: undefined }); assert.equal(none.supported(), false); assert.equal((await none.start('k')).code, 'unsupported');
  const noMr = K.speakingRecorder({ mediaDevices: { getUserMedia() {} }, MediaRecorder: undefined }); assert.equal(noMr.supported(), false);
  const f = fake({ noData: true }), rec = K.speakingRecorder(f.deps), codes = []; rec.subscribe((k, n) => n && codes.push(n.code)); await rec.start('k'); rec.stop(); await tick(); assert.deepEqual(codes, ['no-data']); assert.equal(rec.get('k').status, 'idle');
  const g = fake(), r2 = K.speakingRecorder(g.deps), c2 = []; r2.subscribe((k, n) => n && c2.push(n.code)); await r2.start('k'); g.timers.at(-1)[0](); await tick(); assert.deepEqual(c2, ['limit']); assert.equal(r2.get('k').status, 'ready');
  assert.match(K.MESSAGES.denied, /allow microphone access.*Android settings.*carry on without recording/is); assert.match(K.MESSAGES.background, /background/);
});
test('keys: one slot per question in Exam, per question and attempt in Practice', () => {
  assert.equal(K.recKey('exam', 'a.b'), 'exam:a.b'); assert.equal(K.recKey('practice', 'a.b', 2), 'practice:a.b@2');
  assert.deepEqual(K.parseKey('practice:spk-cp1-s1.p1.q01@3'), { mode: 'practice', id: 'spk-cp1-s1.p1.q01', attempt: 3 }); assert.deepEqual(K.parseKey('exam:x'), { mode: 'exam', id: 'x', attempt: 1 }); assert.equal(K.parseKey('nope'), null);
});
test('panel: off by default with the privacy notice; every state has the right controls; loss and limits are stated', () => {
  const P = o => K.recPanelHtml({ key: 'exam:q', supported: true, on: true, state: { status: 'idle' }, note: null, ...o });
  const off = P({ on: false }); assert.match(off, /Turn on recording/); assert.match(off, /optional/); assert.match(off, /not saved to this device, not uploaded and not in backups/); assert.match(off, /lost when you leave this page, reload, close the app/); assert.doesNotMatch(off, /data-rec="start"/);
  assert.match(P({}), /data-rec="start"[^>]*>Record/); assert.match(P({}), /2\.5 minutes.*background/s); assert.match(P({}), /lost when you leave/);
  assert.match(P({ state: { status: 'requesting' } }), /Waiting for microphone permission[\s\S]*Cancel/); assert.match(P({ state: { status: 'recording' } }), /Recording[\s\S]*data-rec="stop"[^>]*>Stop/);
  const ready = P({ state: { status: 'ready', url: 'blob:x/1' } }); assert.match(ready, /<audio controls[^>]*src="blob:x\/1"/); assert.match(ready, /Re-record/); assert.match(ready, /Delete recording/);
  assert.match(P({ note: { code: 'denied' } }), /role="alert">Microphone permission was denied/);
  const un = K.recPanelHtml({ key: 'k', supported: false, on: false, state: null, note: null }); assert.match(un, /not available here/); assert.doesNotMatch(un, /data-rec=/);
  const ro = P({ readOnly: true, state: { status: 'ready', url: 'blob:x/1' } }); assert.match(ro, /<audio/); assert.doesNotMatch(ro, /Re-record/); assert.match(ro, /data-ro="1"/);
  assert.equal(K.recPanelHtml({ key: 'k', supported: true, on: false, state: { status: 'idle' }, readOnly: true }), ''); assert.match(P({ readOnly: true }), /No recording for this question/);
  assert.match(K.recPanelHtml({ key: '"><img>', supported: true, on: true, state: { status: 'ready', url: '"><script>' } }), /&quot;&gt;&lt;script&gt;/);
  assert.match(K.leaveWarning(1), /1 recording in memory\. It will be lost/); assert.match(K.leaveWarning(3), /3 recordings.*They will be lost/); assert.equal(K.clipsHtml([]), '');
  assert.match(K.clipsHtml([{ label: 'Part 1 \u00B7 Question 1', url: 'blob:y' }]), /this visit only[\s\S]*lost when you leave[\s\S]*<audio/);
});
test('runner screens carry the recorder: Exam questions, Part 2 prep and speaking, review pages, Practice with per-attempt playback, summaries', () => {
  const rec = { recPanel: (k, ro) => `<i data-p="${k}" data-ro="${ro ? 1 : 0}"></i>`, recState: () => ({ status: 'idle' }), clips: [] };
  const base = o => ({ steps, run: R.emptyRun('full'), items, content, ses: { selfAssessment: null, answers: [] }, ans: () => ({ text: '', notes: '' }), now: T0, canSay: false, sum: R.examSummary(items, R.emptyRun('full'), []), ...rec, ...o });
  const at = k => base({ run: R.enterStep(R.emptyRun('full'), steps, steps.findIndex(s => s.k === k), T0) });
  assert.match(examScreen(at('q')), /data-p="exam:spk-cp1-s1\.p1\.q01" data-ro="0"/); assert.match(examScreen(at('prep')), /data-p="exam:spk-cp1-s1\.p2\.q01"/); assert.match(examScreen(at('speak')), /data-p="exam:spk-cp1-s1\.p2\.q01"/);
  assert.match(examScreen(base({ look: items[0].id })), /data-ro="1"/); assert.doesNotMatch(examScreen(at('intro')), /data-p=/);
  assert.match(examScreen(at('summary')), /^(?:(?!spr-clips)[\s\S])*$/); assert.match(summaryHtml(R.examSummary(items, R.emptyRun('full'), []), null, '', {}, [{ label: 'Q1', url: 'blob:1' }]), /spr-clips/);
  assert.match(practiceSummaryHtml(items, R.emptyRun(''), null, [{ label: 'Q1', url: 'blob:1' }]), /Your recordings/);
  const id = items[0].id, run = R.finishAttempt(R.timerStart(R.gotoItem(R.emptyRun(''), id, 1), T0), id, 1, T0 + 9000);
  const pv = { items, run, ses: { answers: [] }, ans: () => ({ text: 'a close-knit area', notes: '' }), now: T0, canSay: false, ...rec };
  assert.match(practiceScreen(pv), /data-p="practice:spk-cp1-s1\.p1\.q01@1"/); assert.doesNotMatch(practiceScreen(pv), /<audio/);
  const withAudio = practiceScreen({ ...pv, recState: k => k.endsWith('@1') ? { status: 'ready', url: 'blob:keep/1' } : { status: 'idle' } });
  assert.match(withAudio, /<th scope="row">Recording<\/th><td><audio controls[^>]*src="blob:keep\/1"/);
  const again = R.finishAttempt(R.retryAttempt(run, id, 1, 'first'), id, 1, T0); assert.match(practiceScreen({ ...pv, run: again }), /data-p="practice:spk-cp1-s1\.p1\.q01@2"/);
  assert.equal(compareHtml([], null), '');
});
test('audio never reaches storage: session data takes no audio field, and recorder state is not part of the saved run', () => {
  const storage = { m: new Map(), getItem(k) { return this.m.has(k) ? this.m.get(k) : null }, setItem(k, v) { this.m.set(k, String(v)) } };
  const s = C.createSpeakingStore({ storage, notify() {} }), id = s.startSession({ testId: 'a', mode: 'practice' }).session.id;
  s.saveAnswer(id, { itemId: 'q1', text: 'typed', notes: 'blob:https://x/1 note', audio: new Blob(['abc']), audioUrl: 'blob:https://x/2', recording: 'AAAA' });
  s.setRun(id, { run: { ...R.emptyRun(''), url: 'blob:z', recordings: { q1: 'blob:z' }, attempts: { q1: [{ t: 'data:audio/webm;base64,' + 'A'.repeat(300), s: 2 }] } } });
  const raw = storage.getItem(C.KEY); assert.doesNotMatch(raw, /blob:|data:audio|;base64|recording|audioUrl|"url"/); assert.equal([...storage.m.keys()].join(), C.KEY);
});
test('static: audio stays in memory (no storage, upload or file APIs), the shared recorder is reused, files cached, styles and docs in place', () => {
  const files = ['js/speaking-record.js', 'js/speaking-run.js', 'js/speaking-run-core.js'];
  for (const f of files) { const t = rd(f).replace(/\/\/.*$/gm, ''); for (const bad of ['localStorage', 'sessionStorage', 'indexedDB', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'FileReader', 'new Blob', 'getUserMedia', 'MediaRecorder', 'a.download', 'setItem(', 'DB.put', 'ielts_error_notebook_v1', 'ielts_personal_library_v1']) assert.ok(!t.includes(bad), f + ': ' + bad) }
  assert.match(rd('js/speaking-record.js'), /from '\.\/pron-recorder\.js'/); assert.match(rd('js/speaking-run.js'), /from '\.\/speaking-record\.js'/);
  assert.match(rd('js/speaking-run.js'), /rec\.dispose\(\)/); assert.match(rd('js/speaking-run.js'), /beforeunload/);
  const sw = rd('sw.js'); for (const f of ['js/speaking-record.js', 'js/pron-recorder.js']) { assert.ok(sw.includes(`'${f}'`), f); assert.ok(existsSync(new URL(f, root)), f) }
  const css = rd('css/styles.css'); assert.match(css, /Speaking Tests \u00B7 Step 1B-3/); for (const k of ['.spr-rec', '.spr-clips']) assert.ok(css.includes(k), k);
  assert.match(rd('ARCHITECTURE.md'), /Speaking Tests, Step 1B-3/);
  for (const f of ['js/db.js', 'js/analytics.js', 'js/analytics-core.js', 'js/notebook-core.js', 'js/personal-library-core.js']) assert.ok(!/speaking-record|MediaRecorder/.test(rd(f)), f);
});
