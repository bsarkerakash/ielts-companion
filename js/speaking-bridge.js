// Speaking Tests, Step 2A-2: cross-module bridges. This file owns NO storage. It only builds data and markup and calls the APIs the other modules already publish:
//   - Personal Library:  window.IELTSLibrary.saveMaterial(item)   (kind 'cue_card', skill 'Speaking'; the library de-duplicates by sourceModule + sourceId)
//   - Error Notebook:    window.IELTSNotebook.addError(entry)     (skill 'Speaking'; the notebook de-duplicates by sourceModule + attemptId + questionId)
//   - Vocabulary Bank:   addWords(list) exported by vocab.js     (skips words already saved, never overwrites; loaded only when the button is pressed)
//   - Pronunciation Academy: a plain link to #pronunciation. Nothing from the Academy is copied or re-implemented here.
// Speaking data (ielts_speaking_v1) is only read: nothing in this file writes to it, and the sources (questions, sessions, typed answers) are never changed.
// Pure builders take plain objects so Node tests can run them; the click/submit helpers touch the DOM only to update an inline status line.

export const LIB_SOURCE = 'speaking';
export const NB_SOURCE = 'Speaking';
export const LIB_MSG = { saved: 'Saved', exists: 'Already in Library', error: 'Could not save', off: 'Library unavailable' };
export const KINDS = [['phrasing', 'Phrasing'], ['grammar', 'Grammar']];
export const LIMIT = { mistake: 500, fix: 500, note: 300 };

const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, n);
const norm = s => String(s ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
const mins = sec => { const m = Math.round((Number(sec) || 0) / 60); return m === 1 ? '1 minute' : `${m} minutes` };
const sup = it => (it && it.meta && it.meta.support) || {};
const wl = a => (Array.isArray(a) ? a : []).filter(x => x && x.w);
const hash = s => { let h = 5381; for (const c of norm(s)) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36) };

/* ---------- 1. Personal Library: Part 2 cue cards and outlines ---------- */
// ctx = {title (test title), items (flat list of the set's items, each with id/prompt/relatedTo)}.
export const cueSourceId = it => String(it.id).slice(0, 80);
export const outlineSourceId = it => (String(it.id).slice(0, 70) + '#outline');
const tagsOf = it => ['Speaking', 'Part 2', clean(it.topic, 30)].filter(Boolean);
const bnNote = it => {
  const s = sup(it), L = [];
  if (s.hint && s.hint.bn) L.push(s.hint.bn);
  for (const x of [...wl(s.hard), ...wl(s.vocab)]) if (x.bn) L.push(`${x.w} \u2014 ${x.bn}`);
  return L.join('\n');
};
export function cueMaterial(it, ctx = {}) {
  if (!it || !it.cueCard || !it.cueCard.topic) return null;
  const s = sup(it), L = [], related = (ctx.items || []).filter(q => q && q.relatedTo === it.id && q.prompt);
  L.push('You should say:', ...(it.cueCard.points || []).map(p => `\u2022 ${p}`));
  L.push(`Time: ${mins(it.prepSeconds || 60)} to prepare, speak for up to ${mins(it.speakSeconds || 120)}.`);
  if (related.length) L.push('', 'Related Part 3 questions:', ...related.map((q, i) => `${i + 1}. ${q.prompt}`));
  if (s.hint && s.hint.en) L.push('', `Prompt hint: ${s.hint.en}`);
  const v = [...wl(s.hard), ...wl(s.vocab)].map(x => x.w);
  if (v.length) L.push(`Useful vocabulary: ${[...new Set(v)].join('; ')}`);
  if (s.coll && s.coll.length) L.push(`Collocations: ${s.coll.join('; ')}`);
  if (s.ideas && s.ideas.length) L.push('Idea prompts:', ...s.ideas.map(x => `\u2022 ${x}`));
  if (ctx.title) L.push('', `From: ${ctx.title} (original practice, not official IELTS material)`);
  return { kind: 'cue_card', skill: 'Speaking', title: `Cue card: ${it.cueCard.topic}`, content: L.join('\n'), bengaliNote: bnNote(it), tags: tagsOf(it), sourceModule: LIB_SOURCE, sourceId: cueSourceId(it) };
}
export function outlineMaterial(it, ctx = {}) {
  const s = sup(it);
  if (!it || !it.cueCard || !it.cueCard.topic || !s.outline || !s.outline.length) return null;
  const L = [`Cue card: ${it.cueCard.topic}`, 'You should say:', ...(it.cueCard.points || []).map(p => `\u2022 ${p}`), '', 'Band 8+ outline (steps for developing the answer in your own words):', ...s.outline.map((x, i) => `${i + 1}. ${x}`), '', 'This is a plan to build your own answer, not a script to memorise.'];
  if (ctx.title) L.push(`From: ${ctx.title} (original practice, not official IELTS material)`);
  return { kind: 'cue_card', skill: 'Speaking', title: `Outline: ${it.cueCard.topic}`, content: L.join('\n'), bengaliNote: s.hint && s.hint.bn ? s.hint.bn : '', tags: [...tagsOf(it), 'Outline'], sourceModule: LIB_SOURCE, sourceId: outlineSourceId(it) };
}
// -> 'saved' | 'exists' | 'error' | 'off'. api is injectable for tests; the real one is read at click time (app.js installs it).
export function saveToLibrary(item, api = globalThis.IELTSLibrary) {
  if (!item) return 'error';
  if (!api || typeof api.saveMaterial !== 'function') return 'off';
  let r; try { r = api.saveMaterial(item) } catch { return 'error' }
  return r && LIB_MSG[r.status] && r.status !== 'off' ? r.status : 'error';
}
export const fbHtml = key => `<span class="lib-fb" role="status" aria-live="polite" data-fb="${esc(key)}"></span>`;
export const libButton = (kind, itemId) => `<span class="spr-brg"><button type="button" class="clr sp-lib" data-lib="${kind}" data-item="${esc(itemId)}">${kind === 'outline' ? 'Save outline to Library' : 'Save cue card to Library'}</button>${fbHtml(`${kind}:${itemId}`)}</span>`;

