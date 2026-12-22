// Speaking Tests, Step 2A-1b-i: the Recent tab lists saved attempts (sessions) from 'ielts_speaking_v1', with a read-only Review Attempt view and a confirmed Delete Attempt.
// Step 2A-2: attemptReviewHtml takes the Notebook / links section from js/speaking-bridge.js as an optional third argument (built and wired by speaking.js; nothing is written here).
// Step 2A-1b-ii adds `speakingStats` / `statsHtml`: a read-only overview computed from the sessions on every paint. Nothing is cached or stored, and nothing is written.
// Pure builders (no DOM access, so Node tests can run them) plus `deleteAttempt`, the only write here: it calls the store's removeSession and nothing else.
// Reading never writes. Nothing here touches IndexedDB, backups, Progress & Analytics, the Planner, the Notebook or the Library, and no audio is ever listed (recordings are never stored).
import { contentOf, sessionReviewHtml, savedRatingsHtml } from './speaking-run.js';
import * as R from './speaking-run-core.js';

export const PAGE = 20;
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON = 'M9 6a3 3 0 016 0v5a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v3';
const svg = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON}"/></svg>`;
const norm = s => String(s ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
const when = (iso, time) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) + (time ? ', ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '') };
const modeName = m => m === 'exam' ? 'Exam' : 'Practice';
export const stampOf = s => (s.status === 'completed' ? (s.completedAt || s.updatedAt) : s.updatedAt) || s.startedAt;
const AB = { fluency: 'F', lexical: 'L', grammar: 'G', pronunciation: 'P' };

// Newest first. Each row = {ses, test (catalogue row or null), title}. A session whose test is no longer in the bank or the saved metadata is still listed.
// ui = {q, src, status}; in this list the status filter matches the attempt itself ('In progress' / 'Completed'); 'Available' matches none.
export function attemptRows(sessions, catalog, ui = {}) {
  const by = new Map((catalog || []).map(t => [t.id, t])), words = norm(ui.q).split(' ').filter(Boolean);
  return (sessions || []).map(ses => { const test = by.get(ses.testId) || null; return { ses, test, title: test ? test.title : `Test not found (${ses.testId})` } })
    .filter(r => {
      if (ui.status && ui.status !== 'all' && (ui.status === 'In progress' ? 'in-progress' : ui.status === 'Completed' ? 'completed' : '') !== r.ses.status) return false;
      const t = r.test;
      if (ui.src && ui.src !== 'all' && !(t && (t.source === ui.src || t.topic === ui.src || t.book === ui.src || (t.topics || []).includes(ui.src)))) return false;
      if (!words.length) return true;
      const hay = norm([r.title, t && t.topic, t && t.source, t && t.book, t && (t.topics || []).join(' '), t && t.testNo ? 'set ' + t.testNo : '', t && t.search, modeName(r.ses.mode), r.ses.status.replace('-', ' ')].join(' '));
      return words.every(w => hay.includes(w));
    })
    .sort((a, b) => (Date.parse(stampOf(b.ses)) || 0) - (Date.parse(stampOf(a.ses)) || 0));
}

// What the attempt covered. Exam scope 1/2/3 limits the parts counted; Practice counts all three. No bank content = no part detail (the card says so).
export function attemptView(ses, content) {
  const all = content ? R.itemsOf(content) : [], sc = ses.run && ses.run.scope, used = ses.mode === 'exam' && /^[123]$/.test(sc || '') ? all.filter(i => i.part === Number(sc)) : all;
  const model = used.length ? R.reviewModel(used, ses.run || R.emptyRun(''), ses, ses.mode) : null;
  const notes = (ses.answers || []).filter(a => a.notes);
  return { ses, model, hasRun: !!ses.run, ratings: R.ratingsView(ses.selfAssessment), notes };
}
const partsHtml = v => {
  if (!v.model) return '<p class="mute sp-att-p">Part details are not available for this test.</p>';
  if (!v.hasRun) return '<p class="mute sp-att-p">No part progress saved yet.</p>';
  return `<ul class="sp-chips sp-att-parts" aria-label="Parts">${v.model.parts.map(p => `<li class="${p.complete ? 'ok' : 'part'}">Part ${p.part} \u00B7 ${p.complete ? `completed (${p.done}/${p.total})` : `${p.done} of ${p.total}`}</li>`).join('')}</ul>`;
};
const saHtml = r => !r.any ? 'Not self-assessed'
  : !r.rated ? 'Notes saved, no ratings'
  : `${r.avg !== null ? `Average ${r.avg.toFixed(1)}` : `${r.rated} of 4 rated`} \u00B7 ${r.rows.filter(x => x.band !== null).map(x => `<abbr title="${esc(x.name)}">${AB[x.key]}</abbr> ${x.band.toFixed(1)}`).join(' \u00B7 ')}`;
const notesHtml = n => !n.length ? 'No scratchpad notes' : `${n.length} question${n.length === 1 ? '' : 's'} with notes \u00B7 \u201C${esc(n[0].notes.replace(/\s+/g, ' ').slice(0, 110))}${n[0].notes.length > 110 ? '\u2026' : ''}\u201D`;

export function attemptCardHtml(row, v) {
  const s = row.ses, done = s.status === 'completed';
  return `<article class="tc sp-att" data-sid="${esc(s.id)}"><div class="tt"><span class="lic">${svg}</span><span class="st ${done ? 'ok' : 'ip'}">${done ? 'Completed' : 'In progress'}</span></div>
   <h2>${esc(row.title)}</h2><p class="meta"><span>${modeName(s.mode)} \u00B7 Speaking</span><span class="n">${done ? 'Completed' : 'Last saved'} ${esc(when(stampOf(s)))}</span></p>
   ${partsHtml(v)}<p class="sp-att-sa"><b>Self-assessment</b> ${saHtml(v.ratings)}</p><p class="sp-att-notes"><b>Notes</b> ${notesHtml(v.notes)}</p>
   <div class="sp-cta"><button type="button" class="cta pri" data-review="${esc(s.id)}">Review attempt</button><button type="button" class="cta out sp-del" data-del="${esc(s.id)}">Delete</button></div></article>`;
}
// The list: `rows` already filtered and sorted; `viewOf(row)` builds the view (the page supplies bank content). Shows `limit` rows, then a button for more.
export function attemptsListHtml(rows, viewOf, limit = PAGE) {
  const shown = rows.slice(0, limit);
  return `<p class="sp-att-head" role="status">${rows.length} saved attempt${rows.length === 1 ? '' : 's'}, newest first. The Exam / Practice switch only changes what Start does.</p>${shown.map(r => attemptCardHtml(r, viewOf(r))).join('')}${rows.length > shown.length ? `<div class="lempty sp-more"><button type="button" class="clr" data-more>Show more (${rows.length - shown.length} left)</button></div>` : ''}`;
}
export const emptyAttemptsHtml = filtered => filtered
  ? '<div class="lempty"><p>No attempts match these filters.</p><p><small>Try a word from the test title, or clear the filters.</small></p><button type="button" class="clr" data-clear>Clear filters</button></div>'
  : '<div class="lempty sp-att-empty"><p><b>No attempts yet</b></p><p>Once you start an Exam or Practice session, it is saved on this device and appears here with its date, parts, self-assessment and notes.</p><button type="button" class="clr" data-all>Show all tests</button></div>';

// Review Attempt (read-only dialog content). Reuses the runner's review, ratings and summary builders; recordings never appear (they are not stored).
export function attemptReviewHtml(row, v, bridge = '') {
  const s = row.ses, done = s.status === 'completed', labels = new Map((v.model ? v.model.rows : []).map(r => [r.id, r.label]));
  const lab = a => labels.get(a.itemId) || (a.part ? `Part ${a.part}` : 'Question');
  const dl = (k, x) => `<dt>${k}</dt><dd>${x}</dd>`, typed = (s.answers || []).filter(a => a.text);
  const fallback = !v.model && v.notes.length ? `<section class="spr-sreview"><h4>Your notes</h4><ul class="spr-list spr-notelist">${v.notes.map(a => `<li><b>${esc(lab(a))}</b><p class="spr-notetext">${esc(a.notes)}</p></li>`).join('')}</ul></section>` : '';
  return `<div class="dh"><span class="lic">${svg}</span><div><h2 id="dt">${esc(row.title)}</h2><small>${modeName(s.mode)} Mode \u00B7 ${done ? 'Completed' : 'In progress'}</small></div><button type="button" data-x aria-label="Close">\u2715</button></div>
   <div class="db sp-att-review"><dl class="sp-dl">${dl('Mode', modeName(s.mode))}${dl('Status', done ? 'Completed' : 'In progress (not finished)')}${s.mode === 'exam' && s.run ? dl('Scope', esc(R.scopeLabel(s.run.scope || 'full'))) : ''}${dl('Started', esc(when(s.startedAt, true)))}${done ? dl('Completed', esc(when(s.completedAt || s.updatedAt, true))) : dl('Last saved', esc(when(s.updatedAt, true)))}</dl>
   ${v.model ? sessionReviewHtml(v.model) + bridge : `<p class="mute">Part details are not available for this test.</p>${fallback || '<p class="mute">No notes were saved.</p>'}`}
   ${typed.length ? `<details class="spr-texts"><summary>Typed answers (${typed.length})</summary>${typed.map(a => `<h5>${esc(lab(a))}</h5><p class="spr-notetext">${esc(a.text)}</p>`).join('')}</details>` : ''}
   ${savedRatingsHtml(s.selfAssessment, v.model, true)}
   <p class="mute">This attempt is saved on this device only. Voice recordings are never saved.</p><p class="sp-startmsg sp-att-msg" role="status" hidden></p></div>
   <div class="df"><button type="button" class="clr sp-del" data-del="${esc(s.id)}">Delete attempt</button><button type="button" class="go" data-x>Close</button></div>`;
}
export const confirmText = row => `Delete this ${modeName(row.ses.mode)} attempt for \u201C${row.title}\u201D (${when(stampOf(row.ses))})? Its answers, notes and self-assessment will be permanently deleted from this device. Other attempts are not affected.`;

// The only write: removes one session. Returns {ok} or {ok:false, message}; nothing else in storage is touched.
export function deleteAttempt(store, id) {
  const r = store.removeSession(id);
  return r.ok ? { ok: true } : { ok: false, message: r.code === 'not-found' ? 'That attempt was already deleted.' : (r.message || 'The attempt could not be deleted. Nothing was changed.') };
}
/* ---------- Step 2A-1b-ii: read-only overview of every saved attempt ---------- */
// Speaking time = seconds the app's own timers measured and saved in each session's `run` (never the length of a recording: recordings are not stored).
// Exam: time on each question plus the Part 2 speaking phase. Practice: every finished attempt (the current one and the archived ones).
export function speakingSecs(ses) {
  const r = ses && ses.run; if (!r) return 0;
  if (ses.mode === 'exam') return Object.values(r.secs || {}).reduce((t, n) => t + (Number(n) || 0), 0);
  const ids = new Set([...Object.keys(r.px || {}), ...Object.keys(r.attempts || {})]);
  let t = 0; for (const id of ids) { const p = (r.px || {})[id]; if (p && p.f) t += p.s || 0; t += ((r.attempts || {})[id] || []).reduce((n, a) => n + (a.s || 0), 0) }
  return t;
}
// Counts are real counts (a genuine 0 is shown as 0). Time and averages are `null` until there is something measured or rated: the page then says "Not enough data".
export function speakingStats(sessions) {
  const list = Array.isArray(sessions) ? sessions : [], done = (m) => list.filter(x => x.mode === m && x.status === 'completed').length;
  const secs = list.reduce((t, x) => t + speakingSecs(x), 0), crit = {};
  for (const k of R.CRIT_KEYS) { const b = list.map(x => x.selfAssessment && x.selfAssessment[k]).filter(v => typeof v === 'number'); crit[k] = b.length ? { avg: Math.round(b.reduce((t, v) => t + v, 0) / b.length * 10) / 10, n: b.length } : null }
  return { exam: done('exam'), practice: done('practice'), secs: secs > 0 ? secs : null, crit, rated: list.filter(x => x.selfAssessment && R.CRIT_KEYS.some(k => typeof x.selfAssessment[k] === 'number')).length, attempts: list.length };
}
const NED = 'Not enough data';
export const minutesText = secs => secs === null || secs === undefined ? NED : secs < 60 ? 'Under 1 min' : `${Math.round(secs / 60)} min`;
export function statsHtml(st) {
  const cell = (v, l, sub = '') => `<div class="sp-stat"><b>${v}</b><span>${l}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const crit = R.CRIT_KEYS.map(k => { const c = st.crit[k]; return `<li><span>${esc(R.CRIT_NAME[k])}</span><b class="${c ? '' : 'sp-ned'}">${c ? c.avg.toFixed(1) : NED}</b>${c ? `<small>${c.n} rating${c.n === 1 ? '' : 's'}</small>` : ''}</li>` }).join('');
  return `<section class="sp-ov" aria-label="Speaking overview of all saved attempts"><div class="sp-ov-top">${cell(st.exam, 'Exam tests completed')}${cell(st.practice, 'Practice sessions completed')}${cell(`<span class="${st.secs === null ? 'sp-ned' : ''}">${minutesText(st.secs)}</span>`, 'Speaking time measured', 'By the app\u2019s timers')}</div>
   <div class="sp-ov-crit"><h3>Self-assessment averages</h3><ul>${crit}</ul>${st.rated ? `<p class="mute">Average of your own ratings across ${st.rated} rated attempt${st.rated === 1 ? '' : 's'}. Not an official score.</p>` : `<p class="mute">${NED}: averages appear once you save a self-assessment.</p>`}</div>
   <p class="mute sp-ov-note">Covers all ${st.attempts} saved attempt${st.attempts === 1 ? '' : 's'} on this device, whatever the filters below. Time comes from the app\u2019s timers; recordings are never saved. Calculated each time you open this tab and not stored.</p></section>`;
}
export { contentOf };
