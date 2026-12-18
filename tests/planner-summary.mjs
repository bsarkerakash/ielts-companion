// Study Planner part 2B: study summary helper (js/planner/summary.js). Pure logic plus drift guards against the real module sources.
// Loaded by tests/run.mjs; run it alone with:  node tests/planner-summary.mjs
// The real-IndexedDB path (loadSummary) is covered by tests/planner-summary-browser.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSummary, resolveTarget, MODULES, REGISTERS, VOCAB_REGISTER_TOPICS, DEFAULT_SCORE, DEFAULT_TARGET, SUMMARY_VERSION } from '../js/planner/summary.js';
import PHRASES from '../js/phrases-data.js';
import { TIPS, ORDER, SPEAKING_EXTRA, WRITING_EXTRA, READING_EXTRA } from '../js/tips-data.js';

const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const NOW = Date.UTC(2026, 11, 18, 12, 0, 0), H = 36e5, D = 864e5;
const eng = (scores, saved = []) => ({ id: 'bands', tab: 'overall', scores: { listening: 6, reading: 6, writing: 6, speaking: 6, ...scores }, saved });
const bands = (rec, profile = { target: 8 }) => buildSummary({ profile, bands: rec }, NOW).bands;
const deepFreeze = o => { if (o && typeof o === 'object') { Object.freeze(o); Object.values(o).forEach(deepFreeze) } return o };
const keysOf = (o, out = new Set()) => { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { out.add(k); keysOf(v, out) } return out };

test('summary: empty data gives 0 / null everywhere, never an invented value, and is JSON-safe', () => {
  const s = buildSummary({}, NOW);
  assert.equal(s.version, SUMMARY_VERSION); assert.equal(s.generatedAt, '2026-12-18T12:00:00.000Z'); assert.deepEqual(s.errors, []);
  assert.equal(s.bands.hasData, false); assert.deepEqual(s.bands.assessed, []); assert.deepEqual(s.bands.unassessed, MODULES);
  assert.equal(s.bands.weakest, null); assert.equal(s.bands.overall, null);
  for (const m of MODULES) assert.deepEqual({ ...s.bands.modules[m], label: 0 }, { label: 0, assessed: false, band: null, reason: 'no-engine-data', gap: null, meetsTarget: null });
  const v = s.vocab; assert.equal(v.available, true);
  for (const k of ['total', 'new', 'learning', 'difficult', 'mastered', 'reviewReady', 'unscheduled']) assert.equal(v[k], 0, 'vocab.' + k);
  const p = s.phrases; assert.equal(p.total, PHRASES.length); assert.equal(p.new, PHRASES.length); assert.equal(p.learning, 0); assert.equal(p.mastered, 0); assert.equal(p.hasProgress, false);
  assert.equal(p.difficult, null); assert.equal(p.reviewReady, null);
  for (const m of ORDER) { const t = s.tips.modules[m]; assert.equal(t.tips, TIPS[m].tips.length); assert.equal(t.tried, 0); assert.equal(t.untried, t.tips) }
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s, 'no undefined values, dates or functions');
  assert.doesNotThrow(() => buildSummary()); assert.doesNotThrow(() => buildSummary(null)); assert.doesNotThrow(() => buildSummary({ bands: 'x', vocab: 5, phrases: [], tipsProgress: 3, profile: [] }));
});

test('summary: invented values are impossible: no due/date/next-review keys, only generatedAt is a timestamp', () => {
  const s = buildSummary({ profile: { target: 8 }, bands: eng({ listening: 7 }), vocab: [{ id: 1, word: 'a', status: 'learned', due: NOW - D, lastReview: NOW - 5 * D, createdAt: NOW - 9 * D }], phrases: { items: {} }, tipsProgress: { done: {} } }, NOW);
  const bad = [...keysOf(s)].filter(k => /^(due|dueDate|nextReview|lastReview|reviewedAt|createdAt|date)$/i.test(k));
  assert.deepEqual(bad, []);
  assert.equal(JSON.stringify(s).match(/\d{4}-\d{2}-\d{2}T/g).length, 1, 'only generatedAt looks like a date');
});

