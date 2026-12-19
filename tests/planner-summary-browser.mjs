// Study Planner part 2B browser test (Chromium via Playwright). Usage, from the project folder:
//   node tests/planner-summary-browser.mjs
// Creates data the way a learner does (real Band Score Engine sliders, Vocabulary starter words and flashcards, a phrase status,
// a tip tick, the Dashboard goal form), then checks loadSummary() against what is really stored and against the numbers
// the app itself shows. Also checks that reading the summary writes nothing.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const PORT = 8132, BASE = `http://localhost:${PORT}`;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const server = http.createServer(async (req, res) => {
  try { let p = decodeURIComponent(new URL(req.url, BASE).pathname); if (p.endsWith('/')) p += 'index.html';
    const d = await readFile(join(ROOT, p)); res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(d);
  } catch { res.writeHead(404); res.end('nf') }
}).listen(PORT);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
const problems = [];
page.on('pageerror', e => problems.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()) });

let pass = 0, fail = 0;
const step = async (name, fn) => { try { await fn(); pass++; console.log('PASS', name) } catch (e) {
  fail++; console.log('FAIL', name, '\n    ', String(e.message).split('\n').slice(0, 6).join('\n     ')); } };

// Read the summary inside the page, with the clock moved forward by `offsetMs` (to see due times arrive).
const summary = (offsetMs = 0) => page.evaluate(async off => { const S = await import('/js/planner/summary.js'); return S.loadSummary({ now: Date.now() + off }) }, offsetMs);
const dbGet = (s, id) => page.evaluate(async ([s, id]) => (await import('/js/db.js')).get(s, id), [s, id]);
const dbAll = s => page.evaluate(async s => (await import('/js/db.js')).all(s), s);
const counts = () => page.evaluate(async () => (await import('/js/db.js')).counts());
// Poll from Node until an async check is true. (page.waitForFunction with an async predicate returns a truthy Promise at once, so it does not wait.)
const until = async (fn, what, ms = 30000) => { const t = Date.now(); for (;;) { if (await fn()) return; if (Date.now() - t > ms) throw new Error('timed out waiting for: ' + what); await page.waitForTimeout(50) } };
const go = async hash => { await page.goto(BASE + '/' + hash); await page.reload(); await page.locator('#view').waitFor() };

await page.goto(BASE + '/');
await page.evaluate(async () => { await (await import('/js/db.js')).clearAll() });

await step('fresh install: summary is empty (0 / null), defaults are labelled, and reading it writes nothing', async () => {
  const before = await counts(), s1 = await summary(), s2 = await summary();
  assert.deepEqual(await counts(), before, 'no store changed');
  assert.deepEqual(s1.errors, []);
  assert.equal(s1.bands.target.source, 'app-default'); assert.equal(s1.bands.hasData, false); assert.deepEqual(s1.bands.unassessed, ['listening', 'reading', 'writing', 'speaking']);
  assert.equal(s1.vocab.total, 0); assert.equal(s1.vocab.reviewReady, 0); assert.equal(s1.phrases.learning, 0); assert.equal(s1.phrases.difficult, null);
  assert.equal(s1.tips.totalTried, 0); assert.deepEqual({ ...s1, generatedAt: 0 }, { ...s2, generatedAt: 0 });
  assert.equal(await dbGet('kv', 'bands'), undefined); assert.equal(await dbGet('kv', 'planner:tasks'), undefined);
});

await step('Dashboard goal form: a saved target becomes the summary target (source "profile")', async () => {
  await go('#dashboard');
  for (let i = 0; i < 12 && await page.locator('#gt').inputValue() !== '7.5'; i++) await page.locator('#gf [data-bd="-1"]').click(); // the target is a stepper: nothing can be typed
  await page.locator('#gf > button').click();
  await until(async () => (await dbGet('profile', 'me'))?.target === 7.5, 'target saved');
  const s = await summary(); assert.deepEqual(s.bands.target, { value: 7.5, source: 'profile' });
});

await step('Band Score Engine: moving two sliders saves all four as 6.0 defaults, but only the two real scores count', async () => {
  await go('#bands');
  const setRange = (k, v) => page.evaluate(([k, v]) => { const i = document.querySelector(`input[type=range][data-k="${k}"]`); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })) }, [k, v]);
  await setRange('scores.listening', 7.5); await setRange('scores.writing', 6.5);
  await until(async () => (await dbGet('kv', 'bands'))?.scores?.writing === 6.5, 'engine record saved');
  const rec = await dbGet('kv', 'bands');
  assert.deepEqual(rec.scores, { listening: 7.5, reading: 6, writing: 6.5, speaking: 6 }, 'the engine really stores untouched sliders as 6');
  assert.equal(rec.saved.length, 0);
  const b = (await summary()).bands;
  assert.deepEqual(b.assessed, ['listening', 'writing']); assert.deepEqual(b.unassessed, ['reading', 'speaking']);
  assert.equal(b.modules.reading.band, null); assert.equal(b.modules.reading.reason, 'untouched-default');
  assert.deepEqual(b.weakest, { band: 6.5, modules: ['writing'], allEqual: false });
  assert.equal(b.modules.writing.gap, 1); assert.equal(b.modules.listening.gap, 0); assert.equal(b.modules.listening.meetsTarget, true); assert.equal(b.overall, null);
});

