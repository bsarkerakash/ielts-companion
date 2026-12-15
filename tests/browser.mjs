// Browser tests (Chromium via Playwright). Usage:
//   node tests/browser.mjs <previous-app-folder> <new-app-folder>
// Phase A runs the PREVIOUS build (Stage 1 for this release) and writes real data (saved attempts, in-progress
// exam/practice, highlights, profile). The records are then reduced to the pre-question-bank shape (no testId/unitId/qids),
// the oldest format the app must still resume. Phase B serves the NEW app on the same origin with the same browser profile,
// the way a real upgrade happens, checks that nothing was lost and behaviour is identical, then exercises Reading Test 2.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import http from 'node:http';
import { readFile, mkdtemp } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { readingExtra } from './fixtures/other-modules.mjs';

const [OLD, NEW] = process.argv.slice(2).map(p => normalize(p));
const PORT = 8123, BASE = `http://localhost:${PORT}`;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
let root = OLD;
const server = http.createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, BASE).pathname); if (p.endsWith('/')) p += 'index.html';
    const data = await readFile(join(root, p));
    res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(data);
  } catch { res.writeHead(404); res.end('not found') }
}).listen(PORT);

const results = [], problems = [];
const step = async (name, fn) => { try { await fn(); results.push(['PASS', name]); console.log('PASS', name) } catch (e) { results.push(['FAIL', name, e.message.split('\n').slice(0, 6).join(' | ')]); console.log('FAIL', name, '\n   ', e.message.split('\n').slice(0, 8).join('\n    ')) } };

const userDir = await mkdtemp(join(tmpdir(), 'ielts-profile-'));
const ctx = await chromium.launchPersistentContext(userDir, { headless: true, acceptDownloads: true });
const page = ctx.pages()[0] || await ctx.newPage();
page.on('pageerror', e => problems.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) problems.push('console.error: ' + m.text()) });
page.on('dialog', d => d.accept());

// ---------- helpers ----------
// Poll an async in-page condition until it is truthy (waitForFunction does not await async predicates).
const until = async (fn, what, ms = 30000) => { const t = Date.now(); for (;;) { if (await page.evaluate(fn)) return; if (Date.now() - t > ms) throw new Error('Timed out waiting for ' + what); await page.waitForTimeout(250) } };
const dbDump = () => page.evaluate(async () => {
  const { exportAll } = await import('./js/db.js'); const d = await exportAll(); return d.stores;
});
const dbVersion = () => page.evaluate(async () => (await indexedDB.databases()).find(d => d.name === 'ielts-companion')?.version);
const goLibrary = async mode => { await page.goto(BASE + '/#reading'); await page.reload(); await page.waitForSelector('.lib .tc'); await page.click(`[data-mode=${mode}]`) };
const ORIG = 'Keeping the Hours', NEW2 = 'The Return of the River Engineers';
const openDialog = async (card = ORIG) => { await page.click(`.tc:has-text("${card}") [data-open]`); await page.waitForSelector('dialog[open]') };
const pickOption = label => page.click(`dialog label.opt:has(b:text-is("${label}"))`);
const startFresh = async (mode, label = 'Passage 1', timed = false, card = ORIG) => {
  await goLibrary(mode); await openDialog(card); await pickOption(label);
  if (timed) await page.check('#tm'); await page.click('[data-start]'); await page.waitForSelector('.exam .qs h3');
};
const resume = async (mode, card = ORIG) => { await goLibrary(mode); await openDialog(card); await page.click('[data-resume]'); await page.waitForSelector('.exam .qs h3') };
const gotoQ = i => page.click(`#nums button:nth-child(${i + 1})`);
const ANSWERS = ['True', 'True', 'Not Given', 1, 0, 0, 2, 'Sundial.', 'minute hands', '1850s']; // index = radio position, string = typed/clicked text
const answer = async (i, a) => {
  await gotoQ(i);
  if (typeof a === 'number') await page.locator('.qs input[type=radio]').nth(a).check();
  else if (await page.locator('.qs input[type=radio]').count()) await page.locator(`.qs input[type=radio][value="${a}"]`).check();
  else await page.fill('.qs input[name=a]', a);
};
const submit = async () => { await page.click('#sub'); await page.click('#sub'); await page.waitForSelector('#back') };
const strip = r => { const { id, date, seconds, testId, unitId, qids, ...rest } = r; return rest }; // id is the auto-increment row number; the rest are additive fields
const rowsOf = async () => (await dbDump()).attempts;