test('target band: saved value, emptied field, out-of-range, and the app default is labelled as a default', () => {
  assert.deepEqual(resolveTarget(undefined), { value: DEFAULT_TARGET, source: 'app-default' });
  assert.deepEqual(resolveTarget({ name: 'x' }), { value: DEFAULT_TARGET, source: 'app-default' }); // no target key: the app shows its default (8)
  assert.deepEqual(resolveTarget({ target: 7.5 }), { value: 7.5, source: 'profile' });
  assert.deepEqual(resolveTarget({ target: '7.5' }), { value: 7.5, source: 'profile' });
  assert.deepEqual(resolveTarget({ target: 4 }), { value: 4, source: 'profile' }); assert.deepEqual(resolveTarget({ target: 9 }), { value: 9, source: 'profile' });
  for (const bad of ['', '  ', null, 3, 3.5, 9.5, 10, 8.3, 'abc', NaN, {}, []]) assert.deepEqual(resolveTarget({ target: bad }), { value: null, source: null }, String(bad));
  // "Not set" means no gap, but the weakest module is still found.
  const b = bands(eng({ listening: 7, reading: 6.5 }), { target: '' });
  assert.equal(b.target.value, null); assert.equal(b.modules.listening.gap, null); assert.equal(b.modules.listening.meetsTarget, null); assert.deepEqual(b.weakest.modules, ['reading']);
  assert.equal(buildSummary({ profile: { target: 7 }, errors: [{ source: 'profile', message: 'x' }] }, NOW).bands.target.value, null, 'an unreadable profile gives no target');
});

test('band engine: untouched 6.0 sliders are NOT reported as a score', () => {
  const b = bands(eng({}));                                                  // record exists, nobody moved a slider
  assert.deepEqual(b.assessed, []); assert.deepEqual(b.unassessed, MODULES); assert.equal(b.weakest, null); assert.equal(b.overall, null);
  for (const m of MODULES) { assert.equal(b.modules[m].band, null); assert.equal(b.modules[m].reason, 'untouched-default'); assert.equal(b.modules[m].gap, null) }
  const one = bands(eng({ listening: 7 }));                                  // one slider moved: only that module is real
  assert.deepEqual(one.assessed, ['listening']); assert.deepEqual(one.unassessed, ['reading', 'writing', 'speaking']);
  assert.equal(one.weakest, null, 'one assessed module has nothing to be weaker than');
  assert.equal(one.modules.reading.reason, 'untouched-default');
  assert.equal(DEFAULT_SCORE, 6);
});

test('band engine: a 6.0 counts once the learner has saved an estimate (they saw and kept all four values)', () => {
  const b = bands(eng({ listening: 7, reading: 6, writing: 6.5, speaking: 6 }, [{ date: '18 Dec 2026, 09:00', overall: 6.5 }]));
  assert.deepEqual(b.assessed, MODULES); assert.equal(b.savedEstimates, 1); assert.equal(b.modules.reading.band, 6); assert.equal(b.modules.reading.reason, null);
  assert.deepEqual(b.weakest, { band: 6, modules: ['reading', 'speaking'], allEqual: false });
  assert.equal(bands(eng({}, ['junk', null, 3])).savedEstimates, 0, 'only object rows count as saved estimates');
});

