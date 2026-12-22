// Vocabulary Bank > Band Upgrades, Step 1: shell + isolated storage. Node only (no browser, no Playwright). Run: node tests/vocab-upgrades.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as S from '../js/vocab-upgrades-store.js';
import * as U from '../js/vocab-upgrades.js';

const root = new URL('../', import.meta.url), rd = p => readFileSync(new URL(p, root), 'utf8');
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), keys: () => [...m.keys()], dump: () => Object.fromEntries(m) } };
const mk = st => S.createUpgradesStore({ storage: st, notify: () => {} });

test('missing or empty data = empty store, and reading never writes', () => {
  const st = mem(); let writes = 0; const orig = st.setItem; st.setItem = (k, v) => { writes++; orig(k, v) };
  const r = mk(st).read(); assert.deepEqual(r.progress, {}); assert.equal(r.damaged, false); assert.equal(r.newer, false); assert.equal(r.unavailable, false);
  mk(st).getProgress('x.1'); assert.equal(writes, 0); assert.deepEqual(st.keys(), []);
});

test('save/read round trip: version 1, whitelisted rows, only its own key', () => {
  const st = mem({ other: 'keep', ielts_error_notebook_v1: '{"v":1}', ielts_personal_library_v1: '{"version":1}' }); const s = mk(st);
  const a = s.setProgress('bu.001', { status: 'learning' }); assert.equal(a.ok, true); assert.equal(a.progress.status, 'learning'); assert.equal(a.progress.bookmarked, false);
  assert.equal(s.setProgress('bu.001', { bookmarked: true }).progress.status, 'learning');
  assert.equal(s.setProgress('bu.001', { bookmarked: true }).unchanged, true);
  const saved = JSON.parse(st.getItem(S.KEY)); assert.equal(saved.version, 1); assert.deepEqual(Object.keys(saved), ['version', 'progress']);
  assert.deepEqual(Object.keys(saved.progress['bu.001']).sort(), ['bookmarked', 'incorrectCount', 'lastReviewedAt', 'nextReviewAt', 'status', 'streak', 'successCount', 'totalAttempts', 'updatedAt']);
  assert.equal(st.getItem('other'), 'keep'); assert.equal(st.getItem('ielts_error_notebook_v1'), '{"v":1}'); assert.equal(st.getItem('ielts_personal_library_v1'), '{"version":1}');
  assert.deepEqual(st.keys().sort(), ['ielts_error_notebook_v1', 'ielts_personal_library_v1', S.KEY, 'other'].sort());
});

test('validation: bad ids, statuses and flags are refused and nothing is written', () => {
  const st = mem(), s = mk(st);
  for (const [id, p] of [['', { status: 'new' }], ['has space', { status: 'new' }], ['a/b', {}], ['ok', { status: 'done' }], ['ok', { bookmarked: 'yes' }], [null, {}]]) { const r = s.setProgress(id, p); assert.equal(r.ok, false, String(id)); assert.equal(r.code, 'invalid') }
  assert.deepEqual(st.keys(), []);
});

test('rows are rebuilt from a whitelist; audio-like or object junk cannot be stored', () => {
  const st = mem({ [S.KEY]: JSON.stringify({ version: 1, progress: { 'a.1': { status: 'mastered', bookmarked: true, updatedAt: '2026-01-01T00:00:00.000Z', extra: 'data:audio/webm;base64,AAAA', blob: { x: 1 } }, 'bad id': { status: 'new' }, 'a.2': 'nope', 'a.3': { status: 'weird' } } }) });
  const r = mk(st).read(); assert.deepEqual(Object.keys(r.progress).sort(), ['a.1', 'a.3']); assert.equal(r.dropped, 2);
  assert.deepEqual(r.progress['a.1'], { status: 'mastered', bookmarked: true, updatedAt: '2026-01-01T00:00:00.000Z', lastReviewedAt: null, nextReviewAt: null, successCount: 0, incorrectCount: 0, totalAttempts: 0, streak: 3 }); assert.equal(r.progress['a.3'].status, 'new');
});

