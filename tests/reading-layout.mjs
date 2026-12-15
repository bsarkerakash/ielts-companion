// Reading Exam Mode layout tests (Chromium via Playwright). Usage: node tests/reading-layout.mjs <app-folder> [screenshot-folder]
// Covers: grouped questions, two independent panels, divider, navigation, answer controls, reload/resume, legacy attempts,
// submission and marking, Practice Mode unchanged, mobile stacking, console errors. Runs against Test 1 and Test 2.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import http from 'node:http';
import { readFile, mkdtemp, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const ROOT = normalize(process.argv[2]), SHOTS = process.argv[3];
if (SHOTS) await mkdir(SHOTS, { recursive: true });
const PORT = 8131, BASE = `http://localhost:${PORT}`;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer(async (req, res) => {
  try { let p = decodeURIComponent(new URL(req.url, BASE).pathname); if (p.endsWith('/')) p += 'index.html';
    res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(await readFile(join(ROOT, p))) }
  catch { res.writeHead(404); res.end('nf') } }).listen(PORT);

const problems = [], results = [];
const step = async (name, fn) => { try { await fn(); results.push(['PASS', name]); console.log('PASS', name) } catch (e) { results.push(['FAIL', name, e.message.split('\n').slice(0, 5).join(' | ')]); console.log('FAIL', name, '\n   ', e.message.split('\n').slice(0, 6).join('\n    ')) } };
const dir = await mkdtemp(join(tmpdir(), 'ielts-layout-'));
const ctx = await chromium.launchPersistentContext(dir, { headless: true, viewport: { width: 1280, height: 760 } });
const page = ctx.pages()[0] || await ctx.newPage();
page.on('pageerror', e => problems.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) problems.push('console.error: ' + m.text()) });
page.on('dialog', d => d.accept());