test('band engine: weakest (with ties), gap to target, overall only with all four', () => {
  const b = bands(eng({ listening: 7, reading: 7, writing: 6.5, speaking: 6.5 }, [{ overall: 6.5 }]));
  assert.deepEqual(b.weakest, { band: 6.5, modules: ['writing', 'speaking'], allEqual: false });
  assert.deepEqual([b.modules.listening.gap, b.modules.reading.gap, b.modules.writing.gap, b.modules.speaking.gap], [1, 1, 1.5, 1.5]);
  assert.deepEqual(b.overall, { band: 7, gap: 1, meetsTarget: false });      // mean 6.75 rounds to 7.0, same rule as the engine
  const hit = bands(eng({ listening: 8.5, reading: 8, writing: 7.5, speaking: 8 }));
  assert.equal(hit.modules.listening.gap, 0); assert.equal(hit.modules.listening.meetsTarget, true); assert.equal(hit.modules.reading.meetsTarget, true); assert.equal(hit.modules.writing.meetsTarget, false);
  assert.deepEqual(hit.weakest.modules, ['writing']); assert.deepEqual(hit.overall, { band: 8, gap: 0, meetsTarget: true });
  const flat = bands(eng({ listening: 7, reading: 7, writing: 7, speaking: 7 })); assert.equal(flat.weakest.allEqual, true); assert.equal(flat.weakest.modules.length, 4);
  const three = bands(eng({ listening: 7, reading: 7, writing: 6.5 })); assert.equal(three.overall, null, 'three modules must not produce an overall band'); assert.deepEqual(three.unassessed, ['speaking']);
});

test('band engine: invalid or missing values are unassessed, never coerced', () => {
  const b = bands({ scores: { listening: 7.3, reading: '7', writing: NaN, speaking: null } });
  assert.deepEqual(b.assessed, []);
  assert.deepEqual(MODULES.map(m => b.modules[m].reason), ['invalid-value', 'invalid-value', 'invalid-value', 'no-engine-data']);
  for (const bad of [10, -1, 9.5, Infinity, true, {}, []]) assert.equal(bands(eng({ writing: bad })).modules.writing.assessed, false, String(bad));
  for (const ok of [0, 4, 5.5, 9]) assert.equal(bands(eng({ writing: ok })).modules.writing.band, ok);
  assert.deepEqual(bands(undefined).unassessed, MODULES); assert.deepEqual(bands({ id: 'bands' }).unassessed, MODULES); assert.deepEqual(bands({ scores: 'x' }).unassessed, MODULES);
});

test('vocabulary: statuses, review-ready needs a real saved due time, New is never review-ready', () => {
  const rows = [
    { id: 1, word: 'a', status: 'learned', due: NOW - D, topic: 'Academic Writing' },    // Mastered, due has arrived
    { id: 2, word: 'b', status: 'learned', due: NOW + D, topic: 'Academic Writing' },    // Mastered, not yet due
    { id: 3, word: 'c', status: 'difficult', due: NOW - H, topic: 'Speaking' },           // Difficult, due
    { id: 4, word: 'd', status: 'unfamiliar', topic: 'Speaking' },                        // Learning, never scheduled
    { id: 5, word: 'e', status: 'unfamiliar', due: NOW, topic: ' Speaking ' },            // Learning, due exactly now
    { id: 6, word: 'f', topic: 'Technology' },                                            // no status = New
    { id: 7, word: 'g', status: 'new', due: NOW - D, topic: 'Technology' },               // New with a leftover due time
    { id: 8, word: 'h', status: 'learned', due: '123', topic: 'Speaking' },               // due is not a number: ignored
    { id: 9, word: 'i', status: 'learned', due: 0 },                                      // due 0: no schedule
    { id: 10, word: 'j', status: 'constructor', topic: 'constructor' },                   // unknown status = New; odd topic is harmless
    null, 'x', 5];                                                                        // damaged rows are skipped, not counted
  const v = buildSummary({ vocab: rows }, NOW).vocab;
  assert.deepEqual({ total: v.total, new: v.new, learning: v.learning, difficult: v.difficult, mastered: v.mastered, reviewReady: v.reviewReady, unscheduled: v.unscheduled },
    { total: 10, new: 3, learning: 2, difficult: 1, mastered: 4, reviewReady: 3, unscheduled: 5 });
  assert.equal(v.new + v.learning + v.difficult + v.mastered, v.total, 'the four statuses partition the total');
  assert.equal(buildSummary({ vocab: rows }, NOW - 2 * D).vocab.reviewReady, 0, 'earlier clock: nothing is due yet');
  assert.equal(buildSummary({ vocab: rows }, NOW + 2 * D).vocab.reviewReady, 4, 'later clock: the future due time arrives; strings, zero and New stay out');
});