test('recovery: damaged JSON, non-object, bad version or bad progress read as empty; first write keeps the text under _bad once', () => {
  for (const bad of ['{nope', '[]', '"x"', '123', JSON.stringify({ version: 0 }), JSON.stringify({ version: 'one' }), JSON.stringify({ version: 1.5 }), JSON.stringify({ version: 1, progress: [] }), JSON.stringify({ version: 1, progress: 'x' })]) {
    const st = mem({ [S.KEY]: bad }), s = mk(st), r = s.read(); assert.equal(r.damaged, true, bad); assert.deepEqual(r.progress, {}); assert.equal(st.getItem(S.KEY), bad, 'read must not touch it');
    assert.equal(s.setProgress('x.1', { status: 'learning' }).ok, true); assert.equal(st.getItem(S.KEY + '_bad'), bad);
    assert.equal(JSON.parse(st.getItem(S.KEY)).progress['x.1'].status, 'learning');
  }
  const st = mem({ [S.KEY]: '{oops' }), s = mk(st); assert.equal(s.recover().ok, true); assert.equal(st.getItem(S.KEY + '_bad'), '{oops'); assert.deepEqual(JSON.parse(st.getItem(S.KEY)), { version: 1, progress: {} });
  st.setItem(S.KEY + '_bad', 'first'); st.setItem(S.KEY, '{again'); s.recover(); assert.equal(st.getItem(S.KEY + '_bad'), 'first', '_bad is kept once, never overwritten');
});

test('recover() never replaces readable or newer data', () => {
  const good = JSON.stringify({ version: 1, progress: { 'a.1': { status: 'learning', bookmarked: false, updatedAt: '2026-01-01T00:00:00.000Z' } } });
  const st = mem({ [S.KEY]: good }); const r = mk(st).recover(); assert.equal(r.ok, true); assert.equal(r.unchanged, true); assert.equal(st.getItem(S.KEY), good);
  const newer = JSON.stringify({ version: 2, progress: { 'a.1': { status: 'mastered' } } }), n = mem({ [S.KEY]: newer });
  assert.equal(mk(n).recover().ok, false); assert.equal(n.getItem(S.KEY), newer);
});

test('missing version reads as 1 and is written as 1; a newer version is shown but never rewritten', () => {
  const st = mem({ [S.KEY]: JSON.stringify({ progress: { 'a.1': { status: 'learning' } } }) }), s = mk(st), r = s.read();
  assert.equal(r.migrated, true); assert.equal(r.progress['a.1'].status, 'learning'); assert.equal(s.setProgress('a.2', { status: 'new' }).ok, true); assert.equal(JSON.parse(st.getItem(S.KEY)).version, 1);
  const newer = JSON.stringify({ version: 2, progress: { 'z.1': { status: 'mastered' } } }), n = mem({ [S.KEY]: newer }), ns = mk(n), nr = ns.read();
  assert.equal(nr.newer, true); assert.equal(nr.progress['z.1'].status, 'mastered'); const w = ns.setProgress('z.2', { status: 'learning' }); assert.equal(w.ok, false); assert.equal(w.code, 'newer-version'); assert.equal(n.getItem(S.KEY), newer);
});

test('blocked, throwing or full storage: never throws, reports unavailable / write-failed / too-large', () => {
  const throwing = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') } };
  const a = mk(throwing); assert.equal(a.read().unavailable, true); assert.equal(a.setProgress('a.1', { status: 'new' }).code, 'storage-unavailable'); assert.equal(a.recover().ok, false);
  const none = S.createUpgradesStore({ storage: null, notify: () => {} }); assert.ok(none.read());
  const full = { getItem: () => null, setItem() { throw new Error('quota') } }; assert.equal(mk(full).setProgress('a.1', { status: 'new' }).code, 'write-failed');
  const big = mem({ [S.KEY]: JSON.stringify({ version: 1, progress: Object.fromEntries(Array.from({ length: 10 }, (_, i) => ['a.' + i, { status: 'new' }])) }) });
  const orig = S.LIMITS.bytes; S.LIMITS.bytes = 50; try { assert.equal(mk(big).setProgress('a.99', { status: 'learning' }).code, 'too-large') } finally { S.LIMITS.bytes = orig }
});

