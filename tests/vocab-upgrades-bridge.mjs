// Vocabulary Bank > Band Upgrades, Step 5B: My Words + Notebook bridges. Node only (no browser). Run: node tests/vocab-upgrades-bridge.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as B from '../js/vocab-upgrades-bridge.js';
import * as U from '../js/vocab-upgrades.js';
import * as S from '../js/vocab-upgrades-store.js';
import { createNotebook, cleanEntry } from '../js/notebook-core.js';
import { VOCABULARY_UPGRADES as ITEMS } from '../js/vocab-upgrades-data.js';

const rd = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), keys: () => [...m.keys()] } };
const u = ITEMS[0];

test('My Words entry uses only fields addWords keeps, straight from the dataset; unknown topics are left blank', () => {
  const e = B.myWordsEntry(u); assert.equal(e.word, u.upgradeWord); assert.equal(e.bn, u.bengali); assert.equal(e.ex, u.targetBandSentence); assert.equal(e.source, 'band-upgrades');
  const allowed = new Set(['word', 'bn', 'ex', 'source', 'createdAt', 'note', 'syn', 'coll', 'topic', 'band']); for (const k of Object.keys(e)) assert.ok(allowed.has(k), k);
  assert.equal(B.myWordsEntry({ ...u, topic: 'Daily Life' }).topic, undefined); assert.equal(B.myWordsEntry({ ...u, topic: 'Health' }).topic, 'Health');
  assert.equal(B.myWordsEntry({ ...u, upgradeWord: '' }).word, '');
});

test('addToMyWords: reports Added / Already in My Words from addWords\' count, passes one entry, and fails gracefully', async () => {
  const calls = []; const add = async l => { calls.push(l); return calls.length === 1 ? 1 : 0 };
  assert.deepEqual(await B.addToMyWords(u, add), { ok: true, added: true, text: 'Added to My Words' }); assert.equal(calls[0].length, 1);
  assert.deepEqual(await B.addToMyWords(u, add), { ok: true, added: false, text: 'Already in My Words' });
  assert.equal((await B.addToMyWords(u, async () => { throw new Error('idb') })).ok, false);
  assert.equal((await B.addToMyWords({ ...u, upgradeWord: ' ' }, add)).ok, false); assert.equal(calls.length, 2, 'empty word never reaches addWords');
});

test('notebook entry: expression, common phrasing, target sentence and pitfall, valid for notebook-core, de-duplicated per word', () => {
  const e = B.notebookEntry(u); assert.equal(e.skill, 'vocabulary'); assert.ok(e.title.includes(u.commonWord) && e.title.includes(u.upgradeWord)); assert.ok(e.myMistake.includes(u.basicSentence)); assert.ok(e.correction.includes(u.targetBandSentence)); assert.ok(e.note.includes(u.pitfall.slice(0, 20)));
  for (const x of ITEMS) { const c = cleanEntry(B.notebookEntry(x)); assert.ok(c, x.id); assert.equal(c.skill, 'vocabulary') }
  const nb = createNotebook({ storage: mem(), notify: () => {} }), api = { addError: x => nb.add(x) };
  assert.deepEqual(B.logPitfall(u, api), { ok: true, added: true, text: 'Logged to Notebook' }); assert.equal(B.logPitfall(u, api).text, 'Already in Notebook'); assert.equal(nb.list().length, 1);
  assert.equal(B.logPitfall(ITEMS[1], api).added, true); assert.equal(nb.list().length, 2);
});

test('notebook bridge fails gracefully: missing API, throwing API, refused entry', () => {
  assert.equal(B.logPitfall(u, null).ok, false); assert.ok(B.logPitfall(u, {}).text.includes('not available'));
  assert.equal(B.logPitfall(u, { addError() { throw new Error('x') } }).ok, false); assert.equal(B.logPitfall(u, { addError: () => ({ ok: false, message: 'Full' }) }).text, 'Full'); assert.equal(B.logPitfall(null, {}).ok, false);
});

test('markup: buttons on the open row and the revealed card only; done state reads Added / Logged and disables', () => {
  const closed = U.rowHtml(u, null, false, false), open = U.rowHtml(u, null, true, false);
  assert.ok(!closed.includes('Add to My Words')); assert.ok(open.includes('Add to My Words') && open.includes('Log Pitfall to Notebook'));
  const fb = new Map([['mw:' + u.id, { ok: true, text: 'Added to My Words' }], ['nb:' + u.id, { ok: false, text: 'Could not log to the Notebook.' }]]);
  const o2 = U.rowHtml(u, null, true, false, Date.now(), fb); assert.ok(/disabled>Added to My Words/.test(o2)); assert.ok(/data-vbu="log-pitfall" data-id="[^"]+">Log Pitfall to Notebook/.test(o2)); assert.ok(o2.includes('vbu-bmsg bad'));
  const sess = { queueIds: [u.id], currentIndex: 0, completedIds: [], answers: {} }; assert.ok(!U.cardHtml(sess, u, false).includes('Add to My Words'), 'not before the reveal');
  assert.ok(U.cardHtml({ ...sess, answers: { [u.id]: { revealed: true } } }, u, false).includes('Log Pitfall to Notebook'));
});

test('UI flow: row buttons call the injected APIs once, show feedback, and write nothing to the Band Upgrades store', async () => {
  const listeners = {}, nodes = {}, el = { innerHTML: '', addEventListener: (t, f) => { listeners[t] = f }, querySelector: s => nodes[s] || (nodes[s] = { innerHTML: '', value: '', checked: false }) };
  const st = mem(), store = S.createUpgradesStore({ storage: st, notify: () => {} }); let added = 0, logged = 0;
  await U.upgrades(el, store, { canSpeak: false, now: () => Date.now(), doc: { addEventListener() {} }, addWords: async () => ++added === 1 ? 1 : 0, notebook: { addError: () => { logged++; return { ok: true, added: true } } } });
  const click = (vbu, d = {}) => listeners.click({ target: { closest: () => ({ dataset: { vbu, ...d } }) } });
  listeners.click({ target: { closest: () => ({ dataset: { vbu: 'row', id: u.id } }) } }); assert.ok(nodes['#vbu-list'].innerHTML.includes('Add to My Words'));
  await click('add-mywords', { id: u.id }); assert.ok(nodes['#vbu-list'].innerHTML.includes('Added to My Words</button>')); await click('add-mywords', { id: u.id }); assert.equal(added, 1, 'a done button is not re-sent');
  await click('log-pitfall', { id: u.id }); assert.ok(nodes['#vbu-list'].innerHTML.includes('Logged to Notebook</button>')); assert.equal(logged, 1);
  assert.deepEqual(st.keys(), [], 'bridges never write the Band Upgrades key');
});

test('static: bridge file cached; Planner and Analytics are not referenced by the Band Upgrades files; analytics files unchanged in behaviour (no vocab-upgrades key)', () => {
  assert.ok(rd('sw.js').includes("'js/vocab-upgrades-bridge.js'"));
  for (const f of ['js/vocab-upgrades-bridge.js', 'js/vocab-upgrades.js', 'js/vocab-upgrades-store.js']) { const s = rd(f).replace(/\/\/.*$/gm, ''); assert.ok(!/planner|analytics/i.test(s), f) }
  for (const f of ['js/analytics.js', 'js/analytics-core.js', 'js/analytics-modules.js', 'js/analytics-focus.js']) assert.ok(!rd(f).includes('ielts_vocabulary_upgrades_v1'), f);
});