test('vocabulary: register labels come from the topic field only for Speaking and Academic Writing', () => {
  const rows = [{ word: 'a', status: 'learned', due: NOW - D, topic: 'Academic Writing' }, { word: 'b', status: 'learned', due: NOW + D, topic: 'Academic Writing' },
    { word: 'c', status: 'difficult', due: NOW - H, topic: 'Speaking' }, { word: 'd', status: 'unfamiliar', topic: 'Speaking' }, { word: 'e', status: 'unfamiliar', due: NOW, topic: ' Speaking ' },
    { word: 'f', topic: 'Technology' }];
  const v = buildSummary({ vocab: rows }, NOW).vocab, r = v.byRegister;
  assert.equal(v.registerBasis, 'topic'); assert.deepEqual(Object.keys(r), [...VOCAB_REGISTER_TOPICS, 'Neutral']);
  assert.deepEqual(r.Speaking, { total: 3, new: 0, learning: 2, difficult: 1, mastered: 0, reviewReady: 2 });
  assert.deepEqual(r['Academic Writing'], { total: 2, new: 0, learning: 0, difficult: 0, mastered: 2, reviewReady: 1 });
  assert.equal(r.Neutral, null, 'vocabulary has no Neutral register, so it is "not tracked", not 0');
  assert.equal(v.total, 6, 'a word in another topic still counts in the overall numbers');
});

test('phrases: counts by status and register; Difficult and review-ready are not tracked (null)', () => {
  const sp = PHRASES.filter(p => p.register === 'Speaking'), pick = r => PHRASES.find(p => p.register === r).phrase;
  const items = { [pick('Speaking')]: { status: 'learned' }, [pick('Neutral')]: { status: 'unfamiliar', bookmarked: true }, [pick('Academic Writing')]: { status: 'learned' },
    [sp[1].phrase]: { status: 'weird' }, 'a phrase that was removed': { status: 'learned' }, constructor: { status: 'learned' } };
  const p = buildSummary({ phrases: { id: 'phrases', items } }, NOW).phrases, by = r => PHRASES.filter(x => x.register === r).length;
  assert.equal(p.total, PHRASES.length); assert.equal(p.learning, 1); assert.equal(p.mastered, 2); assert.equal(p.new, PHRASES.length - 3, 'unknown status and unsaved phrases are New; removed phrases are ignored');
  assert.equal(p.hasProgress, true); assert.equal(p.registerBasis, 'register');
  assert.deepEqual(Object.keys(p.byRegister), REGISTERS);
  assert.deepEqual(p.byRegister.Speaking, { total: by('Speaking'), new: by('Speaking') - 1, learning: 0, difficult: null, mastered: 1, reviewReady: null });
  assert.deepEqual(p.byRegister.Neutral, { total: by('Neutral'), new: by('Neutral') - 1, learning: 1, difficult: null, mastered: 0, reviewReady: null });
  assert.deepEqual(p.byRegister['Academic Writing'], { total: by('Academic Writing'), new: by('Academic Writing') - 1, learning: 0, difficult: null, mastered: 1, reviewReady: null });
  assert.equal(p.difficult, null); assert.equal(p.reviewReady, null);
  assert.equal(REGISTERS.reduce((n, r) => n + p.byRegister[r].total, 0), p.total, 'registers add up to the total');
  const none = buildSummary({ phrases: { items: 'junk' } }, NOW).phrases; assert.equal(none.new, PHRASES.length); assert.equal(none.hasProgress, false);
});

