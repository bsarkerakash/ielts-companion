// App icon artwork. One pure function (no DOM) draws the icon, so the sidebar badge, the Settings preview and the
// Android launcher PNGs (tools/make-android-icons.mjs) always look the same.
// The selected icon is not in backup/restore, like 'theme'.
export const NAVY = '#0D1726', TRACK = '#1E293B';
export const ICON_THEMES = {
  violet: { label: 'Blue-Violet', arc: '#7C83FF' },
  mint: { label: 'Mint Green', arc: '#10B981' },
};
// Background of the icon: 'dark' (navy, the original) or 'white'. One extra setting for all 7 icons, kept in localStorage 'iconBg'.
// White icons swap the navy plate for white, the white text/cap for navy and the dark ring track for light grey; the accent colours stay.
export const ICON_SURFACES = { dark: { label: 'Dark', plate: NAVY, track: TRACK, ink: '#FFFFFF' }, white: { label: 'Light', plate: '#FFFFFF', track: '#E2E8F0', ink: NAVY, edge: '#E2E8F0' } };
export const DEFAULT_SURFACE = 'dark'; // artwork fallback; the user-facing default is light (getIconBg)
// One-time switch to the new default logo (Four Skills, light). Later choices in Settings are kept.
const useNewDefault = () => { try { if (!localStorage.getItem('iconDefaultV2')) { localStorage.setItem('iconId', 'sym-skills'); localStorage.setItem('iconBg', 'white'); localStorage.setItem('iconDefaultV2', '1'); } } catch {} };
export const getIconBg = () => { useNewDefault(); try { const b = localStorage.getItem('iconBg'); return ICON_SURFACES[b] ? b : 'white'; } catch { return 'white'; } };
export const setIconBg = b => { try { localStorage.setItem('iconBg', ICON_SURFACES[b] ? b : DEFAULT_SURFACE); } catch {} };
export const getIconTheme = () => {
  try { const t = localStorage.getItem('iconTheme'); return ICON_THEMES[t] ? t : 'violet'; } catch { return 'violet'; }
};
export const setIconTheme = t => { try { localStorage.setItem('iconTheme', ICON_THEMES[t] ? t : 'violet'); } catch {} };
// Seven icons = three styles. The chosen icon id is kept in localStorage 'iconId' (older builds kept 'iconStyle' + 'iconTheme';
// those are read once as a fallback so nobody loses their choice).
//   group/label  = Settings headings; style/theme = artwork; accent = splash accent bar colour ('mint' | 'violet');
//   res          = Android launcher resource suffix (ic_launcher_<res>[_round|_fg]).
export const ICONS = {
  'sym-skills': { group: 'Symbol', label: 'Four Skills', style: 'symbol', theme: 'skills', accent: 'violet', res: 'sym_skills' },
  'sym-book': { group: 'Symbol', label: 'Open Book', style: 'symbol', theme: 'book', accent: 'violet', res: 'sym_book' },
  'sym-target': { group: 'Symbol', label: 'Target Band', style: 'symbol', theme: 'target', accent: 'violet', res: 'sym_target' },
  'sym-test': { group: 'Symbol', label: 'Mock Test', style: 'symbol', theme: 'test', accent: 'violet', res: 'sym_test' },
  'sym-timer': { group: 'Symbol', label: 'Timed Test', style: 'symbol', theme: 'timer', accent: 'violet', res: 'sym_timer' },
  'classic-violet': { group: 'Classic', label: 'Blue-Violet', style: 'classic', theme: 'violet', accent: 'violet', res: 'violet' },
  'classic-mint': { group: 'Classic', label: 'Mint Green', style: 'classic', theme: 'mint', accent: 'mint', res: 'mint' },
  'minimal-violet': { group: 'Minimal', label: 'Blue-Violet', style: 'minimal', theme: 'violet', accent: 'violet', res: 'min_violet' },
  'minimal-mint': { group: 'Minimal', label: 'Mint Green', style: 'minimal', theme: 'mint', accent: 'mint', res: 'min_mint' },
  'bubble-original': { group: 'Bubble', label: 'Original', note: 'Multi-colour', style: 'bubble', theme: 'original', accent: 'mint', res: 'bubble' },
  'bubble-mint': { group: 'Bubble', label: 'Mint Green', style: 'bubble', theme: 'mint', accent: 'mint', res: 'bubble_mint' },
  'bubble-violet': { group: 'Bubble', label: 'Blue-Violet', style: 'bubble', theme: 'violet', accent: 'violet', res: 'bubble_violet' },
};
export const DEFAULT_ICON = 'sym-skills';
export const getIconId = () => {
  useNewDefault();
  try {
    const id = localStorage.getItem('iconId'); if (ICONS[id]) return id;
    const legacy = (localStorage.getItem('iconStyle') === 'minimal' ? 'minimal-' : 'classic-') + (localStorage.getItem('iconTheme') === 'mint' ? 'mint' : 'violet');
    return ICONS[legacy] ? legacy : DEFAULT_ICON;
  } catch { return DEFAULT_ICON; }
};
export const setIconId = id => { try { localStorage.setItem('iconId', ICONS[id] ? id : DEFAULT_ICON); } catch {} };
// Splash accent bar: Mint Green icons -> mint, Blue-Violet icons -> violet, Bubble Original -> mint (index.html mirrors this rule).
export const iconAccent = id => (ICONS[id] || ICONS[DEFAULT_ICON]).accent;
// ---- Launcher icon per target band. Android cannot redraw a home-screen icon, so one icon is pre-drawn for every half band
// from 4.0 to 9.0 plus "not set" (tools/make-android-icons.mjs), and the AppIcon plugin switches to the matching one.
// scoreCode: '40'..'90' (target snapped to the nearest half band, clamped to 4.0-9.0) or 'x' (not set).
// 8.0 uses the original resources (ic_launcher_<res>); every other code uses ic_launcher_<res>_s<code>.
export const LAUNCHER_SCORES = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9];
export const launcherScore = t => { const n = +t; return n > 0 ? Math.min(9, Math.max(4, Math.round(n * 2) / 2)) : 0; };
export const scoreCode = t => { const n = launcherScore(t); return n ? String(Math.round(n * 10)) : 'x'; };
// White icons use the same names with a w_ prefix (ic_launcher_w_<res>[_s<code>]).
export const launcherRes = (id, t, bg = DEFAULT_SURFACE) => { const r = (bg === 'white' ? 'w_' : '') + (ICONS[id] || ICONS[DEFAULT_ICON]).res, c = scoreCode(t); return r.includes('sym_') || c === '80' ? r : `${r}_s${c}`; };
export const iconById = (id, o = {}) => { const i = ICONS[id] || ICONS[DEFAULT_ICON]; return iconSvg({ ...o, style: i.style, theme: i.theme }); };

