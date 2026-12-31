// Runs automatically after "cap sync" / "cap add" (package.json script "capacitor:sync:after"), so the GitHub Actions
// workflow needs no change. It adds the app's native extras to the generated android/ project:
//   1. launcher icons (Classic, Minimal and Bubble: 7 icons, each on a dark and a white background) + splash/launch colours   (resources only)
//   2. theme-aware launch background (light #F8FAFC / dark #0D1726)     (styles.xml)
//   3. the AppIcon plugin + 168 launcher aliases (7 icons x 2 backgrounds x 12 target bands) for icon switching     (Java + AndroidManifest.xml)
// Every step is independent, safe to run twice, and never fails the build: if the generated template looks different
// from what is expected, that step is skipped with a warning and the app still builds with the default Blue-Violet icon.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = process.env.CAPACITOR_ROOT_DIR || path.join(here, '..');
const main = path.join(root, 'android', 'app', 'src', 'main');
const log = (...a) => console.log('[native]', ...a);

function step(name, fn) {
  try { const r = fn(); log(name + ':', r || 'ok'); } catch (e) { log(name + ': skipped (' + (e && e.message || e) + ')'); }
}
const read = f => fs.readFileSync(f, 'utf8');
const write = (f, s) => fs.writeFileSync(f, s);
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    e.isDirectory() ? copyDir(a, b) : fs.copyFileSync(a, b);
  }
}

if (process.env.CAPACITOR_PLATFORM_NAME && process.env.CAPACITOR_PLATFORM_NAME !== 'android') process.exit(0);
if (!fs.existsSync(main)) { log('no android project yet, nothing to do'); process.exit(0); }

step('resources (icons, launch colours)', () => { copyDir(path.join(here, 'res'), path.join(main, 'res')); });

step('launch theme', () => {
  const f = path.join(main, 'res', 'values', 'styles.xml');
  let s = read(f);
  if (s.includes('ielts_launch_bg')) return 'already applied';
  const launch = '<item name="android:background">@drawable/splash</item>';
  const plain = '<item name="android:background">@null</item>';
  if (!s.includes(launch) || !s.includes(plain)) throw new Error('styles.xml has an unexpected layout');
  s = s.replace(launch,
    '<item name="android:background">@color/ielts_launch_bg</item>\n' +
    '        <item name="android:windowBackground">@color/ielts_launch_bg</item>\n' +
    '        <item name="windowSplashScreenBackground">@color/ielts_launch_bg</item>\n' +
    '        <item name="windowSplashScreenAnimatedIcon">@drawable/ielts_splash_blank</item>');
  s = s.replace(plain, plain + '\n        <item name="android:windowBackground">@color/ielts_launch_bg</item>');
  write(f, s);
});

let javaOk = false;
step('AppIcon plugin', () => {
  const dirs = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p) : e.name === 'MainActivity.java' && dirs.push(p); } })(path.join(main, 'java'));
  if (dirs.length !== 1) throw new Error('MainActivity.java not found');
  const f = dirs[0], src = read(f), dir = path.dirname(f);
  const pkg = (src.match(/^package\s+([\w.]+);/m) || [])[1];
  if (!pkg) throw new Error('package name not found');
  const tpl = n => read(path.join(here, 'java', n + '.java.tpl')).replaceAll('__PACKAGE__', pkg);
  if (fs.existsSync(path.join(dir, 'AppIconPlugin.java')) && src.includes('AppIconPlugin')) { write(path.join(dir, 'AppIconPlugin.java'), tpl('AppIconPlugin')); if (!/onPause/.test(src)) write(f, tpl('MainActivity')); javaOk = true; return 'already applied (plugin refreshed)'; }
  if (!/public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*\{\s*\}/.test(src)) throw new Error('MainActivity.java was changed, not touching it');
  for (const n of ['AppIconPlugin', 'MainActivity'])
    write(path.join(dir, n + '.java'), tpl(n));
  javaOk = true;
});