test('tips: counts from content, "tried" only for real tip ids, sections per module', () => {
  const s = buildSummary({ tipsProgress: { done: { l1: true, l2: false, r3: true, s1: true, s12: true, zzz: true, constructor: true } } }, NOW).tips;
  assert.deepEqual(Object.keys(s.modules), ORDER);
  assert.deepEqual(ORDER.map(m => s.modules[m].tried), [1, 1, 0, 2]); assert.equal(s.totalTried, 4);
  for (const m of ORDER) { const t = s.modules[m]; assert.equal(t.tips, TIPS[m].tips.length); assert.equal(t.untried, t.tips - t.tried); assert.equal(t.route, '#tips-' + m); assert.equal(t.name, TIPS[m].name) }
  assert.equal(s.totalTips, ORDER.reduce((n, m) => n + TIPS[m].tips.length, 0));
  const sec = m => Object.fromEntries(s.modules[m].sections.map(x => [x.key, x.count]));
  assert.deepEqual(sec('listening'), {});
  assert.deepEqual(sec('reading'), { qtypes: READING_EXTRA.qtypes.length, examples: READING_EXTRA.examples.length });
  assert.deepEqual(sec('writing'), { criteria: WRITING_EXTRA.criteria.length, examples: WRITING_EXTRA.examples.length });
  const T = SPEAKING_EXTRA.topics;
  assert.deepEqual(sec('speaking'), { criteria: SPEAKING_EXTRA.criteria.length, pron: SPEAKING_EXTRA.pron.tips.length + SPEAKING_EXTRA.pron.mistakes.length,
    topics: T.part1.groups.length + T.part2.groups.length + T.part3.groups.length, examples: SPEAKING_EXTRA.examples.length });
  for (const m of ORDER) for (const x of s.modules[m].sections) assert.ok(x.count > 0 && x.label);
});

test('tips: forWeakest follows the band data', () => {
  const on = buildSummary({ profile: { target: 8 }, bands: eng({ listening: 7, reading: 7, writing: 6, speaking: 6.5 }, [{}]) }, NOW).tips.modules;
  assert.deepEqual(ORDER.map(m => on[m].forWeakest), [false, false, true, false]);
  const tie = buildSummary({ profile: { target: 8 }, bands: eng({ listening: 7, reading: 6.5, writing: 6.5, speaking: 7 }, [{}]) }, NOW).tips.modules;
  assert.deepEqual(ORDER.map(m => tie[m].forWeakest), [false, true, true, false]);
  const off = buildSummary({}, NOW).tips.modules; assert.ok(ORDER.every(m => off[m].forWeakest === false), 'no weakest module known, so none is flagged');
});

test('unreadable sources: that source is null, the others are unaffected, errors are reported', () => {
  const full = { profile: { target: 8 }, bands: eng({ listening: 7, reading: 6.5 }), vocab: [{ word: 'a', status: 'learned', due: NOW - D }], phrases: { items: {} }, tipsProgress: { done: { l1: true } } };
  const err = s => [{ source: s, message: 'boom' }], ok = buildSummary(full, NOW);
  const v = buildSummary({ ...full, errors: err('vocab') }, NOW);
  assert.equal(v.vocab.available, false); for (const k of ['total', 'new', 'learning', 'difficult', 'mastered', 'reviewReady', 'unscheduled', 'byRegister']) assert.equal(v.vocab[k], null, k);
  assert.deepEqual(v.phrases, ok.phrases); assert.deepEqual(v.bands, ok.bands); assert.deepEqual(v.errors, [{ source: 'vocab', message: 'boom' }]);
  const p = buildSummary({ ...full, errors: err('phrases') }, NOW).phrases;
  assert.equal(p.available, false); assert.equal(p.total, PHRASES.length); for (const k of ['new', 'learning', 'mastered']) assert.equal(p[k], null, k); assert.equal(p.hasProgress, false);
  assert.equal(p.byRegister.Speaking.new, null); assert.equal(p.byRegister.Speaking.total, PHRASES.filter(x => x.register === 'Speaking').length);
  const t = buildSummary({ ...full, errors: err('tips') }, NOW).tips;
  assert.equal(t.progressAvailable, false); assert.equal(t.totalTried, null); assert.equal(t.modules.listening.tried, null); assert.equal(t.modules.listening.untried, null); assert.equal(t.modules.listening.tips, 5);
  const b = buildSummary({ ...full, errors: err('bands') }, NOW).bands;
  assert.deepEqual(b.unassessed, MODULES); assert.ok(MODULES.every(m => b.modules[m].reason === 'read-failed' && b.modules[m].band === null)); assert.equal(b.weakest, null);
  assert.equal(buildSummary({ ...full, errors: [{ source: 'vocab' }, null, { message: 'x' }] }, NOW).errors.length, 3, 'odd error rows never throw');
});

