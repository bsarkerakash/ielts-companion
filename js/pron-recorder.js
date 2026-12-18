// Pronunciation Academy part 4A-2: local-only Voice Recorder for the Shadowing Studio (MediaRecorder).
// Privacy: audio never leaves the device and is never persisted. Chunks live in memory, playback uses a blob: ObjectURL, and
// nothing is written to localStorage, IndexedDB, backup files or the Study Planner. No fetch / upload code exists in this file.
// Cleanup: microphone tracks are stopped as soon as recording stops; every ObjectURL is revoked on re-record, delete, dispose.
// createRecorder(deps) is injectable for Node tests (mediaDevices, MediaRecorder, URL, Blob, setTimeout, clearTimeout, maxSeconds).
export const MAX_SECONDS = 120;
export const MESSAGES = {
  unsupported: 'Recording is not available in this browser or app (it needs a microphone and a secure page). You can still play the model and say the answer aloud.',
  denied: 'Microphone permission was denied. Allow microphone access for this site or app in your browser or Android settings, then press Record again. Nothing was recorded.',
  'no-mic': 'No microphone was found. Connect or enable one, then try again.',
  busy: 'The microphone is being used by another app or tab. Close it and try again.',
  failed: 'Recording could not start. Try again.',
  'no-data': 'Nothing was captured. Speak for a moment before pressing Stop, then try again.',
  limit: 'Recording stopped at the 2-minute limit. Your recording is ready to play.',
};
export const errorCode = e => {
  const n = e && e.name;
  if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') return 'denied';
  if (n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'DevicesNotFoundError') return 'no-mic';
  if (n === 'NotReadableError' || n === 'AbortError' || n === 'TrackStartError') return 'busy';
  return 'failed';
};

export function createRecorder(d = {}) {
  const md = () => d.mediaDevices !== undefined ? d.mediaDevices : globalThis.navigator?.mediaDevices;
  const MR = () => d.MediaRecorder !== undefined ? d.MediaRecorder : globalThis.MediaRecorder;
  const U = () => d.URL || globalThis.URL, B = d.Blob || globalThis.Blob;
  const setT = d.setTimeout || globalThis.setTimeout, clrT = d.clearTimeout || globalThis.clearTimeout, max = d.maxSeconds ?? MAX_SECONDS;
  const items = new Map(), subs = new Set(); let cur = null, gen = 0;
  const emit = (id, note) => subs.forEach(f => { try { f(id, note || null); } catch { /* a bad listener must not break cleanup */ } });
  const supported = () => !!(md()?.getUserMedia && MR());
  const stopTracks = s => { try { s?.getTracks?.().forEach(t => { try { t.stop(); } catch { /* already stopped */ } }); } catch { /* no tracks */ } };
  const revoke = id => { const it = items.get(id); if (it) { try { U().revokeObjectURL(it.url); } catch { /* ignore */ } items.delete(id); } };
  const fail = (code, id) => { if (id) emit(id, { code }); return { ok: false, code, message: MESSAGES[code] || MESSAGES.failed }; };

  // {status:'idle'|'requesting'|'recording'|'stopping'|'ready', url}
  const get = id => cur && cur.id === id ? { status: cur.status, url: null } : items.has(id) ? { status: 'ready', url: items.get(id).url } : { status: 'idle', url: null };

  function finish(c) {
    if (c.done) return; c.done = true; clrT(c.timer); stopTracks(c.stream); if (cur === c) cur = null;
    if (c.cancelled) return;
    if (!c.chunks.length) return emit(c.id, { code: 'no-data' });
    revoke(c.id);
    try { items.set(c.id, { url: U().createObjectURL(new B(c.chunks, { type: c.mr?.mimeType || 'audio/webm' })) }); } catch { return emit(c.id, { code: 'failed' }); }
    emit(c.id, c.limit ? { code: 'limit' } : null);
  }

  async function start(id) {
    if (!supported()) return fail('unsupported', id);
    if (cur && cur.status === 'requesting') return { ok: false, code: 'waiting', message: '' };
    if (cur) stop();
    const my = ++gen, c = cur = { id, status: 'requesting', stream: null, mr: null, chunks: [] };
    emit(id);
    let stream;
    try { stream = await md().getUserMedia({ audio: true }); }
    catch (e) { if (cur === c) cur = null; return fail(errorCode(e), id); }
    if (gen !== my || cur !== c) { stopTracks(stream); return { ok: false, code: 'cancelled', message: '' }; } // left the tab while the prompt was open
    let mr;
    try { mr = new (MR())(stream); mr.ondataavailable = e => { if (e.data && e.data.size) c.chunks.push(e.data); }; mr.onstop = () => finish(c); mr.onerror = () => { c.failed = true; stop(); }; mr.start(); }
    catch { stopTracks(stream); cur = null; return fail('failed', id); }
    c.stream = stream; c.mr = mr; c.status = 'recording';
    revoke(id); // re-record: the old playback URL is released as soon as the new take begins
    c.timer = setT(() => { c.limit = true; stop(); }, max * 1000);
    emit(id);
    return { ok: true };
  }

  // Stops the take and releases the microphone at once; the recording appears when the recorder flushes its data.
  function stop() {
    const c = cur; if (!c) return false;
    if (c.status === 'requesting') { gen++; cur = null; emit(c.id); return true; }
    if (c.status === 'stopping') return true;
    clrT(c.timer); stopTracks(c.stream); c.status = 'stopping'; emit(c.id);
    try { if (c.mr.state !== 'inactive') c.mr.stop(); else finish(c); } catch { finish(c); }
    return true;
  }
  const discard = id => { if (items.has(id)) { revoke(id); emit(id); } };

  // Leaving the tab or page: cancel any take, stop the microphone, revoke every URL, forget everything.
  function dispose() {
    gen++; const c = cur, ids = [...items.keys()];
    if (c) { c.cancelled = true; c.done = true; clrT(c.timer); if (c.mr) { c.mr.ondataavailable = null; c.mr.onerror = null; try { if (c.mr.state !== 'inactive') c.mr.stop(); } catch { /* ignore */ } } stopTracks(c.stream); cur = null; ids.push(c.id); }
    ids.forEach(revoke); ids.forEach(id => emit(id));
  }
  const subscribe = f => { subs.add(f); return () => subs.delete(f); };
  return { supported, get, start, stop, discard, dispose, subscribe };
}
