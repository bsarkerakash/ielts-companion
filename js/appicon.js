// App icon artwork. One pure function (no DOM) draws the icon, so the sidebar badge, the Settings preview and the
// Android launcher PNGs (tools/make-android-icons.mjs) always look the same.
// The selected icon is not in backup/restore, like 'theme'.
export const NAVY = '#0D1726', TRACK = '#1E293B';
export const ICON_THEMES = {
  violet: { label: 'Blue-Violet', arc: '#7C83FF' },
  mint: { label: 'Mint Green', arc: '#10B981' },
};
export const getIconTheme = () => {
  try { const t = localStorage.getItem('iconTheme'); return ICON_THEMES[t] ? t : 'violet'; } catch { return 'violet'; }
};
export const setIconTheme = t => { try { localStorage.setItem('iconTheme', ICON_THEMES[t] ? t : 'violet'); } catch {} };
// Seven icons = three styles. The chosen icon id is kept in localStorage 'iconId' (older builds kept 'iconStyle' + 'iconTheme';
// those are read once as a fallback so nobody loses their choice).
//   group/label  = Settings headings; style/theme = artwork; accent = splash accent bar colour ('mint' | 'violet');
//   res          = Android launcher resource suffix (ic_launcher_<res>[_round|_fg]).
export const ICONS = {
  'classic-violet': { group: 'Classic', label: 'Blue-Violet', style: 'classic', theme: 'violet', accent: 'violet', res: 'violet' },
  'classic-mint': { group: 'Classic', label: 'Mint Green', style: 'classic', theme: 'mint', accent: 'mint', res: 'mint' },
  'minimal-violet': { group: 'Minimal', label: 'Blue-Violet', style: 'minimal', theme: 'violet', accent: 'violet', res: 'min_violet' },
  'minimal-mint': { group: 'Minimal', label: 'Mint Green', style: 'minimal', theme: 'mint', accent: 'mint', res: 'min_mint' },
  'bubble-original': { group: 'Bubble', label: 'Original', note: 'Multi-colour', style: 'bubble', theme: 'original', accent: 'mint', res: 'bubble' },
  'bubble-mint': { group: 'Bubble', label: 'Mint Green', style: 'bubble', theme: 'mint', accent: 'mint', res: 'bubble_mint' },
  'bubble-violet': { group: 'Bubble', label: 'Blue-Violet', style: 'bubble', theme: 'violet', accent: 'violet', res: 'bubble_violet' },
};
export const DEFAULT_ICON = 'classic-violet';
export const getIconId = () => {
  try {
    const id = localStorage.getItem('iconId'); if (ICONS[id]) return id;
    const legacy = (localStorage.getItem('iconStyle') === 'minimal' ? 'minimal-' : 'classic-') + (localStorage.getItem('iconTheme') === 'mint' ? 'mint' : 'violet');
    return ICONS[legacy] ? legacy : DEFAULT_ICON;
  } catch { return DEFAULT_ICON; }
};
export const setIconId = id => { try { localStorage.setItem('iconId', ICONS[id] ? id : DEFAULT_ICON); } catch {} };
// Splash accent bar: Mint Green icons -> mint, Blue-Violet icons -> violet, Bubble Original -> mint (index.html mirrors this rule).
export const iconAccent = id => (ICONS[id] || ICONS[DEFAULT_ICON]).accent;
export const iconById = (id, o = {}) => { const i = ICONS[id] || ICONS[DEFAULT_ICON]; return iconSvg({ ...o, style: i.style, theme: i.theme }); };

const FONT = "Inter,'Helvetica Neue',Arial,sans-serif";
// Graduation cap, drawn in its own coordinates (x 334-707, y 250-504) and scaled into place below.
const CAP = '<path d="M512 250 690 322 512 394 334 322Z"/>' +
  '<path d="M396 369V440C396 478 450 504 512 504 574 504 628 478 628 440V369L512 416Z"/>' +
  '<path d="M689 330V410" stroke="#fff" stroke-width="14" stroke-linecap="round" fill="none"/><circle cx="689" cy="420" r="18"/>';

