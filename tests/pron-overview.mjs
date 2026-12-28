// Pronunciation Academy part 4B: overview from real saved data, navigation links, storage/backup scope. Node only, no browser.  Run: node tests/pron-overview.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { overviewCounts, overviewHtml } from '../js/pronunciation.js';
import { createPronState } from '../js/pron-state.js';
import { createPairState, PAIRS } from '../js/pron-pairs.js';

const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const mem = (seed = {}) => { const m = { ...seed }; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };
const code = f => src(f).split('\n').filter(l => !l.trim().startsWith('//')).join('\n');

test('overview: practiced, difficult and minimal-pair attempts/accuracy come only from saved data', () => {
  const m = mem(), st = createPronState({ storage: m }), ps = createPairState({ storage: m });
  assert.deepEqual(overviewCounts(st, ps), { practiced: 0, difficult: 0, total: 44, pairAttempts: 0, pairCorrect: 0, pairPct: null });
  let h = overviewHtml(st, ps); assert.match(h, /Nothing recorded yet/); assert.match(h, /data-ov="accuracy">—</); assert.match(h, /data-ov="pairs">0</);
  st.markPracticed('v-ɪ'); st.setDifficult('c-p', true);
  ps.record(PAIRS[0].id, true); ps.record(PAIRS[0].id, false); ps.record(PAIRS[1].id, true); ps.record('mp-gone', true); // unknown pair is not counted
  assert.deepEqual(overviewCounts(st, ps), { practiced: 1, difficult: 1, total: 44, pairAttempts: 3, pairCorrect: 2, pairPct: 67 });
  h = overviewHtml(st, ps); assert.match(h, /data-ov="pairs">3</); assert.match(h, /data-ov="accuracy">67%</); assert.match(h, /data-ov="difficult">1</); assert.match(h, /Saved on this device only/);
  ps.reset(); assert.equal(overviewCounts(st, ps).pairAttempts, 0); assert.equal(overviewCounts(st, ps).practiced, 1);
});
test('overview refresh: the board and the Minimal Pairs drill both repaint the overview after a saved change', () => {
  const c = code('js/pronunciation.js'); assert.match(c, /bindBoard\(board,\{onChange:\(\)=>\{ov\.innerHTML=overviewHtml\(\)\}\}\)/); assert.match(c, /bindPairs\(.*onChange:\(\)=>\{ov\.innerHTML=overviewHtml\(\)\}/);
});
test('overview: damaged or stale saved data reads as zero and never throws; stress, shadowing and recorder add no number', () => {
  const bad = mem({ 'pron:practiced': '{oops', 'pron:difficult': '[1,2]', 'pron:pairs': JSON.stringify({ v: 1, pairs: { [PAIRS[0].id]: { n: 'x', c: 5 }, 'mp-old': { n: 4, c: 4 } } }) });
  assert.deepEqual(overviewCounts(createPronState({ storage: bad }), createPairState({ storage: bad })), { practiced: 0, difficult: 0, total: 44, pairAttempts: 0, pairCorrect: 0, pairPct: null });
  const capped = mem({ 'pron:pairs': JSON.stringify({ v: 1, pairs: { [PAIRS[0].id]: { n: 2, c: 9 } } }) });
  assert.equal(overviewCounts(createPronState({ storage: mem() }), createPairState({ storage: capped })).pairPct, 100);
  const h = overviewHtml(createPronState({ storage: mem() }), createPairState({ storage: mem() })); assert.doesNotMatch(h, /Shadowing|Stress|Recording|Practice attempts/);
});
test('navigation: Pronunciation links to Speaking and Study Planner; Speaking hub and Planner quick links lead back; routes exist', () => {
  const p = src('js/pronunciation.js'); assert.match(p, /href="#speaking"/); assert.match(p, /href="#planner"/);
  assert.match(src('js/library.js'), /m==='speaking'\?'<a[^']*href="#pronunciation"/);
  const app = src('js/app.js'); assert.match(app, /r==='pronunciation'\)await \(await import\('\.\/pronunciation\.js'\)\)\.pronunciation\(el\)/); assert.match(app, /r==='planner'\)await \(await import\('\.\/planner\.js'\)\)/); assert.match(app, /MODS\.includes\(r\)\)await library\(el,r\)/);
  assert.match(src('js/planner/week-core.js'), /\['#pronunciation','Pronunciation'/); assert.match(src('js/planner/week-core.js'), /\['#speaking','Speaking'/);
  const sw = src('sw.js'); for (const f of ['js/pronunciation.js', 'js/pron-pairs.js', 'js/pron-state.js', 'js/pron-shadow.js', 'js/pron-recorder.js', 'js/planner.js']) assert.ok(sw.includes(`'${f}'`), f);
});
test('scope: IndexedDB layer unchanged (v1, same 11 stores); Pronunciation never touches db.js; its only saved keys are small localStorage keys outside backup', () => {
  const db = src('js/db.js'); assert.match(db, /VERSION=1/); assert.match(db, /STORES=\['profile','kv','attempts','sessions','mistakes','vocab','writing','speaking','evaluations','plans','notes'\]/);
  const pron = readdirSync(new URL('../js/', import.meta.url)).filter(f => /^pron.*\.js$/.test(f)).concat(['pronunciation.js']);
  const keys = new Set();
  for (const f of pron) { const c = code('js/' + f); assert.doesNotMatch(c, /indexedDB|from '\.\/db\.js'|from '\.\.\/db\.js'|sessionStorage|XMLHttpRequest/, f);
    // No network: the only fetch allowed is reading the app's own bundled clip (a relative `path` or the injected test fetch) in pron-audio.js.
    for (const m of c.matchAll(/fetch\(([^)]*)\)/g)) assert.ok(f === 'pron-audio.js' && /^path\b/.test(m[1].trim()), f + ': ' + m[0]); for (const k of c.matchAll(/(?:KEY_\w+\s*=\s*|getItem\(|setItem\()\s*'([^']+)'/g)) keys.add(k[1]); }
  assert.deepEqual([...keys].sort(), ['pron:difficult', 'pron:pairs', 'pron:practiced']);
  assert.match(code('js/speech.js'), /vocabAccent/); assert.match(src('sw.js'), /ielts-v\d+/);
  const exp = src('js/db.js').match(/exportAll[\s\S]*?\n\}/)[0]; assert.doesNotMatch(exp, /localStorage|pron/);
});
