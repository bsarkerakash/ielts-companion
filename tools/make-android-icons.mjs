// Regenerates the Android launcher icons in native/res (PNG, 7 icons: Classic x2, Minimal x2, Bubble x3), each on a dark (navy) and a white background
// (white = the same names with a w_ prefix: ic_launcher_w_<res>[_s<code>][_round|_fg]; its adaptive background is @color/ic_launcher_background_white).
// Target 8.0 = the original full-density set. Every other target (4.0-9.0 in half bands, plus "not set") is a variant ic_launcher_<res>_s<code>
// at xxxhdpi only (Android scales it down; keeps the APK small) with its own adaptive-icon XML, so the home-screen number follows the target band.
// Needs the "sharp" package, which is not an app dependency:  npm i sharp --no-save   then   node tools/make-android-icons.mjs
import { iconSvg, LAUNCHER_SCORES, scoreCode } from '../js/appicon.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
let sharp;
try { sharp = (await import('sharp')).default; } catch { console.error('Run "npm i sharp --no-save" first.'); process.exit(1); }
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'native', 'res');
// [style, colour theme, resource name, adaptive-icon art scale] (the Bubble pointer needs a little more room in round masks)
const ICONS7 = [['classic', 'violet', 'violet', .78], ['classic', 'mint', 'mint', .78], ['minimal', 'violet', 'min_violet', .78], ['minimal', 'mint', 'min_mint', .78],
  ['bubble', 'original', 'bubble', .72], ['bubble', 'mint', 'bubble_mint', .72], ['bubble', 'violet', 'bubble_violet', .72]];
// node tools/make-android-icons.mjs --only=white  draws just the white set and leaves the existing dark PNGs untouched.
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7);
const SURFACES = only ? [only] : ['dark', 'white'], pre = s => (s === 'white' ? 'w_' : '');
const DENS = { mdpi: [48, 108], hdpi: [72, 162], xhdpi: [96, 216], xxhdpi: [144, 324], xxxhdpi: [192, 432] };
const SYMS = ['skills', 'book', 'target', 'test', 'timer'];
const png = async (svg, size, file) => { fs.mkdirSync(path.dirname(file), { recursive: true }); await sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png().toFile(file); };
// Symbol icons (all densities, no score variants). node tools/make-android-icons.mjs --symbols draws only these.
async function symbols() {
  const v26 = path.join(root, 'mipmap-anydpi-v26');
  const xml = (n, w) => `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background${w ? '_white' : ''}"/>\n    <foreground android:drawable="@mipmap/${n}_fg"/>\n</adaptive-icon>\n`;
  for (const [d, [legacy, fg]] of Object.entries(DENS)) {
    const dir = path.join(root, 'mipmap-' + d);
    for (const surface of ['dark', 'white']) for (const k of SYMS) {
      const base = { theme: k, style: 'symbol', surface }, name = 'ic_launcher_' + pre(surface) + 'sym_' + k;
      await png(iconSvg({ ...base, bg: 'square' }), legacy, path.join(dir, `${name}.png`));
      await png(iconSvg({ ...base, bg: 'round', scale: .9 }), legacy, path.join(dir, `${name}_round.png`));
      await png(iconSvg({ ...base, bg: false, scale: .75 }), fg, path.join(dir, `${name}_fg.png`));
      for (const x of ['', '_round']) fs.writeFileSync(path.join(v26, `${name}${x}.xml`), xml(name, surface === 'white'));
    }
    for (const x of ['', '_round', '_fg']) fs.copyFileSync(path.join(dir, `ic_launcher_w_sym_skills${x}.png`), path.join(dir, x === '_fg' ? 'ic_launcher_foreground.png' : `ic_launcher${x}.png`));
  }
  for (const x of ['', '_round']) fs.writeFileSync(path.join(v26, `ic_launcher${x}.xml`), xml('ic_launcher', true).replace('ic_launcher_fg', 'ic_launcher_foreground'));
  fs.writeFileSync(path.join(root, '..', '..', 'icon.svg'), iconSvg({ style: 'symbol', theme: 'skills', surface: 'white' }) + '\n');
}
if (process.argv.includes('--symbols')) { await symbols(); console.log('done'); process.exit(0); }
for (const [d, [legacy, fg]] of Object.entries(DENS)) {
  const dir = path.join(root, 'mipmap-' + d);
  // [style, colour theme, resource name, adaptive-icon art scale] (the Bubble pointer needs a little more room in round masks)
  for (const surface of SURFACES) for (const [style, theme, n, fgScale] of ICONS7) {
    const base = { score: 8, theme, style, surface }, name = 'ic_launcher_' + pre(surface) + n;
    await png(iconSvg({ ...base, bg: 'square' }), legacy, path.join(dir, `${name}.png`));
    await png(iconSvg({ ...base, bg: 'round', scale: .9 }), legacy, path.join(dir, `${name}_round.png`));
    await png(iconSvg({ ...base, bg: false, scale: fgScale }), fg, path.join(dir, `${name}_fg.png`));
  }
  // The app's own default icon (used before any switch) is the Blue-Violet one.
  for (const [from, to] of [['ic_launcher_violet', 'ic_launcher'], ['ic_launcher_violet_round', 'ic_launcher_round'], ['ic_launcher_violet_fg', 'ic_launcher_foreground']])
    fs.copyFileSync(path.join(dir, from + '.png'), path.join(dir, to + '.png'));
}
// Score variants: one set per target band, for both backgrounds.
const xxxh = path.join(root, 'mipmap-xxxhdpi'), v26 = path.join(root, 'mipmap-anydpi-v26');
fs.mkdirSync(v26, { recursive: true });
const adaptive = (n, surface) => `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background${surface === 'white' ? '_white' : ''}"/>\n    <foreground android:drawable="@mipmap/${n}_fg"/>\n</adaptive-icon>\n`;
// The 8.0 icons use the original names, whose adaptive-icon XML is written here too (it only differs from the score ones by the _fg it points at).
for (const surface of SURFACES) for (const [style, theme, n, fgScale] of ICONS7) {
  const name = 'ic_launcher_' + pre(surface) + n;
  fs.writeFileSync(path.join(v26, `${name}.xml`), adaptive(name, surface)); fs.writeFileSync(path.join(v26, `${name}_round.xml`), adaptive(name, surface));
}
for (const surface of SURFACES) for (const [style, theme, n, fgScale] of ICONS7) for (const sc of [...LAUNCHER_SCORES.filter(x => x !== 8), 0]) {
  const name = `ic_launcher_${pre(surface)}${n}_s${scoreCode(sc)}`, base = { score: sc, theme, style, surface };
  await png(iconSvg({ ...base, bg: 'square' }), 192, path.join(xxxh, `${name}.png`));
  await png(iconSvg({ ...base, bg: 'round', scale: .9 }), 192, path.join(xxxh, `${name}_round.png`));
  await png(iconSvg({ ...base, bg: false, scale: fgScale }), 432, path.join(xxxh, `${name}_fg.png`));
  fs.writeFileSync(path.join(v26, `${name}.xml`), adaptive(name, surface)); fs.writeFileSync(path.join(v26, `${name}_round.xml`), adaptive(name, surface));
}
await symbols();
console.log('done');
