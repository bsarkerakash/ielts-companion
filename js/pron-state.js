// Pronunciation Academy: saved "Practiced" and "Difficult" (bookmark) state per phoneme id.
// Storage: localStorage only, like vocabAccent, grammar:filters and planner:timer. No IndexedDB or schema change.
// Not part of backup/restore/erase (a small personal marker, same as the other localStorage settings).
// Keys: 'pron:practiced' = {v:1, items:{[id]:{n, last}}}  (n = times marked, last = Date.now());
//       'pron:difficult' = {v:1, ids:[id,...]}
// Damaged or missing data reads as empty; writes never throw and return {ok}. Only ids that exist in pron-data.js can be saved.
import { hasPhoneme } from './pron-data.js';

export const KEY_PRACTICED = 'pron:practiced';
export const KEY_DIFFICULT = 'pron:difficult';

const ID = /^[\p{L}\p{M}\p{N}_\u02D0-]{1,24}$/u; // shape check on read; membership is checked on write

export function createPronState(d = {}) {
  const store = () => { try { return d.storage || globalThis.localStorage || null; } catch { return null; } };
  const now = d.now || Date.now;

  const read = key => { try { const s = store(); const o = s && JSON.parse(s.getItem(key) || 'null'); return o && typeof o === 'object' ? o : null; } catch { return null; } };
  const write = (key, val) => { try { const s = store(); if (!s) return false; s.setItem(key, JSON.stringify(val)); return true; } catch { return false; } };

  // ---- Practiced ----
  const items = () => {
    const raw = read(KEY_PRACTICED)?.items, out = {};
    if (raw && typeof raw === 'object') for (const [id, r] of Object.entries(raw))
      if (ID.test(id) && r && Number.isFinite(r.n) && r.n > 0) out[id] = { n: Math.floor(r.n), last: Number.isFinite(r.last) ? r.last : 0 };
    return out;
  };
  const savePracticed = it => write(KEY_PRACTICED, { v: 1, items: it });

  const getPracticed = () => items();
  const isPracticed = id => !!items()[id];
  const practicedCount = () => Object.keys(items()).filter(hasPhoneme).length;
  function markPracticed(id) {
    if (!hasPhoneme(id)) return { ok: false, code: 'unknown-id' };
    const it = items(), n = (it[id]?.n || 0) + 1;
    it[id] = { n, last: now() };
    return savePracticed(it) ? { ok: true, practiced: true, n } : { ok: false, code: 'storage' };
  }
  function clearPracticed(id) {
    const it = items(); delete it[id];
    return savePracticed(it) ? { ok: true, practiced: false } : { ok: false, code: 'storage' };
  }

  // ---- Difficult (bookmark) ----
  const ids = () => {
    const raw = read(KEY_DIFFICULT)?.ids;
    return Array.isArray(raw) ? [...new Set(raw.filter(x => typeof x === 'string' && ID.test(x)))] : [];
  };
  const saveDifficult = list => write(KEY_DIFFICULT, { v: 1, ids: list });

  const listDifficult = () => ids();
  const difficultCount = () => ids().filter(hasPhoneme).length; // only real phoneme ids, each counted once
  const isDifficult = id => ids().includes(id);
  function setDifficult(id, on) {
    if (!hasPhoneme(id)) return { ok: false, code: 'unknown-id' };
    const list = ids().filter(x => x !== id);
    if (on) list.push(id);
    return saveDifficult(list) ? { ok: true, difficult: !!on } : { ok: false, code: 'storage' };
  }
  const toggleDifficult = id => setDifficult(id, !isDifficult(id));

  return { getPracticed, isPracticed, practicedCount, difficultCount, markPracticed, clearPracticed, listDifficult, isDifficult, setDifficult, toggleDifficult };
}

export const pronState = createPronState();