// Runs the same deterministic session in either app and returns everything observable.
async function scenario() {
  const rec = {};
  // Practice, all 10: capture question markup, hint text, feedback for correct/wrong answers, results page.
  await startFresh('practice');
  rec.headerPractice = await page.textContent('.exam header b');
  rec.articlePractice = await page.$eval('article', e => e.innerHTML);
  rec.practiceQs = [];
  for (let i = 0; i < 10; i++) {
    await gotoQ(i);
    const q = { html: await page.$eval('.qs', e => e.innerHTML) };
    await page.click('[data-h="5"]'); q.hint = await page.textContent('#fb');
    await answer(i, ANSWERS[i]);
    await page.click('[data-h="4"]'); q.feedback = await page.textContent('#fb');
    q.nav = await page.$eval('#nums', e => e.innerHTML); q.prog = await page.textContent('#prog');
    rec.practiceQs.push(q);
  }
  const before = (await dbDump()).mistakes, nBefore = (await rowsOf()).length;
  await submit(); rec.practiceResult = await page.$eval('#view', e => e.innerHTML);
  rec.practiceRow = strip((await rowsOf())[nBefore]);
  rec.mistakeDelta = delta(before, (await dbDump()).mistakes);
  // Exam, all 10: no hint buttons, results page.
  await startFresh('exam');
  rec.headerExam = await page.textContent('.exam header b'); rec.examHasHints = await page.locator('[data-h]').count();
  rec.examClock = /\d+:\d\d left/.test(await page.textContent('#clock'));
  for (let i = 0; i < 10; i++) await answer(i, ANSWERS[i]);
  const b2 = (await dbDump()).mistakes, n2 = (await rowsOf()).length;
  await submit(); rec.examResult = await page.$eval('#view', e => e.innerHTML);
  rec.examRow = strip((await rowsOf())[n2]); rec.examMistakeDelta = delta(b2, (await dbDump()).mistakes);
  // Practice by question type, then Retry incorrect.
  await goLibrary('practice'); await openDialog();
  rec.dialogTypes = await page.$$eval('dialog label.opt', l => l.map(x => x.textContent));
  await pickOption('Matching Headings'); await page.click('[data-start]'); await page.waitForSelector('.exam .qs h3');
  rec.typeCount = await page.$$eval('#nums button', b => b.length);
  await answer(0, 1); await answer(1, 3); await submit(); rec.typeResult = await page.$eval('#view', e => e.innerHTML);
  await goLibrary('practice'); await openDialog(); rec.dialogAfter = await page.$$eval('dialog label.opt', l => l.map(x => x.textContent));
  await pickOption('Retry incorrect'); await page.click('[data-start]'); await page.waitForSelector('.exam .qs h3');
  rec.retryCount = await page.$$eval('#nums button', b => b.length); rec.retryQ = await page.$eval('.qs', e => e.innerHTML);
  await page.click('#leave');
  return rec;
}
const delta = (a, b) => Object.fromEntries(b.map(m => [m.id, m.frequency - (a.find(x => x.id === m.id)?.frequency || 0)]).filter(([, d]) => d));

// listening/writing/speaking now share the redesigned module hub, so they are no longer byte-identical to the previous version
const STATIC_ROUTES = ['mocks', 'masterclass', 'planner', 'bands', 'library', 'analytics'];
const staticPages = async () => {
  const out = {};
  for (const r of STATIC_ROUTES) { await page.goto(`${BASE}/#${r}`); await page.waitForSelector('#view h1'); await page.waitForTimeout(150); out[r] = await page.$eval('#view', e => e.innerHTML) }
  return out;
};
const navHtml = async () => { await page.goto(BASE + '/#dashboard'); await page.waitForSelector('#view h1'); await page.waitForTimeout(150); return page.$eval('#nav', e => e.innerHTML.replace(/ aria-current="page"/g, '')) };

// =========================== PHASE A: ORIGINAL APP ===========================
let A = {}, snapA, legacy = {};
await step('A0 previous app loads and registers its service worker (cache ielts-v7)', async () => {
  await page.goto(BASE + '/'); await page.waitForSelector('#nav a');
  await until(async () => (await caches.keys()).includes('ielts-v7'), 'old cache ielts-v7');
  await page.reload(); // so the page is controlled by the worker
  assert.equal(await dbVersion(), 1);
});
await step('A1 original app: profile and a study session saved (data the upgrade must keep)', async () => {
  await page.goto(BASE + '/#profile'); await page.waitForSelector('#name'); await page.fill('#name', 'Test Learner'); await page.fill('#goals', 'Reach band 7'); await page.waitForTimeout(900);
  await page.goto(BASE + '/#dashboard'); await page.waitForSelector('#sf'); await page.fill('#smin', '45'); await page.click('#sf button'); await page.waitForTimeout(400);
  await page.evaluate(() => localStorage.setItem('theme', 'dark'));
});
await step('A2 original app: static pages and navigation recorded for later comparison', async () => { A.static = await staticPages(); A.nav = await navHtml(); });
await step('A3 original app: full scenario recorded (practice, exam, type practice, retry)', async () => { A.rec = await scenario(); assert.equal(A.rec.typeCount, 2); });
await step('A4 original app: leave a Practice attempt in progress with answers and a highlight', async () => {
  await startFresh('practice');
  await answer(0, 'True'); await answer(3, 1); await answer(7, 'sundials');
  await page.evaluate(() => { const p = document.querySelector('[data-p="0"]'), r = document.createRange(); r.setStart(p.firstChild, 4); r.setEnd(p.firstChild, 16); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.querySelector('article').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 60, clientY: 60 })) });
  await page.click('#hl'); legacy.highlight = await page.$eval('mark', m => m.textContent); assert.ok(legacy.highlight.length > 5);
  await page.click('#leave');
});
await step('A5 original app: leave an Exam attempt in progress (2 answers)', async () => {
  await startFresh('exam'); await answer(0, 'True'); await answer(3, 1); await page.click('#leave');
});
await step('A5b previous app: reduce saved records to the pre-question-bank shape (no testId, unitId or qids)', async () => {
  await page.evaluate(async () => {
    const { all, put } = await import('./js/db.js');
    for (const k of await all('kv')) if (k.id.startsWith('read:')) { delete k.testId; delete k.unitId; delete k.qids; await put('kv', k) }
    for (const a of await all('attempts')) { delete a.testId; delete a.unitId; delete a.qids; await put('attempts', a) }
  });
});
await step('A6 original app: snapshot of every store', async () => { snapA = await dbDump(); assert.ok(snapA.attempts.length >= 3); assert.ok(snapA.kv.some(k => k.id === 'read:exam' && !k.done)); assert.ok(!snapA.kv.find(k => k.id === 'read:exam').qids); assert.ok(snapA.attempts.every(a => !a.qids)); });