const FONT = "Inter,'Helvetica Neue',Arial,sans-serif";
// Graduation cap, drawn in its own coordinates (x 334-707, y 250-504) and scaled into place below.
const capArt = ink => '<path d="M512 250 690 322 512 394 334 322Z"/>' +
  '<path d="M396 369V440C396 478 450 504 512 504 574 504 628 478 628 440V369L512 416Z"/>' +
  `<path d="M689 330V410" stroke="${ink}" stroke-width="14" stroke-linecap="round" fill="none"/><circle cx="689" cy="420" r="18"/>`;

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
function bubbleArt({ n, theme, text, shown, text_t, S }) {
  const orig = theme === 'original', mono = (ICON_THEMES[theme] || ICON_THEMES.violet).arc;
  const C = orig ? BUBBLE_COLORS.original : { teal: mono, amber: mono, dark: mono, tail: mono, board: mono, body: mono };
  // The ring is full at 8.0 (as in the artwork) and shrinks below that; 8.5 and 9.0 also show a full ring.
  const P = BV.a0 + (BV.a1 - BV.a0) * (n ? Math.min(1, n / 8) : 0), full = P >= BV.a1 - .01;
  const segs = [[BV.a0, 361, C.teal], [361, 431.5, C.amber], [431.5, BV.a1, C.dark]];
  const tip = [846, 818], end = [742, 768], [px, py] = pol(BV.a1);
  const tail = `M${f1(px)} ${f1(py)}L${tip[0]} ${tip[1]}L${end[0]} ${end[1]}`;
  const sw = `fill="none" stroke-width="${BV.sw}"`;
  let g = `<path d="${arcD(BV.a0, BV.a1)}" ${sw} stroke="${S.track}" stroke-linecap="round"/>` +
    `<path d="${tail}" ${sw} stroke="${full ? C.tail : S.track}" stroke-linecap="round" stroke-linejoin="miter" stroke-miterlimit="6"/>`;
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
    `<path d="M512 250 690 322 512 394 334 322Z" fill="${C.board}" stroke="${S.plate}" stroke-width="12" stroke-linejoin="round"/>` +
    `<path d="M512 322 689 330" stroke="${S.plate}" stroke-width="7" stroke-linecap="round" fill="none"/>` +
    `<path d="M689 332V410" stroke="${C.board}" stroke-width="14" stroke-linecap="round" fill="none"/><circle cx="689" cy="420" r="19" fill="${C.board}"/></g>`;
  g += text_t(shown, 626 + dy, 335, -4) + (text ? text_t('IELTS', 827, 126, 2) + text_t('COMPANION', 890, 50, 4, 400) : '');
  return g;
}

