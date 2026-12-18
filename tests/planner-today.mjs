// Study Planner part 2A browser test (Chromium via Playwright). Usage, from the project folder:
//   node tests/planner-today.mjs [screenshot-folder]
// Drives the real page: empty state, add (with validation), check/uncheck, edit, delete, reset, reload persistence,
// module colours, new-day behaviour, backup/restore, damaged data, mobile width, dark mode, console errors.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const ROOT = fileURLToPath(new URL('../', import.meta.url)), SHOTS = process.argv[2];
const PORT = 8131, BASE = `http://localhost:${PORT}`;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const server = http.createServer(async (req, res) => {
  try { let p = decodeURIComponent(new URL(req.url, BASE).pathname); if (p.endsWith('/')) p += 'index.html';
    const d = await readFile(join(ROOT, p)); res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(d);
  } catch { res.writeHead(404); res.end('nf') }
}).listen(PORT);
if (SHOTS) await mkdir(SHOTS, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const problems = [];
page.on('pageerror', e => problems.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()) });

let pass = 0, fail = 0;
const step = async (name, fn) => { try { await fn(); pass++; console.log('PASS', name) } catch (e) {
  fail++; console.log('FAIL', name, '\n    ', String(e.message).split('\n').slice(0, 5).join('\n     '));
  if (process.env.DIAG) console.log('     [diag] url:', page.url(), '| errors:', JSON.stringify(problems), '| view:', (await page.locator('#view').innerText().catch(() => '?')).slice(0, 200).replace(/\n/g, ' / '));
} };
const slot = () => page.locator('[data-slot="today"]');
const rows = () => slot().locator('.pl-task');
const titles = async () => (await slot().locator('.pl-tt').allTextContents());
const shot = async n => { if (SHOTS) await page.screenshot({ path: join(SHOTS, n + '.png'), fullPage: true }) };
const openPlanner = async () => { await page.goto(BASE + '/#planner'); await page.reload(); await page.locator('[data-slot="today"] .pl-tb').waitFor() };
const addTask = async (title, module, min, note) => {
  await slot().locator('#pl-add').click();
  await slot().locator('#pl-nt').fill(title); await slot().locator('#pl-nm').selectOption(module);
  if (min != null) await slot().locator('#pl-nd').fill(String(min)); if (note) await slot().locator('#pl-nn').fill(note);
  await slot().locator('#pl-addf button[type=submit]').click();
};
const stored = () => page.evaluate(async () => { const DB = await import('/js/db.js'); return DB.get('kv', 'planner:tasks') });

await page.goto(BASE + '/');
await page.evaluate(async () => { const DB = await import('/js/db.js'); await DB.clearAll() });

await step('empty state: clean message, one add button, no "Coming soon" on Today, other slots untouched', async () => {
  await openPlanner();
  assert.match(await slot().locator('.pl-empty').innerText(), /No tasks for today yet/);
  assert.equal(await slot().locator('.tag').count(), 0);
  assert.equal(await slot().locator('.pl-ta').count(), 0);
  assert.equal(await page.locator('[data-slot="timer"] .tag, [data-slot="week"] .tag').count(), 2); // still "Coming soon"
  assert.match(await page.locator('[data-slot="timer"] .empty').innerText(), /study timer will appear here/);
  assert.match(await page.locator('[data-slot="week"] .empty').innerText(), /week at a glance/);
  assert.ok(await page.locator('#pl-h1').isVisible()); assert.ok(await page.locator('.pl-stats').isVisible()); // header (part 1) intact
  assert.equal(await slot().locator('[data-a=reset]').isDisabled(), true);
  assert.equal(await stored(), undefined, 'nothing is written just by opening the page');
  await shot('01-empty');
});