test('summary is pure: frozen input is accepted, input is not changed, same input gives the same output', () => {
  const input = deepFreeze({ profile: { target: 8 }, bands: eng({ listening: 7, writing: 6.5 }, [{}]), vocab: [{ word: 'a', status: 'difficult', due: NOW - H, topic: 'Speaking' }], phrases: { items: { [PHRASES[0].phrase]: { status: 'learned' } } }, tipsProgress: { done: { l1: true } }, errors: [] });
  const a = buildSummary(input, NOW), b = buildSummary(input, NOW);
  assert.deepEqual(a, b);
  assert.equal(buildSummary(input, NaN).generatedAt.length, 24, 'a bad clock falls back to the real time');
});

test('drift guards: the helper reads the same keys, statuses, defaults and labels the real modules use', () => {
  const read = [...src('js/planner/summary.js').matchAll(/DB\.(get|all)\(([^)]*)\)/g)].map(m => m[0]);
  assert.deepEqual(read, ["DB.get('profile','me')", "DB.get('kv','bands')", "DB.all('vocab')", "DB.get('kv','phrases')", "DB.get('kv','tips:progress')"]);
  assert.match(src('js/bands.js'), /DB\.get\('kv','bands'\)/); assert.match(src('js/phrases.js'), /DB\.get\('kv','phrases'\)/); assert.match(src('js/vocab.js'), /DB\.all\('vocab'\)/);
  assert.match(src('js/tips.js'), /const KEY='tips:progress'/); assert.match(src('js/app.js'), /DB\.get\('profile','me'\)/);
  assert.match(src('js/bands.js'), /scores:\{listening:6,reading:6,writing:6,speaking:6\}/, 'engine default slider value (DEFAULT_SCORE)');
  assert.match(src('js/app.js'), /PROFILE0=\{id:'me',name:'',target:8,/, 'app default target (DEFAULT_TARGET)');
  assert.match(src('js/vocab.js'), /const STATUS=\{new:\['New'.*unfamiliar:\['Learning'.*difficult:\['Difficult'.*learned:\['Mastered'/);
  const st = /const ST=\{[^\n]*\};/.exec(src('js/phrases.js'))[0]; assert.match(st, /new:.*unfamiliar:.*learned:/); assert.ok(!/difficult/.test(st), 'Phrases has no Difficult status; the summary reports null');
  assert.match(src('js/phrases.js'), /opt\('registers',\['Speaking','Neutral','Academic Writing'\]\)/);
  assert.match(src('js/vocab.js'), /const TOPICS=\[[^\]]*'Academic Writing','Speaking'/);
  assert.deepEqual([...new Set(PHRASES.map(p => p.register))].sort(), [...REGISTERS].sort());
  assert.match(src('js/vocab.js'), /isDue=\(v,now=Date\.now\(\)\)=>!v\.due\|\|v\.due<=now/, 'the page\'s own "Due now" counts unscheduled words; the summary deliberately does not');
});

test('read-only and offline: no writes, no DOM, new file is in the service-worker list', () => {
  const code = src('js/planner/summary.js').replace(/\/\/.*$/gm, '');
  for (const w of ['DB.put', 'DB.del', 'DB.clearAll', 'DB.importAll', 'localStorage', 'sessionStorage', 'document.', 'window.', 'fetch(', 'import(']) assert.ok(!code.includes(w), w);
  assert.ok(/'js\/planner\/summary\.js'/.test(src('sw.js')), 'js/planner/summary.js must be in the offline cache list');
});