// Symbol icons: no score or text, drawn on a 100-unit grid.
const line = (c, w, d) => `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
const fillPath = (c, d) => `<path fill="${c}" d="${d}"/>`;
const SYMBOLS = {
  skills: () => fillPath('#16A34A', 'M48 48H33A15 15 0 1 1 48 33Z') + fillPath('#2563EB', 'M52 48V33A15 15 0 1 1 67 48Z') +
    fillPath('#EA580C', 'M52 52H67A15 15 0 1 1 52 67Z') + fillPath('#9333EA', 'M48 52V67A15 15 0 1 1 33 52Z'),
  book: d => fillPath(d ? '#FFFFFF' : '#4F46E5', 'M48 36C40 28 28 27 19 31V69C29 66 40 68 48 76Z') + fillPath(d ? '#C7D2FE' : '#A5B4FC', 'M52 36C60 28 72 27 81 31V69C71 66 60 68 52 76Z'),
  target: d => line(d ? '#FFFFFF' : '#4F46E5', 9, 'M76 50A26 26 0 1 1 50 24') + `<circle cx="50" cy="50" r="9" fill="${d ? '#FFFFFF' : '#4F46E5'}"/><circle cx="70" cy="30" r="8" fill="${d ? '#FBBF24' : '#F59E0B'}"/>`,
  test: d => `<rect x="27" y="19" width="46" height="62" rx="9" fill="${d ? '#FFFFFF' : '#4F46E5'}"/>` + line(d ? '#4F46E5' : '#FFFFFF', 8, 'M39 53L47 61L62 43') + line(d ? '#C7D2FE' : '#A5B4FC', 6, 'M39 32H61'),
  timer: d => `<circle cx="50" cy="54" r="27" fill="none" stroke="${d ? '#FFFFFF' : NAVY}" stroke-width="8"/>` + line(d ? '#FFFFFF' : NAVY, 8, 'M43 17H57') + line(d ? '#2DD4BF' : '#0D9488', 8, 'M50 54L62 42'),
};

// opts: score (target band, 0 = not set), style ('classic'|'minimal'|'bubble'), theme ('violet'|'mint'; bubble also 'original'),
//       bg ('square' | 'round' | false), text (false = badge without the small IELTS / COMPANION lines; classic and bubble),
//       scale (shrinks the art, used for adaptive icons), surface ('dark' | 'white', see ICON_SURFACES)
// 'minimal' = ring + oversized score only (no cap, no text).
export function iconSvg({ score = 8, theme = 'violet', style = 'classic', bg = 'square', text = true, scale = 1, surface = DEFAULT_SURFACE } = {}) {
  const S = ICON_SURFACES[surface] || ICON_SURFACES[DEFAULT_SURFACE], white = S !== ICON_SURFACES.dark;
  const n = +score > 0 ? Math.min(9, +score) : 0;
  if (style === 'symbol') {
    const plate = !bg ? '' : bg === 'round' ? `<circle cx="512" cy="512" r="509" fill="${S.plate}"${white ? ` stroke="${S.edge}" stroke-width="6"` : ''}/>` : `<rect x="3" y="3" width="1018" height="1018" rx="227" fill="${S.plate}"${white ? ` stroke="${S.edge}" stroke-width="6"` : ''}/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="IELTS Companion" focusable="false">${plate}<g transform="translate(512 512) scale(${(10.24 * scale).toFixed(3)}) translate(-50 -50)">${(SYMBOLS[theme] || SYMBOLS.skills)(!white)}</g></svg>`;
  }
  const col = (ICON_THEMES[theme] || ICON_THEMES.violet).arc;
  const R = 380, C = 2 * Math.PI * R, dash = (C * n / 9).toFixed(1);
  const shown = n ? n.toFixed(1) : '–';
  const minimal = style === 'minimal', bubble = style === 'bubble';
  const capY = text ? 232 : 262, scoreY = text ? 598 : 668, scoreSize = text ? 250 : 300;
  const grad = bubble && theme === 'original' && bg && !white;
  const fill = grad ? 'url(#ibg)' : S.plate;
  const defs = grad ? '<defs><radialGradient id="ibg" cx="50%" cy="50%" r="62%"><stop offset="0" stop-color="#18294B"/><stop offset="1" stop-color="#0D1726"/></radialGradient></defs>' : '';
  // A white plate gets a thin grey edge so it still reads on a white home screen or page.
  const back = bg === 'round' ? `<circle cx="512" cy="512" r="${white ? 509 : 512}" fill="${fill}"${white ? ` stroke="${S.edge}" stroke-width="6"` : ''}/>`
    : bg ? `<rect${white ? ' x="3" y="3"' : ''} width="${white ? 1018 : 1024}" height="${white ? 1018 : 1024}" rx="${white ? 227 : 230}" fill="${fill}"${white ? ` stroke="${S.edge}" stroke-width="6"` : ''}/>` : '';
  const t = (s, y, size, ls = 0, w = 700) => `<text x="512" y="${y}" text-anchor="middle" font-family="${FONT}" font-weight="${w}" font-size="${size}" letter-spacing="${ls}" fill="${S.ink === '#FFFFFF' ? '#fff' : S.ink}">${s}</text>`;
  const ring = `<circle cx="512" cy="512" r="${R}" fill="none" stroke="${S.track}" stroke-width="56"/>` +
    (n ? `<circle cx="512" cy="512" r="${R}" fill="none" stroke="${col}" stroke-width="56" stroke-linecap="round" stroke-dasharray="${dash} ${C.toFixed(1)}" transform="rotate(-90 512 512)"/>` : '');
  const art = bubble ? bubbleArt({ n, theme, text, shown, text_t: t, S })
    : ring + (minimal
      // digits are ~.727em tall (Inter cap height), so baseline = centre + .364em puts the score on the ring's centre
      ? t(shown, Math.round(512 + .364 * 360), 360, -8)
      : `<g fill="${S.ink === '#FFFFFF' ? '#fff' : S.ink}" transform="translate(512 ${capY}) scale(.62) translate(-520.5 -250)">${capArt(S.ink === '#FFFFFF' ? '#fff' : S.ink)}</g>` +
        t(shown, scoreY, scoreSize) + (text ? t('IELTS', 692, 96, 6) + t('COMPANION', 764, 56, 6) : ''));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="${n ? 'Target band ' + n.toFixed(1) : 'Target band not set'}" focusable="false">${defs}${back}` +
    `<g transform="translate(512 512) scale(${scale}) translate(-512 -512)">${art}</g></svg>`;
}
