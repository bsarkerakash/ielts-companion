// Pronunciation Academy part 3A: Minimal Pairs drills inside the Pronunciation Practice tab.
// Pure helpers (makeQuestion, judge, createPairState, practiceHtml) are Node-testable; bindPairs wires the DOM and takes the audio helper as a dependency.
// Storage: localStorage 'pron:pairs' = {v:1, pairs:{[pairId]:{n, c, last}}} (n = answers, c = correct). Only real answers are counted; no IndexedDB, backup or Planner change.
import { PAIRS, getPair, hasPair } from './pron-pairs-data.js';
import { missEntry, missBlock, saveEntry, setNote } from './pron-notebook.js';
export { PAIRS };
export const KEY_PAIRS = 'pron:pairs';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (c, n) => n ? Math.round(c / n * 100) : null;

export function createPairState(d = {}) {
  const store = () => { try { return d.storage || globalThis.localStorage || null; } catch { return null; } };
  const now = d.now || Date.now;
  const read = () => {
    let raw = null;
    try { const s = store(); raw = s && JSON.parse(s.getItem(KEY_PAIRS) || 'null'); } catch { raw = null; }
    const out = {}, src = raw && typeof raw === 'object' && raw.pairs && typeof raw.pairs === 'object' ? raw.pairs : {};
    for (const [id, r] of Object.entries(src)) {
      if (!hasPair(id) || !r || !Number.isFinite(r.n) || r.n <= 0) continue;
      const n = Math.floor(r.n), c = Number.isFinite(r.c) ? Math.min(n, Math.max(0, Math.floor(r.c))) : 0;
      out[id] = { n, c, last: Number.isFinite(r.last) ? r.last : 0 };
    }
    return out;
  };
  const write = pairs => { try { const s = store(); if (!s) return false; s.setItem(KEY_PAIRS, JSON.stringify({ v: 1, pairs })); return true; } catch { return false; } };
  const stats = id => { const r = read()[id]; return r ? { n: r.n, c: r.c, pct: pct(r.c, r.n) } : { n: 0, c: 0, pct: null }; };
  const total = () => { let n = 0, c = 0; for (const r of Object.values(read())) { n += r.n; c += r.c; } return { n, c, pct: pct(c, n) }; };
  function record(id, correct) {
    if (!hasPair(id)) return { ok: false, code: 'unknown-id' };
    const all = read(), r = all[id] || { n: 0, c: 0, last: 0 };
    all[id] = { n: r.n + 1, c: r.c + (correct ? 1 : 0), last: now() };
    return write(all) ? { ok: true } : { ok: false, code: 'storage' };
  }
  const reset = () => (write({}) ? { ok: true } : { ok: false, code: 'storage' });
  return { stats, total, record, reset };
}
export const pairState = createPairState();

// One Listen & Identify question. Words are shown in a random order and the played word is random too.
export function makeQuestion(pair, rng = Math.random, prevIdx = -1) {
  const n = pair.items.length;
  let idx = Math.floor(rng() * n) % n;
  if (n > 1 && idx === prevIdx) idx = (idx + 1 + Math.floor(rng() * (n - 1))) % n;
  const [wa, wb] = pair.items[idx], flip = rng() < 0.5;
  const words = flip ? [wb, wa] : [wa, wb], sounds = flip ? [pair.b, pair.a] : [pair.a, pair.b];
  return { pairId: pair.id, idx, words, sounds, target: rng() < 0.5 ? 0 : 1 };
}
export function judge(q, choice) {
  const t = q.target, correct = choice === t;
  return { correct, heard: q.words[t], heardSound: q.sounds[t], chose: q.words[choice], choseSound: q.sounds[choice] };
}
export const feedbackText = r => r.correct
  ? `Correct. You heard “${r.heard}” with /${r.heardSound}/.`
  : `Not quite. The word was “${r.heard}” with /${r.heardSound}/; you chose “${r.chose}” with /${r.choseSound}/.`;

