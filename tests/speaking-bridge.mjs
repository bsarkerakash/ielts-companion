// Speaking Tests, Step 2A-2: cross-module bridges. Node only (no browser, no Playwright). Run: node tests/speaking-bridge.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as G from '../js/speaking-bridge.js';
import * as R from '../js/speaking-run-core.js';
import * as Run from '../js/speaking-run.js';
import * as A from '../js/speaking-attempts.js';
import * as S from '../js/speaking.js';
import { createLibrary } from '../js/personal-library-core.js';
import { createNotebook } from '../js/notebook-core.js';
import * as B from '../js/qbank/index.js';

await B.load('speaking');
const root = new URL('../', import.meta.url), rd = p => readFileSync(new URL(p, root), 'utf8');
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m } };
const T = 'spk-cp1-s1', content = Run.contentOf(B, T), items = R.itemsOf(content), cue = items.find(i => i.cueCard), p1 = items.find(i => i.part === 1);
const ctx = { items, title: content.title };

test('cue card material: Library shape, Bengali hints, related Part 3 questions, stable source ids', () => {
  const m = G.cueMaterial(cue, ctx);
  assert.equal(m.kind, 'cue_card'); assert.equal(m.skill, 'Speaking'); assert.equal(m.sourceModule, 'speaking'); assert.equal(m.sourceId, cue.id);
  assert.equal(m.title, `Cue card: ${cue.cueCard.topic}`);
  for (const p of cue.cueCard.points) assert.ok(m.content.includes(p), p);
  const rel = items.filter(q => q.relatedTo === cue.id); assert.ok(rel.length >= 1);
  for (const q of rel) assert.ok(m.content.includes(q.prompt));
  assert.ok(m.bengaliNote.includes(cue.meta.support.hint.bn)); assert.ok(/\u2014/.test(m.bengaliNote));
  assert.ok(m.tags.includes('Speaking') && m.tags.includes('Part 2')); assert.ok(m.tags.every(t => t.length <= 30));
  assert.ok(!m.content.includes(cue.meta.support.outline[0]), 'the outline is a separate material');
  assert.equal(G.cueMaterial(p1, ctx), null); assert.equal(G.cueMaterial(null), null);
});
test('outline material: only for a cue card with an outline, its own source id, steps in the content', () => {
  const o = G.outlineMaterial(cue, ctx);
  assert.equal(o.kind, 'cue_card'); assert.equal(o.skill, 'Speaking'); assert.equal(o.sourceId, `${cue.id}#outline`); assert.notEqual(o.sourceId, G.cueMaterial(cue, ctx).sourceId);
  cue.meta.support.outline.forEach((x, i) => assert.ok(o.content.includes(`${i + 1}. ${x}`)));
  assert.ok(/not a script/.test(o.content)); assert.equal(G.outlineMaterial(p1, ctx), null);
  assert.equal(G.outlineMaterial({ ...cue, meta: { support: { ...cue.meta.support, outline: [] } } }, ctx), null);
});
test('Library API: saved, then Already in Library; the outline is a second material; off and error states', () => {
  const st = mem(), lib = createLibrary({ storage: st, notify() {} }), api = { saveMaterial: i => lib.saveMaterial(i) };
  assert.equal(G.saveToLibrary(G.cueMaterial(cue, ctx), api), 'saved'); assert.equal(G.saveToLibrary(G.cueMaterial(cue, ctx), api), 'exists');
  assert.equal(G.saveToLibrary(G.outlineMaterial(cue, ctx), api), 'saved'); assert.equal(G.saveToLibrary(G.outlineMaterial(cue, ctx), api), 'exists');
  const rows = lib.read().lib.materials; assert.equal(rows.length, 2);
  for (const r of rows) { assert.equal(r.kind, 'cue_card'); assert.equal(r.skill, 'Speaking'); assert.equal(r.sourceModule, 'speaking') }
  assert.ok(rows.find(r => r.sourceId === cue.id).bengaliNote.length > 0);
  assert.equal(G.saveToLibrary(G.cueMaterial(cue, ctx), undefined), 'off'); assert.equal(G.saveToLibrary(G.cueMaterial(cue, ctx), {}), 'off');
  assert.equal(G.saveToLibrary(G.cueMaterial(cue, ctx), { saveMaterial() { throw new Error('x') } }), 'error');
  assert.equal(G.saveToLibrary(G.cueMaterial(cue, ctx), { saveMaterial: () => ({ status: 'error' }) }), 'error'); assert.equal(G.saveToLibrary(null, api), 'error');
  // deleting the library copy allows saving again (library rule), and the source question is untouched
  lib.remove(rows[0].id); assert.equal(G.saveToLibrary(G.cueMaterial(cue, ctx), api) === 'saved' || G.saveToLibrary(G.outlineMaterial(cue, ctx), api) === 'saved', true);
});
test('Vocabulary Bank: words come from hard + vocabulary lists, de-duplicated, through the existing addWords export only', async () => {
  const w = G.vocabWords(cue, ctx, 123), sup = cue.meta.support, all = [...sup.hard, ...sup.vocab].map(x => x.w.toLowerCase());
  assert.equal(w.length, new Set(all).size); assert.ok(w.every(x => x.word && x.topic === 'Speaking' && x.createdAt === 123 && !('source' in x) && !('status' in x)));
  assert.ok(w.some(x => x.bn));
  let got = null; const r = await G.addToVocab(w, async l => { got = l; return l.length }); assert.deepEqual(got, w); assert.equal(r.tone, 'saved'); assert.equal(r.text, `Added ${w.length} word${w.length === 1 ? '' : 's'}`);
  assert.deepEqual(await G.addToVocab(w, async () => 0), { tone: 'exists', text: 'Already in Vocabulary Bank' });
  assert.equal((await G.addToVocab(w, async () => 1)).text, w.length > 1 ? `Added 1, ${w.length - 1} already saved` : 'Added 1 word');
  assert.equal((await G.addToVocab(w, async () => { throw new Error('x') })).tone, 'error'); assert.equal((await G.addToVocab([], async () => 5)).text, 'No words to add');
  assert.match(rd('js/vocab.js'), /export async function addWords\(list\)/); assert.ok(!/DB\.put|indexedDB/.test(rd('js/speaking-bridge.js')), 'no second store');
});
test('Notebook entry: skill Speaking, own source, per-mistake question id, user text only; empty text sends nothing', () => {
  const row = { id: p1.id, label: 'Part 1 \u00B7 Q1', prompt: p1.prompt };
  const e = G.mistakeEntry({ sessionId: 'ses_1', row, kind: 'grammar', mistake: '  I am agree with this  ', fix: 'I agree with this.', note: 'verb', title: content.title });
  assert.equal(e.skill, 'Speaking'); assert.equal(e.sourceModule, 'Speaking'); assert.equal(e.attemptId, 'ses_1'); assert.match(e.questionId, new RegExp(`^${p1.id.replace(/\./g, '\\.')}:grammar:[0-9a-z]+$`));
  assert.equal(e.myMistake, 'I am agree with this'); assert.equal(e.correction, 'I agree with this.'); assert.ok(e.title.startsWith('Speaking Grammar: ')); assert.ok(e.note.includes(p1.prompt) && e.note.includes('verb'));
  const e2 = G.mistakeEntry({ sessionId: 'ses_1', row, kind: 'bogus', mistake: 'x'.repeat(900), fix: '' }); assert.ok(e2.title.startsWith('Speaking Phrasing: ')); assert.equal(e2.myMistake.length, 500); assert.ok(e2.title.length <= 120); assert.ok(e2.questionId.length <= 80);
  assert.equal(G.mistakeEntry({ sessionId: 's', row, kind: 'grammar', mistake: '   ' }), null); assert.equal(G.mistakeEntry({ sessionId: 's', row: null, mistake: 'x' }), null);
  assert.notEqual(G.mistakeEntry({ sessionId: 's', row, kind: 'grammar', mistake: 'a b' }).questionId, G.mistakeEntry({ sessionId: 's', row, kind: 'phrasing', mistake: 'a b' }).questionId);
  assert.equal(G.mistakeEntry({ sessionId: 's', row, kind: 'grammar', mistake: 'A  B' }).questionId, G.mistakeEntry({ sessionId: 's', row, kind: 'grammar', mistake: 'a b' }).questionId);
});
test('Notebook API: Saved, then Already in Notebook; a different mistake is a new entry; earlier records are byte-for-byte unchanged', () => {
  const st = mem(), nb = createNotebook({ storage: st, notify() {} });
  nb.add({ skill: 'Reading', title: 'Older error', myMistake: 'wrong answer', correction: 'right one', sourceModule: 'Reading', attemptId: 'attempt-1', questionId: 'q1' });
  const before = JSON.stringify(nb.read().entries[0]), api = { addError: e => nb.add(e) }, row = { id: p1.id, label: 'Part 1 \u00B7 Q1', prompt: p1.prompt };
  const mk = m => G.mistakeEntry({ sessionId: 'ses_9', row, kind: 'phrasing', mistake: m, fix: 'better' });
  assert.deepEqual(G.sendToNotebook(mk('very very good'), api), { tone: 'saved', text: 'Saved' }); assert.deepEqual(G.sendToNotebook(mk('very very good'), api), { tone: 'exists', text: 'Already in Notebook' });
  assert.equal(G.sendToNotebook(mk('I am boring'), api).text, 'Saved');
  const rows = nb.read().entries; assert.equal(rows.length, 3); assert.equal(JSON.stringify(rows.find(r => r.title === 'Older error')), before);
  assert.deepEqual(rows.filter(r => r.skill === 'speaking').map(r => r.sourceModule), ['Speaking', 'Speaking']);
  assert.equal(JSON.parse(st.getItem('ielts_error_notebook_v1')).v, 1);
  assert.equal(G.sendToNotebook(null, api).tone, 'error'); assert.match(G.sendToNotebook(mk('x'), undefined).text, /not available/); assert.equal(G.sendToNotebook(mk('x'), { addError() { throw new Error('x') } }).tone, 'error');
  assert.equal(G.sendToNotebook(mk('x'), { addError: () => ({ ok: false, message: 'Could not save to this browser\u2019s storage.' }) }).text, 'Could not save to this browser\u2019s storage.');
});
test('picking a sentence from a typed answer', () => {
  assert.deepEqual(G.sentencesOf('I go there. Why not?  I am agree!\nok'), ['I go there.', 'Why not?', 'I am agree!']); // a 2-character fragment is not offered assert.deepEqual(G.sentencesOf(''), []);
  const rows = [{ id: p1.id, label: 'Part 1 \u00B7 Q1', prompt: 'p' }], answers = [{ itemId: p1.id, text: 'First one. Second one.' }, { itemId: 'other', text: 'Not listed.' }];
  const o = G.pickOptions(rows, answers); assert.equal(o.length, 2); assert.deepEqual(G.pickFill(rows, answers, o[1].value), { item: p1.id, text: 'Second one.' });
  assert.equal(G.pickFill(rows, answers, 'other|0'), null); assert.equal(G.pickFill(rows, answers, `${p1.id}|9`), null); assert.equal(G.pickFill(rows, answers, ''), null);
});
test('review section markup: escaped, form + links, kept draft, pronunciation link without duplicating it', () => {
  const rows = [{ id: 'a', label: 'Part 1 \u00B7 Q1', prompt: '<b>Q</b>' }], draft = { ...G.emptyDraft(), mistake: '"x" & <i>', msg: 'Saved', tone: 'saved', kind: 'grammar' };
  const h = G.bridgeHtml({ rows, answers: [{ itemId: 'a', text: 'Hello there.' }], draft, sa: { fluency: 7, lexical: 7, grammar: 7, pronunciation: 5.5 } });
  assert.ok(h.includes('data-nb-form') && h.includes('name="mistake"') && h.includes('name="pick"') && h.includes('Send to Notebook'));
  assert.ok(!h.includes('<b>Q</b>') && !h.includes('<i>') && h.includes('&lt;b&gt;Q&lt;/b&gt;') && h.includes('&quot;x&quot; &amp; &lt;i&gt;'));
  assert.ok(h.includes('<option value="grammar" selected>') && h.includes('lib-fb saved') && h.includes('href="#pronunciation"') && h.includes('href="#notebook"') && h.includes('href="#vocabulary"') && h.includes('href="#library"'));
  assert.ok(/rated lowest or low/.test(h)); assert.ok(!/rated lowest/.test(G.bridgeHtml({ rows, answers: [], draft: null, sa: { fluency: 6, lexical: 7, grammar: 7, pronunciation: 7 } })));
  assert.ok(!G.bridgeHtml({ rows, answers: [], draft: null }).includes('name="pick"')); assert.equal(G.bridgeHtml({ rows: [] }), ''); assert.equal(G.bridgeHtml(), '');
  assert.equal(G.pronLow(null), false); assert.equal(G.pronLow({ pronunciation: 6.5, fluency: 6.5, lexical: 7, grammar: 7 }), false); assert.equal(G.pronLow({ pronunciation: 6.5, fluency: 7 }), true);
  assert.ok(!/pron-data|pron-state|pron-recorder/.test(rd('js/speaking-bridge.js').replace(/\/\/.*$/gm, '')), 'nothing imported from the Academy');
});
test('screens: buttons appear where the cue card, outline, vocabulary and review are, and not on timed exam screens', () => {
  const sup = cue.meta.support, h = Run.helpHtml(sup, cue.id); assert.ok(h.includes('data-vocab') && h.includes(`data-item="${cue.id}"`)); assert.ok(!Run.helpHtml(sup).includes('data-vocab'));
  assert.ok(Run.cueSaveHtml(cue).includes('data-lib="cue"')); assert.equal(Run.cueSaveHtml(p1), ''); assert.ok(Run.outlineSaveHtml(cue, sup).includes('data-lib="outline"')); assert.equal(Run.outlineSaveHtml(p1, p1.meta.support), '');
  const bank = S.bankHtml(S.bankContent(B, T)); assert.equal((bank.match(/data-lib="cue"/g) || []).length, 1); assert.equal((bank.match(/data-lib="outline"/g) || []).length, 1); const withWords = S.bankContent(B, T).units.flatMap(u => u.items).filter(i => ((i.meta.support.hard || []).length + (i.meta.support.vocab || []).length) > 0).length; assert.ok(withWords >= 8); assert.equal((bank.match(/data-vocab/g) || []).length, withWords);
  const run0 = R.emptyRun(''), model = R.reviewModel(items, run0, { answers: [] }, 'practice'), br = G.bridgeHtml({ rows: model.rows, answers: [] });
  assert.ok(Run.practiceSummaryHtml(items, run0, { answers: [] }, [], '', {}, br).includes('data-nb-form')); assert.ok(!Run.practiceSummaryHtml(items, run0, { answers: [] }).includes('data-nb-form'));
  const steps = R.buildSteps(content, 'full'), base = { steps, run: { ...R.emptyRun('full'), step: steps.findIndex(s => s.k === 'prep') }, items, content, now: 0, ans: () => ({ text: '', notes: '' }), canSay: false };
  for (const k of ['p2intro', 'prep', 'speak']) { const i = steps.findIndex(s => s.k === k), scr = Run.examScreen({ ...base, run: { ...base.run, step: i, endsAt: 60000, accMs: 0 } }); assert.ok(!scr.includes('data-lib') && !scr.includes('data-vocab'), 'timed screen ' + k) }
  const look = Run.examScreen({ ...base, look: cue.id }); assert.ok(look.includes('data-lib="cue"'));
  const ses = { id: 'ses_x', testId: T, mode: 'exam', status: 'completed', answers: [], startedAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', completedAt: '2026-01-01T00:00:00Z', run: run0, selfAssessment: null };
  const v = A.attemptView(ses, content), rev = A.attemptReviewHtml({ ses, title: 'T' }, v, G.bridgeHtml({ rows: v.model.rows, answers: [] })); assert.ok(rev.includes('data-nb-form')); assert.ok(!A.attemptReviewHtml({ ses, title: 'T' }, v).includes('data-nb-form'));
});
test('event helpers: Library and Vocabulary buttons report inline; the form sends, clears on Saved, keeps text on Already / errors', async () => {
  const fbs = [{ dataset: { fb: `cue:${cue.id}` } }, { dataset: { fb: `vocab:${cue.id}` } }], dom = { querySelectorAll: () => fbs };
  const btn = d => ({ target: { closest: s => s === '[data-lib]' ? (d.lib ? { dataset: d.lib } : null) : s === '[data-vocab]' ? (d.vocab ? { dataset: d.vocab } : null) : null } });
  const lib = createLibrary({ storage: mem(), notify() {} }), c = { ...ctx, libApi: { saveMaterial: i => lib.saveMaterial(i) }, addWords: async l => l.length, now: () => 5 };
  assert.equal(G.onClick(btn({ lib: { lib: 'cue', item: cue.id } }), c, dom), true); assert.equal(fbs[0].textContent, 'Saved'); assert.equal(fbs[0].className, 'lib-fb saved');
  G.onClick(btn({ lib: { lib: 'cue', item: cue.id } }), c, dom); assert.equal(fbs[0].textContent, 'Already in Library');
  assert.equal(G.onClick(btn({ vocab: { item: cue.id } }), c, dom), true); await new Promise(r => setTimeout(r, 0)); assert.match(fbs[1].textContent, /^Added \d+ word/);
  assert.equal(G.onClick(btn({}), c, dom), false);
  const nb = createNotebook({ storage: mem(), notify() {} }), rows = [{ id: p1.id, label: 'Part 1 \u00B7 Q1', prompt: p1.prompt }], draft = G.emptyDraft(), fb = {};
  const f = { vals: { item: p1.id, kind: 'grammar', mistake: 'He go home', fix: 'He goes home', note: '' }, matches: () => true, querySelector: () => fb };
  f.elements = Object.fromEntries(Object.keys(f.vals).map(k => [k, { get value() { return f.vals[k] }, set value(x) { f.vals[k] = x } }]));
  const nc = { rows: () => rows, answers: () => [], sessionId: () => 'ses_z', draft, title: 'T', nbApi: { addError: e => nb.add(e) } }, ev = { target: f, preventDefault() { ev.stopped = true } };
  assert.equal(G.onSubmit(ev, nc), true); assert.ok(ev.stopped); assert.equal(fb.textContent, 'Saved'); assert.equal(f.vals.mistake, ''); assert.equal(f.vals.fix, ''); assert.equal(draft.kind, 'grammar'); assert.equal(nb.read().entries.length, 1);
  Object.assign(f.vals, { mistake: 'He go home', fix: 'He goes home' }); G.onSubmit(ev, nc); assert.equal(fb.textContent, 'Already in Notebook'); assert.equal(f.vals.mistake, 'He go home'); assert.equal(nb.read().entries.length, 1);
  f.vals.mistake = ''; G.onSubmit(ev, nc); assert.equal(fb.className, 'lib-fb error'); assert.equal(nb.read().entries.length, 1);
  assert.equal(G.onSubmit({ target: { matches: () => false }, preventDefault() {} }, nc), false);
});
test('static: no storage of its own, files cached, styles present, only public APIs of other modules used, source modules untouched', () => {
  const src = rd('js/speaking-bridge.js').replace(/\/\/.*$/gm, '');
  for (const bad of ['localStorage', 'sessionStorage', 'indexedDB', 'setItem(', 'removeItem(', 'DB.', 'fetch(', 'ielts_speaking_v1', 'ielts_error_notebook_v1', 'ielts_personal_library_v1', 'MediaRecorder', 'registerTest(', 'startSession(', 'saveAnswer(', 'setRun(', 'completeSession(', 'removeSession(', 'setSelfAssessment(']) assert.ok(!src.includes(bad), bad);
  for (const k of ['IELTSLibrary', 'IELTSNotebook', "import('./vocab.js')", 'addError(', 'saveMaterial(', '#pronunciation']) assert.ok(src.includes(k), k);
  const sw = rd('sw.js'); assert.ok(sw.includes("'js/speaking-bridge.js'")); assert.match(sw, /const V='ielts-v\d+'/);
  assert.match(rd('css/styles.css'), /Speaking Tests \u00B7 Step 2A-2/); for (const k of ['.spr-bridge', '.spr-nbform', '.spr-brgrow']) assert.ok(rd('css/styles.css').includes(k), k);
  for (const f of ['js/vocab.js', 'js/notebook-core.js', 'js/personal-library-core.js', 'js/db.js', 'js/app.js', 'js/analytics.js', 'js/planner.js', 'js/pronunciation.js', 'js/pron-notebook.js']) assert.ok(!rd(f).includes('speaking-bridge'), f);
  assert.ok(/window\.IELTSLibrary=\{saveMaterial/.test(rd('js/app.js')) && /window\.IELTSNotebook=\{addError/.test(rd('js/app.js')));
  for (const f of ['js/speaking.js', 'js/speaking-run.js']) assert.ok(rd(f).includes("from './speaking-bridge.js'"), f);
});