await step('Band Score Engine: "Save estimate" confirms all four, and the overall matches the number the engine shows', async () => {
  await page.locator('#snap').click();
  await until(async () => (await dbGet('kv', 'bands'))?.saved?.length === 1, 'estimate saved');
  const b = (await summary()).bands;
  assert.equal(b.savedEstimates, 1); assert.deepEqual(b.assessed, ['listening', 'reading', 'writing', 'speaking']);
  assert.deepEqual(b.weakest, { band: 6, modules: ['reading', 'speaking'], allEqual: false });
  assert.equal(b.overall.band, 6.5); assert.equal(b.overall.gap, 1);
  const shown = (await page.locator('#ov').innerText()).trim();
  assert.equal(shown, b.overall.band.toFixed(1), `engine shows ${shown}`);
  assert.match(await page.locator('#gap').innerText(), /1\.0 below your target of 7\.5/);
});

await step('Vocabulary: starter words are all New and unscheduled; nothing is review-ready; counts match the Progress tab', async () => {
  await go('#vocabulary');
  await page.locator('#vact [data-a=seed]').click();
  const starter = await page.evaluate(async () => { const V = await import('/js/vocab.js'); return { n: V.STARTER.length, sp: V.STARTER.filter(w => w.topic === 'Speaking').length, aw: V.STARTER.filter(w => w.topic === 'Academic Writing').length } });
  await until(async () => (await dbAll('vocab')).length === starter.n, 'all starter words saved');
  const v = (await summary()).vocab;
  assert.equal(v.total, starter.n); assert.equal(v.new, starter.n); assert.equal(v.reviewReady, 0); assert.equal(v.unscheduled, starter.n);
  assert.equal(v.byRegister.Speaking.total, starter.sp); assert.equal(v.byRegister['Academic Writing'].total, starter.aw); assert.ok(starter.sp > 0 && starter.aw > 0);
  assert.equal(v.byRegister.Speaking.new, starter.sp);
  await page.locator('[data-tab=progress]').click();
  const tiles = Object.fromEntries(await page.locator('.vstat').evaluateAll(els => els.map(e => [e.querySelector('span').textContent, +e.querySelector('b').textContent])));
  assert.equal(tiles.Saved, v.total); assert.equal(tiles.Known, v.mastered); assert.equal(tiles.Difficult, v.difficult); assert.equal(tiles.Unfamiliar, v.learning);
  assert.equal(tiles['Due now'], starter.n, 'the page\'s own "Due now" tile counts every never-reviewed word');
  assert.ok(v.reviewReady < tiles['Due now'], 'the summary is deliberately stricter');
});

await step('Vocabulary flashcards: Difficult and Known save real due times; review-ready appears only when they arrive', async () => {
  await page.locator('[data-tab=cards]').click(); await page.locator('[data-a=deck]').click();
  await page.locator('[data-a=flip]').click(); await page.locator('[data-m=difficult]').click();
  await page.locator('[data-a=flip]').click(); await page.locator('[data-m=learned]').click();
  await until(async () => { const r = await dbAll('vocab'); return r.some(w => w.status === 'difficult') && r.some(w => w.status === 'learned') }, 'both flashcard marks saved');
  const rows = await dbAll('vocab'), d = rows.find(w => w.status === 'difficult'), k = rows.find(w => w.status === 'learned');
  assert.ok(d.due > Date.now() && d.due - Date.now() <= 6e5 + 5e3, 'Difficult is due in about 10 minutes'); assert.ok(k.due - Date.now() > 20 * 36e5, 'Known is due in about a day');
  const now = await summary(); assert.equal(now.vocab.difficult, 1); assert.equal(now.vocab.mastered, 1); assert.equal(now.vocab.reviewReady, 0, 'neither is due yet');
  assert.equal((await summary(15 * 6e4)).vocab.reviewReady, 1, '15 minutes later the Difficult word is review-ready');
  assert.equal((await summary(2 * 864e5)).vocab.reviewReady, 2, 'two days later both are');
  assert.equal(now.vocab.unscheduled, now.vocab.total - 2);
  assert.equal(now.vocab.new + now.vocab.learning + now.vocab.difficult + now.vocab.mastered, now.vocab.total);
  await go('#vocabulary'); await page.locator('[data-tab=progress]').click();
  const tiles = Object.fromEntries(await page.locator('.vstat').evaluateAll(els => els.map(e => [e.querySelector('span').textContent, +e.querySelector('b').textContent])));
  assert.equal(tiles.Known, 1); assert.equal(tiles.Difficult, 1); assert.equal(tiles.Saved, now.vocab.total);
});