await step('add form validates: empty title, no module, bad minutes; keeps what was typed', async () => {
  await slot().locator('#pl-add').click();
  assert.equal(await slot().locator('#pl-nt').evaluate(e => e === document.activeElement), true, 'title is focused');
  assert.equal(await slot().locator('.pl-empty').count(), 0, 'empty state hides while the form is open');
  await slot().locator('#pl-nd').fill('3'); await slot().locator('#pl-addf button[type=submit]').click();
  const errs = await slot().locator('.pl-err').allTextContents();
  assert.equal(errs.length, 3, errs.join(' | '));
  assert.match(errs.join(' '), /title/); assert.match(errs.join(' '), /module/i); assert.match(errs.join(' '), /5 to 240/);
  assert.equal(await slot().locator('[aria-invalid=true]').first().evaluate(e => e === document.activeElement), true, 'focus goes to the first problem');
  await slot().locator('#pl-nt').fill('Listening section 3'); await slot().locator('#pl-addf button[type=submit]').click();
  assert.equal(await slot().locator('#pl-nt').inputValue(), 'Listening section 3'); assert.equal(await slot().locator('#pl-nd').inputValue(), '3');
  assert.equal(await slot().locator('.pl-err').count(), 2);
  await shot('02-validation');
  await slot().locator('[data-a=cancel-add]').click();
  assert.equal(await slot().locator('#pl-addf').count(), 0); assert.equal(await slot().locator('.pl-empty').count(), 1);
  assert.equal(await stored(), undefined, 'cancelled/invalid input saved nothing');
});

await step('add one task per module; rows use Green / Blue / Orange / Purple', async () => {
  await addTask('Listening section 3', 'listening', 25, 'Maps and plans');
  await addTask('Reading passage 2', 'reading', 40);
  await addTask('Writing Task 2 essay', 'writing', 60);
  await addTask('Speaking Part 2 cue card', 'speaking', 15);
  assert.deepEqual(await titles(), ['Listening section 3', 'Reading passage 2', 'Writing Task 2 essay', 'Speaking Part 2 cue card']);
  const want = { listening: 'rgb(5, 150, 105)', reading: 'rgb(37, 99, 235)', writing: 'rgb(217, 119, 6)', speaking: 'rgb(124, 58, 237)' };
  for (const [m, rgb] of Object.entries(want)) {
    const r = slot().locator(`.pl-task.${m}`);
    assert.equal(await r.evaluate(e => getComputedStyle(e).borderLeftColor), rgb, m + ' strip');
    assert.equal(await r.locator('.pl-mod i').evaluate(e => getComputedStyle(e).backgroundColor), rgb, m + ' dot');
    assert.equal(await r.locator('.pl-mod').innerText(), m[0].toUpperCase() + m.slice(1));
  }
  assert.match(await slot().locator('.pl-task.listening').innerText(), /25 min/);
  assert.match(await slot().locator('.pl-task.listening .pl-td').innerText(), /Maps and plans/);
  assert.match(await slot().locator('.pl-sum').innerText(), /0 of 4 tasks done · 0 of 140 min/);
  assert.equal(await slot().locator('#pl-add').evaluate(e => e === document.activeElement), true, 'focus returns to Add task');
  await shot('03-four-tasks');
});

await step('stored record has the exact task structure', async () => {
  const rec = await stored();
  assert.equal(rec.id, 'planner:tasks'); assert.match(rec.day, /^\d{4}-\d{2}-\d{2}$/); assert.equal(rec.tasks.length, 4);
  const t = rec.tasks[1];
  assert.deepEqual(Object.keys(t).sort(), ['completed', 'createdAt', 'description', 'durationMin', 'id', 'isCustom', 'module', 'route', 'title']);
  assert.deepEqual([t.title, t.module, t.durationMin, t.completed, t.isCustom, t.route, t.description], ['Reading passage 2', 'reading', 40, false, true, '#reading', '']);
  assert.ok(Number.isFinite(t.createdAt) && typeof t.id === 'string');
});

await step('check and uncheck (summary + progress update, survives reload)', async () => {
  await slot().locator('.pl-task.reading .pl-ck').check();
  await slot().locator('.pl-task.speaking .pl-ck').check();
  assert.match(await slot().locator('.pl-sum').innerText(), /2 of 4 tasks done · 55 of 140 min/);
  assert.equal(await slot().locator('.pl-task.done').count(), 2);
  assert.equal(await slot().locator('.pl-pb').getAttribute('aria-valuenow'), '55');
  assert.equal(await slot().locator('.pl-task.reading .pl-tt').evaluate(e => getComputedStyle(e).textDecorationLine), 'line-through');
  await shot('04-checked');
  await openPlanner();
  assert.equal(await slot().locator('.pl-task.reading .pl-ck').isChecked(), true);
  assert.equal(await slot().locator('.pl-task.listening .pl-ck').isChecked(), false);
  await slot().locator('.pl-task.speaking .pl-ck').uncheck();
  await openPlanner();
  assert.match(await slot().locator('.pl-sum').innerText(), /1 of 4 tasks done · 40 of 140 min/);
  await slot().locator('.pl-task.reading .pl-tt').click(); // clicking the title toggles too
  assert.match(await slot().locator('.pl-sum').innerText(), /0 of 4/);
  await slot().locator('.pl-task.reading .pl-ck').check();
});

