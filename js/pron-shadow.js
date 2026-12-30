// Pronunciation Academy part 4A-1: Shadowing Studio, IELTS Speaking-style prompts with a model to listen to.
// Part 4A-2 adds a local-only Voice Recorder beside each model (js/pron-recorder.js): memory only, never uploaded or saved. Nothing is scored; no localStorage, IndexedDB, backup or Study Planner change.
// The speed (0.75x / 1x) lives in memory only. Audio goes through the shared helper (js/pron-audio.js): au.play({id, kind:'sentence', text, rate, btn}).
import { SHADOW_PROMPTS, PART_LABEL, SPEEDS, DEFAULT_SPEED, SHADOW_BN, speedLabel } from './pron-shadow-data.js';
import { parseSentence, plainText } from './pron-stress-data.js';
import { createRecorder, MESSAGES } from './pron-recorder.js';
export { SHADOW_PROMPTS, SPEEDS, DEFAULT_SPEED };
const SPK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg>';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const REC_BN = 'রেকর্ড করে নিজের কণ্ঠ শুনুন ও মডেলের সঙ্গে মিলিয়ে দেখুন। রেকর্ডিং আপলোড বা সেভ হয় না; ট্যাব ছাড়লে মুছে যায়।';
export const modelText = p => p.model.map(plainText).join(' ');
// Stress cues for one sentence: stressed words in CAPITALS with a big dot, other words with a small dot, ↘ on the last important word.
export function cueLineHtml(src) {
  const toks = parseSentence(src);
  return toks.map(t => `<span class="sh-w${t.st ? ' st' : ''}${t.nuc ? ' nuc' : ''}"><i aria-hidden="true"></i><b>${esc(t.st ? t.w.toUpperCase() : t.w)}</b>${t.nuc ? '<em aria-hidden="true">↘</em>' : ''}</span>`).join('');
}
export const cueLabel = src => {
  const toks = parseSentence(src), nuc = toks.find(t => t.nuc);
  return `${toks.map(t => (t.st ? t.w.toUpperCase() : t.w)).join(' ')}. Stressed words in capitals; pitch falls on ${nuc ? nuc.w.replace(/[.?!,]+$/, '') : 'the last word'}.`;
};
export const recorderHtml = id => `<div class="sh-rec" data-sh-recbox="${esc(id)}" data-state="idle"><h5 class="sh-rh">Your recording</h5>
      <div class="sh-ra"><button type="button" class="btn sec sh-rb" data-sh-rec aria-label="Record your answer">Record</button><button type="button" class="btn sh-rb sh-stop" data-sh-stop hidden>Stop</button><button type="button" class="btn sec sh-rb" data-sh-del hidden>Delete</button></div>
      <div class="sh-rpl" data-sh-player></div><p class="sh-rs" data-sh-rs role="status" aria-live="polite"></p></div>`;
export function promptHtml(p) {
  return `<li class="sh-p" data-sh-item="${esc(p.id)}"><div class="sh-top"><span class="tag">${PART_LABEL[p.part]}</span><h4 class="sh-q">${esc(p.q)}</h4></div>
    <div class="sh-cmp"><div class="sh-col"><div class="sh-m" role="group" aria-label="Model answer with stress cues">${p.model.map((s, i) => `<div class="sh-lr"><p class="sh-ln" role="img" aria-label="${esc(cueLabel(s))}">${cueLineHtml(s)}</p><button type="button" class="spk sm sh-spk" data-sh-line="${esc(p.id)}|${i}" aria-label="Hear this sentence" title="Hear this sentence">${SPK}</button></div>`).join('')}</div>
    <p class="bn sh-bn" lang="bn">${esc(p.bn)}</p>
    <button type="button" class="btn sec sh-pb" data-sh-play="${esc(p.id)}" aria-label="Play model answer: ${esc(p.q)}">${SPK}Play Model</button></div>
    ${recorderHtml(p.id)}</div></li>`;
}

// Paints one recorder box from the recorder's view {status,url} and an optional note {code}. Pure DOM updates; no audio is created unless a take is ready.
export function paintRecorder(box, view, note, { supported = true, doc = globalThis.document } = {}) {
  if (!box) return;
  const q = s => box.querySelector(s), rb = q('[data-sh-rec]'), sb = q('[data-sh-stop]'), db = q('[data-sh-del]'), pl = q('[data-sh-player]'), st = q('[data-sh-rs]');
  const s = view.status; box.dataset.state = s;
  rb.hidden = s === 'recording'; rb.disabled = !supported || s === 'requesting' || s === 'stopping'; rb.textContent = s === 'ready' ? 'Re-record' : 'Record';
  sb.hidden = s !== 'recording'; db.hidden = s !== 'ready';
  const have = pl.getAttribute ? pl.getAttribute('data-url') : pl.dataset.url;
  if (s === 'ready' && view.url) {
    if (have !== view.url) { const a = doc.createElement('audio'); a.controls = true; a.preload = 'metadata'; a.setAttribute('aria-label', 'Your recording'); a.src = view.url; pl.replaceChildren(a); pl.setAttribute('data-url', view.url); }
  } else if (have || pl.firstChild) { const a = pl.firstChild; if (a) { try { a.pause?.(); a.removeAttribute?.('src'); a.load?.(); } catch { /* ignore */ } } pl.replaceChildren(); pl.setAttribute('data-url', ''); }
  st.textContent = note && MESSAGES[note.code] ? MESSAGES[note.code]
    : !supported ? MESSAGES.unsupported
    : s === 'requesting' ? 'Waiting for microphone permission…' : s === 'recording' ? 'Recording… press Stop when you finish.' : s === 'stopping' ? 'Finishing…'
    : s === 'ready' ? 'Play your recording, then play the model and compare the rhythm and stress.' : 'Press Record, then say the model answer aloud.';
}
export const speedHtml = (cur = DEFAULT_SPEED) => `<div class="sh-sp" role="group" aria-label="Model speed"><span class="sh-sl">Speed</span>${SPEEDS.map(r => `<button type="button" data-sh-spd="${r}" aria-pressed="${r === cur}">${speedLabel(r)}</button>`).join('')}</div>`;

