// Speaking Tests, Step 1B-2: Exam Mode and Practice Mode runners. Loaded on demand by speaking.js (`begin`), replaces the hub in the same view; no new route.
// All saving goes through speaking-core.js (`ielts_speaking_v1`): answers/notes via saveAnswer, cursor + timestamps + flags via setRun, finish via completeSession.
// Step 2A-1a: the finish screens of both modes show a session review (parts, notes), the 4-criterion self-assessment with notes (saved by setSelfAssessment) and an indicative summary built only from the person's ratings, notes and timer durations.
// Step 2A-2: cross-module bridges (js/speaking-bridge.js): Save cue card / outline to Library, Add words to Vocabulary Bank, Send a mistake to the Notebook and a Pronunciation Academy link. They call the other modules' public APIs; nothing here writes to their storage directly.
// Step 1B-3: optional voice recording (js/speaking-record.js) keeps audio in this tab's memory only; typed text and numbers are all that reach storage. IndexedDB, the Notebook, the Personal Library and Progress & Analytics are not touched.
import * as Bank from './qbank/index.js';
import { speakingStore, LIMITS, CRITERIA, CRITERIA_LABEL } from './speaking-core.js';
import * as R from './speaking-run-core.js';
import { speak, stop as stopVoice, canSpeak } from './speech.js';
import * as Bridge from './speaking-bridge.js';
import { speakingRecorder, recPanelHtml, recKey, parseKey, clipsHtml, leaveWarning, messageOf } from './speaking-record.js';

const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BN = t => `<span class="bn">${t}</span>`;
const GUIDE = { 1: 'A good answer is about 20\u201330 seconds.', 2: 'Speak for the full one to two minutes.', 3: 'A good answer is about 40\u201360 seconds.' };
const BANDS = ['', ...Array.from({ length: 13 }, (_, i) => (3 + i / 2).toFixed(1))];

// The study content of one set, in the shape the runners use.
export function contentOf(B, testId) {
  const t = B.getTest(testId); if (!t) return null;
  return { title: t.title, attribution: (t.meta && t.meta.attribution) || '', units: B.listUnits({ module: 'speaking', testId }).map(u => ({ number: u.number, title: u.title, topic: u.topic || '', items: B.query({ module: 'speaking', unitId: u.id }) })) };
}

