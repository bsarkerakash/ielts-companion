// Regenerates the Android launcher icons in native/res (PNG, 7 icons: Classic x2, Minimal x2, Bubble x3, target 8.0).
// Needs the "sharp" package, which is not an app dependency:  npm i sharp --no-save   then   node tools/make-android-icons.mjs
import { iconSvg } from '../js/appicon.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
let sharp;
try { sharp = (await import('sharp')).default; } catch { console.error('Run "npm i sharp --no-save" first.'); process.exit(1); }
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'native', 'res');
const DENS = { mdpi: [48, 108], hdpi: [72, 162], xhdpi: [96, 216], xxhdpi: [144, 324], xxxhdpi: [192, 432] };
const png = async (svg, size, file) => { fs.mkdirSync(path.dirname(file), { recursive: true }); await sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png().toFile(file); };
for (const [d, [legacy, fg]] of Object.entries(DENS)) {
  const dir = path.join(root, 'mipmap-' + d);
  // [style, colour theme, resource name, adaptive-icon art scale] (the Bubble pointer needs a little more room in round masks)
  for (const [style, theme, n, fgScale] of [['classic', 'violet', 'violet', .78], ['classic', 'mint', 'mint', .78], ['minimal', 'violet', 'min_violet', .78], ['minimal', 'mint', 'min_mint', .78],
    ['bubble', 'original', 'bubble', .72], ['bubble', 'mint', 'bubble_mint', .72], ['bubble', 'violet', 'bubble_violet', .72]]) {
    const base = { score: 8, theme, style }, name = 'ic_launcher_' + n;
    await png(iconSvg({ ...base, bg: 'square' }), legacy, path.join(dir, `${name}.png`));
    await png(iconSvg({ ...base, bg: 'round', scale: .9 }), legacy, path.join(dir, `${name}_round.png`));
    await png(iconSvg({ ...base, bg: false, scale: fgScale }), fg, path.join(dir, `${name}_fg.png`));
  }
  // The app's own default icon (used before any switch) is the Blue-Violet one.
  for (const [from, to] of [['ic_launcher_violet', 'ic_launcher'], ['ic_launcher_violet_round', 'ic_launcher_round'], ['ic_launcher_violet_fg', 'ic_launcher_foreground']])
    fs.copyFileSync(path.join(dir, from + '.png'), path.join(dir, to + '.png'));
}
fs.writeFileSync(path.join(root, '..', '..', 'icon.svg'), iconSvg({ score: 8, theme: 'violet' }) + '\n');
console.log('done');