const T1 = 'Keeping the Hours', T2 = 'The Return of the River Engineers';
const goLibrary = async mode => { await page.goto(BASE + '/#reading'); await page.reload(); await page.waitForSelector('.lib .tc'); await page.click(`[data-mode=${mode}]`) };
const start = async (mode, card) => { await goLibrary(mode); await page.click(`.tc:has-text("${card}") [data-open]`); await page.waitForSelector('dialog[open]'); await page.click('dialog label.opt:has(b:text-is("Passage 1"))'); await page.click('[data-start]'); await page.waitForSelector('.exam .qs h3') };
const resume = async (mode, card) => { await goLibrary(mode); await page.click(`.tc:has-text("${card}") [data-open]`); await page.waitForSelector('dialog[open]'); await page.click('[data-resume]'); await page.waitForSelector('.exam .qs h3') };
const kv = id => page.evaluate(async id => (await import('./js/db.js')).get('kv', id), id);
const shot = async n => { if (SHOTS) await page.screenshot({ path: join(SHOTS, n + '.png') }) };
const headings = () => page.$$eval('.qs h3', h => h.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
const noXScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.qs').scrollWidth <= document.querySelector('.qs').clientWidth);
const inView = sel => page.evaluate(s => { const q = document.querySelector('.qs').getBoundingClientRect(), r = document.querySelector(s).getBoundingClientRect(); return r.top >= q.top - 1 && r.bottom <= q.bottom + 1 }, sel);

// Answer helpers for each control kind, by question number (1-based)
const pickRadio = (i, value) => page.locator(`.qs [name="a${i}"][value="${value}"]`).check();
const setSel = async (i, value) => page.selectOption(`.qs select[name="a${i}"]`, value);
const typeIn = (i, v) => page.fill(`.qs input[name="a${i}"]`, v);
// qid index is 0-based position; DOM names use the position too (a0..)
const GOOD1 = [['r', 0, 'True'], ['r', 1, 'False'], ['r', 2, 'Not Given'], ['r', 3, 'the flow rate was not constant'], ['r', 4, 'coordinated community life'], ['s', 5, 'A shared clock for travel'], ['s', 6, 'Objections that faded slowly'], ['t', 7, 'sundials'], ['t', 8, 'minute hands'], ['t', 9, '1840s']];
const GOOD2 = [['s', 0, 'D'], ['s', 1, 'A'], ['s', 2, 'F'], ['s', 3, 'C'], ['r', 4, 'True'], ['r', 5, 'Not Given'], ['r', 6, 'False'], ['r', 7, 'True']];
const doAns = async ([k, i, v]) => k === 'r' ? pickRadio(i, v) : k === 's' ? setSel(i, v) : typeIn(i, v);

// ---------------- Test 1 (original passage) ----------------
await step('T1-1 Exam Test 1: questions appear in groups with headings, instructions and continuous numbering', async () => {
  await start('exam', T1);
  assert.deepEqual(await headings(), ['Questions 1–3 True / False / Not Given', 'Questions 4–5 Multiple Choice', 'Questions 6–7 Matching Headings', 'Questions 8–9 Sentence Completion', 'Question 10 Short-answer Questions']);
  assert.equal(await page.locator('.qs .qg .gi').count(), 5); // every group has an instruction
  assert.deepEqual(await page.$$eval('.qs .qn', n => n.map(x => +x.textContent)), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.match(await page.textContent('.qs'), /List of Headings[\s\S]*A shared clock for travel/);
  assert.equal(await page.locator('.qs .q').count(), 10); // all ten visible together, no per-question page
  assert.equal(await page.locator('[data-h]').count(), 0); assert.match(await page.textContent('#clock'), /\d+:\d\d left/);
  await shot('t1-desktop-top');
});
await step('T1-2 Exam Test 1: correct control for each type (radio, radio, drop-down, inline text, text)', async () => {
  assert.equal(await page.locator('.qs input[type=radio]').count(), 3 * 3 + 2 * 4);
  assert.equal(await page.locator('.qs select').count(), 2);
  assert.equal(await page.locator('.qs select').first().locator('option').count(), 5); // placeholder + 4 headings
  assert.equal(await page.locator('.qs input.gap').count(), 3);
  assert.equal(await page.locator('.qs .qh input.gap').count(), 2); // sentence completion: gap sits inside the sentence
});
await step('T1-3 panels scroll independently and nothing overflows horizontally', async () => {
  const m = await page.evaluate(() => { const a = document.querySelector('article'), q = document.querySelector('.qs'); return { as: a.scrollHeight > a.clientHeight, qs: q.scrollHeight > q.clientHeight, al: a.getBoundingClientRect().right <= document.querySelector('.qs').getBoundingClientRect().left + 1 } });
  assert.ok(m.qs, 'question panel should scroll'); assert.ok(m.al, 'passage is left of questions');
  await page.evaluate(() => { document.querySelector('.qs').scrollTop = 200 });
  assert.equal(await page.evaluate(() => document.querySelector('article').scrollTop), 0);
  await page.evaluate(() => { const a = document.querySelector('article'); a.scrollTop = 50; document.querySelector('.qs').scrollTop = 0 });
  assert.equal(await page.evaluate(() => document.querySelector('.qs').scrollTop), 0);
  assert.ok(await noXScroll());
  assert.equal(await page.evaluate(() => scrollY), 0); // the page itself never scrolls
});
await step('T1-4 every answer control stores and shows its answer; navigator and progress update', async () => {
  for (const a of GOOD1) await doAns(a);
  assert.equal(await page.textContent('#prog'), '10/10 answered');
  assert.equal(await page.locator('#nums button.done').count(), 10);
  const row = await kv('read:exam'); assert.deepEqual(row.answers, { 0: 'True', 1: 'False', 2: 'Not Given', 3: 'the flow rate was not constant', 4: 'coordinated community life', 5: 'A shared clock for travel', 6: 'Objections that faded slowly', 7: 'sundials', 8: 'minute hands', 9: '1840s' });
});
await step('T1-5 question navigator scrolls the question panel to the question (no separate page) and shows groups', async () => {
  assert.equal(await page.locator('#nums .ng').count(), 5);
  await page.evaluate(() => { document.querySelector('.qs').scrollTop = 0 });
  await page.click('#nums button:text-is("10")'); assert.ok(await page.evaluate(() => document.querySelector('.qs').scrollTop > 0));
  assert.ok(await inView('#q-9')); assert.equal(await page.getAttribute('#nums button:text-is("10")', 'aria-current'), 'true');
  assert.equal(await page.evaluate(() => document.activeElement?.name), 'a9');
  await page.click('#nums button:text-is("1")'); assert.ok(await inView('#q-0'));
  await page.click('#next'); assert.equal(await page.evaluate(() => document.activeElement?.closest('[data-i]')?.dataset.i), '1');
  await page.click('#prev'); await page.click('#prev'); assert.equal(await page.evaluate(() => document.activeElement?.closest('[data-i]')?.dataset.i), '0'); // stops at the start
  assert.equal(await page.locator('.qs .q').count(), 10); // still all on screen
});
await step('T1-6 divider: drag and keyboard resize the passage panel within limits', async () => {
  const w = () => page.evaluate(() => Math.round(document.querySelector('article').getBoundingClientRect().width));
  const w0 = await w(), b = await page.locator('.gut').boundingBox();
  await page.mouse.move(b.x + 5, b.y + 100); await page.mouse.down(); await page.mouse.move(b.x + 205, b.y + 100, { steps: 5 }); await page.mouse.up();
  const w1 = await w(); assert.ok(w1 > w0 + 150, `${w0} -> ${w1}`);
  await page.mouse.move(b.x + 205, b.y + 100); await page.mouse.down(); await page.mouse.move(1270, b.y + 100, { steps: 5 }); await page.mouse.up();
  assert.ok(await w() <= 1280 * 0.75 + 2);
  await page.focus('.gut'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); assert.ok(await w() < 1280 * 0.75 - 40);
  assert.equal(await page.getAttribute('.gut', 'role'), 'separator');
});
await step('T1-7 highlighting and notes still work in the passage', async () => {
  await page.evaluate(() => { const p = document.querySelector('[data-p="1"]'), r = document.createRange(), t = p.firstChild; r.setStart(t, 0); r.setEnd(t, 20); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.querySelector('article').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 200, clientY: 200 })) });
  await page.click('#an'); await page.fill('#pop textarea', 'check this'); await page.click('#ns');
  assert.equal(await page.locator('article mark.noted').count(), 1);
  assert.equal((await kv('read:exam')).marks.length, 1);
});
await step('T1-8 reload and resume: answers, highlight and note restored; survives Save and leave', async () => {
  await page.click('#leave'); await resume('exam', T1);
  assert.equal(await page.textContent('#prog'), '10/10 answered');
  assert.equal(await page.inputValue('.qs select[name="a5"]'), 'A shared clock for travel'); assert.equal(await page.inputValue('.qs input[name="a9"]'), '1840s');
  assert.equal(await page.locator('.qs input[name="a3"]:checked').getAttribute('value'), 'the flow rate was not constant');
  assert.equal(await page.locator('article mark.noted').count(), 1);
  await page.reload(); await page.waitForSelector('.lib .tc').catch(() => {}); // plain reload returns to the library; state is in the database
  await resume('exam', T1); assert.equal(await page.textContent('#prog'), '10/10 answered');
});
await step('T1-9 confirmed submission marks correctly (10/10) and writes the attempt row', async () => {
  await page.click('#sub'); assert.equal(await page.textContent('#sub'), 'Confirm submit'); assert.equal(await page.locator('#back').count(), 0);
  await page.click('#sub'); await page.waitForSelector('#back');
  assert.match(await page.textContent('#view'), /10 \/ 10 correct \(100%\)/);
  const rows = await page.evaluate(async () => (await import('./js/db.js')).all('attempts'));
  const r = rows.at(-1); assert.deepEqual([r.module, r.passage, r.mode, r.score, r.total, r.qids.length], ['reading', 'p1', 'exam', 10, 10, 10]);
  assert.equal((await kv('read:exam')).done, true);
});
await step('T1-10 a wrong answer set marks wrong ones incorrect (marking untouched)', async () => {
  await start('exam', T1);
  await pickRadio(0, 'False'); await setSel(5, 'Why sundials were limited'); await typeIn(9, '1850s');
  await page.click('#sub'); await page.click('#sub'); await page.waitForSelector('#back');
  assert.match(await page.textContent('#view'), /0 \/ 10 correct/);
  await page.click('#back');
});

