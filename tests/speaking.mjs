// Speaking Tests, Step 1A: storage core, filters and page builders. Node only (no browser). Run: node tests/speaking.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as C from '../js/speaking-core.js';
import { cardHtml, emptyHtml, detailHtml } from '../js/speaking.js';

const mem = (init = {}) => { const m = new Map(Object.entries(init)); let writes = 0;
  return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { writes++; m.set(k, String(v)) }, removeItem: k => m.delete(k), get writes() { return writes }, m } };
const mk = (init, opts) => { const storage = mem(init); const events = []; return { storage, events, s: C.createSpeakingStore({ storage, notify: d => events.push(d), ...opts }) } };
const T0 = { id: 'speaking-01', title: 'Cambridge IELTS 10 \u00B7 Speaking Test 1', topic: 'Work', parts: [1, 2, 3] };

test('empty and missing data read as an empty module and never write', () => {
  const { s, storage } = mk();
  const r = s.read(); assert.deepEqual([r.tests, r.sessions, r.damaged, r.newer], [[], [], false, false]);
  for (const raw of ['', '{}']) { const x = mk({ [C.KEY]: raw }); assert.equal(x.s.read().damaged, false); assert.equal(x.storage.writes, 0) }
  assert.equal(storage.writes, 0); assert.equal(s.listTests().length + s.listSessions().length, 0);
});

test('damaged or wrong-shaped data: empty view, no write on read, original kept once under _bad', () => {
  for (const raw of ['{not json', '[]', '"x"', '5', 'null', '{"version":"x"}', '{"version":0}', '{"version":1.5}', '{"version":1,"tests":"x"}', '{"sessions":{}}']) {
    const { s, storage } = mk({ [C.KEY]: raw }), r = s.read();
    assert.equal(r.damaged, true, raw); assert.equal(r.tests.length + r.sessions.length, 0); assert.equal(storage.writes, 0);
    assert.equal(s.registerTest(T0).ok, true); assert.equal(storage.getItem(C.KEY + '_bad'), raw);
    assert.equal(s.read().damaged, false); assert.equal(s.read().tests.length, 1);
    // the safety copy is kept ONCE: a later damage does not overwrite it
    storage.setItem(C.KEY, '{broken again'); s.registerTest({ ...T0, id: 'x2' }); assert.equal(storage.getItem(C.KEY + '_bad'), raw);
  }
});

test('recover(): only for damaged data; keeps the bad text and starts empty', () => {
  const { s, storage } = mk({ [C.KEY]: '{oops' });
  assert.equal(s.recover().ok, true); assert.equal(storage.getItem(C.KEY + '_bad'), '{oops');
  assert.deepEqual(JSON.parse(storage.getItem(C.KEY)), { version: 1, tests: [], sessions: [] });
  assert.equal(s.recover().code, 'not-damaged');
});

test('newer version is shown but never rewritten', () => {
  const raw = JSON.stringify({ version: 2, tests: [{ id: 'a', title: 'A' }], sessions: [] });
  const { s, storage } = mk({ [C.KEY]: raw });
  assert.equal(s.read().newer, true); assert.equal(s.read().tests.length, 1);
  for (const r of [s.registerTest(T0), s.startSession({ testId: 'a', mode: 'exam' })]) assert.equal(r.code, 'newer-version');
  assert.equal(storage.getItem(C.KEY), raw); assert.equal(storage.writes, 0);
});

test('missing version is migrated to 1 on the next write; unusable rows are dropped and the old text is kept', () => {
  const raw = JSON.stringify({ tests: [{ id: 'ok', title: 'Fine' }, { id: 'bad id!', title: 'x' }, null, 'x', { id: 'ok', title: 'dup' }], sessions: [{ id: 's', testId: 'ok', mode: 'weird', status: 'completed', startedAt: '2026-01-01T00:00:00Z' }] });
  const { s, storage } = mk({ [C.KEY]: raw }), r = s.read();
  assert.equal(r.migrated, true); assert.equal(r.tests.length, 1); assert.equal(r.sessions.length, 0); assert.equal(r.dropped, 5);
  s.registerTest({ id: 'n', title: 'New' });
  assert.equal(JSON.parse(storage.getItem(C.KEY)).version, 1); assert.equal(storage.getItem(C.KEY + '_bad'), raw);
});