await step('Phrases & Idioms: cycling a phrase status is counted under its register; Difficult / review-ready stay null', async () => {
  await go('#vocabulary'); await page.locator('[data-tab=phrases]').click();
  const card = page.locator('.phr article.wc').first();
  await card.locator('.wc-main').click(); await card.locator('[data-do=cycle]').click();                       // New -> Learning
  await until(async () => Object.keys((await dbGet('kv', 'phrases'))?.items || {}).length === 1, 'phrase status saved');
  const rec = await dbGet('kv', 'phrases'), name = Object.keys(rec.items)[0], reg = await page.evaluate(async n => (await import('/js/phrases-data.js')).default.find(p => p.phrase === n).register, name);
  let p = (await summary()).phrases;
  assert.equal(rec.items[name].status, 'unfamiliar'); assert.equal(p.learning, 1); assert.equal(p.byRegister[reg].learning, 1); assert.equal(p.hasProgress, true);
  assert.equal(p.difficult, null); assert.equal(p.reviewReady, null); assert.equal(p.new, p.total - 1);
  await page.locator('.phr article.wc').first().locator('[data-do=cycle]').click();                              // Learning -> Mastered
  await until(async () => (await dbGet('kv', 'phrases'))?.items?.[name]?.status === 'learned', 'phrase mastered');
  p = (await summary()).phrases; assert.equal(p.mastered, 1); assert.equal(p.learning, 0); assert.equal(p.byRegister[reg].mastered, 1);
  assert.equal(Object.values(p.byRegister).reduce((n, r) => n + r.total, 0), p.total);
});

await step('Tips & Tricks: "Mark as tried" is counted for its own module only', async () => {
  await go('#tips-reading');
  await page.locator('[data-t=r1]').click();
  await until(async () => (await dbGet('kv', 'tips:progress'))?.done?.r1 === true, 'tip ticked');
  const t = (await summary()).tips;
  assert.equal(t.modules.reading.tried, 1); assert.equal(t.modules.reading.untried, t.modules.reading.tips - 1); assert.equal(t.modules.listening.tried, 0); assert.equal(t.totalTried, 1);
  assert.equal(t.modules.reading.forWeakest, true, 'Reading is tied for weakest in the engine data above'); assert.equal(t.modules.speaking.forWeakest, true);
  assert.equal(t.modules.writing.forWeakest, false); assert.equal(t.modules.reading.route, '#tips-reading');
  assert.ok(t.modules.speaking.sections.some(x => x.key === 'topics' && x.count > 0));
  await page.locator('[data-t=r1]').click();                                                                      // undo
  await until(async () => !(await dbGet('kv', 'tips:progress'))?.done?.r1, 'tip unticked');
  assert.equal((await summary()).tips.modules.reading.tried, 0);
});

await step('reading the summary changes nothing, survives a reload, and is identical after a backup round-trip', async () => {
  const before = await counts(), a = await summary();
  await page.reload(); const b = await summary();
  assert.deepEqual({ ...a, generatedAt: 0 }, { ...b, generatedAt: 0 }, 'same saved data, same summary');
  assert.deepEqual(await counts(), before);
  const restored = await page.evaluate(async () => { const DB = await import('/js/db.js'); const d = JSON.parse(JSON.stringify(await DB.exportAll())); await DB.clearAll(); const empty = (await DB.all('vocab')).length; await DB.importAll(d); return empty });
  assert.equal(restored, 0);
  const c = await summary(); assert.deepEqual({ ...a, generatedAt: 0 }, { ...c, generatedAt: 0 }, 'backup restore keeps everything the summary reads');
});

await step('damaged saved data never throws: bad band record, bad phrase item, bad vocab row, bad tips record', async () => {
  await page.evaluate(async () => { const DB = await import('/js/db.js');
    await DB.put('kv', { id: 'bands', scores: { listening: 'high', reading: 99, writing: null }, saved: 'x' });
    await DB.put('kv', { id: 'phrases', items: 'broken' }); await DB.put('kv', { id: 'tips:progress', done: [1, 2] });
    await DB.put('vocab', { word: 'zz-damaged', status: { a: 1 }, due: 'soon', topic: 42 }) });
  const s = await summary();
  assert.deepEqual(s.errors, []); assert.deepEqual(s.bands.assessed, []); assert.equal(s.phrases.new, s.phrases.total); assert.equal(s.tips.totalTried, 0);
  assert.ok(s.vocab.total > 0);
});

await step('Study Planner page itself is unchanged: header, Today slot and the two empty slots still render', async () => {
  await go('#planner'); await page.locator('[data-slot="today"] .pl-tb').waitFor();
  assert.ok(await page.locator('#pl-h1').isVisible()); assert.ok(await page.locator('.pl-stats').isVisible());
  assert.equal(await page.locator('[data-slot="timer"] .tag, [data-slot="week"] .tag').count(), 2);
});

await step('no JavaScript or console errors in any step', async () => { assert.deepEqual(problems, []) });

console.log(`\n${pass} passed, ${fail} failed`);
await browser.close(); server.close(); process.exit(fail ? 1 : 0);