await step('edit title and minutes (validated; Cancel and Escape discard; module/note untouched)', async () => {
  const r = slot().locator('.pl-task.writing');
  await r.locator('[data-a=edit]').click();
  assert.equal(await slot().locator('#pl-et').evaluate(e => e === document.activeElement), true);
  await slot().locator('#pl-et').fill('   '); await slot().locator('#pl-ed').fill('500'); await slot().locator('.pl-ef button[type=submit]').click();
  assert.equal(await slot().locator('.pl-ef .pl-err').count(), 2);
  await slot().locator('#pl-et').fill('Writing Task 1 graph'); await slot().locator('#pl-ed').fill('20');
  await slot().locator('.pl-ef button[type=submit]').click();
  const w = slot().locator('.pl-task.writing');
  assert.equal(await w.locator('.pl-tt').innerText(), 'Writing Task 1 graph'); assert.match(await w.innerText(), /20 min/);
  assert.equal(await slot().locator('.pl-ef').count(), 0);
  assert.equal(await slot().locator('.pl-task.writing [data-a=edit]').evaluate(e => e === document.activeElement), true, 'focus returns to the edit button');
  await w.locator('[data-a=edit]').click(); await slot().locator('#pl-et').fill('discard me'); await slot().locator('[data-a=cancel-edit]').click();
  assert.equal(await w.locator('.pl-tt').innerText(), 'Writing Task 1 graph');
  await w.locator('[data-a=edit]').click(); await slot().locator('#pl-et').fill('discard me too'); await page.keyboard.press('Escape');
  assert.equal(await w.locator('.pl-tt').innerText(), 'Writing Task 1 graph');
  await slot().locator('.pl-task.listening [data-a=edit]').click(); await slot().locator('#pl-et').fill('Listening section 4'); await page.keyboard.press('Enter');
  assert.equal(await slot().locator('.pl-task.listening .pl-tt').innerText(), 'Listening section 4', 'Enter saves');
  await openPlanner();
  const t = (await stored()).tasks.find(x => x.module === 'writing');
  assert.deepEqual([t.title, t.durationMin, t.module, t.route], ['Writing Task 1 graph', 20, 'writing', '#writing']);
  assert.equal((await stored()).tasks.find(x => x.module === 'listening').description, 'Maps and plans');
  assert.match(await slot().locator('.pl-sum').innerText(), /of 4 tasks done · 40 of 100 min/);
});

await step('delete asks first; Keep and Escape cancel; Delete removes and persists', async () => {
  const before = (await titles()).length;
  await slot().locator('.pl-task.speaking [data-a=delete]').click();
  assert.match(await slot().locator('.pl-del').innerText(), /Delete “Speaking Part 2 cue card”\?/);
  assert.equal(await slot().locator('[data-a=delete-yes]').evaluate(e => e === document.activeElement), true);
  await slot().locator('[data-a=delete-no]').click(); assert.equal((await titles()).length, before);
  await slot().locator('.pl-task.speaking [data-a=delete]').click(); await page.keyboard.press('Escape'); assert.equal((await titles()).length, before);
  await slot().locator('.pl-task.speaking [data-a=delete]').click(); await shot('05-delete-confirm');
  await slot().locator('[data-a=delete-yes]').click();
  assert.equal((await titles()).length, before - 1); assert.equal(await slot().locator('.pl-task.speaking').count(), 0);
  await openPlanner(); assert.equal((await titles()).length, before - 1);
});

await step('reset checklist: unchecks everything, keeps every task, button disabled when nothing is checked', async () => {
  assert.equal(await slot().locator('[data-a=reset]').isDisabled(), false);
  const n = (await titles()).length;
  await slot().locator('[data-a=reset]').click();
  assert.equal(await slot().locator('.pl-ck:checked').count(), 0); assert.equal((await titles()).length, n);
  assert.equal(await slot().locator('[data-a=reset]').isDisabled(), true);
  assert.match(await page.locator('#toasts').innerText(), /Checklist reset/);
  await openPlanner(); assert.equal(await slot().locator('.pl-ck:checked').count(), 0); assert.equal((await titles()).length, n);
});