test('storage blocked: reads are empty + unavailable, writes refuse', () => {
  const bad = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') } };
  const s = C.createSpeakingStore({ storage: bad });
  assert.equal(s.read().unavailable, true); assert.equal(s.registerTest(T0).code, 'storage-unavailable');
  const full = { ...mem(), setItem() { throw new Error('quota') } };
  assert.equal(C.createSpeakingStore({ storage: full }).registerTest(T0).code, 'write-failed');
});

test('a fresh install has no attempt history; registering a test creates none', () => {
  const { s } = mk(); const r = s.registerTest(T0);
  assert.equal(r.ok, true); assert.equal(r.test.title, T0.title); assert.deepEqual(s.listSessions(), []);
  assert.equal(s.registerTest(T0).unchanged, true);                     // same metadata = no write
  assert.equal(s.registerTest({ ...T0, topic: 'Home' }).test.topic, 'Home');
  assert.equal(s.registerTest({ id: 'no spaces', title: 'x' }).code, 'invalid'); assert.equal(s.registerTest({ id: 'a' }).code, 'invalid');
  assert.deepEqual(s.registerTest({ id: 'p', title: 'P', parts: [3, 3, 9, 'x'] }).test.parts, [3]);
});

test('session flow: start, resume, answers, progress, self-assessment, complete', () => {
  const { s, events } = mk(); s.registerTest(T0);
  const a = s.startSession({ testId: T0.id, mode: 'exam' }); assert.equal(a.added, true);
  const again = s.startSession({ testId: T0.id, mode: 'exam' }); assert.equal(again.resumed, true); assert.equal(again.session.id, a.session.id);
  assert.equal(s.startSession({ testId: T0.id, mode: 'practice' }).added, true);       // another mode = another session
  assert.equal(s.startSession({ testId: T0.id, mode: 'nope' }).code, 'invalid');
  const id = a.session.id;
  assert.equal(s.saveAnswer(id, { itemId: 'q1', part: 1, text: 'My outline', notes: 'slow down' }).ok, true);
  assert.equal(s.saveAnswer(id, { itemId: 'q1', part: 1, text: 'My outline', notes: 'slow down' }).unchanged, true);
  assert.equal(s.getSession(id).answers.length, 1);
  assert.equal(s.saveAnswer(id, { itemId: 'q1', text: '', notes: '' }).ok, true); assert.equal(s.getSession(id).answers.length, 0); // empty removes
  assert.equal(s.saveAnswer(id, { itemId: '', text: 'x' }).code, 'invalid'); assert.equal(s.saveAnswer(id, { itemId: 'q', text: 'x'.repeat(5001) }).code, 'too-long');
  assert.equal(s.setProgress(id, { part: 2, itemIndex: 3 }).ok, true); assert.deepEqual([s.getSession(id).part, s.getSession(id).itemIndex], [2, 3]);
  assert.equal(s.setProgress(id, { part: 4, itemIndex: 0 }).code, 'invalid'); assert.equal(s.setProgress(id, { part: 1, itemIndex: -1 }).code, 'invalid');
  const sa = s.setSelfAssessment(id, { fluency: 6.5, lexical: '7', grammar: null, pronunciation: '', comment: 'ok' });
  assert.equal(sa.ok, true); assert.deepEqual([sa.session.selfAssessment.fluency, sa.session.selfAssessment.lexical, sa.session.selfAssessment.grammar], [6.5, 7, null]);
  const badSa = s.setSelfAssessment(id, { fluency: 6.3, lexical: 10 }); assert.equal(badSa.code, 'invalid'); assert.ok(badSa.errors.fluency && badSa.errors.lexical);
  assert.equal(s.getSession(id).selfAssessment.fluency, 6.5);                          // refused edit changed nothing
  assert.equal(s.completeSession(id).session.status, 'completed'); assert.ok(s.getSession(id).completedAt);
  assert.equal(s.saveAnswer(id, { itemId: 'q2', text: 'late' }).code, 'completed'); assert.equal(s.setProgress(id, { part: 1, itemIndex: 0 }).code, 'completed');
  assert.equal(s.setSelfAssessment(id, { fluency: 7 }).ok, true);                      // rating after finishing is allowed
  assert.equal(s.startSession({ testId: T0.id, mode: 'exam' }).added, true);           // a finished test can be started again
  assert.equal(s.removeSession(id).ok, true); assert.equal(s.removeSession(id).code, 'not-found'); assert.equal(s.setProgress('zzz', { part: 1, itemIndex: 0 }).code, 'not-found');
  assert.ok(events.length >= 8);
});