/* ---------- 2. Vocabulary Bank (existing addWords API) ---------- */
export function vocabWords(it, ctx = {}, now = Date.now()) {
  const s = sup(it), seen = new Set(), out = [];
  for (const x of [...wl(s.hard), ...wl(s.vocab)]) {
    const k = norm(x.w); if (!k || seen.has(k)) continue; seen.add(k);
    out.push({ word: clean(x.w, 80), bn: clean(x.bn, 200), topic: 'Speaking', note: ctx.title ? clean(`Saved from Speaking Tests: ${ctx.title}`, 200) : 'Saved from Speaking Tests', createdAt: now });
  }
  return out;
}
export const vocabButton = itemId => `<span class="spr-brg"><button type="button" class="clr sp-lib" data-vocab data-item="${esc(itemId)}">Add words to Vocabulary Bank</button>${fbHtml(`vocab:${itemId}`)}</span>`;
export const vocabMessage = (total, added) => !total ? 'No words to add' : added === 0 ? 'Already in Vocabulary Bank' : added === total ? `Added ${added} word${added === 1 ? '' : 's'}` : `Added ${added}, ${total - added} already saved`;
// -> {tone:'saved'|'exists'|'error', text}. addWords is vocab.js's export (injectable for tests); it is imported only now, so the Speaking page never loads the Vocabulary Bank on its own.
export async function addToVocab(list, addWords) {
  if (!list.length) return { tone: 'exists', text: vocabMessage(0, 0) };
  try {
    const fn = addWords || (await import('./vocab.js')).addWords, n = await fn(list);
    return { tone: n > 0 ? 'saved' : 'exists', text: vocabMessage(list.length, n) };
  } catch { return { tone: 'error', text: 'Could not add words' } }
}