const label = p => `/${p.a}/ vs /${p.b}/`;
export function statsHtml(st = pairState) {
  const t = st.total();
  const rows = PAIRS.map(p => { const s = st.stats(p.id); return `<li><span class="pp-pl">${esc(label(p))}</span><span>${s.n ? `${s.c} of ${s.n} correct · ${s.pct}%` : 'No attempts yet'}</span></li>`; }).join('');
  return `<ul class="pp-sum"><li><strong>${t.n}</strong><span>Attempts</span></li><li><strong>${t.c}</strong><span>Correct</span></li><li><strong>${t.pct === null ? '—' : t.pct + '%'}</strong><span>Accuracy</span></li></ul>
    <p class="pp-note">${t.n ? 'Saved on this device only. Each answer you give in Listen &amp; Identify is counted.' : 'No answers yet. Your attempts and accuracy appear here after your first Listen &amp; Identify answer.'}</p>
    <details class="pp-per"><summary>Accuracy by pair</summary><ul>${rows}</ul></details>`;
}
export function pairBodyHtml(p, q) {
  const btn = w => `<button type="button" class="pn-w" data-w="${esc(w)}">${esc(w)}</button>`;
  return `<div class="pp-info"><p class="pp-chips"><span class="pn-ipa" aria-hidden="true">/${esc(p.a)}/</span><span class="pp-vs" aria-hidden="true">vs</span><span class="pn-ipa" aria-hidden="true">/${esc(p.b)}/</span></p>
      <div><p class="pp-tip">${esc(p.tip)}</p><p class="bn" lang="bn">${esc(p.bn)}</p></div></div>
    <h3 class="pp-h">Compare the words</h3><p class="pp-sub">Tap a word to hear it. Left column has /${esc(p.a)}/, right column has /${esc(p.b)}/.</p>
    <ul class="pp-list">${p.items.map(([x, y]) => `<li>${btn(x)}<span class="pp-vs" aria-hidden="true">vs</span>${btn(y)}</li>`).join('')}</ul>
    <section class="pp-id" aria-labelledby="pp-idh"><h3 class="pp-h" id="pp-idh">Listen &amp; Identify</h3>
      <p class="pp-sub">Press Play, then choose the word you heard. You get the answer straight away.</p>
      <p class="pp-pl2"><button type="button" class="btn" data-play>Play word</button></p>
      <div class="pp-ch" role="group" aria-label="Which word did you hear?">${q.words.map((w, i) => `<button type="button" class="pp-ans" data-ans="${i}" disabled>${esc(w)}</button>`).join('')}</div>
      <p class="pp-fb" data-fb role="status" aria-live="polite"></p>
      <p><button type="button" class="btn sec" data-next hidden>Next word</button></p></section>`;
}
export function practiceHtml(st = pairState, sel = PAIRS[0].id, q = null) {
  const p = getPair(sel) || PAIRS[0];
  q = q || makeQuestion(p);
  return `<div class="pp"><h2>Minimal Pairs</h2>
    <p>Words that differ by one sound. Train your ear first: if you can hear the difference, you can say it.</p>
    <p class="bn" lang="bn">একটি ধ্বনির তফাতে দুই শব্দ। আগে কানকে তৈরি করুন, তারপর উচ্চারণ।</p>
    <div class="pn-fp pp-pills" role="group" aria-label="Choose a sound pair">${PAIRS.map(x => `<button type="button" data-pair="${x.id}" aria-pressed="${x.id === p.id}">${esc(label(x))}</button>`).join('')}</div>
    <div class="pp-body" data-body>${pairBodyHtml(p, q)}</div>
    <div class="pp-foot"><div class="pp-stats" data-stats>${statsHtml(st)}</div>
    <p class="pp-audio-note">Words use your device’s computer voice, a guide rather than a recording. If speech is unavailable, Listen &amp; Identify cannot run and nothing is counted.</p>
    <p><button type="button" class="btn sec" data-reset-stats>Reset pair stats</button></p></div></div>`;
}

// Wires the Minimal Pairs panel. deps injectable for Node/jsdom: st (state), au (audio helper), rng, ask (confirm), onChange.
export function bindPairs(root, { st = pairState, au, rng = Math.random, ask = m => (typeof confirm === 'function' ? confirm(m) : true), onChange } = {}) {
  let pair = PAIRS[0], q = makeQuestion(pair, rng), played = false, answered = false, miss = null;
  const $ = s => root.querySelector(s);
  const refreshStats = () => { $('[data-stats]').innerHTML = statsHtml(st); if (onChange) onChange(); };
  const fb = m => { const e = $('[data-fb]'); if (e) e.textContent = m || ''; };
  const answers = () => [...root.querySelectorAll('[data-ans]')];
  const setAns = on => answers().forEach(b => { b.disabled = !on; b.classList.remove('ok', 'no'); });
  const renderBody = () => { $('[data-body]').innerHTML = pairBodyHtml(pair, q); played = false; answered = false; miss = null; };
  async function play() {
    const r = await au.play({ id: 'w-' + q.words[q.target], kind: 'word', text: q.words[q.target], btn: $('[data-play]') });
    if (r.ok) { played = true; if (!answered) { setAns(true); fb(''); } const pb = $('[data-play]'); if (pb) pb.textContent = 'Play again'; }
    else if (!played) { setAns(false); fb(`Cannot run this check: ${r.notice || 'the word could not be played.'}`); }
    else fb(r.notice || '');
  }
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || !root.contains(b)) return;
    if (b.matches('[data-nb-save]')) { if (miss) setNote(b, saveEntry(miss)); return; }
    if (b.matches('[data-pair]')) {
      pair = getPair(b.dataset.pair) || pair; q = makeQuestion(pair, rng);
      au.stop(); root.querySelectorAll('[data-pair]').forEach(x => x.setAttribute('aria-pressed', x === b)); renderBody(); return;
    }
    if (b.matches('[data-reset-stats]')) {
      if (!ask('Reset all Minimal Pairs attempts and accuracy on this device?')) return;
      const r = st.reset(); refreshStats();
      if (!r.ok) fb('Could not clear the saved stats (storage unavailable).'); return;
    }
    if (b.matches('.pp-list [data-w]')) { await au.play({ id: 'w-' + b.dataset.w, kind: 'word', text: b.dataset.w, btn: b }).then(r => { const s = $('[data-fb]'); if (s && !r.ok) s.textContent = r.notice; }); return; }
    if (b.matches('[data-play]')) { await play(); return; }
    if (b.matches('[data-ans]')) {
      if (answered || !played) return; answered = true;
      const choice = +b.dataset.ans, r = judge(q, choice), rec = st.record(pair.id, r.correct);
      answers().forEach((x, i) => { x.disabled = true; if (i === q.target) x.classList.add('ok'); else if (i === choice) x.classList.add('no'); });
      fb(feedbackText(r) + (rec.ok ? '' : ' Could not save this result on this device (storage unavailable), so it was not counted.'));
      if (!r.correct) { miss = missEntry(pair, r); const f = $('[data-fb]'); if (f && miss) f.insertAdjacentHTML('afterend', missBlock()); }
      refreshStats(); const nx = $('[data-next]'); nx.hidden = false; nx.focus(); return;
    }
    if (b.matches('[data-next]')) { q = makeQuestion(pair, rng, q.idx); renderBody(); await play(); const pb = $('[data-play]'); if (pb) pb.focus(); }
  });
  return { get question() { return q; } };
}
