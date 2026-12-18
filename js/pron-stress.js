// Pronunciation Academy part 3B: Word Stress and Sentence Stress & Intonation, below Minimal Pairs in the Pronunciation Practice tab.
// Listening and reading only: nothing is scored and nothing is saved (no localStorage, IndexedDB, backup or Study Planner change).
// Audio goes through the shared helper (js/pron-audio.js): au.play({id, kind:'word'|'sentence', text, btn}).
import { STRESS_GROUPS, PATTERNS, CONTOURS, SENTENCE_BN, wordOf, allWords, parseSentence, plainText, pitchLevels, columnPath } from './pron-stress-data.js';
export { STRESS_GROUPS, PATTERNS };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Spoken form of a word item: stressed syllable in capitals, e.g. "PHO-to-graph".
export const stressedText = it => it.syl.map((x, i) => (i === it.s ? x.toUpperCase() : x)).join('-');
export const wordPlay = it => it.say ? { kind: 'sentence', text: it.say } : { kind: 'word', text: wordOf(it) };

export function wordCardHtml(it) {
  const label = `${wordOf(it)}${it.tag ? ' (' + it.tag + ')' : ''}: stress on syllable ${it.s + 1} of ${it.syl.length}, ${stressedText(it)}`;
  const syl = it.syl.map((x, i) => `<span class="ps-sy${i === it.s ? ' on' : ''}"><i aria-hidden="true"></i><b>${esc(i === it.s ? x.toUpperCase() : x)}</b></span>`).join('');
  return `<li class="ps-wd"><div class="ps-syl" role="img" aria-label="${esc(label)}">${syl}</div>
    <p class="ps-wl">${esc(wordOf(it))}${it.tag ? ` <span class="tag">${esc(it.tag)}</span>` : ''}</p>${it.say ? `<p class="ps-ex">“${esc(it.say)}”</p>` : ''}
    <button type="button" class="btn sec ps-pb" data-sw="${esc(it.id)}" aria-label="Play ${esc(it.say ? it.tag + ' ' + wordOf(it) : wordOf(it))}">Play</button></li>`;
}
export const wordStressHtml = () => `<section class="ps-sec" aria-labelledby="ps-wsh"><h3 class="pp-h" id="ps-wsh">Word Stress</h3>
  <p class="pp-sub">Every English word of two or more syllables has one stressed syllable. It is shown in <strong>CAPITALS</strong> with a big dot; the other syllables get a small dot.</p>
  ${STRESS_GROUPS.map(g => `<div class="ps-grp"><h4>${esc(g.title)}</h4><p class="ps-tip">${esc(g.tip)}</p><p class="bn" lang="bn">${esc(g.bn)}</p>
    ${g.sets.map(s => `<ul class="ps-set" aria-label="${esc(wordOf(s.items[0]))} group">${s.items.map(wordCardHtml).join('')}</ul>`).join('')}</div>`).join('')}</section>`;

export function sentenceHtml(src, type, id) {
  const toks = parseSentence(src), lv = pitchLevels(toks, type), c = CONTOURS[type];
  const cols = toks.map((t, i) => {
    const y = lv[i][0] * -12 + 32;
    return `<div class="ps-w${t.st ? ' st' : ''}${t.nuc ? ' nuc' : ''}"><span class="ps-pt" aria-hidden="true"><svg viewBox="0 0 100 40" preserveAspectRatio="none" focusable="false"><path d="${columnPath(lv, i)}"/></svg>${t.st && !t.nuc ? `<i style="top:${(y / 40 * 100).toFixed(1)}%"></i>` : ''}</span>
      <span class="ps-tx">${esc(t.st ? t.w.toUpperCase() : t.w)}${t.nuc ? `<em aria-hidden="true">${c.arrow}</em>` : ''}</span></div>`;
  }).join('');
  const nuc = toks.find(t => t.nuc), caps = toks.map(t => (t.st ? t.w.toUpperCase() : t.w)).join(' ').replace(/[.?!]+$/, ''), nw = nuc ? nuc.w.replace(/[.?!,]+$/, '') : 'the last word';
  return `<li class="ps-s"><div class="ps-line" role="img" aria-label="${esc(`${c.label} pattern. Stressed words in capitals: ${caps}. Pitch ${c.label.toLowerCase()} on ${nw}.`)}">${cols}</div>
    <button type="button" class="btn sec ps-pb" data-ss="${esc(id)}" aria-label="Play sentence: ${esc(plainText(src))}">Play</button></li>`;
}
export const sentenceIds = () => PATTERNS.flatMap(p => p.items.map((src, i) => ({ id: `${p.id}-${i}`, type: p.id, src, text: plainText(src) })));
export const sentenceStressHtml = () => `<section class="ps-sec" aria-labelledby="ps-ssh"><h3 class="pp-h" id="ps-ssh">Sentence Stress &amp; Intonation</h3>
  <p class="pp-sub">Stress the content words (<strong>CAPITALS</strong>) and keep small words light. The line shows the pitch: up is higher, down is lower. The arrow marks the last important word, where the pitch moves.</p>
  <p class="bn" lang="bn">${esc(SENTENCE_BN)}</p>
  ${PATTERNS.map(p => `<div class="ps-grp"><h4>${esc(CONTOURS[p.id].label)} <span class="ps-ar" aria-hidden="true">${CONTOURS[p.id].arrow}</span></h4><p class="ps-tip">${esc(p.use)}</p><p class="bn" lang="bn">${esc(p.bn)}</p>
    <ul class="ps-sl">${p.items.map((src, i) => sentenceHtml(src, p.id, `${p.id}-${i}`)).join('')}</ul></div>`).join('')}</section>`;

export const stressHtml = () => `<div class="ps pp"><h2>Word Stress, Sentence Stress &amp; Intonation</h2>
  <p>Stress and pitch carry meaning. Listen, then copy the rhythm aloud.</p>
  <p class="bn" lang="bn">শব্দ ও বাক্যের জোর এবং স্বরের ওঠানামা অর্থ বহন করে। আগে শুনুন, তারপর একই ছন্দে জোরে বলুন।</p>
  ${wordStressHtml()}${sentenceStressHtml()}
  <p class="pp-fb" data-sfb role="status" aria-live="polite"></p>
  <p class="pp-audio-note">Audio uses your device’s computer voice, a guide rather than a recording, so it may not follow the stress or pitch perfectly. Follow the markers. Nothing here is scored or saved.</p></div>`;

// Wires the Play buttons. deps: au (audio helper). Own click listener on the .ps block only.
export function bindStress(root, { au } = {}) {
  if (!root) return;
  const words = new Map(allWords().map(w => [w.id, w])), sents = new Map(sentenceIds().map(s => [s.id, s]));
  const say = m => { const e = root.querySelector('[data-sfb]'); if (e) e.textContent = m || ''; };
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || !root.contains(b)) return;
    let req = null;
    if (b.matches('[data-sw]')) { const w = words.get(b.dataset.sw); if (w) { const p = wordPlay(w); req = { id: 'ws-' + w.id, kind: p.kind, text: p.text }; } }
    else if (b.matches('[data-ss]')) { const s = sents.get(b.dataset.ss); if (s) req = { id: 'ss-' + s.id, kind: 'sentence', text: s.text }; }
    if (!req) return;
    say('');
    const r = await au.play({ ...req, btn: b });
    if (!r.ok) say(r.notice || 'This item could not be played.');
  });
}