test('audio can never be stored: media payloads are refused and unknown fields are never written', () => {
  const { s, storage } = mk(); const id = s.startSession({ testId: 't1', mode: 'practice' }).session.id;
  s.saveAnswer(id, { itemId: 'q1', text: 'data:audio/webm;base64,' + 'A'.repeat(400) });
  s.saveAnswer(id, { itemId: 'q2', notes: 'blob:https://x/abc' });
  s.saveAnswer(id, { itemId: 'q3', text: 'prefix ;base64,' + 'A'.repeat(300) });
  assert.equal(s.getSession(id).answers.length, 0);
  s.saveAnswer(id, { itemId: 'q4', text: 'plain text', audio: new Uint8Array(10), blob: 'x', audioUrl: 'blob:y' });
  const row = JSON.parse(storage.getItem(C.KEY)).sessions[0];
  assert.deepEqual(Object.keys(row.answers[0]).sort(), ['itemId', 'notes', 'part', 'text', 'updatedAt']);
  assert.doesNotMatch(storage.getItem(C.KEY), /audio|blob:|data:|base64/i);
  // rows already holding extra fields are rebuilt from the whitelist when read
  const dirty = JSON.stringify({ version: 1, tests: [], sessions: [{ id: 's', testId: 't', mode: 'exam', status: 'in-progress', startedAt: '2026-01-01T00:00:00Z', recording: 'data:audio/webm;base64,AAAA', answers: [{ itemId: 'q', text: 'ok', blobUrl: 'blob:z' }] }] });
  const r = mk({ [C.KEY]: dirty }).s.read().sessions[0]; assert.equal('recording' in r, false); assert.equal('blobUrl' in r.answers[0], false);
});

test('read cleaning: invented values are never added to stored sessions', () => {
  const raw = JSON.stringify({ version: 1, tests: [], sessions: [
    { id: 'a', testId: 't', mode: 'exam', status: 'completed', startedAt: '2026-02-01T10:00:00Z' },
    { id: 'b', testId: 't', mode: 'exam', status: 'completed' },                 // no start time -> dropped, not repaired
    { id: 'c', testId: 't', mode: 'exam', status: 'in-progress', startedAt: 'yesterday' }] });
  const r = mk({ [C.KEY]: raw }).s.read(); assert.deepEqual(r.sessions.map(x => x.id), ['a']); assert.equal(r.sessions[0].selfAssessment, null);
});

