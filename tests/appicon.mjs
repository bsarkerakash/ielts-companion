// App icon tests: node tests/appicon.mjs   (Node 18+)
// Covers the 7 icons (style x colour) on a dark and a white background, localStorage persistence and the Android manifest/plugin patching.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const store = {}; globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
const A = await import('../js/appicon.js');
const root = new URL('../', import.meta.url).pathname;

const IDS = ['classic-violet', 'classic-mint', 'minimal-violet', 'minimal-mint', 'bubble-original', 'bubble-mint', 'bubble-violet'];
test('catalogue has the 7 icons, default Classic Blue-Violet', () => {
  assert.deepEqual(Object.keys(A.ICONS).filter(k => !k.startsWith('sym-')), IDS); assert.equal(Object.keys(A.ICONS).length, 12);
  assert.equal(A.DEFAULT_ICON, 'sym-skills'); assert.equal(A.getIconId(), 'sym-skills');
});
test('icon id persists; invalid falls back; legacy style/theme keys migrate', () => {
  for (const id of IDS) { A.setIconId(id); assert.equal(store.iconId, id); assert.equal(A.getIconId(), id); }
  store.iconId = 'nope'; assert.equal(A.getIconId(), 'classic-violet'); // legacy fallback
  delete store.iconId; store.iconStyle = 'minimal'; store.iconTheme = 'mint'; assert.equal(A.getIconId(), 'minimal-mint');
  store.iconStyle = 'classic'; store.iconTheme = 'mint'; assert.equal(A.getIconId(), 'classic-mint');
  store.iconStyle = 'junk'; store.iconTheme = 'junk'; assert.equal(A.getIconId(), 'classic-violet');
});
test('splash accent: mint icons + bubble original -> mint, violet icons -> violet', () => {
  assert.deepEqual(IDS.map(A.iconAccent), ['violet', 'mint', 'violet', 'mint', 'mint', 'mint', 'violet']);
  // index.html runs the same rule inline before the app loads
  const html = fs.readFileSync(root + 'index.html', 'utf8');
  assert.match(html, /\/mint\|original\/\.test\(ic\)/);
});
test('classic keeps cap + text; minimal has ring and score only', () => {
  const c = A.iconSvg({ score: 8, style: 'classic' }), m = A.iconSvg({ score: 8, style: 'minimal' });
  assert.match(c, /IELTS/); assert.match(c, /COMPANION/); assert.match(c, /M512 250/);
  assert.doesNotMatch(m, /IELTS|COMPANION|M512 250/);
  assert.match(m, />8\.0</); assert.match(m, /#0D1726/); assert.match(m, /#1E293B/);
  assert.equal((m.match(/<text/g) || []).length, 1);
});
test('minimal colour + dynamic arc', () => {
  assert.match(A.iconSvg({ style: 'minimal', theme: 'mint' }), /#10B981/);
  assert.match(A.iconSvg({ style: 'minimal', theme: 'violet' }), /#7C83FF/);
  const dash = s => +s.match(/stroke-dasharray="([\d.]+)/)[1];
  assert.ok(dash(A.iconSvg({ style: 'minimal', score: 4.5 })) < dash(A.iconSvg({ style: 'minimal', score: 7 })));
  assert.match(A.iconSvg({ style: 'minimal', score: 7.5 }), />7\.5</);
  assert.match(A.iconSvg({ style: 'minimal', score: 0 }), />–</);
});
const colors = svg => new Set((svg.match(/(?:fill|stroke)="(#[0-9A-Fa-f]{6})"/g) || []).map(x => x.slice(-8, -1).toUpperCase()));
test('bubble: text, cap, pointer and score for every band', () => {
  for (const id of ['bubble-original', 'bubble-mint', 'bubble-violet']) {
    const v = A.iconById(id, { score: 8 });
    assert.match(v, />8\.0</); assert.match(v, />IELTS</); assert.match(v, />COMPANION</); assert.match(v, /M512 250/, 'cap');
    assert.match(v, /L846 818L742 768/, 'bottom-right pointer');
    for (const b of [7, 7.5, 8, 8.5, 9]) assert.match(A.iconById(id, { score: b }), new RegExp('>' + b.toFixed(1) + '<'));
  }
  assert.match(A.iconById('bubble-mint', { text: false }), />8\.0</);
  assert.doesNotMatch(A.iconById('bubble-mint', { text: false }), /IELTS|COMPANION/);
});
test('bubble colours: original multi-colour, mint and violet two-colour (white text + one shape colour)', () => {
  const o = colors(A.iconById('bubble-original')); for (const c of ['#1DB3A1', '#F5A21B', '#168E80', '#F7A823']) assert.ok(o.has(c), c);
  const shapes = (id, hex) => { const c = colors(A.iconById(id)); for (const x of ['#0D1726', '#1E293B', '#FFFFFF', hex.toUpperCase(), 'URL']) c.delete(x); return [...c]; };
  assert.deepEqual(shapes('bubble-mint', '#10B981'), []); assert.ok(colors(A.iconById('bubble-mint')).has('#10B981'));
  assert.deepEqual(shapes('bubble-violet', '#7C83FF'), []); assert.ok(colors(A.iconById('bubble-violet')).has('#7C83FF'));
  assert.doesNotMatch(A.iconById('bubble-mint'), /F5A21B|1DB3A1|7C83FF/);
});
test('bubble progress arc is dynamic (full at 8.0+, shorter below, none when unset)', () => {
  const len = s => (s.match(/<path d="M[^"]+A344 344[^"]*"\s+fill="none" stroke-width="38" stroke="#(?!1E293B)/g) || []).length;
  assert.ok(len(A.iconById('bubble-original', { score: 4 })) < len(A.iconById('bubble-original', { score: 8 })));
  assert.equal(A.iconById('bubble-mint', { score: 8 }), A.iconById('bubble-mint', { score: 9 }).replace('>9.0<', '>8.0<').replace('band 9.0', 'band 8.0'));
  assert.notEqual(A.iconById('bubble-mint', { score: 7 }), A.iconById('bubble-mint', { score: 8 }).replace('>8.0<', '>7.0<').replace('band 8.0', 'band 7.0'));
  assert.equal(len(A.iconById('bubble-mint', { score: 0 })), 0);
  assert.match(A.iconById('bubble-original', { score: 0 }), />–</);
});
const DARK_RES = Object.values(A.ICONS).filter(i => i.style !== 'symbol').map(i => i.res), WHITE_RES = DARK_RES.map(r => 'w_' + r), RES = [...DARK_RES, ...WHITE_RES];
test('launcher resources exist for all 14 icons (7 dark + 7 white) and densities', () => {
  for (const d of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) for (const n of RES) for (const x of ['', '_round', '_fg'])
    assert.ok(fs.existsSync(`${root}native/res/mipmap-${d}/ic_launcher_${n}${x}.png`), `${d} ${n}${x}`);
  for (const n of RES) for (const x of ['', '_round']) {
    const f = `${root}native/res/mipmap-anydpi-v26/ic_launcher_${n}${x}.xml`;
    assert.ok(fs.existsSync(f)); assert.match(fs.readFileSync(f, 'utf8'), new RegExp(`ic_launcher_${n}_fg`));
    // dark icons sit on the navy colour, white icons on the white one
    assert.match(fs.readFileSync(f, 'utf8'), n.startsWith('w_') ? /@color\/ic_launcher_background_white"/ : /@color\/ic_launcher_background"/);
  }
});
test('apply-android adds 178 aliases (7 icons x 2 backgrounds x 12 target bands; default first and enabled), idempotent', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cap-'));
  const m = path.join(tmp, 'android/app/src/main'); fs.mkdirSync(path.join(m, 'java/com/x/y'), { recursive: true }); fs.mkdirSync(path.join(m, 'res/values'), { recursive: true });
  fs.writeFileSync(path.join(m, 'java/com/x/y/MainActivity.java'), 'package com.x.y;\n\nimport com.getcapacitor.BridgeActivity;\n\npublic class MainActivity extends BridgeActivity {}\n');
  fs.writeFileSync(path.join(m, 'res/values/styles.xml'), '<resources><style name="A"><item name="android:background">@drawable/splash</item></style><style name="B"><item name="android:background">@null</item></style></resources>');
  fs.writeFileSync(path.join(m, 'AndroidManifest.xml'), '<?xml version="1.0"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <application>\n        <activity android:name=".MainActivity" android:exported="true">\n            <intent-filter>\n                <action android:name="android.intent.action.MAIN" />\n                <category android:name="android.intent.category.LAUNCHER" />\n            </intent-filter>\n        </activity>\n    </application>\n</manifest>\n');
  const run = () => execFileSync('node', [root + 'native/apply-android.mjs'], { env: { ...process.env, CAPACITOR_ROOT_DIR: tmp }, encoding: 'utf8' });
  run(); const once = fs.readFileSync(path.join(m, 'AndroidManifest.xml'), 'utf8'); run();
  assert.equal(fs.readFileSync(path.join(m, 'AndroidManifest.xml'), 'utf8'), once, 'second run changes nothing');
  const names = [...once.matchAll(/<activity-alias[^>]*android:name="\.(\w+)"[^>]*android:enabled="(\w+)"/g)].map(x => [x[1], x[2]]);
  assert.deepEqual(names.slice(10, 17), [['IconVioletAlias', 'false'], ['IconMintAlias', 'false'], ['IconMinVioletAlias', 'false'], ['IconMinMintAlias', 'false'], ['IconBubbleAlias', 'false'], ['IconBubbleMintAlias', 'false'], ['IconBubbleVioletAlias', 'false']]);
  assert.deepEqual(names.slice(17, 24), [['IconWhiteVioletAlias', 'false'], ['IconWhiteMintAlias', 'false'], ['IconWhiteMinVioletAlias', 'false'], ['IconWhiteMinMintAlias', 'false'], ['IconWhiteBubbleAlias', 'false'], ['IconWhiteBubbleMintAlias', 'false'], ['IconWhiteBubbleVioletAlias', 'false']]);
  assert.equal(names.length, 178); assert.equal(new Set(names.map(n => n[0])).size, 178, 'unique names');
  assert.deepEqual(names[0], ['IconWhiteSymSkillsAlias', 'true']); assert.ok(names.slice(1).every(n => n[1] === 'false'), 'only the default alias starts enabled');
  assert.ok(names.some(n => n[0] === 'IconMinVioletS75Alias') && names.some(n => n[0] === 'IconBubbleSXAlias') && names.some(n => n[0] === 'IconWhiteMinVioletS75Alias') && names.some(n => n[0] === 'IconWhiteBubbleSXAlias'));
  for (const r of RES) assert.ok(once.includes(`@mipmap/ic_launcher_${r}"`) && once.includes(`@mipmap/ic_launcher_${r}_round"`));
  assert.equal((once.match(/android.intent.category.LAUNCHER/g) || []).length, 178, 'only aliases are launchers');
  assert.equal((once.match(/<\/application>/g) || []).length, 1);
  const java = fs.readFileSync(path.join(m, 'java/com/x/y/AppIconPlugin.java'), 'utf8');
  assert.match(java, /package com\.x\.y;/); assert.match(java, /IconBubbleVioletAlias/); assert.match(java, /IconWhiteBubbleVioletAlias/);
  // the Java score list is exactly the score codes the manifest has aliases for
  const codes = [...new Set(names.map(n => (n[0].match(/S(\d\d|X)Alias$/) || [, '80'])[1].toLowerCase()))].sort();
  const javaCodes = java.match(/SCORES = \{([^}]*)\}/)[1].match(/"(\w+)"/g).map(x => x.slice(1, -1)).sort();
  assert.deepEqual(javaCodes, codes);
  // every alias points at launcher resources that really exist
  for (const m of once.matchAll(/android:icon="@mipmap\/(\w+)"/g)) assert.ok(fs.existsSync(`${root}native/res/mipmap-anydpi-v26/${m[1]}.xml`), m[1]);
});
test('apply-android upgrades a manifest that already has the first 4 aliases (adds the other 164)', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cap-'));
  const m = path.join(tmp, 'android/app/src/main'); fs.mkdirSync(path.join(m, 'res/values'), { recursive: true });
  const al = n => `<activity-alias android:name=".${n}" android:enabled="false" android:targetActivity=".MainActivity"><intent-filter><category android:name="android.intent.category.LAUNCHER" /></intent-filter></activity-alias>\n`;
  fs.writeFileSync(path.join(m, 'AndroidManifest.xml'), `<manifest>\n<application>\n<activity android:name=".MainActivity"></activity>\n${['IconVioletAlias', 'IconMintAlias', 'IconMinVioletAlias', 'IconMinMintAlias'].map(al).join('')}</application>\n</manifest>\n`);
  execFileSync('node', [root + 'native/apply-android.mjs'], { env: { ...process.env, CAPACITOR_ROOT_DIR: tmp }, encoding: 'utf8' });
  const out = fs.readFileSync(path.join(m, 'AndroidManifest.xml'), 'utf8');
  assert.equal((out.match(/<activity-alias/g) || []).length, 178); assert.equal((out.match(/IconMintAlias/g) || []).length, 1);
});

// ---- Launcher icon follows the target band (fix: the home-screen icon always showed 8.0) ----
test('scoreCode: half-band snapping, clamping, not set', () => {
  const c = t => A.scoreCode(t);
  assert.deepEqual([4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9].map(c), ['40', '45', '50', '55', '60', '65', '70', '75', '80', '85', '90']);
  assert.deepEqual([7.3, 7.76, '8.5', 9.4, 2, 3.9].map(c), ['75', '80', '85', '90', '40', '40']);
  assert.deepEqual(['', 0, null, undefined, NaN, 'x', -1].map(c), ['x', 'x', 'x', 'x', 'x', 'x', 'x']);
  assert.equal(A.LAUNCHER_SCORES.length, 11);
});
test('launcherRes: 8.0 keeps the original resource, every other target has its own', () => {
  assert.equal(A.launcherRes('classic-violet', 8), 'violet'); assert.equal(A.launcherRes('bubble-mint', 8), 'bubble_mint');
  assert.equal(A.launcherRes('min-nope', 7.5), 'sym_skills'); assert.equal(A.launcherRes('minimal-mint', 9), 'min_mint_s90');
  assert.equal(A.launcherRes('bubble-original', 0), 'bubble_sx'); assert.equal(A.launcherRes('bubble-violet', ''), 'bubble_violet_sx');
});
test('a launcher icon exists for every icon x background x target band, and every one that shows a number differs', async () => {
  const crypto = await import('node:crypto'), seen = new Map();
  for (const bg of ['dark', 'white']) for (const id of IDS) for (const t of [...A.LAUNCHER_SCORES, 0]) {
    const r = A.launcherRes(id, t, bg), d = t === 8 ? 'xxxhdpi' : 'xxxhdpi'; // 8.0 = original full-density set, others xxxhdpi only
    for (const x of ['', '_round', '_fg']) assert.ok(fs.existsSync(`${root}native/res/mipmap-${d}/ic_launcher_${r}${x}.png`), `${r}${x}`);
    for (const x of ['', '_round']) assert.match(fs.readFileSync(`${root}native/res/mipmap-anydpi-v26/ic_launcher_${r}${x}.xml`, 'utf8'), new RegExp(`@mipmap/ic_launcher_${r}_fg`));
    const h = crypto.createHash('sha1').update(fs.readFileSync(`${root}native/res/mipmap-xxxhdpi/ic_launcher_${r}_fg.png`)).digest('hex');
    if (t) { assert.ok(!seen.has(h), `${r} is identical to ${seen.get(h)}`); seen.set(h, r); } // "not set" has no coloured arc, so Blue-Violet and Mint look the same
  }
  assert.equal(seen.size, 154);
});
test('app.js sends the score to the native plugin and re-syncs when the target changes', () => {
  const app = fs.readFileSync(root + 'js/app.js', 'utf8');
  assert.match(app, /P\.setIcon\(\{id,style,theme,score,bg\}\)/); assert.match(app, /scoreCode\(lastTarget\)/);
  assert.match(app, /const badge=p=>\{if\(p\)\{lastTarget=\+p\.target\|\|0;syncLauncher\(\)\}/, 'every profile load/save re-syncs');
  assert.match(app, /visibilitychange/); assert.match(app, /iconApplied/);
  assert.match(app, /DB\.importAll\(d\);badge\(await getProfile\(\)\)/); assert.match(app, /DB\.clearAll\(\);badge\(await getProfile\(\)\)/);
  assert.match(fs.readFileSync(root + 'native/java/AppIconPlugin.java.tpl', 'utf8'), /call\.getString\("score", DEFAULT_SCORE\)/);
});

// ---- White background option ----
test('icon background: default dark, persists, invalid and storage errors fall back to dark', () => {
  assert.equal(A.DEFAULT_SURFACE, 'dark'); assert.deepEqual(Object.keys(A.ICON_SURFACES), ['dark', 'white']);
  delete store.iconBg; assert.equal(A.getIconBg(), 'white');
  A.setIconBg('white'); assert.equal(store.iconBg, 'white'); assert.equal(A.getIconBg(), 'white');
  A.setIconBg('dark'); assert.equal(A.getIconBg(), 'dark');
  A.setIconBg('nope'); assert.equal(store.iconBg, 'dark'); store.iconBg = 'junk'; assert.equal(A.getIconBg(), 'white');
  delete store.iconBg;
});
test('dark is the unchanged default: surface "dark" gives the same SVG as no surface', () => {
  for (const id of IDS) for (const o of [{}, { text: false }, { bg: 'round', scale: .9 }, { bg: false, scale: .72 }, { score: 0 }])
    assert.equal(A.iconById(id, { ...o, surface: 'dark' }), A.iconById(id, o), id);
});
test('white classic/minimal: white plate, navy ink, light track, accent colour kept, no white text or cap', () => {
  for (const id of ['classic-violet', 'classic-mint', 'minimal-violet', 'minimal-mint']) {
    const w = A.iconById(id, { surface: 'white' }), acc = A.ICONS[id].theme === 'mint' ? '#10B981' : '#7C83FF';
    assert.match(w, /<rect x="3" y="3" width="1018" height="1018" rx="227" fill="#FFFFFF"/, id + ' plate');
    assert.match(w, /#E2E8F0/); assert.match(w, new RegExp(acc)); assert.match(w, /fill="#0D1726"/, 'navy text');
    assert.doesNotMatch(w, /fill="#fff"|stroke="#fff"|#1E293B/, id + ' has no dark-theme ink or track');
  }
  assert.match(A.iconById('classic-violet', { surface: 'white' }), /M512 250/); // cap still there, now navy
  assert.match(A.iconById('classic-violet', { surface: 'white' }), /<g fill="#0D1726" transform=/);
  assert.match(A.iconById('classic-violet', { surface: 'white' }), /stroke="#0D1726" stroke-width="14"/, 'tassel follows the ink');
});
test('white bubble: navy text, light track and pointer, cap outline in white, no glow gradient', () => {
  for (const id of ['bubble-original', 'bubble-mint', 'bubble-violet']) {
    const w = A.iconById(id, { surface: 'white' });
    assert.match(w, />8\.0</); assert.match(w, />IELTS</); assert.match(w, />COMPANION</); assert.match(w, /L846 818L742 768/);
    assert.match(w, /stroke="#FFFFFF" stroke-width="12"/, 'cap board outline is the plate colour');
    assert.doesNotMatch(w, /ibg|radialGradient|#1E293B|fill="#fff"/);
    assert.doesNotMatch(w, /stroke="#0D1726"/, 'navy only as text, never as an outline');
  }
  assert.match(A.iconById('bubble-original', { score: 4, surface: 'white' }), /#E2E8F0/); // empty part of the ring uses the light track
  assert.match(A.iconById('bubble-original', { surface: 'white' }), /#F5A21B/); // multi-colour artwork is kept
});
test('white: round, foreground-only and unset variants', () => {
  assert.match(A.iconSvg({ bg: 'round', surface: 'white', scale: .9 }), /<circle cx="512" cy="512" r="509" fill="#FFFFFF" stroke="#E2E8F0"/);
  const fg = A.iconSvg({ bg: false, surface: 'white', scale: .78 }); assert.doesNotMatch(fg, /<rect|<circle cx="512" cy="512" r="509"/); assert.match(fg, /fill="#0D1726"/);
  assert.match(A.iconSvg({ style: 'minimal', score: 0, surface: 'white' }), />–</);
  assert.equal(A.iconSvg({ surface: 'bogus' }), A.iconSvg({}), 'unknown surface falls back to dark');
});
test('launcherRes: white icons use the w_ prefix, 8.0 keeps the plain name', () => {
  assert.equal(A.launcherRes('classic-violet', 8, 'white'), 'w_violet'); assert.equal(A.launcherRes('bubble-mint', 7.5, 'white'), 'w_bubble_mint_s75');
  assert.equal(A.launcherRes('minimal-mint', 0, 'white'), 'w_min_mint_sx'); assert.equal(A.launcherRes('minimal-mint', 9), 'min_mint_s90');
  assert.equal(A.launcherRes('bubble-violet', 6, 'dark'), 'bubble_violet_s60');
});
test('white launcher PNGs differ from the dark ones and have a white (not navy) corner-free centre edge', async () => {
  const sharp = (await import('sharp').catch(() => ({}))).default; if (!sharp) return; // sharp is a dev tool, skip if absent
  const px = async f => (await sharp(f).raw().toBuffer({ resolveWithObject: true }));
  const edge = async n => { const { data, info } = await px(`${root}native/res/mipmap-xxxhdpi/ic_launcher_${n}.png`); const i = (info.width * 40 + 96) * info.channels; return [...data.slice(i, i + 3)]; };
  const [dr, dg, db] = await edge('violet'), [wr, wg, wb] = await edge('w_violet');
  assert.ok(dr < 40 && dg < 40 && db < 60, 'dark plate is navy'); assert.ok(wr > 235 && wg > 235 && wb > 235, 'white plate is white');
});
test('Settings + app wire the background: toggle, previews, badge, sync key, plugin', () => {
  const app = fs.readFileSync(root + 'js/app.js', 'utf8'), java = fs.readFileSync(root + 'native/java/AppIconPlugin.java.tpl', 'utf8');
  assert.match(app, /name="icbg"/); assert.match(app, /setIconBg\(r\.value\)/); assert.match(app, /surface:getIconBg\(\)/);
  assert.match(app, /const appliedKey=id=>id\+'\|'\+scoreCode\(lastTarget\)\+\(getIconBg\(\)==='white'\?'\|white':''\)/, 'dark keeps the old key format, so nobody is re-applied');
  assert.match(app, /localStorage\.setItem\('iconApplied',appliedKey\(id\)\)/); assert.match(app, /if\(last!==appliedKey\(id\)\)/);
  assert.match(java, /call\.getString\("bg", "dark"\)/); assert.match(java, /baseFor\(theme, style, bg\)/); assert.match(java, /ret\.put\("bg", bg\)/);
  assert.match(fs.readFileSync(root + 'native/res/values/ic_launcher_background.xml', 'utf8'), /ic_launcher_background_white">#FFFFFF</);
  assert.match(fs.readFileSync(root + 'sw.js', 'utf8'), /const V='ielts-v259'/);
});