step('launcher icon aliases', () => {
  const f = path.join(main, 'AndroidManifest.xml');
  let s = read(f);
  // [alias name, icon resource suffix, enabled]. Classic Blue-Violet is the default launcher entry.
  const BASE = [['IconVioletAlias', 'violet', 'true'], ['IconMintAlias', 'mint', 'false'], ['IconMinVioletAlias', 'min_violet', 'false'], ['IconMinMintAlias', 'min_mint', 'false'],
    ['IconBubbleAlias', 'bubble', 'false'], ['IconBubbleMintAlias', 'bubble_mint', 'false'], ['IconBubbleVioletAlias', 'bubble_violet', 'false']];
  // Classic, Bubble and Minimal Blue-Violet are no longer offered, but their alias names stay (now drawn with the Minimal art): Android remembers which
  // alias is switched on, and if an update drops it, the app disappears from the launcher.
  const RETIRED = Object.fromEntries(['violet', 'mint', 'min_violet', 'bubble', 'bubble_mint', 'bubble_violet'].map(r => [r, 'min_mint']));
  for (const a of BASE) a[1] = RETIRED[a[1]] || a[1];
  // The same 7 on a white background: alias IconWhite<Name>Alias, resources ic_launcher_w_<res> (js/appicon.js launcherRes).
  const WHITE = BASE.map(([n, r]) => [n.replace(/^Icon/, 'IconWhite'), 'w_' + r, 'false']);
  // Symbol icons have no target-band variants. Light Four Skills is the default launcher entry.
  const SYM = ['Skills', 'Book', 'Target', 'Test', 'Timer'].flatMap(n => [[`IconWhiteSym${n}Alias`, 'w_sym_' + n.toLowerCase(), 'false'], [`IconSym${n}Alias`, 'sym_' + n.toLowerCase(), 'false']]);
  SYM[0][2] = 'true';
  BASE[0][2] = 'false';
  const BASES = [...BASE, ...WHITE];
  // Target-band variants: 14 icons x (4.0 .. 9.0 except 8.0, plus "not set") = 154 more aliases, all disabled until the app switches to one
  // (the plugin keeps exactly one enabled). Names/resources must match js/appicon.js (scoreCode) and AppIconPlugin.
  const CODES = ['40', '45', '50', '55', '60', '65', '70', '75', '85', '90', 'x'];
  const ALIASES = [...SYM, ...BASES, ...BASES.flatMap(([n, r]) => CODES.map(c => [n.replace(/Alias$/, '') + 'S' + c.toUpperCase() + 'Alias', r + '_s' + c, 'false']))];
  const alias = (name, res, enabled) =>
    `\n        <activity-alias\n            android:name=".${name}"\n            android:enabled="${enabled}"\n            android:exported="true"\n            android:icon="@mipmap/ic_launcher_${res}"\n            android:roundIcon="@mipmap/ic_launcher_${res}_round"\n            android:label="@string/title_activity_main"\n            android:targetActivity=".MainActivity">\n            <intent-filter>\n                <action android:name="android.intent.action.MAIN" />\n                <category android:name="android.intent.category.LAUNCHER" />\n            </intent-filter>\n        </activity-alias>\n`;
  if (!s.includes('IconVioletAlias') && !s.includes('IconWhiteSymSkillsAlias')) {
    // The default launcher entry moves from MainActivity to the Blue-Violet alias.
    const re = /(<activity\b[^>]*android:name="\.MainActivity"[^>]*>)\s*<intent-filter>\s*<action android:name="android\.intent\.action\.MAIN"\s*\/>\s*<category android:name="android\.intent\.category\.LAUNCHER"\s*\/>\s*<\/intent-filter>\s*(<\/activity>)/;
    if (!re.test(s)) throw new Error('AndroidManifest.xml has an unexpected layout');
    s = s.replace(re, '$1\n        $2' + alias(...SYM[0]));
  }
  // Any alias still missing is added (also upgrades a project that has fewer aliases).
  const missing = ALIASES.filter(([n]) => !s.includes('.' + n + '"'));
  if (!missing.length) return 'already applied';
  if (!s.includes('</application>')) throw new Error('AndroidManifest.xml has no </application>');
  s = s.replace('</application>', missing.map(a => alias(...a)).join('').replace(/^\n/, '') + '    </application>');
  write(f, s);
  if (!javaOk) return 'ok (plugin step was skipped, so the icon cannot be switched in the app; default icon works)';
});
step('Today widget', () => {
  let act;
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p) : e.name === 'MainActivity.java' && (act = p); } })(path.join(main, 'java'));
  let src = read(act);
  const pkg = src.match(/^package\s+([\w.]+);/m)[1];
  if (!src.includes('super.onCreate')) throw new Error('MainActivity has no onCreate');
  for (const n of ['HomeWidgetPlugin', 'TodayWidget', 'CardWidget']) write(path.join(path.dirname(act), n + '.java'), read(path.join(here, 'java', n + '.java.tpl')).replaceAll('__PACKAGE__', pkg));
  if (!src.includes('HomeWidgetPlugin')) write(act, src.replace('super.onCreate', 'registerPlugin(HomeWidgetPlugin.class);\n        super.onCreate'));
  const f = path.join(main, 'AndroidManifest.xml');
  const m = read(f);
  if (!m.includes('.TodayWidget')) write(f, m.replace('</application>', `    <receiver android:name=".TodayWidget" android:label="Today" android:exported="false">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/widget_today_info" />
        </receiver>
    </application>`));
  let x = read(f);
  for (const [cls, k, label] of [['Word', 'word', 'Daily Word'], ['Lessons', 'learn', 'Continue Learning'], ['Twister', 'twist', 'Tongue Twister'], ['Tools', 'tools', 'Word Tools']]) {
    if (!x.includes('.CardWidget$' + cls + '"')) x = x.replace('</application>', () => `    <receiver android:name=".CardWidget$${cls}" android:label="${label}" android:exported="false">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/widget_${k}_info" />
        </receiver>
    </application>`);
  }
  write(f, x);
});
process.exit(0);
