// App icon tests: node tests/appicon.mjs   (Node 18+)
// Covers the 4 icon variants (style x colour), localStorage persistence and the Android manifest/plugin patching.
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
  assert.deepEqual(Object.keys(A.ICONS), IDS);
  assert.equal(A.DEFAULT_ICON, 'classic-violet'); assert.equal(A.getIconId(), 'classic-violet');
});
test('icon id persists; invalid falls back; legacy style/theme keys migrate', () => {
  for (const id of IDS) { A.setIconId(id); assert.equal(store.iconId, id); assert.equal(A.getIconId(), id); }
  store.iconId = 'nope'; assert.equal(A.getIconId(), 'classic-violet');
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
const RES = Object.values(A.ICONS).map(i => i.res);
test('launcher resources exist for all 4 variants and densities', () => {
  for (const d of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) for (const n of RES) for (const x of ['', '_round', '_fg'])
    assert.ok(fs.existsSync(`${root}native/res/mipmap-${d}/ic_launcher_${n}${x}.png`), `${d} ${n}${x}`);
  for (const n of RES) for (const x of ['', '_round']) {
    const f = `${root}native/res/mipmap-anydpi-v26/ic_launcher_${n}${x}.xml`;
    assert.ok(fs.existsSync(f)); assert.match(fs.readFileSync(f, 'utf8'), new RegExp(`ic_launcher_${n}_fg`));
  }
});
test('apply-android adds 7 aliases (default first enabled), idempotent', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cap-'));
  const m = path.join(tmp, 'android/app/src/main'); fs.mkdirSync(path.join(m, 'java/com/x/y'), { recursive: true }); fs.mkdirSync(path.join(m, 'res/values'), { recursive: true });
  fs.writeFileSync(path.join(m, 'java/com/x/y/MainActivity.java'), 'package com.x.y;\n\nimport com.getcapacitor.BridgeActivity;\n\npublic class MainActivity extends BridgeActivity {}\n');
  fs.writeFileSync(path.join(m, 'res/values/styles.xml'), '<resources><style name="A"><item name="android:background">@drawable/splash</item></style><style name="B"><item name="android:background">@null</item></style></resources>');
  fs.writeFileSync(path.join(m, 'AndroidManifest.xml'), '<?xml version="1.0"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <application>\n        <activity android:name=".MainActivity" android:exported="true">\n            <intent-filter>\n                <action android:name="android.intent.action.MAIN" />\n                <category android:name="android.intent.category.LAUNCHER" />\n            </intent-filter>\n        </activity>\n    </application>\n</manifest>\n');
  const run = () => execFileSync('node', [root + 'native/apply-android.mjs'], { env: { ...process.env, CAPACITOR_ROOT_DIR: tmp }, encoding: 'utf8' });
  run(); const once = fs.readFileSync(path.join(m, 'AndroidManifest.xml'), 'utf8'); run();
  assert.equal(fs.readFileSync(path.join(m, 'AndroidManifest.xml'), 'utf8'), once, 'second run changes nothing');
  const names = [...once.matchAll(/<activity-alias[^>]*android:name="\.(\w+)"[^>]*android:enabled="(\w+)"/g)].map(x => [x[1], x[2]]);
  assert.deepEqual(names, [['IconVioletAlias', 'true'], ['IconMintAlias', 'false'], ['IconMinVioletAlias', 'false'], ['IconMinMintAlias', 'false'], ['IconBubbleAlias', 'false'], ['IconBubbleMintAlias', 'false'], ['IconBubbleVioletAlias', 'false']]);
  for (const r of RES) assert.ok(once.includes(`@mipmap/ic_launcher_${r}"`) && once.includes(`@mipmap/ic_launcher_${r}_round"`));
  assert.equal((once.match(/android.intent.category.LAUNCHER/g) || []).length, 7, 'only aliases are launchers');
  assert.equal((once.match(/<\/application>/g) || []).length, 1);
  const java = fs.readFileSync(path.join(m, 'java/com/x/y/AppIconPlugin.java'), 'utf8');
  assert.match(java, /package com\.x\.y;/); assert.match(java, /IconBubbleVioletAlias/);
});
test('apply-android upgrades a manifest that already has the first 4 aliases', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cap-'));
  const m = path.join(tmp, 'android/app/src/main'); fs.mkdirSync(path.join(m, 'res/values'), { recursive: true });
  const al = n => `<activity-alias android:name=".${n}" android:enabled="false" android:targetActivity=".MainActivity"><intent-filter><category android:name="android.intent.category.LAUNCHER" /></intent-filter></activity-alias>\n`;
  fs.writeFileSync(path.join(m, 'AndroidManifest.xml'), `<manifest>\n<application>\n<activity android:name=".MainActivity"></activity>\n${['IconVioletAlias', 'IconMintAlias', 'IconMinVioletAlias', 'IconMinMintAlias'].map(al).join('')}</application>\n</manifest>\n`);
  execFileSync('node', [root + 'native/apply-android.mjs'], { env: { ...process.env, CAPACITOR_ROOT_DIR: tmp }, encoding: 'utf8' });
  const out = fs.readFileSync(path.join(m, 'AndroidManifest.xml'), 'utf8');
  assert.equal((out.match(/<activity-alias/g) || []).length, 7); assert.equal((out.match(/IconMintAlias/g) || []).length, 1);
});