/* ---------- pure builders (no DOM access; tested in Node) ---------- */
export const cueHtml = it => it && it.cueCard ? `<div class="sp-cue spr-cue"><p><b>${esc(it.cueCard.topic)}</b></p><p>You should say:</p><ul>${it.cueCard.points.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
export const cueSaveHtml = it => it && it.cueCard ? `<p class="spr-brgrow">${Bridge.libButton('cue', it.id)}</p>` : '';
export const outlineSaveHtml = (it, sp) => it && it.cueCard && sp && sp.outline && sp.outline.length ? `<p class="spr-brgrow">${Bridge.libButton('outline', it.id)}</p>` : '';
export const linesHtml = (lines, canSay) => lines.length ? `<div class="spr-exam"><p class="spr-who">Examiner</p>${lines.map(l => `<p>${esc(l)}</p>`).join('')}${canSay ? '<button type="button" class="clr spr-say" data-say>Listen</button>' : ''}</div>` : '';
export const padHtml = (id, a, f, label, rows = 4) => `<label class="spr-pad"><span>${esc(label)}</span><textarea data-f="${f}" data-id="${esc(id)}" rows="${rows}" maxlength="${f === 'notes' ? LIMITS.notes : LIMITS.text}">${esc((a && a[f]) || '')}</textarea><small data-count="${f}"></small></label>`;
export const helpHtml = (sp, id) => !sp ? '' : `<details class="spr-help"><summary>Prompt help (hint, vocabulary, ideas)</summary>
  ${sp.hint ? `<p>${esc(sp.hint.en)}</p><p class="bn">${esc(sp.hint.bn)}</p>` : ''}
  ${sp.vocab && sp.vocab.length ? `<h5>Useful vocabulary</h5><ul class="sp-words">${sp.vocab.map(x => `<li><b>${esc(x.w)}</b>${BN(esc(x.bn))}</li>`).join('')}</ul>` : ''}
  ${sp.coll && sp.coll.length ? `<h5>Collocations</h5><ul class="sp-coll">${sp.coll.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
  ${sp.ideas && sp.ideas.length ? `<h5>Idea prompts</h5><ul class="sp-ideas">${sp.ideas.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
  ${id && ((sp.hard && sp.hard.length) || (sp.vocab && sp.vocab.length)) ? `<p class="spr-brgrow">${Bridge.vocabButton(id)}</p>` : ''}</details>`;
export const outlineHtml = sp => sp && sp.outline && sp.outline.length ? `<section class="spr-outline"><h4>Band 8+ outline</h4><ol class="sp-outline">${sp.outline.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
  <p class="mute">These are moves for developing an answer in your own words, not a script to memorise.</p></section>` : '';
export function compareHtml(rows, support) {
  if (!rows.length) return '';
  const cell = (r, f) => `<td>${f(r)}</td>`, last = rows[rows.length - 1], prev = rows.length > 1 ? rows[rows.length - 2] : null;
  const unused = ((support && support.vocab) || []).map(x => x.w).filter(w => !last.used.includes(w)).slice(0, 4);
  return `<section class="spr-compare"><h4>Compare your answers</h4><div class="spr-tablewrap"><table><thead><tr><th scope="col">Measure</th>${rows.map(r => `<th scope="col">${esc(r.label)}</th>`).join('')}</tr></thead><tbody>
    <tr><th scope="row">Words typed</th>${rows.map(r => cell(r, x => x.words)).join('')}</tr>
    <tr><th scope="row">Speaking time</th>${rows.map(r => cell(r, x => x.secs ? R.mmss(x.secs) : '\u2014')).join('')}</tr>
    <tr><th scope="row">Words per minute</th>${rows.map(r => cell(r, x => x.wpm ?? '\u2014')).join('')}</tr>
    <tr><th scope="row">Useful phrases used</th>${rows.map(r => cell(r, x => x.used.length ? x.used.map(esc).join(', ') : '\u2014')).join('')}</tr>
    ${rows.some(r => r.url) ? `<tr><th scope="row">Recording</th>${rows.map(r => cell(r, x => x.url ? `<audio controls preload="metadata" src="${esc(x.url)}" aria-label="Playback of ${esc(x.label)}"></audio>` : '\u2014')).join('')}</tr>` : ''}</tbody></table></div>
    ${prev ? `<p class="spr-delta">Since ${esc(prev.label)}: words ${R.deltaText(prev.words, last.words, 'words')}, useful phrases ${R.deltaText(prev.used.length, last.used.length, 'phrases')}${prev.secs && last.secs ? `, time ${R.deltaText(prev.secs, last.secs, 's')}` : ''}.</p>` : ''}
    ${unused.length ? `<p class="mute">Not used yet: ${unused.map(esc).join(', ')}. Try one or two on your next attempt.</p>` : ''}
    <details class="spr-texts"><summary>Read the typed answers</summary>${rows.map(r => `<h5>${esc(r.label)}</h5><p class="spr-textcopy">${r.text ? esc(r.text) : '<em>Nothing typed.</em>'}</p>`).join('')}</details></section>`;
}
const dots = (list, cur, attr) => `<nav class="spr-dots" aria-label="Questions">${list.map(x => `<button type="button" ${attr}="${esc(x.v)}" aria-label="${esc(x.label)}"${x.v === cur ? ' aria-current="step"' : ''}${x.on ? ' class="on"' : ''}>${esc(x.n)}</button>`).join('')}</nav>`;
export const reviewHtml = sum => `<section class="spr-review"><h3>Review your exam</h3><p class="mute">Open any question to look at it again or add notes. Part 2 timing cannot be repeated from here.</p>
  <div class="spr-tablewrap"><table><thead><tr><th scope="col">Question</th><th scope="col">Status</th><th scope="col">Time</th><th scope="col"><span class="sr">Actions</span></th></tr></thead><tbody>
  ${sum.rows.map(r => `<tr><td><b>Part ${r.part} \u00B7 ${r.part === 2 ? 'Cue card' : `Q${r.n}`}</b> ${r.flagged ? '<span class="spr-flag" title="Flagged">\u2691 Flagged</span>' : ''}<br>${esc(r.prompt)}${r.notes ? `<br><small class="mute">Notes: ${esc(r.notes.slice(0, 90))}${r.notes.length > 90 ? '\u2026' : ''}</small>` : ''}</td>
   <td><span class="spr-st ${r.status === 'Answered' ? 'ok' : r.status === 'Skipped' ? 'sk' : 'nr'}">${r.status}</span></td><td>${r.secs ? R.mmss(r.secs) : '\u2014'}</td><td><button type="button" class="clr" data-look="${esc(r.id)}">Open</button></td></tr>`).join('')}</tbody></table></div>
  <p class="spr-tally"><b>${sum.answered}</b> answered \u00B7 <b>${sum.skipped}</b> skipped \u00B7 <b>${sum.notReached}</b> not reached \u00B7 <b>${sum.flagged}</b> flagged</p>
  <div class="spr-actions"><button type="button" class="go" data-act="finish">Finish exam</button><button type="button" class="clr" data-act="exit">Save and exit</button></div></section>`;
/* ---------- Step 2A-1a: post-session review, self-assessment and indicative summary (text, ratings and timer durations only) ---------- */
const bandOptions = sel => { const list = sel && !BANDS.includes(sel) ? [...BANDS, sel].sort() : BANDS; return list.map(b => `<option value="${b}"${b === sel ? ' selected' : ''}>${b || 'Not rated'}</option>`).join('') };
const stat = (n, l) => `<div class="sp-stat"><b>${n}</b><span>${l}</span></div>`;
// Completed parts, time measured by the timers, and every note the person wrote. `model` = R.reviewModel(...).
export function sessionReviewHtml(model) {
  if (!model || !model.total) return '';
  const exam = model.mode === 'exam', noted = model.rows.filter(r => r.notes);
  return `<section class="spr-sreview" aria-labelledby="spr-sr-h"><h4 id="spr-sr-h">Session review</h4>
   <div class="spr-tablewrap"><table><thead><tr><th scope="col">Part</th><th scope="col">${exam ? 'Questions answered' : 'Questions attempted'}</th><th scope="col">${exam ? 'Time answering' : 'Latest attempts'}</th><th scope="col">With notes</th></tr></thead><tbody>
   ${model.parts.map(p => `<tr><th scope="row">Part ${p.part} <small>${esc(p.name)}</small><br><span class="spr-st ${p.complete ? 'ok' : 'sk'}">${p.complete ? 'Completed' : 'Partly done'}</span></th><td>${p.done} of ${p.total}</td><td>${p.secs ? R.mmss(p.secs) : '\u2014'}</td><td>${p.withNotes}</td></tr>`).join('')}</tbody></table></div>
   <p class="mute">Times are what this app\u2019s timers measured. Nothing is analysed from your voice.</p>
   <h5>Your notes</h5>${noted.length ? `<ul class="spr-list spr-notelist">${noted.map(r => `<li><b>${esc(r.label)}</b>${r.flagged ? ' <span class="spr-flag">\u2691 Flagged</span>' : ''}<small class="mute">${esc(r.prompt)}</small><p class="spr-notetext">${esc(r.notes)}</p></li>`).join('')}</ul>` : '<p class="mute">You did not write any notes in this session.</p>'}</section>`;
}
// The four ratings and notes exactly as saved, then the indicative summary built from them and the timers.
export function savedRatingsHtml(sa, model, readOnly = false) {
  const v = R.ratingsView(sa), lines = R.indicativeLines(v, model, readOnly);
  const body = v.any ? `<ul class="spr-ratings">${v.rows.map(r => `<li><b>${esc(r.name)}</b><span class="spr-band">${r.band === null ? 'Not rated' : r.band.toFixed(1)}</span>${r.note ? `<p class="spr-notetext">${esc(r.note)}</p>` : ''}</li>`).join('')}</ul>${v.comment ? `<p class="spr-notetext"><b>Comment:</b> ${esc(v.comment)}</p>` : ''}` : '<p class="mute">Nothing saved yet.</p>';
  return `<section class="spr-saved-ratings" aria-labelledby="spr-rt-h"><h4 id="spr-rt-h">${readOnly ? 'Saved ratings' : 'Your saved ratings'}</h4>${body}
   <div class="spr-indic"><h5>Indicative summary</h5><ul>${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul><p class="mute">${esc(R.INDICATIVE_NOTE)}</p></div></section>`;
}
export function assessFormHtml(sa, errors = {}, note = '') {
  const s = sa || {}, notes = s.notes || {}, v = k => s[k] === null || s[k] === undefined ? '' : Number(s[k]).toFixed(1);
  return `<form class="spr-sa" data-sa novalidate><h4>Self-assessment (optional)</h4><p class="mute">Rate yourself honestly against the four criteria and add a note about what you noticed. This is your own estimate, not an official score.</p>
   ${CRITERIA.map(k => `<fieldset class="spr-crit"><legend>${esc(CRITERIA_LABEL[k])}</legend><p class="mute">${esc(R.CRIT_GUIDE[k])}</p>
    <label>Band<select name="${k}"${errors[k] ? ' aria-invalid="true"' : ''}>${bandOptions(v(k))}</select>${errors[k] ? `<small class="err">${esc(errors[k])}</small>` : ''}</label>
    <label>Your notes (optional)<textarea name="note_${k}" rows="2" maxlength="${LIMITS.critNote}"${errors['note_' + k] ? ' aria-invalid="true"' : ''}>${esc(notes[k] || '')}</textarea>${errors['note_' + k] ? `<small class="err">${esc(errors['note_' + k])}</small>` : ''}</label></fieldset>`).join('')}
   <label>Comment<textarea name="comment" rows="3" maxlength="${LIMITS.comment}">${esc(s.comment || '')}</textarea></label>
   <div class="spr-actions"><button type="submit" class="go">Save self-assessment</button>${note ? `<span role="status" class="spr-saved">${esc(note)}</span>` : ''}</div></form>`;
}
export function summaryHtml(sum, ses, note = '', errors = {}, clips = [], model = null, bridge = '') {
  const sa = (ses && ses.selfAssessment) || null;
  return `<section class="spr-summary"><h3>Exam complete</h3><p>Well done. This summary is saved on this device with your notes. Recordings are never stored.</p>
   <div class="sp-stats">${stat(sum.answered + '/' + sum.total, 'Answered')}${stat(sum.skipped, 'Skipped')}${stat(R.mmss(sum.totalSecs), 'Time answering')}${stat(sum.part2Secs === null ? '\u2014' : R.mmss(sum.part2Secs), 'Part 2 speaking')}</div>
   <p class="mute">${sum.withNotes} question${sum.withNotes === 1 ? '' : 's'} with notes \u00B7 ${sum.flagged} flagged${sum.elapsedSecs !== null ? ` \u00B7 ${R.mmss(sum.elapsedSecs)} from start to finish` : ''}.</p>
   ${sessionReviewHtml(model)}${bridge}${assessFormHtml(sa, errors, note)}${savedRatingsHtml(sa, model)}
   ${clipsHtml(clips)}<div class="spr-actions"><button type="button" class="clr" data-act="exit">Back to Speaking tests</button><button type="button" class="clr" data-act="practise">Practise this set</button></div></section>`;
}
export const practiceSummaryHtml = (items, run, ses, clips = [], note = '', errors = {}, bridge = '') => {
  const tried = items.filter(it => (run.px[it.id] && (run.px[it.id].f || run.px[it.id].a > 1)) || (run.attempts[it.id] || []).length), sa = (ses && ses.selfAssessment) || null;
  const model = R.reviewModel(items, run, ses, 'practice');
  return `<section class="spr-summary"><h3>Practice finished</h3><p>${tried.length} of ${items.length} questions attempted${ses && ses.answers ? ` \u00B7 ${ses.answers.length} with saved notes or answers` : ''}.</p>
   ${tried.length ? `<ul class="spr-list">${tried.map(it => `<li><b>Part ${it.part} \u00B7 ${it.part === 2 ? 'Cue card' : `Q${it.n}`}</b>: ${R.px(run, it.id).a} attempt${R.px(run, it.id).a === 1 ? '' : 's'}</li>`).join('')}</ul>` : ''}
   ${sessionReviewHtml(model)}${bridge}${assessFormHtml(sa, errors, note)}${savedRatingsHtml(sa, model)}
   ${clipsHtml(clips)}<div class="spr-actions"><button type="button" class="clr" data-act="exit">Back to Speaking tests</button></div></section>`;
};
export function frameHtml({ title, mode, crumb, voice, canSay }) {
  return `<div class="lib sp spr" style="--m:#6d28d9"><header class="spr-head"><div><small>${mode === 'exam' ? 'Exam Mode' : 'Practice Mode'} \u00B7 Speaking</small><h1>${esc(title)}</h1><p class="spr-crumb" data-crumb>${esc(crumb || '')}</p></div>
   <div class="spr-tools">${canSay ? `<button type="button" class="clr" data-voice aria-pressed="${voice ? 'true' : 'false'}">Examiner voice: ${voice ? 'On' : 'Off'}</button>` : ''}<button type="button" class="clr" data-act="exit">Save and exit</button></div></header>
   <p class="sp-note spr-msg" role="status" data-msg hidden></p><p class="sr" role="status" aria-live="polite" data-live></p><div class="spr-body" data-body></div></div>`;
}

// One Exam screen. v = {steps, run, items, content, sum, ses, ans(id), now, look, canSay, saNote, saErrors}
export function examScreen(v) {
  const { steps, run, items } = v, s = steps[run.step] || { k: 'closing' }, item = id => items.find(x => x.id === id), now = v.now;
  const say = v.canSay, rp = (k, ro) => v.recPanel ? v.recPanel(k, ro) : '', part = n => `<h2 class="spr-part">Part ${n} <small>${esc(R.PART_NAME[n])}</small></h2>`;
  if (v.look) {
    const it = item(v.look); if (!it) return '';
    return `<section class="spr-card">${part(it.part)}<p class="spr-qhead">${it.part === 2 ? 'Cue card' : `Question ${it.n} of ${it.of}`}</p><h3 class="spr-prompt">${esc(it.cueCard ? it.cueCard.topic : it.prompt)}</h3>${cueHtml(it)}${cueSaveHtml(it)}
      ${padHtml(it.id, v.ans(it.id), 'notes', 'Your notes (only you see these)', 5)}${rp(recKey('exam', it.id), true)}<div class="spr-actions"><button type="button" class="go" data-act="back-review">Back to review</button></div></section>`;
  }
  switch (s.k) {
    case 'intro': return `<section class="spr-card">${part(s.part)}${linesHtml(R.examinerLines(s), say)}<div class="spr-actions"><button type="button" class="go" data-act="next">Begin Part ${s.part}</button></div></section>`;
    case 'bridge': return `<section class="spr-card">${linesHtml(R.examinerLines(s), say)}<div class="spr-actions"><button type="button" class="go" data-act="next">Continue to Part ${s.to}</button></div></section>`;
    case 'closing': return `<section class="spr-card">${linesHtml(R.examinerLines(s), say)}<div class="spr-actions"><button type="button" class="go" data-act="next">Review my exam</button></div></section>`;
    case 'review': return reviewHtml(v.sum);
    case 'summary': return summaryHtml(v.sum, v.ses, v.saNote, v.saErrors || {}, v.clips || [], R.reviewModel(items, run, v.ses, 'exam'), v.bridge || '');
    case 'p2intro': { const it = item(s.id); return `<section class="spr-card">${part(2)}${linesHtml(R.examinerLines(s), say)}${cueHtml(it)}<div class="spr-actions"><button type="button" class="go" data-act="next">Start 1 minute of preparation</button></div></section>`; }
    case 'prep': case 'speak': {
      const it = item(s.id), left = R.remainingMs(run, now), prep = s.k === 'prep';
      return `<section class="spr-card">${part(2)}<p class="spr-qhead">${prep ? 'Preparation time' : 'Speaking time'}</p>
       <div class="spr-clock" role="timer" aria-label="${prep ? 'Preparation time left' : 'Speaking time left'}"><b data-clock>${R.clock(left)}</b><span class="spr-bar"><i data-bar style="width:${Math.max(0, Math.min(100, left / s.ms * 100)).toFixed(1)}%"></i></span></div>
       ${prep ? '<p class="mute">Make notes if you wish. Speaking starts automatically when the minute ends.</p>' : `${linesHtml([R.P2_START_LINE], false)}`}${cueHtml(it)}${rp(recKey('exam', it.id))}
       ${padHtml(it.id, v.ans(it.id), 'notes', prep ? 'Your preparation notes (only you see these)' : 'Your notes', prep ? 6 : 4)}
       <div class="spr-actions"><button type="button" class="go" data-act="next">${prep ? 'I\u2019m ready \u2013 start speaking' : 'Finish speaking'}</button></div></section>`;
    }
    default: {
      const it = item(s.id), list = items.filter(x => x.part === s.part && !x.cueCard), prevOk = R.prevQuestion(steps, run.step) >= 0, flagged = run.flags.includes(it.id), last = s.n === s.of;
      return `<section class="spr-card">${part(s.part)}<p class="spr-qhead">Question ${s.n} of ${s.of} <span class="spr-elapsed" data-elapsed aria-hidden="true">0:00</span></p>
       <h3 class="spr-prompt">${esc(it.prompt)}</h3>${say ? '<button type="button" class="clr spr-say" data-say>Listen</button>' : ''}<p class="mute">${GUIDE[s.part] || ''} Speak your answer aloud.</p>${rp(recKey('exam', it.id))}
       ${dots(list.map(x => ({ v: String(R.stepOfItem(steps, x.id)), n: x.n, label: `Question ${x.n}`, on: run.seen.includes(x.id) })), String(run.step), 'data-goq')}
       <details class="spr-notes"><summary>Notes (optional)</summary>${padHtml(it.id, v.ans(it.id), 'notes', 'Quick notes for yourself', 3)}</details>
       <div class="spr-actions"><button type="button" class="clr" data-act="prev"${prevOk ? '' : ' disabled'}>Previous</button><button type="button" class="clr" data-act="flag" aria-pressed="${flagged}">${flagged ? '\u2691 Flagged' : 'Flag for review'}</button><button type="button" class="clr" data-act="skip">Skip</button>
       <button type="button" class="go" data-act="next">${last ? `Finish Part ${s.part}` : 'Next question'}</button></div></section>`;
    }
  }
}

// One Practice screen. v = {content, items, run, ses, ans(id), now, part, canSay, done}
export function practiceScreen(v) {
  const { items, run, now } = v;
  if (v.done) return practiceSummaryHtml(items, run, v.ses, v.clips || [], v.saNote, v.saErrors || {}, v.bridge || '');
  const cur = items.find(x => x.id === run.cur) || items[0], list = items.filter(x => x.part === cur.part), st = R.px(run, cur.id), sup = cur.meta && cur.meta.support, a = v.ans(cur.id);
  const think = cur.part === 2 && run.ph === 'think', lim = R.limitFor(cur.part, run.ph), state = R.timerState(run, cur.part, now), el = R.timerMs(run, now), shown = lim ? Math.max(0, lim - el) : el;
  const hist = run.attempts[cur.id] || [], rows = st.f ? R.compareAttempts(hist, { text: a.text, secs: st.s }, sup) : [];
  rows.forEach((r, i) => { const rs = v.recState && v.recState(recKey('practice', cur.id, i + 1)); if (rs && rs.status === 'ready') r.url = rs.url });
  const tabs = [1, 2, 3].filter(n => items.some(x => x.part === n));
  const tbtn = { idle: ['Start', 'start'], running: ['Pause', 'pause'], paused: ['Resume', 'start'], ended: ['', ''] }[state];
  return `<div class="spr-tabs" role="tablist" aria-label="Part">${tabs.map(n => `<button type="button" role="tab" data-part="${n}" aria-selected="${n === cur.part}">Part ${n}</button>`).join('')}</div>
   <section class="spr-card"><h2 class="spr-part">Part ${cur.part} <small>${esc(R.PART_NAME[cur.part])}</small></h2>
   <p class="spr-qhead">${cur.part === 2 ? 'Cue card' : `Question ${cur.n} of ${cur.of}`}${st.a > 1 ? ` \u00B7 attempt ${st.a}` : ''}</p><h3 class="spr-prompt">${esc(cur.cueCard ? cur.cueCard.topic : cur.prompt)}</h3>${cueHtml(cur)}${cueSaveHtml(cur)}
   ${v.canSay ? '<button type="button" class="clr spr-say" data-say>Listen</button>' : ''}<p class="mute">${GUIDE[cur.part]} Speak aloud, then press Finish attempt.</p>
   ${list.length > 1 ? dots(list.map(x => ({ v: x.id, n: x.n, label: `Question ${x.n}`, on: R.px(run, x.id).f })), cur.id, 'data-goi') : ''}
   <div class="spr-timer ${state}"><span class="spr-tl">${think ? 'Preparation' : cur.part === 2 ? 'Speaking' : 'Answer timer'}</span><div class="spr-clock" role="timer" aria-label="Practice timer"><b data-clock>${R.clock(shown)}</b>${lim ? `<span class="spr-bar"><i data-bar style="width:${Math.max(0, Math.min(100, shown / lim * 100)).toFixed(1)}%"></i></span>` : ''}</div>
   <div class="spr-actions">${state === 'ended' ? `<span class="spr-over">${think ? 'Preparation is over.' : 'Time is up.'}</span>` : `<button type="button" class="go" data-t="${tbtn[1]}">${tbtn[0]}</button>`}
   <button type="button" class="clr" data-t="reset"${state === 'idle' ? ' disabled' : ''}>Reset</button>${think ? '<button type="button" class="clr" data-t="skipprep">Skip preparation</button>' : ''}</div></div>
   ${v.recPanel ? v.recPanel(recKey('practice', cur.id, st.a)) : ''}${helpHtml(sup, cur.id)}
   ${padHtml(cur.id, a, 'notes', 'Scratchpad: ideas and notes (saved with this session)', 4)}${padHtml(cur.id, a, 'text', 'Your answer, typed or dictated (optional, used to compare attempts)', 5)}
   ${st.f ? `<div class="spr-after">${outlineHtml(sup)}${outlineSaveHtml(cur, sup)}${compareHtml(rows, sup)}<div class="spr-actions"><button type="button" class="go" data-act="retry">Retry this question</button>${list.indexOf(cur) < list.length - 1 ? '<button type="button" class="clr" data-act="pnext">Next question</button>' : ''}</div></div>`
     : `<div class="spr-actions"><button type="button" class="go" data-act="finish-attempt">Finish attempt</button><p class="mute">The Band 8+ outline unlocks after you finish an attempt.</p></div>`}
   </section><div class="spr-actions spr-foot"><button type="button" class="clr" data-act="finish-practice">Finish practice</button></div>`;
}

/* ---------- runner ---------- */
// begin(el, {testId, mode:'exam'|'practice', scope:'full'|'1'|'2'|'3', restart, onExit, store, now}): replaces `el`'s content with the runner.
export async function begin(el, { testId, mode, scope = 'full', restart = false, onExit = () => {}, store = speakingStore, now: clock = () => Date.now(), B = Bank } = {}) {
  const leave = () => { try { onExit() } catch {} };
  const fail = (msg) => { el.innerHTML = `<div class="lib sp"><div class="sp-note" role="status"><strong>${esc(msg)}</strong></div><div class="spr-actions"><button type="button" class="clr" data-back>Back to Speaking tests</button></div></div>`; el.querySelector('[data-back]').onclick = leave };
  try { if (B === Bank) await Bank.load('speaking') } catch {}
  const content = contentOf(B, testId), items = content ? R.itemsOf(content) : [];
  if (!content || !items.length) return fail('This set could not be loaded from the offline question bank. Your saved Speaking data is not affected.');
  const exam = mode === 'exam';
  if (restart) { const old = store.read().sessions.find(s => s.testId === testId && s.mode === mode && s.status === 'in-progress'); if (old) store.removeSession(old.id) }
  const started = store.startSession({ testId, mode });
  if (!started.ok) return fail(started.message || 'The session could not be started.');
  let ses = started.session, run = ses.run ? { ...R.emptyRun(ses.run.scope), ...ses.run } : null, notice = '', look = '', saNote = '', saErrors = {}, dead = false, lastCue = '', steps = [], fresh = !run;
  const pending = new Map(), root = document.createElement('div');
  // Step 1B-3: recordings are session memory only (never stored). `clips` = keys that currently hold a finished recording.
  const rec = speakingRecorder(), recSup = rec.supported(), recNotes = new Map(), clips = new Set(); let recOn = false, bgKey = '';
  const panel = (key, ro) => recPanelHtml({ key, supported: recSup, on: recOn, state: rec.get(key), note: recNotes.get(key) || null, readOnly: !!ro });
  const clipList = () => [...clips].map(k => { const p = parseKey(k), it = p && items.find(x => x.id === p.id), st = rec.get(k); if (!it || st.status !== 'ready') return null;
    return { label: `Part ${it.part} \u00B7 ${it.part === 2 ? 'Cue card' : `Question ${it.n}`}${p.mode === 'practice' && p.attempt > 1 ? ` \u00B7 attempt ${p.attempt}` : ''}`, url: st.url } }).filter(Boolean);
  const paint = key => root.querySelectorAll('[data-panel]').forEach(n => { if (n.dataset.panel === key) n.outerHTML = panel(key, n.dataset.ro === '1') });
  rec.subscribe((key, note) => {
    if (note) recNotes.set(key, { code: note.code }); else recNotes.delete(key);
    const st = rec.get(key).status; if (st === 'ready') { clips.add(key); if (!note && bgKey === key) { recNotes.set(key, { code: 'background' }); bgKey = '' } } else clips.delete(key);
    paint(key);
  });
  const stopRec = () => { try { rec.stop() } catch {} };
  const resumed = !!run;
  if (exam) {
    const sc = run && run.scope ? run.scope : scope;
    steps = R.buildSteps(content, sc);
    if (!run || run.step >= steps.length) { run = R.enterStep(R.emptyRun(sc), steps, 0, clock()); fresh = true }
    else if (ses.status === 'in-progress') { const r = R.resumeRun(run, steps, clock()); run = r.run; notice = r.notice || (resumed ? `Welcome back. You are at ${stepName(steps[run.step])}.` : '') }
  } else {
    const first = items.find(x => x.part === (ses.part || 1)) || items[0], keep = run && items.some(x => x.id === run.cur);
    run = keep ? { ...run, since: 0 } : R.gotoItem(R.emptyRun(''), first.id, first.part);
    if (!keep) fresh = true;
    if (resumed) notice = 'Welcome back. Your timer is paused and your notes are restored.';
  }
  const done = () => ses.status === 'completed';
  const item = id => items.find(x => x.id === id);
  const ans = id => { const a = ses.answers.find(x => x.itemId === id) || { text: '', notes: '' }, p = pending.get(id); return p ? { ...a, ...p } : a };
  const msg = text => { const m = root.querySelector('[data-msg]'); if (m) { m.hidden = !text; m.textContent = text || '' } };
  function stepName(s) { if (!s) return 'the start'; if (s.k === 'q') return `Part ${s.part}, question ${s.n}`; if (s.k === 'bridge') return `the move to Part ${s.to}`; if (s.part) return `Part ${s.part}`; return s.k === 'review' ? 'the review' : s.k === 'summary' ? 'the summary' : s.k === 'closing' ? 'the end of the test' : 'the next part' }
  const where = () => { const s = steps[run.step]; if (exam && s) return { part: s.part || (s.to || 0) || null, itemIndex: s.k === 'q' ? s.n - 1 : 0 }; const c = item(run.cur) || items[0]; return { part: c.part, itemIndex: c.n - 1 } };
  function persist() {
    if (done()) return true;
    const w = where(), r = store.setRun(ses.id, { run, part: w.part, itemIndex: w.itemIndex });
    if (r.ok) { if (r.session) ses = r.session; msg(''); return true }
    msg(`Not saved: ${r.message || 'storage error'}`); return false;
  }
  function flush() {
    for (const [id, p] of [...pending]) {
      const cur = ses.answers.find(x => x.itemId === id) || { text: '', notes: '' }, it = item(id);
      const r = store.saveAnswer(ses.id, { itemId: id, part: it ? it.part : undefined, text: 'text' in p ? p.text : cur.text, notes: 'notes' in p ? p.notes : cur.notes });
      if (r.ok) { if (r.session) ses = r.session; pending.delete(id) } else msg(`Not saved: ${r.message || 'storage error'}`);
    }
  }
  let saveT = 0; const later = () => { clearTimeout(saveT); saveT = setTimeout(() => { flush() }, 500) };
  const live = t => { const l = root.querySelector('[data-live]'); if (l) l.textContent = t };
  const sayLines = lines => { if (run.voice && canSpeak && lines.length) speak(lines) };
  let sayText = [], tEnter = clock();

  /* ---- Exam actions ---- */
  const leaveStep = (nr, i, nowT) => { // time bookkeeping when a step is left
    const s = steps[i]; if (!s) return nr;
    if (s.k === 'q') return R.addSecs(nr, s.id, R.secsOf(tEnter, nowT));
    if (s.k === 'speak') return R.addSecs(nr, s.id, Math.min(s.ms / 1000, R.secsOf((run.endsAt || nowT) - s.ms, nowT)));
    return nr;
  };
  function go(i, mark) {
    flush(); const t = clock(), s = steps[run.step]; if (!(s && steps[i] && s.id && steps[i].id === s.id)) stopRec(); // prep -> speak is the same question: a take in progress carries on
    let nr = leaveStep(run, run.step, t);
    if (mark === 'seen' && s && (s.k === 'q' || s.k === 'speak')) nr = R.markSeen(nr, s.id);
    if (mark === 'skip' && s && s.k === 'q') nr = R.markSkipped(nr, s.id);
    run = R.enterStep(nr, steps, i, t); tEnter = t; look = ''; persist(); render();
  }
  function finishExam() {
    flush(); stopRec(); run = R.enterStep(run, steps, steps.length - 1, clock()); persist();
    const r = store.completeSession(ses.id); if (r.ok && r.session) ses = r.session; else if (!r.ok) { msg(`Not saved: ${r.message}`); return }
    render();
  }
  function examAct(a) {
    const s = steps[run.step];
    if (a === 'next') return go(R.nextStep(steps, run.step), 'seen');
    if (a === 'skip') return go(R.nextStep(steps, run.step), 'skip');
    if (a === 'prev') { const p = R.prevQuestion(steps, run.step); if (p >= 0) go(p) ; return }
    if (a === 'flag' && s && s.id) { run = R.toggleFlag(run, s.id); persist(); return render() }
    if (a === 'finish') return finishExam();
    if (a === 'back-review') { flush(); look = ''; return render() }
    if (a === 'practise') { if (!leaveOk()) return; cleanup(); return begin(el, { testId, mode: 'practice', onExit, store, now: clock, B }) }
  }

  /* ---- Practice actions ---- */
  function timerAct(t) {
    const c = item(run.cur), n = clock();
    if (t === 'start') run = R.timerStart(run, n); else if (t === 'pause') run = R.timerPause(run, n); else if (t === 'reset') run = R.timerReset(run);
    else if (t === 'skipprep') run = R.toTalk(run);
    persist(); render();
  }
  function practiceAct(a) {
    const c = item(run.cur);
    if (a === 'finish-attempt') { flush(); stopRec(); run = R.finishAttempt(run, c.id, c.part, clock()); persist(); return render() }
    if (a === 'retry') { flush(); stopRec(); const text = ans(c.id).text; run = R.retryAttempt(run, c.id, c.part, text); const r = store.saveAnswer(ses.id, { itemId: c.id, part: c.part, text: '', notes: ans(c.id).notes }); if (r.ok && r.session) ses = r.session; persist(); return render() }
    if (a === 'pnext') { const list = items.filter(x => x.part === c.part), n = list[list.indexOf(c) + 1]; if (n) gotoItem(n.id) ; return }
    if (a === 'finish-practice') { if (!confirm(`Finish this practice session? Your notes and typed answers stay saved.${clips.size ? ' Recordings stay in memory until you leave this page.' : ''}`)) return; flush(); stopRec(); persist(); const r = store.completeSession(ses.id); if (r.ok && r.session) ses = r.session; return render() }
  }
  function gotoItem(id) { flush(); stopRec(); const it = item(id); if (!it) return; run = R.gotoItem(R.timerPause(run, clock()), id, it.part); persist(); render() }

  /* ---- recording (memory only) ---- */
  function recAct(a, key) {
    if (a === 'enable') { recOn = true; return render() }
    if (a === 'start') { try { rec.start(key).catch(() => {}) } catch {} return }        // errors arrive through the subscription as notes
    if (a === 'stop') return stopRec();
    if (a === 'delete') { rec.discard(key); recNotes.delete(key); clips.delete(key); paint(key) }
  }
  const leaveOk = () => !clips.size || confirm(leaveWarning(clips.size));

  /* ---- shell ---- */
  const crumb = () => exam ? `${R.scopeLabel(run.scope)} \u00B7 ${stepName(steps[run.step])}` : `Practice \u00B7 independent Parts 1\u20133 \u00B7 ${items.length} questions`;
  const sumNow = () => R.examSummary(items, run, ses.answers, ses);
  // Step 2A-2: bridges. The Notebook form lists this session's questions (an Exam limited to one part lists only that part); its text is kept in `nbDraft` so a repaint does not lose it.
  const nbDraft = Bridge.emptyDraft(), nbRows = () => R.reviewModel(exam && /^[123]$/.test(run.scope || '') ? items.filter(x => x.part === Number(run.scope)) : items, run, ses, exam ? 'exam' : 'practice').rows;
  const bridgeNow = () => Bridge.bridgeHtml({ rows: nbRows(), answers: ses.answers || [], draft: nbDraft, sa: ses.selfAssessment });
  const bctx = { items, title: content.title, rows: nbRows, answers: () => ses.answers || [], sessionId: () => ses.id, draft: nbDraft };
  function body() {
    const base = { steps, run, items, content, ses, ans, now: clock(), look, canSay: canSpeak, sum: sumNow(), saNote, saErrors, recPanel: panel, recState: k => rec.get(k), clips: clipList(), bridge: done() ? bridgeNow() : '' };
    return exam ? examScreen(base) : practiceScreen({ ...base, done: done() });
  }
  function counts() { root.querySelectorAll('textarea[data-f]').forEach(t => { const c = t.parentElement.querySelector('[data-count]'); if (c) c.textContent = `${t.value.length} / ${t.dataset.f === 'notes' ? LIMITS.notes : LIMITS.text}` }) }
  function render() {
    if (dead) return;
    const bodyEl = root.querySelector('[data-body]');
    bodyEl.innerHTML = body(); root.querySelector('[data-crumb]').textContent = crumb();
    if (notice) { msg(notice); notice = '' }
    counts();
    const s = steps[run.step], key = exam ? `${run.step}|${look}` : `${run.cur}|${done()}`, changed = key !== renderedKey;
    if (exam) {
      sayText = look ? [] : s && s.k === 'q' ? [item(s.id).prompt] : s && s.k === 'speak' ? [R.P2_START_LINE] : s && s.k === 'prep' ? [] : s ? R.examinerLines(s) : [];
      if (changed && !look) sayLines(sayText);
    } else if (!done()) { const c = item(run.cur); sayText = [c.cueCard ? c.cueCard.topic : c.prompt] }
    if (changed) { renderedKey = key; const f = s && s.k === 'prep' && !look ? bodyEl.querySelector('textarea') : bodyEl.querySelector('.spr-card,.spr-summary,.spr-tabs'); if (f) { if (!f.matches('textarea')) f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }) } }
    lastCue = ''; tick();
  }
  let renderedKey = '';

  /* ---- clock ---- */
  function tick() {
    if (dead) return; if (!root.isConnected) return cleanup();
    const n = clock();
    if (exam && !done()) {
      const s = steps[run.step];
      if (R.isTimed(s)) {
        const before = run, res = R.advanceTimed(run, steps, n);
        if (res.moved) {
          if (s.k === 'speak') stopRec(); let nr = res.run; if (s.k === 'speak') { nr = R.markSeen(R.addSecs(nr, s.id, s.ms / 1000), s.id); if (run.voice && canSpeak) speak(R.P2_END_LINE) } if (s.k === 'prep') sayLines([R.P2_START_LINE]);
          run = nr; tEnter = n; try { navigator.vibrate && navigator.vibrate(200) } catch {} persist(); return render();
        }
        const left = R.remainingMs(run, n), c = root.querySelector('[data-clock]'), b = root.querySelector('[data-bar]');
        if (c) c.textContent = R.clock(left); if (b) b.style.width = `${Math.max(0, Math.min(100, left / s.ms * 100)).toFixed(1)}%`;
        const cue = R.cueFor(left, s.ms); if (cue && cue !== lastCue) { lastCue = cue; live(`${s.k === 'prep' ? 'Preparation' : 'Speaking'}: ${cue}`) }
      } else if (s && s.k === 'q') { const e = root.querySelector('[data-elapsed]'); if (e) e.textContent = R.clock(clock() - tEnter) }
    } else if (!exam && !done()) {
      const c = item(run.cur), set = R.timerSettle(run, c.part, n);
      if (set.ended) { run = set.run; if (run.ph === 'think') { run = R.toTalk(run); notice = 'Preparation is over. Start the speaking timer when you are ready.' } persist(); live('Time is up.'); return render() }
      const lim = R.limitFor(c.part, run.ph), el = R.timerMs(run, n), shown = lim ? Math.max(0, lim - el) : el, ce = root.querySelector('[data-clock]'), b = root.querySelector('[data-bar]');
      if (ce) ce.textContent = R.clock(shown); if (b && lim) b.style.width = `${Math.max(0, Math.min(100, shown / lim * 100)).toFixed(1)}%`;
      const cue = run.since ? R.cueFor(shown, lim) : ''; if (cue && cue !== lastCue) { lastCue = cue; live(cue) }
    }
  }

  /* ---- events ---- */
  root.innerHTML = frameHtml({ title: content.title, mode, crumb: '', voice: run.voice, canSay: canSpeak });
  el.replaceChildren(root);
  root.addEventListener('click', e => {
    const lv = e.target.closest('a[data-leave]'); if (lv) { if (!leaveOk()) e.preventDefault(); return } // links to other modules: same recordings warning as Save and exit
    if (Bridge.onClick(e, bctx, root)) return;
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.voice !== undefined) { run = { ...run, voice: !run.voice }; if (!run.voice) stopVoice(); t.setAttribute('aria-pressed', String(run.voice)); t.textContent = `Examiner voice: ${run.voice ? 'On' : 'Off'}`; persist(); return }
    if (t.dataset.say !== undefined) return void (canSpeak && speak(sayText.length ? sayText : [''], t));
    if (t.dataset.act === 'exit') { if (!leaveOk()) return; cleanup(); return leave() }
    if (t.dataset.rec) return recAct(t.dataset.rec, t.dataset.key);
    if (t.dataset.look) { flush(); stopRec(); look = t.dataset.look; return render() }
    if (t.dataset.goq !== undefined) return go(Number(t.dataset.goq));
    if (t.dataset.goi !== undefined) return gotoItem(t.dataset.goi);
    if (t.dataset.part) { const n = items.find(x => x.part === Number(t.dataset.part)); return n && gotoItem(n.id) }
    if (t.dataset.t) return timerAct(t.dataset.t);
    if (t.dataset.act) return exam ? examAct(t.dataset.act) : practiceAct(t.dataset.act);
  });
  root.addEventListener('change', e => { Bridge.onChange(e, bctx) });
  root.addEventListener('input', e => {
    if (Bridge.onInput(e, bctx)) return;
    const t = e.target; if (!t.matches || !t.matches('textarea[data-f]')) return;
    const p = pending.get(t.dataset.id) || {}; p[t.dataset.f] = t.value; pending.set(t.dataset.id, p); counts(); later();
  });
  root.addEventListener('submit', e => {
    if (Bridge.onSubmit(e, bctx)) return;
    if (!e.target.matches('[data-sa]')) return; e.preventDefault();
    const f = e.target, input = { comment: f.elements.comment.value, notes: {} }; for (const k of CRITERIA) { input[k] = f.elements[k].value; input.notes[k] = f.elements['note_' + k].value }
    const r = store.setSelfAssessment(ses.id, input);
    if (r.ok) { if (r.session) ses = r.session; saErrors = {}; saNote = 'Saved on this device.' } else { saErrors = r.errors || {}; saNote = ''; msg(r.message || 'Not saved') }
    render();
  });
  const onVis = () => { if (document.hidden) { flush(); stopVoice(); if (rec.get(curKey()).status === 'recording') bgKey = curKey(), stopRec() } else tick() };
  const curKey = () => { const s = steps[run.step]; if (exam) return s && s.id ? recKey('exam', s.id) : ''; const c = item(run.cur); return c ? recKey('practice', c.id, R.px(run, c.id).a) : '' };
  const onBefore = e => { if (clips.size) { e.preventDefault(); e.returnValue = '' } };
  const onHide = () => { flush() };
  const onFocus = () => tick();
  document.addEventListener('visibilitychange', onVis); addEventListener('pagehide', onHide); addEventListener('pageshow', onFocus); addEventListener('focus', onFocus); addEventListener('hashchange', onGone); addEventListener('beforeunload', onBefore);
  const timer = setInterval(tick, 250);
  function onGone() { if (!root.isConnected) cleanup() }
  function cleanup() {
    if (dead) return; flush(); clearTimeout(saveT);
    if (!done()) { run = exam ? { ...run, leftAt: clock() } : R.timerPause(run, clock()); persist() } // exam timers keep running on their timestamps; practice pauses
    dead = true; clearInterval(timer); stopVoice();
    document.removeEventListener('visibilitychange', onVis); removeEventListener('pagehide', onHide); removeEventListener('pageshow', onFocus); removeEventListener('focus', onFocus); removeEventListener('hashchange', onGone); removeEventListener('beforeunload', onBefore);
    try { rec.dispose() } catch {} // releases the microphone and revokes every playback URL: all recordings are gone
  }
  if (fresh) persist();
  render();
}
