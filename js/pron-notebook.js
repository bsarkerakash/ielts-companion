// Pronunciation Academy -> Error & Revision Notebook (Step 3A). Pure helpers plus one tiny click binder; no storage of its own.
// Entries go through window.IELTSNotebook.addError(...) (notebook-core.js owns storage and de-duplication), so Save is safe to press twice.
// Duplicate key = sourceModule + attemptId + questionId, which we always send: one entry per difficult sound and per missed word pair.
import { getPhoneme } from './pron-data.js';
export const SOURCE = 'Pronunciation Academy';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// A missed Listen & Identify question. r = judge() result, pair = pair record.
export function missEntry(pair, r) {
  if (!pair || !r || r.correct) return null;
  return { skill: 'Pronunciation', sourceModule: SOURCE, attemptId: 'minimal-pairs', questionId: `${pair.id}:${r.heard}|${r.chose}`.slice(0, 80),
    title: `Minimal pair /${pair.a}/ vs /${pair.b}/: ${r.heard} / ${r.chose}`,
    myMistake: `I chose “${r.chose}” (/${r.choseSound}/), but the word I heard was “${r.heard}” (/${r.heardSound}/).`,
    correction: `The word was “${r.heard}” with /${r.heardSound}/. ${pair.tip}` };
}
// A sound the learner marked Difficult (the Sound Board bookmark).
export function soundEntry(id) {
  const p = getPhoneme(id); if (!p) return null;
  return { skill: 'Pronunciation', sourceModule: SOURCE, attemptId: 'difficult-sound', questionId: String(p.id).slice(0, 80),
    title: `Difficult sound /${p.ipa}/ (${p.label})`,
    myMistake: `I marked /${p.ipa}/ as a difficult sound. Example words: ${p.words.join(', ')}.`,
    correction: `${p.artic} ${p.voicing}`.trim() };
}
export const saveLabel = 'Save to Notebook';
export const saveButton = attrs => `<button type="button" class="btn sec pn-nb" data-nb-save ${attrs || ''}>${saveLabel}</button>`;
export const nbMessage = res => !res || !res.ok ? (res && res.message) || 'Could not save to the Notebook.' : res.added ? 'Saved' : 'Already in Notebook';

// Calls the shared API at click time. api is injectable for tests. Returns the message shown inline.
export function saveEntry(entry, api = globalThis.IELTSNotebook) {
  if (!entry) return nbMessage({ ok: false, message: 'Nothing to save.' });
  if (!api || typeof api.addError !== 'function') return nbMessage({ ok: false, message: 'The Notebook is not available on this page.' });
  try { return nbMessage(api.addError(entry)); } catch { return nbMessage({ ok: false }); }
}
export const setNote = (btn, msg) => {
  let s = btn.parentElement && btn.parentElement.querySelector('[data-nb-msg]');
  if (!s) { s = document.createElement('span'); s.className = 'pn-nbm'; s.setAttribute('data-nb-msg', ''); s.setAttribute('role', 'status'); s.setAttribute('aria-live', 'polite'); btn.after(s); }
  s.textContent = msg; s.classList.toggle('bad', !/^(Saved|Already in Notebook)$/.test(msg));
};
// Inline block shown after a missed question. Not part of the page HTML until a miss happens.
export const missBlock = () => `<p class="pp-nb" data-nb-wrap>${saveButton()}</p>`;
export { esc };