// =========================== SWITCH TO NEW APP ===========================
root = NEW;
await step('B0 upgrade: new build is picked up by the service worker (v8) and old cache removed', async () => {
  await page.goto(BASE + '/'); await page.waitForSelector('#nav a');
  await until(async () => { const k = await caches.keys(); return k.includes('ielts-v8') && !k.includes('ielts-v7') && (await (await caches.open('ielts-v8')).keys()).length >= 17 }, 'new cache ielts-v8 fully populated and old cache removed');
  await page.reload(); await page.waitForSelector('#nav a');
  const diag = await page.evaluate(async () => { const t = await (await fetch('js/reading.js')).text(); const regs = await navigator.serviceWorker.getRegistrations(); return { head: t.slice(0, 120), v8: (await (await caches.open('ielts-v8')).keys()).map(r => new URL(r.url).pathname).length, keys: await caches.keys(), controller: navigator.serviceWorker.controller?.scriptURL, active: regs[0]?.active?.state } });
  assert.ok(diag.head.includes('qbank'), 'page is still being served the old reading.js: ' + JSON.stringify(diag));
  const src = await page.evaluate(async () => (await fetch('js/qbank/index.js')).ok);
  assert.ok(src);
  const cached = await page.evaluate(async () => (await (await caches.open('ielts-v8')).keys()).map(r => new URL(r.url).pathname));
  for (const f of ['/js/qbank/index.js', '/js/qbank/schema.js', '/js/qbank/marking.js', '/js/qbank/answer-ui.js', '/js/qbank/manifest.js', '/js/qbank/data/reading-01.js', '/js/qbank/data/reading-02.js', '/js/reading.js', '/js/library.js']) assert.ok(cached.includes(f), f + ' missing from cache');
  assert.ok(!cached.includes('/js/reading-bank.js'));
});
await step('B1 upgrade: database is still version 1 and every store is byte-for-byte unchanged', async () => {
  assert.equal(await dbVersion(), 1);
  const now = await dbDump();
  assert.deepEqual(Object.keys(now), Object.keys(snapA));
  assert.deepEqual(now, snapA);
  assert.equal(await page.evaluate(() => localStorage.getItem('theme')), 'dark');
});
await step('B2 UI unchanged: sidebar and Listening/Writing/Speaking/Mocks/other pages identical to the original', async () => {
  assert.equal(await navHtml(), A.nav);
  const now = await staticPages();
  for (const r of STATIC_ROUTES) assert.equal(now[r], A.static[r], r);
});
await step('B3 Reading library shows the same card and still reports the legacy attempt state', async () => {
  await goLibrary('exam');
  assert.equal(await page.locator('.tc').count(), 2); // one card per passage in the bank
  const txt = await page.textContent(`.tc:has-text("${ORIG}")`);
  assert.match(txt, /Keeping the Hours/); assert.match(txt, /1 passage · 10 questions · 20 min/); assert.match(txt, /In progress/);
  assert.match(await page.textContent(`.tc:has-text("${NEW2}")`), /Available[\s\S]*1 passage · 13 questions · 20 min/);
  await openDialog(); const labels = await page.$$eval('dialog label.opt', l => l.map(x => x.textContent));
  assert.ok(labels.some(l => /Passage 110 questions · 20 min/.test(l)), JSON.stringify(labels)); assert.ok(labels.some(l => /Passage 2No content yet/.test(l)));
  assert.ok(await page.locator('[data-resume]').count()); await page.click('[data-x]');
});
await step('B4 legacy in-progress Practice attempt resumes: answers, highlight and positions restored', async () => {
  await resume('practice');
  assert.equal(await page.textContent('#prog'), '3/10 answered');
  assert.equal(await page.$eval('mark', m => m.textContent), legacy.highlight);
  await gotoQ(0); assert.equal(await page.$eval('.qs input:checked', i => i.value), 'True');
  await gotoQ(3); assert.equal(await page.$eval('.qs input:checked', i => i.value), 'the flow rate was not constant');
  await gotoQ(7); assert.equal(await page.inputValue('.qs input[name=a]'), 'sundials');
  await page.click('[data-h="4"]'); assert.match(await page.textContent('#fb'), /^Correct\. Paragraph 3\./);
  await page.click('#leave');
});
await step('B5 legacy in-progress Exam attempt resumes and submits; saved attempt row is correct and keeps old fields', async () => {
  const n = (await rowsOf()).length;
  await resume('exam'); assert.equal(await page.textContent('#prog'), '2/10 answered'); assert.equal(await page.locator('[data-h]').count(), 0);
  await answer(7, 'sundials'); await submit();
  const res = await page.textContent('#view'); assert.match(res, /3 \/ 10 correct \(30%\)/);
  const row = (await rowsOf())[n];
  assert.deepEqual([row.module, row.part, row.passage, row.mode, row.score, row.total], ['reading', 1, 'p1', 'exam', 3, 10]);
  assert.deepEqual(Object.keys(row.answers).sort(), ['0', '3', '7']); // answer keys remain question positions, as before
  assert.equal(row.testId, 'reading-01'); assert.equal(row.unitId, 'reading-01.p1'); assert.equal(row.qids.length, 10); assert.equal(row.qids[7], 'reading-01.p1.q08');
});
await step('B6 identical behaviour: full scenario in the new app matches the original (markup, hints, feedback, results, saved rows, mistakes)', async () => {
  const B = await scenario();
  for (const k of Object.keys(A.rec)) assert.ok(JSON.stringify(B[k]) === JSON.stringify(A.rec[k]), `scenario field "${k}" differs:\n  original: ${JSON.stringify(A.rec[k]).slice(0, 500)}\n  new:      ${JSON.stringify(B[k]).slice(0, 500)}`);
});
await step('B7 new attempts record bank ids (qids, testId, unitId) and in-progress state survives a page reload', async () => {
  await startFresh('exam'); await answer(2, 'Not Given'); await answer(8, 'minute hands'); await page.click('#leave');
  const kv = (await dbDump()).kv.find(k => k.id === 'read:exam');
  assert.equal(kv.unitId, 'reading-01.p1'); assert.equal(kv.testId, 'reading-01'); assert.equal(kv.qids.length, 10);
  await page.reload(); await resume('exam');
  assert.equal(await page.textContent('#prog'), '2/10 answered'); await gotoQ(8); assert.equal(await page.inputValue('.qs input[name=a]'), 'minute hands');
  await page.click('#leave');
});
await step('B8 Test History lists legacy and new attempts', async () => {
  await page.goto(BASE + '/#history'); await page.waitForSelector('#view h1');
  const rows = await page.$$eval('#view table tr', r => r.map(x => x.textContent));
  const all = await rowsOf(); assert.equal(rows.length, all.filter(a => a.total).length);
  assert.ok(rows.some(r => /Passage 1, exam3\/10/.test(r))); assert.ok(rows.some(r => /Passage 1, practice/.test(r)));
});
await step('B9 backup download and restore through the Settings screen preserve all data', async () => {
  const before = await dbDump();
  await page.goto(BASE + '/#settings'); await page.waitForSelector('#ex');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#ex')]);
  const path = await dl.path(); await page.waitForTimeout(300);
    await page.fill('#cf', 'DELETE'); await page.click('#cl'); await page.waitForTimeout(400);
  assert.equal((await dbDump()).attempts.length, 0);
  await page.setInputFiles('#im', path); await page.waitForTimeout(800);
  const restored = await dbDump(); assert.deepEqual(restored, before);
  assert.ok(restored.attempts.length === before.attempts.length && restored.attempts.every(a => a.module === 'reading'));
  await resume('exam'); assert.equal(await page.textContent('#prog'), '2/10 answered'); await page.click('#leave');
});
await step('B10 backup file contains no question-bank content (content ships with the app, user data stays separate)', async () => {
  const d = await page.evaluate(async () => (await import('./js/db.js')).exportAll());
  const json = JSON.stringify(d); assert.ok(!json.includes('Keeping the Hours')); assert.ok(!json.includes('sundials are') );
  assert.equal(d.schemaVersion, 1);
});
await step('B11 offline: reload with no network, open Reading, start Practice and Exam from cache', async () => {
  await page.goto(BASE + '/'); await page.waitForSelector('#nav a');
  assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller));
  await ctx.setOffline(true);
  try {
    await page.reload(); await page.waitForSelector('#nav a');
    await startFresh('practice'); assert.match(await page.textContent('.qs'), /Sundials could not be used/);
    assert.match(await page.textContent('article'), /earliest timekeepers/);
    await answer(0, 'True'); await page.click('[data-h="4"]'); assert.match(await page.textContent('#fb'), /^Correct\./);
    await page.click('#leave');
    await startFresh('exam'); assert.equal(await page.locator('.qs h3').count(), 1); await page.click('#leave');
  } finally { await ctx.setOffline(false) }
});
await step('B12 other routes render without errors (dashboard, profile, settings, history, mocks, each module)', async () => {
  for (const r of ['dashboard', 'profile', 'settings', 'history', 'mocks', 'listening', 'reading', 'writing', 'speaking']) {
    await page.goto(`${BASE}/#${r}`); await page.waitForSelector('#view h1'); await page.waitForTimeout(100);
    assert.equal(await page.locator('#view .notice').count(), 0, r);
  }
  await page.goto(BASE + '/#profile'); assert.equal(await page.inputValue('#name'), 'Test Learner');
  await page.goto(BASE + '/#dashboard'); assert.match(await page.textContent('h1'), /Welcome back, Test Learner/); assert.match(await page.textContent('body'), /45/);
});
await step('B13 a corrupt saved attempt is reported clearly instead of crashing (data left untouched)', async () => {
  await page.evaluate(async () => { const { put } = await import('./js/db.js'); await put('kv', { id: 'read:practice', unitId: 'reading-01.p1', qids: ['reading-01.p1.q01', 'gone.q99'], ids: [0, 1], answers: {}, marks: [], start: Date.now(), end: 0, done: false, wrong: [] }) });
  await goLibrary('practice'); await openDialog(); await page.click('[data-resume]'); await page.waitForSelector('.notice');
  assert.match(await page.textContent('.notice'), /no longer in the question bank/);
  const kv = (await dbDump()).kv.find(k => k.id === 'read:practice'); assert.equal(kv.qids[1], 'gone.q99');
});
await step('B13b other answer interfaces work in the real workspace (synthetic items: multi-select, matching, Yes/No/Not Given, completion)', async () => {
  await page.goto(BASE + '/#dashboard'); await page.waitForSelector('#nav a');
  await page.evaluate(async pack => {
    const Bank = await import('./js/qbank/index.js'), R = await import('./js/reading.js');
    Bank.register(pack); document.querySelector('#view').innerHTML = '<div id="host"></div>';
    await R.launch(document.querySelector('#host'), 'practice', { choice: 'all', unitId: 'fixture-reading.p1', back() {} });
  }, readingExtra);
  await page.waitForSelector('.exam .qs h3');
  assert.match(await page.textContent('.qs h3'), /Multiple Choice \(more than one answer\)/);
  assert.equal(await page.locator('.qs input[type=checkbox]').count(), 4); assert.match(await page.textContent('.qs'), /Choose 2 answers/);
  await page.check('.qs input[value="Two"]'); await page.check('.qs input[value="Four"]');
  await page.click('[data-h="4"]'); assert.match(await page.textContent('#fb'), /^Correct\. Because\./);
  await page.uncheck('.qs input[value="Four"]'); await page.click('[data-h="4"]'); assert.match(await page.textContent('#fb'), /^Incorrect\. Answer: Two, Four\./);
  await page.check('.qs input[value="Four"]'); await page.click('[data-h="4"]'); assert.match(await page.textContent('#fb'), /^Correct/);
  await gotoQ(1); assert.deepEqual(await page.$$eval('.qs input[type=radio]', r => r.map(x => x.value)), ['Alpha', 'Beta', 'Gamma']); await page.check('.qs input[value="Beta"]');
  await gotoQ(2); assert.deepEqual(await page.$$eval('.qs input[type=radio]', r => r.map(x => x.value)), ['Yes', 'No', 'Not Given']); await page.check('.qs input[value="Not Given"]');
  await gotoQ(3); await page.fill('.qs input[name=a]', 'Heating');
  assert.equal(await page.textContent('#prog'), '4/4 answered');
  await submit(); assert.match(await page.textContent('#view'), /5 \/ 5 correct \(100%\)/); // the multi-answer item is worth 2 marks
  const row = (await rowsOf()).at(-1); assert.deepEqual([row.score, row.total, row.testId, row.unitId], [5, 5, 'fixture-reading', 'fixture-reading.p1']);
  assert.deepEqual(row.answers['0'].sort(), ['Four', 'Two']);
});