test('change event fires on writes only', () => {
  const ev = [], s = S.createUpgradesStore({ storage: mem(), notify: d => ev.push(d) }); s.read(); assert.equal(ev.length, 0);
  s.setProgress('a.1', { status: 'learning' }); s.setProgress('a.1', { status: 'learning' }); assert.equal(ev.length, 1);
});

test('shell markup (Step 3): regions present, escaped notices per state, no counters before data loads', () => {
  const html = U.upgradesHtml({ progress: {}, damaged: false, newer: false, unavailable: false });
  for (const id of ['vbu-notices', 'vbu-browse', 'vbu-dash', 'vbu-topics', 'vbu-filters', 'vbu-play']) assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(!html.includes('data-vbu="fresh"')); assert.ok(U.upgradesHtml({ damaged: true }).includes('data-vbu="fresh"'));
  assert.ok(U.upgradesHtml({ newer: true }).includes('newer version')); assert.ok(U.upgradesHtml({ unavailable: true }).includes('blocking storage'));
  assert.ok(U.upgradesHtml({}, { tone: 'bad', text: '<b>x</b>' }).includes('&lt;b&gt;x&lt;/b&gt;'));
});

test('tab UI: Start fresh works through the store, and nothing else is written', async () => {
  const listeners = {}, nodes = {}, el = { innerHTML: '', addEventListener: (t, f) => { listeners[t] = f }, querySelector: sel => nodes[sel] || (nodes[sel] = { innerHTML: '' }) };
  const st = mem({ [S.KEY]: '{bad', vocabAccent: 'en-GB' }), s = mk(st); await U.upgrades(el, s, { canSpeak: false });
  assert.ok(nodes['#vbu-notices'].innerHTML.includes('data-vbu="fresh"')); listeners.click({ target: { closest: () => ({ dataset: { vbu: 'fresh' } }) } });
  assert.ok(nodes['#vbu-notices'].innerHTML.includes('Band Upgrades data was reset')); assert.ok(!nodes['#vbu-notices'].innerHTML.includes('data-vbu="fresh"'));
  assert.equal(st.getItem('vocabAccent'), 'en-GB'); assert.deepEqual(st.keys().sort(), [S.KEY, S.KEY + '_bad', 'vocabAccent'].sort());
});

test('static: sixth tab wired, files cached, isolated from other modules', () => {
  const v = rd('js/vocab.js'); assert.ok(v.includes("['words','Words'],['upgrades','Band Upgrades'],['phrases','Phrases & Idioms']"));
  for (const t of ['Words', 'Phrases & Idioms', 'Flashcards', 'Quizzes', 'Progress']) assert.ok(v.includes(`,'${t}']`) || v.includes(`['words','${t}']`), t);
  const sw = rd('sw.js'); for (const f of ['js/vocab-upgrades-store.js', 'js/vocab-upgrades.js', 'js/vocab-upgrades-core.js', 'js/vocab-upgrades-days.js']) { assert.ok(sw.includes(`'${f}'`), f); assert.ok(existsSync(new URL(f, root)), f) }
  const own = rd('js/vocab-upgrades-store.js') + rd('js/vocab-upgrades.js') + rd('js/vocab-upgrades-core.js') + rd('js/vocab-upgrades-days.js');
  assert.ok(!/indexedDB|from '\.\/db\.js'|sessionStorage|IELTSNotebook|IELTSLibrary|\.\/notebook|\.\/personal-library|\.\/planner|\.\/analytics/.test(own), 'no cross-module access');
  assert.equal((own.match(/globalThis\.localStorage/g) || []).length, 1, 'only the injectable default reaches localStorage'); assert.ok(!/(?<!globalThis\.)localStorage\./.test(own), 'no direct localStorage calls');
  for (const f of ['js/db.js', 'js/notebook-core.js', 'js/personal-library-core.js', 'js/analytics.js', 'js/analytics-core.js', 'js/planner.js']) assert.ok(!/vocab-upgrades|ielts_vocabulary_upgrades/.test(rd(f)), f + ' must not reference Band Upgrades');
  const css = rd('css/styles.css'); for (const c of ['.vbu-card', '.vbu-empty', '.vbu-note']) assert.ok(css.includes(c), c);
});