await step('new day: tasks stay, checkmarks start fresh', async () => {
  await slot().locator('.pl-task.reading .pl-ck').check();
  await page.evaluate(async () => { const DB = await import('/js/db.js'); const r = await DB.get('kv', 'planner:tasks'); r.day = '2020-01-01'; await DB.put('kv', r) });
  await openPlanner();
  assert.equal(await slot().locator('.pl-ck:checked').count(), 0); assert.equal((await titles()).length, 3);
  assert.match(await slot().locator('.pl-sum').innerText(), /0 of 3/);
});

await step('backup file includes the tasks, restore brings them back, erase clears them', async () => {
  const dump = await page.evaluate(async () => { const DB = await import('/js/db.js'); return DB.exportAll() });
  assert.ok(dump.stores.kv.some(r => r.id === 'planner:tasks' && r.tasks.length === 3));
  await page.evaluate(async () => { const DB = await import('/js/db.js'); await DB.clearAll() });
  await openPlanner(); assert.equal(await slot().locator('.pl-empty').count(), 1);
  await page.evaluate(async d => { const DB = await import('/js/db.js'); await DB.importAll(d) }, dump);
  await openPlanner(); assert.equal((await titles()).length, 3);
  await page.evaluate(async () => { const DB = await import('/js/db.js'); await DB.clearAll() });
  await openPlanner(); assert.equal(await slot().locator('.pl-empty').count(), 1);
});

await step('an old backup without tasks, or damaged task data, still opens cleanly', async () => {
  await page.evaluate(async () => { const DB = await import('/js/db.js'); await DB.put('kv', { id: 'planner:tasks', day: 5, tasks: [null, 7, { id: 'a' }, { id: 'ok', title: 'Kept', module: 'reading', durationMin: 30 }] }) });
  await openPlanner();
  assert.deepEqual(await titles(), ['Kept']);
  await page.evaluate(async () => { const DB = await import('/js/db.js'); await DB.put('kv', { id: 'planner:tasks', tasks: 'oops' }) });
  await openPlanner(); assert.equal(await slot().locator('.pl-empty').count(), 1);
});

await step('text is shown as text (no HTML injection) and long titles wrap', async () => {
  await page.evaluate(async () => { const DB = await import('/js/db.js'); await DB.clearAll() });
  await openPlanner();
  await addTask('<img src=x onerror="window.__x=1"> & "quotes"', 'reading', 10, '<b>bold</b>');
  assert.equal(await page.evaluate(() => window.__x), undefined);
  assert.equal(await slot().locator('.pl-tt').innerText(), '<img src=x onerror="window.__x=1"> & "quotes"');
  assert.equal(await slot().locator('.pl-td').innerText(), '<b>bold</b>');
  await addTask('W'.repeat(80), 'writing', 10);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});

await step('header controls (part 1) still work next to the new list', async () => {
  await page.locator('.pl-day[data-d="3"]').click();
  assert.equal(await page.locator('.pl-day[data-d="3"]').getAttribute('aria-pressed'), 'false');
  await page.locator('.pl-day[data-d="3"]').click();
  await page.locator('#pl-goal').fill('90'); await page.locator('#pl-save').click();
  await page.waitForFunction(() => /90 min/.test(document.querySelector('.pl-stats').innerText), null, { timeout: 3000 }); // the save is asynchronous
  assert.match(await page.locator('.pl-stats').innerText(), /90 min/);
  assert.equal((await titles()).length, 2);
});

await step('mobile 390px: no sideways scroll, controls reachable, form and edit fit', async () => {
  await page.setViewportSize({ width: 390, height: 800 }); await openPlanner();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await slot().locator('#pl-add').click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await shot('06-mobile-form');
  await slot().locator('[data-a=cancel-add]').click();
  await slot().locator('.pl-task').first().locator('[data-a=edit]').click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await shot('07-mobile-edit'); await page.keyboard.press('Escape');
  await shot('08-mobile-list');
});

await step('dark theme renders (screenshot) with the same module colours', async () => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => document.documentElement.dataset.theme = 'dark');
  await openPlanner(); // reload re-reads the saved theme; set it the way the app does
  await page.evaluate(() => document.documentElement.dataset.theme = 'dark');
  assert.equal(await slot().locator('.pl-task.reading').evaluate(e => getComputedStyle(e).borderLeftColor), 'rgb(37, 99, 235)');
  await shot('09-dark');
});

await step('no JavaScript or console errors in the whole run', async () => { assert.deepEqual(problems, []) });

await browser.close(); server.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
