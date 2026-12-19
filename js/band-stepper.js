// Band-score stepper: arrows move a band in half-band steps (7.0 -> 7.5 -> 8.0 ...), nothing can be typed.
// Used for the Target band (Dashboard goals + Profile) and the four self-reported level estimates (Profile).
// Why not <input type="number">: in the Android WebView it opens a free-typing keyboard and shows no arrows, so values like 8.6 got saved.
// The field is a read-only text input (no keyboard on phones) with two arrow buttons; on a computer ArrowUp / ArrowDown also work,
// and Backspace / Delete clears an optional value ("Not set"). Every change fires a normal 'input' event, so existing handlers keep working.
// Pure helpers (snapBand, fmtBand, stepBand, bandStepperHtml) have no DOM, so Node tests cover them.

export const snapBand = (v, min = 4, max = 9) => {
  if (v === '' || v == null || typeof v === 'boolean') return null;
  const n = +v; if (!Number.isFinite(n)) return null;
  return Math.min(max, Math.max(min, Math.round(n * 2) / 2));
};
export const fmtBand = v => { const n = snapBand(v, 0, 9); return n === null ? '' : n.toFixed(1); };
// dir > 0 = up, < 0 = down. From "Not set" either arrow goes to `start`; down at the minimum goes back to "Not set"; up at the maximum stays.
export function stepBand(cur, dir, { min = 4, max = 9, start = 7 } = {}) {
  const n = snapBand(cur, min, max);
  if (n === null) return start;
  const t = n + (dir > 0 ? .5 : -.5);
  return t > max ? max : t < min ? '' : t;
}

const CHEV = d => `<svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true" focusable="false"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const bandStepperHtml = ({ id, value = '', min = 4, max = 9, start = 7, k = '', label = 'Band' } = {}) => {
  const n = snapBand(value, min, max);
  return `<span class="bstep" data-bstep data-min="${min}" data-max="${max}" data-start="${start}">` +
    `<input id="${id}" ${k ? `data-k="${k}" ` : ''}data-band type="text" readonly inputmode="none" autocomplete="off" role="spinbutton" aria-label="${label}" ` +
    `aria-valuemin="${min}" aria-valuemax="${max}"${n === null ? '' : ` aria-valuenow="${n}"`} value="${n === null ? '' : n.toFixed(1)}" placeholder="Not set">` +
    `<span class="bsb"><button type="button" data-bd="1" tabindex="-1" aria-label="Up half a band">${CHEV('M1 5 5 1 9 5')}</button>` +
    `<button type="button" data-bd="-1" tabindex="-1" aria-label="Down half a band">${CHEV('M1 1 5 5 9 1')}</button></span></span>`;
};

// Wires every stepper inside root (call after each render; the nodes are new each time, so listeners never stack).
export function bindBandSteppers(root) {
  root.querySelectorAll('[data-bstep]').forEach(box => {
    const inp = box.querySelector('input'), o = { min: +box.dataset.min, max: +box.dataset.max, start: +box.dataset.start };
    const set = v => {
      const next = v === '' ? '' : v.toFixed(1); if (next === inp.value) return; // already at the end
      inp.value = v === '' ? '' : v.toFixed(1);
      if (v === '') inp.removeAttribute('aria-valuenow'); else inp.setAttribute('aria-valuenow', v);
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    };
    box.querySelectorAll('[data-bd]').forEach(b => { b.onclick = () => set(stepBand(inp.value, +b.dataset.bd, o)); });
    inp.onkeydown = e => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); set(stepBand(inp.value, e.key === 'ArrowUp' ? 1 : -1, o)); }
      else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); set(''); }
    };
  });
}