export const shadowHtml = () => `<div class="sh pp"><h2>Shadowing Studio</h2>
  <details class="sh-how"><summary>How shadowing works</summary>
    <div class="sh-hc"><h3>Shadowing</h3>
    <p>Shadowing means speaking right after a model, copying its rhythm, stress and intonation. Press <strong>Play Model</strong> (or the speaker beside a single sentence), listen, then say the answer aloud in the same way. Use <strong>0.75x</strong> while you learn the rhythm and <strong>1x</strong> when you are ready.</p>
    <p class="bn" lang="bn">${esc(SHADOW_BN)}</p></div>
    <div class="sh-hc"><h3>Voice Recorder</h3>
    <p class="sh-priv">Press <strong>Record</strong> next to a model, say the answer, press <strong>Stop</strong>, then play your recording and the model to compare. Your recording stays on this device, in memory only. It is never uploaded or saved, and it is deleted when you leave this tab.</p>
    <p class="bn" lang="bn">${esc(REC_BN)}</p></div></details>
  ${speedHtml()}
  <p class="sh-key"><strong>CAPITALS</strong> with a big dot = stressed word. Small dot = keep it light. <span aria-hidden="true">↘</span> = the pitch falls on the last important word.</p>
  <ul class="sh-l">${SHADOW_PROMPTS.map(promptHtml).join('')}</ul>
  <p class="pp-fb" data-shfb role="status" aria-live="polite"></p>
  <p class="pp-audio-note">Audio uses your device’s computer voice, a guide rather than a recording, so it may not follow the stress marks perfectly. Speed changes how fast that voice speaks. Recorded model audio is not available yet. Nothing here is scored or saved.</p></div>`;

// Wires Speed, Play Model and the recorder. deps: au (audio helper), rec (createRecorder instance), win (window, for route-exit cleanup).
// One click listener on the .sh block only. Returns {speed, rec, dispose}.
export function bindShadow(root, { au, rec = createRecorder(), win = globalThis } = {}) {
  if (!root) return null;
  const items = new Map(SHADOW_PROMPTS.map(p => [p.id, p])), st = { speed: DEFAULT_SPEED, rec };
  const boxOf = id => root.querySelector(`[data-sh-recbox="${id}"]`), ok = rec.supported();
  const paint = (id, note) => paintRecorder(boxOf(id), rec.get(id), note, { supported: ok, doc: root.ownerDocument || win.document });
  rec.subscribe(paint);
  (root.querySelectorAll('[data-sh-recbox]') || []).forEach(b => paint(b.dataset.shRecbox));
  // Route / page exit: stop the microphone and revoke every ObjectURL. A hidden page only finishes the current take.
  const gone = () => root.isConnected === false || (win.location && !String(win.location.hash || '').startsWith('#pronunciation'));
  const onExit = () => { if (gone()) { st.dispose(); } };
  const onHide = () => { if (win.document?.hidden) rec.stop(); };
  st.dispose = () => { rec.dispose(); win.removeEventListener?.('hashchange', onExit); win.removeEventListener?.('pagehide', onExit); win.document?.removeEventListener?.('visibilitychange', onHide); };
  win.addEventListener?.('hashchange', onExit); win.addEventListener?.('pagehide', st.dispose); win.document?.addEventListener?.('visibilitychange', onHide);
  const say = m => { const e = root.querySelector('[data-shfb]'); if (e) e.textContent = m || ''; };
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || !root.contains(b)) return;
    if (b.matches('[data-sh-spd]')) {
      const r = Number(b.dataset.shSpd); if (!SPEEDS.includes(r)) return;
      st.speed = r; au.stop?.(); say('');
      root.querySelectorAll('[data-sh-spd]').forEach(x => x.setAttribute('aria-pressed', Number(x.dataset.shSpd) === r));
      return;
    }
    if (b.matches('[data-sh-rec],[data-sh-stop],[data-sh-del]')) {
      if (root.isConnected === false) { st.dispose(); return; }
      const box = b.closest('[data-sh-recbox]'), id = box && box.dataset.shRecbox; if (!id) return;
      if (b.matches('[data-sh-stop]')) rec.stop(); else if (b.matches('[data-sh-del]')) rec.discard(id);
      else { au.stop?.(); await rec.start(id); } // the model must not be playing into the microphone
      return;
    }
    if (b.matches('[data-sh-line]')) {
      const [pid, ix] = b.dataset.shLine.split('|'), p = items.get(pid), line = p && p.model[Number(ix)]; if (!line) return;
      rec.stop(); say('');
      const r = await au.play({ id: 'sh-' + pid + '-' + ix, kind: 'sentence', text: plainText(line), rate: st.speed, btn: b });
      if (!r.ok) say(r.notice || 'This sentence could not be played.');
      return;
    }
    if (!b.matches('[data-sh-play]')) return;
    const p = items.get(b.dataset.shPlay); if (!p) return;
    rec.stop(); // a take is finished before the model plays
    say('');
    const r = await au.play({ id: 'sh-' + p.id, kind: 'sentence', text: modelText(p), rate: st.speed, btn: b });
    if (!r.ok) say(r.notice || 'This model could not be played.');
  });
  return st;
}