test('catalogue, filters, facets and overview', () => {
  const bank = [{ id: 'speaking-02', title: 'Cambridge IELTS 11 \u00B7 Speaking Test 2', topic: 'Travel', parts: [1, 2, 3] }, { id: 'speaking-10', title: 'Original Speaking 10', parts: [2] }];
  const saved = [{ id: 'speaking-02', title: 'ignored', topic: 'ignored', source: 'Cambridge' }, { id: 'mine', title: 'My own test', topic: 'Health', source: 'Teacher' }];
  const cat = C.buildCatalog(bank, saved);
  assert.deepEqual(cat.map(t => t.id), ['speaking-02', 'speaking-10', 'mine'].sort((a, b) => cat.find(t => t.id === a).title.localeCompare(cat.find(t => t.id === b).title, undefined, { numeric: true })));
  assert.equal(cat.find(t => t.id === 'speaking-02').topic, 'Travel'); assert.equal(cat.find(t => t.id === 'speaking-10').source, 'Original practice');
  assert.deepEqual(C.facets(cat), ['Cambridge IELTS 11', 'Health', 'Original practice', 'Teacher', 'Travel']);
  const ses = [{ id: '1', testId: 'speaking-02', mode: 'exam', status: 'in-progress', updatedAt: 'x', completedAt: '', answers: [], selfAssessment: null },
               { id: '2', testId: 'mine', mode: 'practice', status: 'completed', updatedAt: 'x', completedAt: 'x', answers: [], selfAssessment: { fluency: 6 } }];
  const ids = ui => C.filterCatalog(cat, ses, ui).map(r => r.test.id);
  assert.equal(ids({ mode: 'exam' }).length, 3);
  assert.deepEqual(ids({ mode: 'exam', cat: 'recent' }), ['speaking-02']); assert.deepEqual(ids({ mode: 'practice', cat: 'recent' }), ['mine']);
  assert.deepEqual(ids({ mode: 'exam', status: 'In progress' }), ['speaking-02']); assert.deepEqual(ids({ mode: 'practice', status: 'Completed' }), ['mine']);
  assert.equal(ids({ mode: 'exam', status: 'Available' }).length, 2);
  assert.deepEqual(ids({ mode: 'exam', src: 'Health' }), ['mine']); assert.deepEqual(ids({ mode: 'exam', src: 'Cambridge IELTS 11' }), ['speaking-02']);
  assert.deepEqual(ids({ mode: 'exam', q: '  TEST   own ' }), ['mine']); assert.deepEqual(ids({ mode: 'exam', q: 'travel' }), ['speaking-02']); assert.deepEqual(ids({ mode: 'exam', q: 'zzz' }), []);
  assert.deepEqual(ids({ mode: 'exam', q: 'speaking', src: 'Teacher' }), []);                   // filters combine with AND
  assert.deepEqual(C.overview(cat, ses), { tests: 3, inProgress: 1, completed: 1, selfAssessed: 1 });
  assert.deepEqual(C.overview([], []), { tests: 0, inProgress: 0, completed: 0, selfAssessed: 0 });
});

test('page builders: empty state replaces the placeholder; text is escaped', () => {
  const e = emptyHtml('exam'); assert.doesNotMatch(e, /Coming soon/i); assert.match(e, /No Speaking tests yet/); assert.match(e, /Part 2/);
  const row = { test: { id: 'x', title: '<img src=x onerror=1>', topic: '"Q"', source: '', parts: [1, 2, 3] }, status: 'Available', sessions: [] };
  for (const h of [cardHtml(row, 'practice'), detailHtml(row, 'practice')]) { assert.doesNotMatch(h, /<img/); assert.match(h, /&lt;img/) }
});

test('shell wiring (static): Soon badge gone, files cached and present, hub controls kept', () => {
  const root = new URL('../', import.meta.url), rd = p => readFileSync(new URL(p, root), 'utf8');
  assert.match(rd('js/app.js'), /\['speaking','Speaking Practice',1,/);
  assert.match(rd('js/library.js'), /if\(m==='speaking'\)return \(await import\('\.\/speaking\.js'\)\)\.speakingHub\(el\)/);
  const sw = rd('sw.js'); assert.match(sw, /'js\/speaking-core\.js'/); assert.match(sw, /'js\/speaking\.js'/);
  for (const f of [...sw.matchAll(/'((?:js|css)\/[^']+)'/g)].map(m => m[1])) assert.ok(existsSync(new URL(f, root)), f);
  const page = rd('js/speaking.js');
  for (const k of ['data-mode="exam"', 'data-mode="practice"', 'data-cat="all"', 'data-cat="recent"', 'type="search"', 'id="lsrc"', 'id="lst"', 'data-clear', '#tips-speaking', '#pronunciation']) assert.ok(page.includes(k), k);
  assert.doesNotMatch(page, /Coming soon/);
});
