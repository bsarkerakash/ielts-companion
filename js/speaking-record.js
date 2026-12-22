// Speaking Tests, Step 1B-3: optional session audio recording for the Exam and Practice runners.
// Privacy: audio lives only in this tab's memory (the recorder keeps chunks, playback uses a blob: object URL). It is never written to localStorage,
// IndexedDB, backups or `ielts_speaking_v1`, and never uploaded. The recorder is js/pron-recorder.js (shared, unchanged); this file adds Speaking wording and markup.
// Pure builders: no DOM access, so Node tests can run them. Recording is off until the person turns it on, and nothing here can block a timer or a save.
import { createRecorder, errorCode } from './pron-recorder.js';

export const MAX_SECONDS = 150;
export const NOTICE = 'Recording is optional and stays in this tab\u2019s memory only. It is not saved to this device, not uploaded and not in backups. It is lost when you leave this page, reload, close the app, or press Re-record or Delete.';
export const LIMITS_NOTE = 'Recordings stop automatically at 2.5 minutes, when the app goes to the background, or when you leave the question. Playback quality depends on your browser or phone.';
export const MESSAGES = {
  unsupported: 'Recording is not available here (it needs a microphone, a browser or app that supports it, and a secure page). Everything else still works: say your answers aloud.',
  denied: 'Microphone permission was denied, so nothing was recorded. To record, allow microphone access for this site or app in your browser or Android settings, then press Record again. You can carry on without recording.',
  'no-mic': 'No microphone was found. Connect or enable one, then press Record again, or carry on without recording.',
  busy: 'The microphone is being used by another app or tab. Close it and try again, or carry on without recording.',
  failed: 'Recording could not start. Try again, or carry on without recording.',
  'no-data': 'Nothing was captured. Speak for a moment before pressing Stop, then try again.',
  limit: 'Recording stopped at the 2.5-minute limit. What you recorded is ready to play.',
  background: 'Recording stopped because the app went to the background. What you recorded so far is ready to play.',
};
export const messageOf = code => MESSAGES[code] || MESSAGES.failed;
export { errorCode };
// One memory slot per answer: Exam = one per question; Practice = one per question and attempt (so earlier attempts can be replayed in the comparison).
export const recKey = (mode, id, attempt = 1) => mode === 'exam' ? `exam:${id}` : `practice:${id}@${attempt}`;
export const parseKey = key => { const m = /^(exam|practice):(.+?)(?:@(\d+))?$/.exec(String(key || '')); return m ? { mode: m[1], id: m[2], attempt: m[3] ? Number(m[3]) : 1 } : null };

export const speakingRecorder = (deps = {}) => createRecorder({ maxSeconds: MAX_SECONDS, ...deps });

const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const btn = (a, key, label, cls = 'clr') => `<button type="button" class="${cls}" data-rec="${a}" data-key="${esc(key)}">${label}</button>`;

// state = {status:'idle'|'requesting'|'recording'|'stopping'|'ready', url}; note = {code} | null. readOnly: playback and Delete only (review screens).
export function recPanelHtml({ key, supported, on, state, note, readOnly = false }) {
  const st = (state && state.status) || 'idle', url = state && state.url, msg = note && note.code ? messageOf(note.code) : '';
  const wrap = inner => `<div class="spr-rec" data-panel="${esc(key)}" data-status="${st}" data-ro="${readOnly ? 1 : 0}"><p class="spr-rec-h"><b>Voice recording</b> <span class="spr-rec-tag">optional</span></p>${inner}</div>`;
  if (!supported) return wrap(`<p class="spr-rec-msg" role="status">${esc(MESSAGES.unsupported)}</p>`);
  if (!on) return readOnly && st !== 'ready' ? '' : wrap(`${readOnly ? '' : `<p class="mute">${esc(NOTICE)}</p><div class="spr-actions">${btn('enable', key, 'Turn on recording')}</div>`}`);
  const status = { idle: 'Ready. Press Record when you start speaking.', requesting: 'Waiting for microphone permission\u2026', recording: '\u25CF Recording\u2026 press Stop when you finish.', stopping: 'Finishing the recording\u2026', ready: 'Recording ready. It will be lost when you leave this page.' }[st];
  const statusTxt = readOnly && st === 'idle' ? 'No recording for this question.' : status;
  let ctl = '';
  if (!readOnly && st === 'idle') ctl = btn('start', key, 'Record', 'go');
  else if (st === 'requesting') ctl = btn('stop', key, 'Cancel');
  else if (st === 'recording') ctl = btn('stop', key, 'Stop', 'go');
  else if (st === 'ready') ctl = `<audio controls preload="metadata" src="${esc(url)}" aria-label="Playback of your recording"></audio>${readOnly ? '' : btn('start', key, 'Re-record')}${btn('delete', key, 'Delete recording')}`;
  return wrap(`<p class="spr-rec-st" role="status">${statusTxt}</p>${msg ? `<p class="spr-rec-msg" role="alert">${esc(msg)}</p>` : ''}<div class="spr-actions">${ctl}</div>${readOnly ? '' : `<p class="mute">${esc(NOTICE)}</p><p class="mute">${esc(LIMITS_NOTE)}</p>`}`);
}
// Recordings still in memory, listed on the final screens. clips = [{label, url}].
export const clipsHtml = clips => clips && clips.length ? `<section class="spr-clips"><h4>Your recordings (this visit only)</h4><p class="spr-rec-msg">Listen now: these recordings are lost when you leave this page, reload or close the app. They were never saved.</p>
  <ul class="spr-list">${clips.map(c => `<li><b>${esc(c.label)}</b><audio controls preload="metadata" src="${esc(c.url)}" aria-label="${esc(c.label)}"></audio></li>`).join('')}</ul></section>` : '';
export const leaveWarning = n => `You have ${n} recording${n === 1 ? '' : 's'} in memory. ${n === 1 ? 'It' : 'They'} will be lost if you leave now and cannot be recovered. Leave anyway?`;