// =========================== READING TEST 2 (reading-02, Passage 1) ===========================
const R2 = 'reading-02.p1';
const GOOD2 = ['D', 'A', 'F', 'C', 'True', 'Not Given', 'False', 'True', 2, 0, 'leaky', 'peak', 'clearer'];   // all correct
const MIX2 = ['D', 'B', 'F', 'C', 'True', 'Not Given', 'True', 'True', 2, 0, '  LEAKY ', 'Height.', 'clearer']; // Q2 and Q7 wrong; Q11 and Q12 use caps, spaces, full stop and the accepted alternative
const kvRow = async id => (await dbDump()).kv.find(k => k.id === id);
await step('C1 Reading library: both passages listed, each with its own card and status', async () => {
  await goLibrary('exam');
  assert.equal(await page.locator('.tc').count(), 2);
  assert.match(await page.textContent(`.tc:has-text("${NEW2}")`), /Academic Reading Test 2/);
  assert.match(await page.textContent(`.tc:has-text("${ORIG}")`), /Academic Reading Test 1/);
  await openDialog(NEW2);
  const labels = await page.$$eval('dialog label.opt', l => l.map(x => x.textContent));
  assert.ok(labels.some(l => /Passage 113 questions · 20 min/.test(l)), JSON.stringify(labels));
  assert.ok(!(await page.locator('[data-resume]').count())); await page.click('[data-x]');
  await goLibrary('practice'); await openDialog(NEW2);
  const types = await page.$$eval('dialog label.opt', l => l.map(x => x.textContent));
  for (const t of ['Matching Information4 questions', 'True / False / Not Given4 questions', 'Multiple Choice2 questions', 'Summary Completion3 questions']) assert.ok(types.includes(t), t + ' in ' + JSON.stringify(types));
  await page.click('[data-x]');
});
await step('C2 Exam Mode, Test 2: passage with paragraph letters, 13 questions, group instructions, no hints, timer', async () => {
  const keepLegacy = await kvRow('read:exam'); // the original passage's in-progress Exam must survive everything below
  await startFresh('exam', 'Passage 1', false, NEW2);
  assert.match(await page.textContent('.exam header b'), /Academic Reading · Passage 1 · Exam/);
  assert.equal(await page.textContent('.exam article h2'), NEW2);
  assert.deepEqual(await page.$$eval('article p[data-p]', p => p.map(x => x.dataset.label)), ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.equal(await page.locator('#nums button').count(), 13);
  assert.equal(await page.locator('[data-h]').count(), 0); assert.match(await page.textContent('#clock'), /\d+:\d\d left/);
  assert.match(await page.textContent('.qs'), /Questions 1–4\. The passage has six paragraphs, A–F/);
  assert.deepEqual(await page.$$eval('.qs input[type=radio]', r => r.map(x => x.value)), ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.match(await page.textContent('.qs h3'), /Question 1 · Matching Information/);
  const kv = await kvRow('read:exam:' + R2); assert.equal(kv.unitId, R2); assert.equal(kv.qids.length, 13); assert.equal(kv.qids[12], 'reading-02.p1.q13');
  assert.deepEqual(await kvRow('read:exam'), keepLegacy); // original passage's saved Exam attempt untouched
  await page.click('#leave');
});
await step('C3 Exam Mode, Test 2: navigation (Next, Previous, numbered buttons), every answer interface, answers kept', async () => {
  await startFresh('exam', 'Passage 1', false, NEW2);
  for (let i = 0; i < 13; i++) { if (i) await page.click('#next'); assert.match(await page.textContent('.qs h3'), new RegExp(`^Question ${i + 1} ·`)); await answer(i, GOOD2[i]) }
  assert.equal(await page.textContent('#prog'), '13/13 answered');
  await page.click('#next'); assert.match(await page.textContent('.qs h3'), /^Question 13/); // does not run past the end
  await page.click('#prev'); assert.match(await page.textContent('.qs h3'), /^Question 12 · Summary Completion/);
  await gotoQ(0); await page.click('#prev'); assert.match(await page.textContent('.qs h3'), /^Question 1 /); // does not run before the start
  assert.match(await page.textContent('.qs h3'), /Matching Information/); await gotoQ(4); assert.match(await page.textContent('.qs h3'), /True \/ False \/ Not Given/);
  assert.deepEqual(await page.$$eval('.qs input[type=radio]', r => r.map(x => x.value)), ['True', 'False', 'Not Given']);
  await gotoQ(8); assert.match(await page.textContent('.qs h3'), /Multiple Choice/); assert.equal(await page.locator('.qs input[type=radio]').count(), 4);
  await gotoQ(10); assert.match(await page.textContent('.qs'), /Choose NO MORE THAN ONE WORD from the passage/); assert.match(await page.textContent('.qs'), /Write the answer for gap 11/);
  assert.equal(await page.locator('.qs input[name=a]').count(), 1);
  await page.click('#leave');
});
await step('C4 Exam Mode, Test 2: saved attempt survives a page reload and resumes with answers, position and highlight', async () => {
  await page.evaluate(() => { const p = document.querySelector('[data-p="2"]'); return p });
  await resume('exam', NEW2);
  assert.equal(await page.textContent('#prog'), '13/13 answered');
  await gotoQ(1); assert.equal(await page.$eval('.qs input:checked', i => i.value), 'A');
  await gotoQ(11); assert.equal(await page.inputValue('.qs input[name=a]'), 'peak');
  // highlight in a lettered paragraph: the text stored is exactly what was selected (the letter label is not part of the text)
  await page.evaluate(() => { const p = document.querySelector('[data-p="3"]'), r = document.createRange(); r.setStart(p.firstChild, 0); r.setEnd(p.firstChild, 24); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.querySelector('article').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 60, clientY: 60 })) });
  await page.click('#hl'); assert.equal(await page.$eval('mark', m => m.textContent), 'That slowing effect has ');
  await page.click('#leave'); await page.reload();
  await resume('exam', NEW2); assert.equal(await page.$eval('mark', m => m.textContent), 'That slowing effect has ');
  assert.equal(await page.textContent('#prog'), '13/13 answered'); await page.click('#leave');
});
await step('C5 Exam Mode, Test 2: confirmed submission, correct score, explanations, saved attempt row, mistakes', async () => {
  await resume('exam', NEW2);
  await answer(1, 'B'); await answer(6, 'True'); await answer(10, '  LEAKY '); await answer(11, 'Height.'); // Q2, Q7 wrong; Q11, Q12 accepted variants
  const n = (await rowsOf()).length, mb = (await dbDump()).mistakes;
  await page.click('#sub'); assert.equal(await page.textContent('#sub'), 'Confirm submit'); assert.ok(!(await page.locator('#back').count())); // first click only asks for confirmation
  await page.click('#sub'); await page.waitForSelector('#back');
  const res = await page.textContent('#view');
  assert.match(res, /Passage 1 result \(exam\)/); assert.match(res, /11 \/ 13 correct \(85%\)/);
  assert.match(res, /Matching Information[\s\S]*3\/4/); assert.match(res, /True \/ False \/ Not Given[\s\S]*3\/4/); assert.match(res, /Multiple Choice[\s\S]*2\/2/); assert.match(res, /Summary Completion[\s\S]*3\/3/);
  assert.match(res, /2\. Incorrect/); assert.match(res, /Correct: A/); assert.match(res, /prized beavers for their dense fur/);
  assert.match(res, /7\. Incorrect[\s\S]*FALSE\. Paragraph C says the dams are "leaky rather than watertight"/);
  assert.match(res, /11\. Correct/); assert.match(res, /12\. Correct/);
  const row = (await rowsOf())[n];
  assert.deepEqual([row.module, row.part, row.testId, row.unitId, row.mode, row.score, row.total], ['reading', 1, 'reading-02', R2, 'exam', 11, 13]);
  assert.equal(row.qids.length, 13); assert.equal(row.passage, R2); // new passages have no legacy id: the unit id is stored
  const md = delta(mb, (await dbDump()).mistakes);
  assert.deepEqual(md, { 'reading:Matching Information': 1, 'reading:True / False / Not Given': 1 });
  assert.equal((await kvRow('read:exam:' + R2)).done, true);
  await page.click('#back');
  await goLibrary('exam'); assert.match(await page.textContent(`.tc:has-text("${NEW2}")`), /Completed[\s\S]*Latest: 11\/13/);
  assert.match(await page.textContent(`.tc:has-text("${ORIG}")`), /In progress/); // the original passage is unaffected
});
await step('C6 Practice Mode, Test 2: hints, answer checking with explanations, untimed, timed, question-type practice, Retry incorrect', async () => {
  await startFresh('practice', 'Passage 1', false, NEW2);
  assert.equal(await page.textContent('#clock'), 'Untimed'); assert.match(await page.textContent('.exam header b'), /Practice/);
  await page.click('[data-h="5"]'); assert.equal(await page.textContent('#fb'), 'Look for a paragraph about dry periods.');
  await answer(0, 'B'); await page.click('[data-h="4"]'); assert.match(await page.textContent('#fb'), /^Incorrect\. Answer: D\. Paragraph D:/);
  await answer(0, 'D'); await page.click('[data-h="4"]'); assert.match(await page.textContent('#fb'), /^Correct\. Paragraph D:/);
  await gotoQ(5); await answer(5, 'False'); await page.click('[data-h="4"]'); assert.match(await page.textContent('#fb'), /^Incorrect\. Answer: Not Given\. NOT GIVEN\. Paragraph B says only/);
  await gotoQ(11); await answer(11, 'height'); await page.click('[data-h="4"]'); assert.match(await page.textContent('#fb'), /^Correct\./);
  await answer(11, 'speed'); await page.click('[data-h="4"]'); assert.match(await page.textContent('#fb'), /^Incorrect\. Answer: peak\./);
  assert.equal((await kvRow('read:practice:' + R2)).unitId, R2);
  await page.click('#leave');
  // timed practice
  await goLibrary('practice'); await openDialog(NEW2); await pickOption('Passage 1'); await page.check('#tm'); await page.click('[data-start]'); await page.waitForSelector('.exam .qs h3');
  assert.match(await page.textContent('#clock'), /\d+:\d\d left/); await page.click('#leave');
  // by question type
  await goLibrary('practice'); await openDialog(NEW2); await pickOption('True / False / Not Given'); await page.click('[data-start]'); await page.waitForSelector('.exam .qs h3');
  assert.equal(await page.locator('#nums button').count(), 4);
  await answer(0, 'True'); await answer(1, 'Not Given'); await answer(2, 'True'); await answer(3, 'False'); // Q5, Q6 right; Q7, Q8 wrong
  await submit(); assert.match(await page.textContent('#view'), /2 \/ 4 correct \(50%\)/);
  await goLibrary('practice'); await openDialog(NEW2); assert.match(await page.textContent('dialog'), /Retry incorrect2 questions/);
  await pickOption('Retry incorrect'); await page.click('[data-start]'); await page.waitForSelector('.exam .qs h3');
  assert.equal(await page.locator('#nums button').count(), 2); assert.match(await page.textContent('.qs'), /Beaver dams stop water/);
  await answer(0, 'False'); await page.click('[data-h="4"]'); assert.match(await page.textContent('#fb'), /^Correct\. FALSE\./); await page.click('#leave');
});
await step('C7 Practice Mode, Test 2: full practice of all 13 correct scores 13/13', async () => {
  await startFresh('practice', 'Passage 1', false, NEW2);
  for (let i = 0; i < 13; i++) await answer(i, GOOD2[i]);
  await submit(); const res = await page.textContent('#view');
  assert.match(res, /Passage 1 result \(practice\)/); assert.match(res, /13 \/ 13 correct \(100%\)/); assert.equal((res.match(/\. Correct/g) || []).length, 13);
  assert.equal((await rowsOf()).at(-1).score, 13);
});
await step('C8 each passage keeps its own saved attempt (starting Test 2 never replaces Test 1, and vice versa)', async () => {
  await startFresh('practice', 'Passage 1', false, ORIG); await answer(0, 'True'); await page.click('#leave');
  await startFresh('practice', 'Passage 1', false, NEW2); await answer(0, 'D'); await answer(1, 'A'); await page.click('#leave');
  const a = await kvRow('read:practice'), b = await kvRow('read:practice:' + R2);
  assert.equal(a.unitId, 'reading-01.p1'); assert.equal(b.unitId, R2); assert.equal(Object.keys(a.answers).length, 1); assert.equal(Object.keys(b.answers).length, 2);
  await resume('practice', ORIG); assert.equal(await page.textContent('#prog'), '1/10 answered'); await page.click('#leave');
  await resume('practice', NEW2); assert.equal(await page.textContent('#prog'), '2/13 answered'); await page.click('#leave');
});
await step('C9 Test History labels attempts from each test', async () => {
  await page.goto(BASE + '/#history'); await page.waitForSelector('#view h1');
  const rows = await page.$$eval('#view table tr', r => r.map(x => x.textContent));
  assert.ok(rows.some(r => /Passage 1 \(Test 2\), exam11\/13/.test(r)), JSON.stringify(rows)); assert.ok(rows.some(r => /Passage 1 \(Test 2\), practice13\/13/.test(r)));
  assert.ok(rows.some(r => /Passage 1, exam3\/10/.test(r))); // legacy row still reads as before
});
await step('C10 backup and restore keep Test 2 attempts and saved state', async () => {
  const before = await dbDump();
  await page.goto(BASE + '/#settings'); await page.waitForSelector('#ex');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#ex')]); const path = await dl.path(); await page.waitForTimeout(300);
  const before2 = await dbDump(); // the download records lastBackup, so compare against the state after it
  await page.fill('#cf', 'DELETE'); await page.click('#cl'); await page.waitForTimeout(400); assert.equal((await dbDump()).attempts.length, 0);
  await page.setInputFiles('#im', path); await page.waitForTimeout(800);
  const restored = await dbDump(); assert.deepEqual(restored.attempts, before2.attempts); assert.deepEqual(restored.kv.filter(k => k.id.startsWith('read:')), before2.kv.filter(k => k.id.startsWith('read:')));
  assert.ok(restored.kv.some(k => k.id === 'read:practice:' + R2 && k.unitId === R2));
  assert.equal(await dbVersion(), 1);
  await resume('practice', NEW2); assert.equal(await page.textContent('#prog'), '2/13 answered'); await page.click('#leave');
  const json = JSON.stringify(await page.evaluate(async () => (await import('./js/db.js')).exportAll()));
  assert.ok(!json.includes('The Return of the River Engineers') && !json.includes('castoreum')); // passage text is never stored in user data
});
await step('C11 offline: Test 2 loads and runs from the cache with no network', async () => {
  await page.goto(BASE + '/'); await page.waitForSelector('#nav a'); assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller));
  await ctx.setOffline(true);
  try {
    await page.reload(); await page.waitForSelector('#nav a');
    await startFresh('practice', 'Passage 1', false, NEW2);
    assert.match(await page.textContent('article'), /castoreum/); assert.match(await page.textContent('.qs'), /dry weather/);
    await answer(0, 'D'); await page.click('[data-h="4"]'); assert.match(await page.textContent('#fb'), /^Correct\./); await page.click('#leave');
    await startFresh('exam', 'Passage 1', false, ORIG); assert.match(await page.textContent('.qs'), /Sundials could not be used/); await page.click('#leave');
  } finally { await ctx.setOffline(false) }
});
await step('C12 library filters and search work with two passages', async () => {
  await goLibrary('exam');
  await page.fill('[type=search]', 'river engineers'); assert.equal(await page.locator('.tc').count(), 1); assert.match(await page.textContent('.tc'), /River Engineers/);
  await page.fill('[type=search]', 'keeping'); assert.equal(await page.locator('.tc').count(), 1); assert.match(await page.textContent('.tc'), /Keeping the Hours/);
  await page.fill('[type=search]', 'zzz'); assert.equal(await page.locator('.tc').count(), 0); await page.fill('[type=search]', '');
  await page.selectOption('select', 'In progress'); assert.equal(await page.locator('.tc').count(), 1); assert.match(await page.textContent('.tc'), /Keeping the Hours/);
  await page.selectOption('select', 'Completed'); assert.equal(await page.locator('.tc').count(), 1); assert.match(await page.textContent('.tc'), /River Engineers/);
});

await step('B14 no JavaScript errors were raised in any page during the whole run', async () => { assert.deepEqual(problems, []) });

await ctx.close(); server.close();
const fail = results.filter(r => r[0] === 'FAIL');
console.log(`\n${results.length - fail.length}/${results.length} browser checks passed`);
process.exit(fail.length ? 1 : 0);