// ---- Bubble style: a speech-bubble ring (open at the bottom, pointer bottom-right), cap above the score, IELTS / COMPANION below.
// Geometry traced from the supplied artwork. Angles are degrees clockwise from 12 o'clock.
const BV = { cx: 512, cy: 517, r: 344, sw: 38, a0: 224, a1: 482 };
const BUBBLE_COLORS = {
  original: { teal: '#1DB3A1', amber: '#F5A21B', dark: '#168E80', tail: '#1DA897', board: '#F7A823', body: '#E8910C' },
};
const pol = (a, r = BV.r) => { const t = a * Math.PI / 180; return [BV.cx + r * Math.sin(t), BV.cy - r * Math.cos(t)]; };
const f1 = v => v.toFixed(1);
const arcD = (a, b) => { const [x0, y0] = pol(a), [x1, y1] = pol(b); return `M${f1(x0)} ${f1(y0)}A${BV.r} ${BV.r} 0 ${b - a > 180 ? 1 : 0} 1 ${f1(x1)} ${f1(y1)}`; };
const dot = (a, c) => { const [x, y] = pol(a); return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${BV.sw / 2}" fill="${c}"/>`; };
function bubbleArt({ n, theme, text, shown, text_t }) {
  const orig = theme === 'original', mono = (ICON_THEMES[theme] || ICON_THEMES.violet).arc;
  const C = orig ? BUBBLE_COLORS.original : { teal: mono, amber: mono, dark: mono, tail: mono, board: mono, body: mono };
  // The ring is full at 8.0 (as in the artwork) and shrinks below that; 8.5 and 9.0 also show a full ring.
  const P = BV.a0 + (BV.a1 - BV.a0) * (n ? Math.min(1, n / 8) : 0), full = P >= BV.a1 - .01;
  const segs = [[BV.a0, 361, C.teal], [361, 431.5, C.amber], [431.5, BV.a1, C.dark]];
  const tip = [846, 818], end = [742, 768], [px, py] = pol(BV.a1);
  const tail = `M${f1(px)} ${f1(py)}L${tip[0]} ${tip[1]}L${end[0]} ${end[1]}`;
  const sw = `fill="none" stroke-width="${BV.sw}"`;
  let g = `<path d="${arcD(BV.a0, BV.a1)}" ${sw} stroke="${TRACK}" stroke-linecap="round"/>` +
    `<path d="${tail}" ${sw} stroke="${full ? C.tail : TRACK}" stroke-linecap="round" stroke-linejoin="miter" stroke-miterlimit="6"/>`;
  if (n) {
    for (const [a, b, c] of segs) { const e = Math.min(b, P); if (e > a + .01) g += `<path d="${arcD(a, e)}" ${sw} stroke="${c}"/>`; }
    g += dot(BV.a0, C.teal);
    if (full) {
      g += dot(BV.a1, C.dark) + dot(431.5, C.amber) +
        `<path d="M${f1(px)} ${f1(py)}L${tip[0]} ${tip[1]}" ${sw} stroke="${C.dark}" stroke-linecap="butt"/>`;
    } else g += dot(P, (segs.find(([a, b]) => P > a && P <= b) || segs[2])[2]);
  }
  // Graduation cap: body first, board on top with a navy outline so the two shapes stay distinct in one colour.
  const dy = text ? 0 : 60;
  g += `<g transform="translate(512 ${320 + dy}) scale(.5) translate(-520.5 -377)">` +
    `<path d="M396 369V440C396 478 450 504 512 504 574 504 628 478 628 440V369L512 416Z" fill="${C.body}"/>` +
    `<path d="M512 250 690 322 512 394 334 322Z" fill="${C.board}" stroke="${NAVY}" stroke-width="12" stroke-linejoin="round"/>` +
    `<path d="M512 322 689 330" stroke="${NAVY}" stroke-width="7" stroke-linecap="round" fill="none"/>` +
    `<path d="M689 332V410" stroke="${C.board}" stroke-width="14" stroke-linecap="round" fill="none"/><circle cx="689" cy="420" r="19" fill="${C.board}"/></g>`;
  g += text_t(shown, 626 + dy, 335, -4) + (text ? text_t('IELTS', 827, 126, 2) + text_t('COMPANION', 890, 50, 4, 400) : '');
  return g;
}

// opts: score (target band, 0 = not set), style ('classic'|'minimal'|'bubble'), theme ('violet'|'mint'; bubble also 'original'),
//       bg ('square' | 'round' | false), text (false = badge without the small IELTS / COMPANION lines; classic and bubble),
//       scale (shrinks the art, used for adaptive icons)
// 'minimal' = ring + oversized score only (no cap, no text).
export function iconSvg({ score = 8, theme = 'violet', style = 'classic', bg = 'square', text = true, scale = 1 } = {}) {
  const n = +score > 0 ? Math.min(9, +score) : 0;
  const col = (ICON_THEMES[theme] || ICON_THEMES.violet).arc;
  const R = 380, C = 2 * Math.PI * R, dash = (C * n / 9).toFixed(1);
  const shown = n ? n.toFixed(1) : '–';
  const minimal = style === 'minimal', bubble = style === 'bubble';
  const capY = text ? 232 : 262, scoreY = text ? 598 : 668, scoreSize = text ? 250 : 300;
  const grad = bubble && theme === 'original' && bg;
  const fill = grad ? 'url(#ibg)' : NAVY;
  const defs = grad ? '<defs><radialGradient id="ibg" cx="50%" cy="50%" r="62%"><stop offset="0" stop-color="#18294B"/><stop offset="1" stop-color="#0D1726"/></radialGradient></defs>' : '';
  const back = bg === 'round' ? `<circle cx="512" cy="512" r="512" fill="${fill}"/>` : bg ? `<rect width="1024" height="1024" rx="230" fill="${fill}"/>` : '';
  const t = (s, y, size, ls = 0, w = 700) => `<text x="512" y="${y}" text-anchor="middle" font-family="${FONT}" font-weight="${w}" font-size="${size}" letter-spacing="${ls}" fill="#fff">${s}</text>`;
  const ring = `<circle cx="512" cy="512" r="${R}" fill="none" stroke="${TRACK}" stroke-width="56"/>` +
    (n ? `<circle cx="512" cy="512" r="${R}" fill="none" stroke="${col}" stroke-width="56" stroke-linecap="round" stroke-dasharray="${dash} ${C.toFixed(1)}" transform="rotate(-90 512 512)"/>` : '');
  const art = bubble ? bubbleArt({ n, theme, text, shown, text_t: t })
    : ring + (minimal
      // digits are ~.727em tall (Inter cap height), so baseline = centre + .364em puts the score on the ring's centre
      ? t(shown, Math.round(512 + .364 * 360), 360, -8)
      : `<g fill="#fff" transform="translate(512 ${capY}) scale(.62) translate(-520.5 -250)">${CAP}</g>` +
        t(shown, scoreY, scoreSize) + (text ? t('IELTS', 692, 96, 6) + t('COMPANION', 764, 56, 6) : ''));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="${n ? 'Target band ' + n.toFixed(1) : 'Target band not set'}" focusable="false">${defs}${back}` +
    `<g transform="translate(512 512) scale(${scale}) translate(-512 -512)">${art}</g></svg>`;
}