// ---------------- Legacy (pre-bank) saved attempt ----------------
await step('L1 a legacy saved Exam attempt (no qids, answers by position) resumes in the grouped layout', async () => {
  await page.evaluate(async () => { const D = await import('./js/db.js'); await D.put('kv', { id: 'read:exam', ids: [0,1,2,3,4,5,6,7,8,9], answers: { 0: 'True', 5: 'A shared clock for travel', 7: 'sundials' }, marks: [], start: Date.now(), end: Date.now() + 6e5, done: false, wrong: [] }) });
  await resume('exam', T1);
  assert.equal(await page.textContent('#prog'), '3/10 answered');
  assert.equal(await page.locator('.qs input[name="a0"]:checked').getAttribute('value'), 'True'); assert.equal(await page.inputValue('.qs select[name="a5"]'), 'A shared clock for travel'); assert.equal(await page.inputValue('.qs input[name="a7"]'), 'sundials');
  await page.click('#leave');
});

// ---------------- Test 2 (Stage 2 passage) ----------------
await step('T2-1 Exam Test 2: four groups, group instructions without duplicated numbering, paragraph letters kept', async () => {
  await start('exam', T2);
  assert.deepEqual(await headings(), ['Questions 1–4 Matching Information', 'Questions 5–8 True / False / Not Given', 'Questions 9–10 Multiple Choice', 'Questions 11–13 Summary Completion']);
  const ins = await page.$$eval('.qs .gi', g => g.map(x => x.textContent));
  assert.match(ins[0], /^The passage has six paragraphs, A–F/); assert.ok(ins.every(t => !/^Questions? \d/.test(t)), JSON.stringify(ins));
  assert.deepEqual(await page.$$eval('article p[data-p]', p => p.map(x => x.dataset.label)), ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.equal(await page.locator('.qs .q, .qs input.gap[id^="q-"]').count(), 13);
  assert.equal(await page.locator('.qs select').count(), 4); assert.equal(await page.locator('.qs select').first().locator('option').count(), 7);
  assert.equal(await page.locator('.qs .qg:last-child input.gap').count(), 3);
  assert.equal(await page.locator('.qs .qg:last-child .sum').count(), 1); // the summary is drawn once, not three times
  assert.match(await page.textContent('.qs .sum'), /^Beaver dams change the way water travels[\s\S]*11[\s\S]*12[\s\S]*13[\s\S]*than before\.$/);
  await shot('t2-desktop-top');
});
await step('T2-2 Exam Test 2: all questions reachable by scrolling; summary gaps are inline inputs', async () => {
  await page.evaluate(() => { const q = document.querySelector('.qs'); q.scrollTop = q.scrollHeight });
  assert.ok(await inView('#q-12')); await shot('t2-desktop-bottom');
  for (const a of GOOD2) await doAns(a);
  await pickRadio(8, 'gave them a chance to see how rivers respond when a long-absent animal returns');
  await page.locator('.qs [name="a9"]').first().check(); // first option of Q10
  await typeIn(10, 'leaky'); await typeIn(11, 'peak'); await typeIn(12, 'clearer');
  assert.equal(await page.textContent('#prog'), '13/13 answered');
  assert.equal((await kv('read:exam:reading-02.p1')).answers[10], 'leaky');
});
await step('T2-3 Exam Test 2: navigator jumps between groups; reload/resume restores everything', async () => {
  await page.click('#nums button:text-is("11")'); assert.ok(await inView('#q-10')); assert.equal(await page.evaluate(() => document.activeElement.name), 'a10');
  await page.click('#nums button:text-is("5")'); assert.ok(await inView('#q-4'));
  await page.click('#leave'); await resume('exam', T2);
  assert.equal(await page.textContent('#prog'), '13/13 answered');
  assert.equal(await page.inputValue('.qs select[name="a0"]'), 'D'); assert.equal(await page.inputValue('.qs input[name="a11"]'), 'peak');
  assert.equal(await page.locator('.qs input[name="a6"]:checked').getAttribute('value'), 'False');
});
await step('T2-4 Exam Test 2: submission marks correctly (13/13) and an alternative answer is accepted', async () => {
  await typeIn(11, 'height'); await page.click('#sub'); await page.click('#sub'); await page.waitForSelector('#back');
  assert.match(await page.textContent('#view'), /13 \/ 13 correct/);
  const r = (await page.evaluate(async () => (await import('./js/db.js')).all('attempts'))).at(-1);
  assert.deepEqual([r.unitId, r.mode, r.score, r.total, r.qids.length], ['reading-02.p1', 'exam', 13, 13, 13]);
  await page.click('#back');
});

// ---------------- Practice Mode unchanged ----------------
await step('P1 Practice Mode still shows one question at a time with hint and check', async () => {
  await start('practice', T2);
  assert.match(await page.textContent('.qs h3'), /^Question 1 · Matching Information/); assert.equal(await page.locator('.qs h3').count(), 1);
  assert.equal(await page.locator('[data-h]').count(), 2); assert.equal(await page.locator('.gut').count(), 0);
  await page.locator('.qs input[type=radio][value="D"]').check(); await page.click('[data-h="4"]'); assert.match(await page.textContent('#fb'), /Correct/);
  await page.click('#next'); assert.match(await page.textContent('.qs h3'), /^Question 2 /);
  await page.click('#leave');
});

// ---------------- Mobile ----------------
await step('M1 narrow screen: passage above questions, no horizontal overflow, navigator reachable, answers work', async () => {
  await page.setViewportSize({ width: 390, height: 780 });
  await start('exam', T1);
  const g = await page.evaluate(() => { const a = document.querySelector('article').getBoundingClientRect(), q = document.querySelector('.qs').getBoundingClientRect(), f = document.querySelector('.exam footer').getBoundingClientRect(); return { stacked: a.bottom <= q.top + 1, aw: a.width, vis: getComputedStyle(document.querySelector('.gut')).display, fb: f.bottom <= innerHeight + 1 && f.top > q.top } });
  assert.ok(g.stacked); assert.equal(g.vis, 'none'); assert.ok(g.fb, 'footer with navigator is on screen');
  assert.ok(await noXScroll()); await shot('t1-mobile');
  await page.click('#nums button:text-is("10")'); assert.ok(await inView('#q-9')); await typeIn(9, '1840s');
  assert.ok(await noXScroll());
  await page.click('#leave'); await page.setViewportSize({ width: 1280, height: 760 });
  await start('exam', T2); await page.setViewportSize({ width: 390, height: 780 }); assert.ok(await noXScroll()); await shot('t2-mobile'); await page.click('#leave');
});
await step('X1 no JavaScript errors or console errors during the whole run', async () => { assert.deepEqual(problems, []) });

await ctx.close(); server.close();
const fail = results.filter(r => r[0] === 'FAIL').length;
console.log(`\n${results.length - fail}/${results.length} passed`); process.exit(fail ? 1 : 0);