/* ---------- 3. Error Notebook: user-selected phrasing / grammar mistakes ---------- */
// Speaking audio is never analysed, so a mistake is something the person chooses to write down (optionally picking a sentence from their own typed answer).
export function sentencesOf(text) {
  const out = [], seen = new Set();
  for (const m of String(text ?? '').match(/[^.!?\n]+[.!?]*/g) || []) {
    const t = clean(m, 300); if (t.length < 3 || seen.has(norm(t))) continue; seen.add(norm(t)); out.push(t); if (out.length >= 25) break;
  }
  return out;
}
export function pickOptions(rows, answers) {
  const out = [];
  for (const r of rows || []) {
    const a = (answers || []).find(x => x.itemId === r.id); if (!a || !a.text) continue;
    sentencesOf(a.text).forEach((t, i) => out.push({ value: `${r.id}|${i}`, item: r.id, label: `${r.label}: ${t.length > 70 ? t.slice(0, 69) + '\u2026' : t}` }));
  }
  return out;
}
export function pickFill(rows, answers, value) {
  const [id, i] = String(value || '').split('|'), a = (answers || []).find(x => x.itemId === id);
  if (!a || !a.text || !(rows || []).some(r => r.id === id)) return null;
  const t = sentencesOf(a.text)[Number(i)]; return t ? { item: id, text: t } : null;
}
export const emptyDraft = () => ({ item: '', kind: 'phrasing', mistake: '', fix: '', note: '', msg: '', tone: '' });
// The entry for IELTSNotebook.addError, or null when nothing was written. attemptId = the session; questionId = question + kind + a hash of the mistake text,
// so the same mistake pressed twice is "Already in Notebook" while a different mistake on the same question is its own entry.
export function mistakeEntry({ sessionId, row, kind, mistake, fix, note, title }) {
  const m = clean(mistake, LIMIT.mistake); if (!m || !row) return null;
  const k = KINDS.some(([v]) => v === kind) ? kind : 'phrasing', label = KINDS.find(([v]) => v === k)[1];
  const where = `${row.label}${title ? ` (${title})` : ''}: ${row.prompt}`;
  const flat = m.replace(/\s+/g, ' ');
  return { skill: 'Speaking', sourceModule: NB_SOURCE, attemptId: String(sessionId || 'speaking').slice(0, 80), questionId: `${row.id}:${k}:${hash(m)}`.slice(0, 80),
    title: `Speaking ${label}: ${flat.length > 90 ? flat.slice(0, 89) + '\u2026' : flat}`, myMistake: m, correction: clean(fix, LIMIT.fix),
    note: [where, clean(note, LIMIT.note)].filter(Boolean).join('\n').slice(0, 1000) };
}
export const nbMessage = res => !res || !res.ok ? (res && res.message) || 'Could not save to the Notebook.' : res.added ? 'Saved' : 'Already in Notebook';
// -> {tone, text}. api is injectable; the real one is read at click time.
export function sendToNotebook(entry, api = globalThis.IELTSNotebook) {
  if (!entry) return { tone: 'error', text: 'Write what you said first.' };
  if (!api || typeof api.addError !== 'function') return { tone: 'error', text: 'The Notebook is not available on this page.' };
  let r; try { r = api.addError(entry) } catch { r = null }
  const text = nbMessage(r); return { tone: !r || !r.ok ? 'error' : r.added ? 'saved' : 'exists', text };
}

/* ---------- 4. The review section: Notebook form + links ---------- */
const tail = (s, n) => (String(s ?? '').length > n ? String(s).slice(0, n - 1) + '\u2026' : String(s ?? ''));
// True when the learner's own Pronunciation rating is low or their lowest (their ratings only; nothing is measured from audio).
export function pronLow(sa) {
  const p = sa && sa.pronunciation; if (typeof p !== 'number') return false;
  const o = ['fluency', 'lexical', 'grammar'].map(k => sa[k]).filter(x => typeof x === 'number');
  return p <= 6 || (o.length > 0 && p < Math.min(...o));
}
// {rows: reviewModel rows, answers: session answers, draft, sa: selfAssessment}. '' when there is nothing to choose from.
export function bridgeHtml({ rows, answers, draft, sa } = {}) {
  if (!rows || !rows.length) return '';
  const d = { ...emptyDraft(), ...(draft || {}) }, picks = pickOptions(rows, answers), item = rows.some(r => r.id === d.item) ? d.item : rows[0].id;
  return `<section class="spr-bridge" aria-labelledby="spr-nb-h"><h4 id="spr-nb-h">Send a mistake to your Notebook</h4>
   <p class="mute">Your voice is not recorded or analysed, so you choose what to send: write what you said, add a better version, and it goes to the Error &amp; Revision Notebook as a Speaking item.</p>
   <form class="spr-nbform" data-nb-form novalidate>
    <label>Question<select name="item">${rows.map(r => `<option value="${esc(r.id)}"${r.id === item ? ' selected' : ''}>${esc(`${r.label} \u2014 ${tail(r.prompt, 60)}`)}</option>`).join('')}</select></label>
    <label>Type<select name="kind">${KINDS.map(([v, l]) => `<option value="${v}"${v === d.kind ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    ${picks.length ? `<label>Pick a sentence from your typed answers (optional)<select name="pick"><option value="">Choose a sentence\u2026</option>${picks.map(p => `<option value="${esc(p.value)}">${esc(p.label)}</option>`).join('')}</select></label>` : ''}
    <label>What I said<textarea name="mistake" rows="2" maxlength="${LIMIT.mistake}" required>${esc(d.mistake)}</textarea></label>
    <label>Better version<textarea name="fix" rows="2" maxlength="${LIMIT.fix}">${esc(d.fix)}</textarea></label>
    <label>Note (optional)<textarea name="note" rows="2" maxlength="${LIMIT.note}">${esc(d.note)}</textarea></label>
    <div class="spr-actions"><button type="submit" class="go">Send to Notebook</button><span class="lib-fb ${esc(d.tone)}" role="status" aria-live="polite" data-nb-fb>${esc(d.msg)}</span><a class="spr-nblink" href="#notebook" data-leave>Open Notebook</a></div>
   </form>
   <p class="spr-pron">${pronLow(sa) ? 'Pronunciation is the criterion you rated lowest or low: ' : 'Sounds, word stress or intonation? '}<a href="#pronunciation" data-leave>Practise in Pronunciation Academy</a>. It keeps its own sounds, pairs and recorder; nothing is copied into Speaking.</p>
   <p class="spr-links"><a href="#vocabulary" data-leave>Vocabulary Bank</a> \u00B7 <a href="#library" data-leave>Personal Library</a></p></section>`;
}

/* ---------- 5. Event helpers (shared by the runner and the Review dialog) ---------- */
// ctx = {items, title, rows(), answers(), sessionId(), draft, libApi?, nbApi?, addWords?, now?}. Each helper returns true when it handled the event.
const setFb = (root, key, tone, text) => { const n = root && root.querySelectorAll ? [...root.querySelectorAll('[data-fb]')].find(x => x.dataset.fb === key) : null; if (n) { n.className = `lib-fb ${tone}`; n.textContent = text } };
export function onClick(e, ctx, root) {
  const lib = e.target.closest && e.target.closest('[data-lib]');
  if (lib) {
    const it = (ctx.items || []).find(x => x.id === lib.dataset.item), mat = it && (lib.dataset.lib === 'outline' ? outlineMaterial(it, ctx) : cueMaterial(it, ctx));
    const s = mat ? saveToLibrary(mat, ctx.libApi) : 'error';
    setFb(root, `${lib.dataset.lib}:${lib.dataset.item}`, s, LIB_MSG[s]); return true;
  }
  const v = e.target.closest && e.target.closest('[data-vocab]');
  if (v) {
    const it = (ctx.items || []).find(x => x.id === v.dataset.item), key = `vocab:${v.dataset.item}`;
    addToVocab(it ? vocabWords(it, ctx, ctx.now ? ctx.now() : Date.now()) : [], ctx.addWords).then(r => setFb(root, key, r.tone, r.text)); return true;
  }
  return false;
}
const field = (form, n) => form.elements[n];
export function onInput(e, ctx) {
  const f = e.target && e.target.closest && e.target.closest('[data-nb-form]'); if (!f || !e.target.name || e.target.name === 'pick') return false;
  if (['item', 'kind', 'mistake', 'fix', 'note'].includes(e.target.name)) ctx.draft[e.target.name] = e.target.value; return true;
}
export function onChange(e, ctx) {
  const f = e.target && e.target.closest && e.target.closest('[data-nb-form]'); if (!f) return false;
  if (e.target.name === 'pick') {
    const p = pickFill(ctx.rows(), ctx.answers(), e.target.value);
    if (p) { field(f, 'item').value = p.item; field(f, 'mistake').value = p.text; ctx.draft.item = p.item; ctx.draft.mistake = p.text }
    return true;
  }
  return onInput(e, ctx);
}
export function onSubmit(e, ctx) {
  const f = e.target && e.target.matches && e.target.matches('[data-nb-form]') ? e.target : null; if (!f) return false;
  e.preventDefault();
  const rows = ctx.rows(), d = ctx.draft, row = rows.find(r => r.id === field(f, 'item').value) || rows[0];
  Object.assign(d, { item: row ? row.id : '', kind: field(f, 'kind').value, mistake: field(f, 'mistake').value, fix: field(f, 'fix').value, note: field(f, 'note').value });
  const entry = mistakeEntry({ sessionId: ctx.sessionId(), row, kind: d.kind, mistake: d.mistake, fix: d.fix, note: d.note, title: ctx.title }), r = sendToNotebook(entry, ctx.nbApi);
  d.msg = r.text; d.tone = r.tone;
  if (r.tone === 'saved') { Object.assign(d, { mistake: '', fix: '', note: '' }); for (const n of ['mistake', 'fix', 'note']) field(f, n).value = '' } // ready for the next one; question and type stay
  const fb = f.querySelector('[data-nb-fb]'); if (fb) { fb.className = `lib-fb ${r.tone}`; fb.textContent = r.text }
  return true;
}
