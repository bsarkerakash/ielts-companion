// Vocabulary Bank > Band Upgrades, Step 3 + 4A: overview, topic cards, search/filters, accordion list, saved session, learning card and session flow. Node only (no browser). Run: node tests/vocab-upgrades-browse.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../js/vocab-upgrades-store.js';
import * as C from '../js/vocab-upgrades-core.js';
import * as D from '../js/vocab-upgrades-days.js';
import * as U from '../js/vocab-upgrades.js';
import { VOCABULARY_UPGRADES as ITEMS, TOPICS } from '../js/vocab-upgrades-data.js';

const root = new URL('../', import.meta.url), rd = p => readFileSync(new URL(p, root), 'utf8');
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), keys: () => [...m.keys()] } };
const mk = st => S.createUpgradesStore({ storage: st, notify: () => {} });
const NOW = new Date(2026, 11, 20, 10).getTime(), TODAY = '2026-12-20';
const row = (status, extra = {}) => ({ status, bookmarked: false, updatedAt: '2026-12-01T00:00:00.000Z', ...extra });

function harness(st = mem(), deps = {}) {
  const listeners = {}, nodes = {}, el = { innerHTML: '', addEventListener: (t, f) => { listeners[t] = f }, querySelector: sel => nodes[sel] || (nodes[sel] = { innerHTML: '', value: '', checked: false }) };
  const store = mk(st), keys = [], doc = { addEventListener: (t, f) => { if (t === 'keydown') keys.push(f) }, removeEventListener: (t, f) => { const i = keys.indexOf(f); if (i >= 0) keys.splice(i, 1) } };
  return { st, store, nodes, el, keys, ready: U.upgrades(el, store, { canSpeak: true, speak: () => {}, now: () => NOW, doc, ...deps }),
    key: (k, target = {}) => { let prevented = false; keys.slice().forEach(f => f({ key: k, target: { closest: () => null, ...target }, preventDefault() { prevented = true } })); return prevented },
    click: (vbu, d = {}) => listeners.click({ target: { closest: () => ({ dataset: { vbu, ...d } }) } }),
    fire: (t, e) => listeners[t](e),
    field: (k, v) => listeners.input({ target: { dataset: { vbuF: k }, value: v, checked: v } }) };
}

test('overview: real data only. Empty store = zeros, no streak, never seeded', () => {
  const o = C.overview(ITEMS, { progress: {}, activity: {} }, NOW);
  assert.deepEqual(o, { total: 200, learned: 0, mastered: 0, due: 0, weak: 0, target: 5, todayDone: 0, streak: null });
  const st = mem(); mk(st).read(); assert.deepEqual(st.keys(), [], 'viewing never writes');
});

test('overview: learned/mastered/due and today progress come from saved rows; unknown ids are ignored', () => {
  const progress = { [ITEMS[0].id]: row('learning'), [ITEMS[1].id]: row('mastered'), [ITEMS[2].id]: row('review_later'), [ITEMS[3].id]: row('new'), [ITEMS[4].id]: row('learning', { nextReviewAt: '2026-12-19T00:00:00.000Z' }), [ITEMS[5].id]: row('learning', { nextReviewAt: '2027-01-01T00:00:00.000Z' }), gone: row('mastered') };
  const o = C.overview(ITEMS, { progress, activity: { [TODAY]: [ITEMS[0].id, ITEMS[1].id, 'gone'] } }, NOW);
  assert.equal(o.learned, 5); assert.equal(o.mastered, 1); assert.equal(o.due, 2); assert.equal(o.todayDone, 2);
});

test('streak: only from recorded days; today or yesterday can anchor; a gap resets; none = null', () => {
  const now = new Date(2026, 11, 20, 10), a = ['x'];
  assert.equal(D.streakFrom({}, now), null);
  assert.equal(D.streakFrom({ '2026-12-20': a, '2026-12-19': a, '2026-12-18': a }, now), 3);
  assert.equal(D.streakFrom({ '2026-12-19': a, '2026-12-18': a }, now), 2, 'not yet studied today keeps yesterday\'s run');
  assert.equal(D.streakFrom({ '2026-12-18': a, '2026-12-17': a }, now), null, 'a missed day breaks it');
  assert.equal(D.streakFrom({ '2026-12-20': a, '2026-12-18': a }, now), 1);
});

test('topic cards: all 10 seed topics, spec labels, counts add up to 200, learned/progress from rows', () => {
  const sums = C.topicSummaries(ITEMS, { [ITEMS[0].id]: row('learning'), [ITEMS[1].id]: row('new') }, TOPICS);
  assert.equal(sums.length, 10); assert.equal(sums.reduce((n, s) => n + s.count, 0), 200);
  assert.deepEqual(sums.map(s => s.label), ['Education', 'Environment', 'Technology', 'Health', 'Society', 'Economy & Employment', 'Culture & Tradition', 'Government & Public Policy', 'Science & Innovation', 'Daily Life & General Opinions']);
  assert.equal(sums[0].count, 25); assert.equal(sums[0].learned, 1); assert.equal(sums[0].pct, 4); assert.equal(sums[1].learned, 0);
  const html = U.topicsHtml(sums, 'Education'); assert.equal((html.match(/data-vbu="topic-filter"/g) || []).length, 11, 'All + 10 topics'); assert.ok(html.includes('aria-label="All Upgrades (200)"')); assert.ok(html.includes('aria-label="Education (25)"')); assert.ok(html.includes('Practice Education')); assert.ok(!U.topicsHtml(sums, null).includes('topic-practice'));
});

test('search: matches common word, upgrade word, alternatives and Bengali meaning, case-insensitively', () => {
  const f = q => C.filterItems(ITEMS, { ...C.defaultFilters(), q }, {});
  const u = ITEMS.find(x => x.alternatives.length), bn = ITEMS[0].bengali.split(' ')[0];
  assert.ok(f(u.commonWord.toUpperCase()).includes(u)); assert.ok(f(u.upgradeWord.toLowerCase()).includes(u)); assert.ok(f(u.alternatives[0]).includes(u)); assert.ok(f(bn).includes(ITEMS[0]));
  assert.equal(f('zzzzqqqq').length, 0); assert.equal(f('').length, 200); assert.equal(f('   ').length, 200);
});

test('filters: topic, skill, mastery, difficulty and favourites combine; Clear resets', () => {
  const progress = { [ITEMS[0].id]: row('mastered', { bookmarked: true }), [ITEMS[1].id]: row('review_later') };
  const f = o => C.filterItems(ITEMS, { ...C.defaultFilters(), ...o }, progress);
  assert.equal(f({ topic: 'Education' }).length, 25); assert.equal(f({ mastery: 'mastered' }).length, 1); assert.equal(f({ mastery: 'review_later' }).length, 1); assert.equal(f({ weak: true }).length, 1, 'Weak queue = the Review Later word'); assert.equal(f({ mastery: 'new' }).length, 198);
  assert.equal(f({ fav: true }).length, 1); assert.equal(f({ skill: 'Both' }).every(u => u.skills === 'Both'), true); assert.equal(f({ difficulty: 'Advanced' }).every(u => u.difficulty === 'Advanced'), true);
  assert.equal(f({ topic: 'Health', skill: 'Speaking' }).every(u => u.topic === 'Health' && u.skills === 'Speaking'), true);
  assert.equal(C.filtersActive(C.defaultFilters()), false); assert.equal(C.filtersActive({ ...C.defaultFilters(), fav: true }), true);
});

test('gloss: short Bengali for the collapsed row, full text kept for the drawer', () => {
  assert.equal(C.gloss('জ্ঞান অর্জন করা। \'Acquire\' মানে ধীরে'), 'জ্ঞান অর্জন করা'); assert.equal(C.gloss(''), '');
  for (const u of ITEMS) assert.ok(C.gloss(u.bengali).length > 0, u.id);
});

test('pickSession: due first, then learning, then new, dataset order, topic scoped, max 5; stale sessions are ignored', () => {
  const p = { [ITEMS[10].id]: row('learning'), [ITEMS[20].id]: row('review'), [ITEMS[30].id]: row('mastered') };
  const ids = C.pickSession(ITEMS, p, { now: NOW }); assert.equal(ids.length, 5); assert.deepEqual(ids.slice(0, 3), [ITEMS[20].id, ITEMS[0].id, ITEMS[1].id], 'review first, then new'); assert.ok(!ids.includes(ITEMS[30].id)); assert.ok(!ids.includes(ITEMS[10].id), 'learning comes after new');
  assert.equal(new Set(ids).size, 5); const few = C.pickSession(ITEMS.slice(0, 3), {}, { now: NOW }); assert.equal(few.length, 3, 'fewer than 5 eligible: all, no duplicates');
  assert.ok(C.pickSession(ITEMS, {}, { topic: 'Health' }).every(id => ITEMS.find(u => u.id === id).topic === 'Health'));
  assert.equal(C.liveSession({ queueIds: [ITEMS[0].id, 'nope'], currentIndex: 0 }, ITEMS), null); assert.equal(C.liveSession({ queueIds: [ITEMS[0].id], currentIndex: 0 }, ITEMS).items.length, 1);
});

test('store additions: review status, activity, session, dueAt; old shape unchanged until used', () => {
  const st = mem(), s = mk(st);
  assert.equal(s.setProgress('a.1', { status: 'review_later' }).ok, true); assert.equal(s.setProgress('a.9', { status: 'review' }).ok, false, 'only the new status name is accepted'); assert.deepEqual(Object.keys(JSON.parse(st.getItem(S.KEY))), ['version', 'progress']);
  assert.equal(s.markStudied('a.1', TODAY).ok, true); assert.equal(s.markStudied('a.1', TODAY).unchanged, true); assert.equal(s.markStudied('a.2', TODAY).ok, true);
  assert.deepEqual(s.read().activity, { [TODAY]: ['a.1', 'a.2'] }); assert.equal(s.markStudied('bad id', TODAY).ok, false); assert.equal(s.markStudied('a.1', 'yesterday').ok, false);
  const r = s.startSession(['a.1', 'a.2', 'a.1', 'a.3', 'a.4', 'a.5', 'a.6'], 'Health'); assert.equal(r.ok, true); assert.deepEqual(r.session.queueIds, ['a.1', 'a.2', 'a.3', 'a.4', 'a.5']); assert.equal(s.read().session.topic, 'Health'); assert.equal(s.read().session.currentIndex, 0); assert.deepEqual(s.read().session.completedIds, []);
  assert.equal(s.setProgress('a.1', { bookmarked: true }).ok, true); assert.ok(s.read().session && s.read().activity[TODAY], 'a progress write keeps session and activity');
  assert.equal(s.clearSession().ok, true); assert.equal(s.read().session, null); assert.equal(s.startSession([], 'x').ok, false);
  const saved = JSON.parse(mem({ [S.KEY]: JSON.stringify({ version: 1, progress: { 'a.1': { status: 'review', dueAt: '2026-01-01T00:00:00.000Z', junk: 'data:audio/x' } }, activity: { '2026-01-01': ['a.1', {}], 'bad': ['a.1'] }, session: { ids: ['a.1'], index: 9, blob: 1 } }) }).getItem(S.KEY));
  assert.equal(mk(mem({ [S.KEY]: JSON.stringify({ version: 1, progress: {}, session: { ids: ['a.1', 'a.2'], index: 1, startedAt: '2026-12-19T00:00:00.000Z' } }) })).read().session.currentIndex, 1, 'a Step 3 session still reads');
  const r2 = mk(mem({ [S.KEY]: JSON.stringify(saved) })).read(); assert.equal(r2.progress['a.1'].nextReviewAt, '2026-01-01T00:00:00.000Z'); assert.equal(r2.progress['a.1'].status, 'review_later', 'legacy review/dueAt migrate in memory'); assert.ok(!('dueAt' in r2.progress['a.1'])); assert.ok(!('junk' in r2.progress['a.1'])); assert.deepEqual(r2.activity, { '2026-01-01': ['a.1'] }); assert.equal(r2.session.currentIndex, 0);
});

test('markup: dashboard tiles, streak tile always (0 days when none), Start vs Continue', () => {
  const ov = C.overview(ITEMS, { progress: {}, activity: {} }, NOW), d = U.dashHtml(ov, null);
  for (const t of ['learned', 'due', '-day streak', 'Start 5-Word Session', 'Practice Drills']) assert.ok(d.includes(t), t);
  assert.ok(d.includes('/ 200 learned')); assert.ok(d.includes('<b>0</b>-day streak')); assert.ok(!d.includes('Weak Words (')); assert.ok(!d.includes('Continue Session')); assert.ok(U.dashHtml({ ...ov, weak: 3 }, null).includes('Weak Words (3)'));
  const d2 = U.dashHtml({ ...ov, streak: 3 }, { queueIds: ['a', 'b', 'c', 'd', 'e'], currentIndex: 2, completedIds: ['a', 'b'] }); assert.ok(d2.includes('<b>3</b>-day streak')); assert.ok(d2.includes('Continue Session')); assert.ok(!d2.includes('Start 5-Word Session'));
});

test('markup: collapsed row has pair, Bengali, badges, mastery pill, TTS and star; drawer has every section; escaping; TTS hidden without support', () => {
  const u = { ...ITEMS[0], commonWord: '<b>x</b>' }, c = U.rowHtml(u, row('learning', { bookmarked: true }), false, true);
  assert.ok(c.includes('&lt;b&gt;x&lt;/b&gt;')); assert.ok(c.includes('lang="bn"')); assert.ok(c.includes('vbu-sk')); assert.ok(c.includes('vbu-pill learning')); assert.ok(c.includes('data-vbu="say"')); assert.ok(c.includes('aria-pressed="true"')); assert.ok(c.includes('aria-expanded="false"')); assert.ok(!c.includes('vbu-drawer'));
  const o = U.rowHtml(ITEMS[0], null, true, false); for (const t of ['Basic usage', 'Target band usage', 'Why it works', 'Register guidance', 'Natural collocations', 'Common pitfall', 'Related expressions', 'Review Later']) assert.ok(o.includes(t), t);
  assert.ok(o.includes('aria-expanded="true"')); assert.ok(!o.includes('data-vbu="say"'));
});

test('UI flow: favourite saves at once, status records study, search narrows, one drawer open, clear resets', async () => {
  const h = harness(); await h.ready; const id = ITEMS[0].id;
  assert.ok(h.nodes['#vbu-count'].innerHTML.includes('Showing 200 of 200'));
  h.click('fav', { id }); assert.equal(JSON.parse(h.st.getItem(S.KEY)).progress[id].bookmarked, true);
  h.click('row', { id }); assert.ok(h.nodes['#vbu-list'].innerHTML.includes('vbu-drawer')); h.click('row', { id: ITEMS[1].id }); assert.equal((h.nodes['#vbu-list'].innerHTML.match(/class="vbu-drawer"/g) || []).length, 1);
  h.click('status', { id: ITEMS[1].id, s: 'mastered' }); const saved = JSON.parse(h.st.getItem(S.KEY)); assert.equal(saved.progress[ITEMS[1].id].status, 'mastered'); assert.equal(saved.activity, undefined, 'a manual mark is not a review, so it adds no study day');
  h.field('q', ITEMS[0].commonWord); assert.ok(!h.nodes['#vbu-count'].innerHTML.includes('of 200') || !h.nodes['#vbu-count'].innerHTML.includes('Showing 200'));
  h.field('fav', true); assert.ok(h.nodes['#vbu-count'].innerHTML.includes('Showing 1 of 200'));
  h.click('clear'); assert.ok(h.nodes['#vbu-count'].innerHTML.includes('Showing 200 of 200')); assert.equal(h.nodes['#vbu-q'].value, '');
  h.click('topic-filter', { topic: 'Health' }); assert.ok(h.nodes['#vbu-count'].innerHTML.includes('Showing 20 of 200')); h.click('topic-filter', { topic: 'Health' }); assert.ok(h.nodes['#vbu-count'].innerHTML.includes('Showing 200 of 200'));
});

test('UI flow: blocked storage reports the error instead of throwing, and nothing is seeded on view', async () => {
  const bad = { getItem: () => null, setItem() { throw new Error('quota') } }, h = harness(bad); await h.ready;
  h.click('fav', { id: ITEMS[0].id }); assert.ok(h.nodes['#vbu-notices'].innerHTML.includes('Could not save'));
  const st = mem(), g = harness(st); await g.ready; assert.deepEqual(st.keys(), []);
});

test('UI flow (4A): start opens the card view, saves 5 unique ids, hides browse; Back to Browse keeps the session; Continue returns', async () => {
  const h = harness(); await h.ready;
  h.click('start'); const s1 = JSON.parse(h.st.getItem(S.KEY)).session; assert.equal(new Set(s1.queueIds).size, 5); assert.equal(s1.currentIndex, 0); assert.equal(s1.open, true);
  assert.equal(h.nodes['#vbu-play'].hidden, false); assert.equal(h.nodes['#vbu-browse'].hidden, true); assert.ok(h.nodes['#vbu-play'].innerHTML.includes('1</b> / 5')); assert.ok(h.nodes['#vbu-play'].innerHTML.includes('Show Upgrade')); assert.ok(h.nodes['#vbu-play'].innerHTML.includes('vbp-hl'));
  h.click('play-back'); assert.equal(h.nodes['#vbu-browse'].hidden, false); assert.equal(h.nodes['#vbu-play'].hidden, true); const s2 = JSON.parse(h.st.getItem(S.KEY)).session; assert.deepEqual(s2.queueIds, s1.queueIds); assert.equal(s2.open, undefined);
  assert.ok(h.nodes['#vbu-dash'].innerHTML.includes('Continue Session')); h.click('topic-practice', { topic: 'Health' }); assert.deepEqual(JSON.parse(h.st.getItem(S.KEY)).session.queueIds, s1.queueIds, 'unfinished session never overwritten');
  h.click('continue'); assert.equal(h.nodes['#vbu-play'].hidden, false);
  h.click('play-back'); h.click('discard'); assert.equal(JSON.parse(h.st.getItem(S.KEY)).session, undefined); h.click('topic-practice', { topic: 'Health' }); const t = JSON.parse(h.st.getItem(S.KEY)).session; assert.equal(t.topic, 'Health'); assert.ok(t.queueIds.every(id => ITEMS.find(u => u.id === id).topic === 'Health'));
});

test('4A: opening/revealing a card never changes status; typed text and reveal persist at once; refresh resumes the same card', async () => {
  const st = mem(), h = harness(st); await h.ready; h.click('start'); const id0 = JSON.parse(st.getItem(S.KEY)).session.queueIds[0];
  const typed = { target: { dataset: { vbuAns: '1' }, value: 'sound education' } }; h.fire('input', typed);
  h.click('play-reveal'); let sv = JSON.parse(st.getItem(S.KEY)); assert.equal(sv.session.answers[id0].text, 'sound education'); assert.equal(sv.session.answers[id0].revealed, true); assert.deepEqual(sv.progress, {}, 'no status written by opening or revealing'); assert.equal(sv.activity, undefined);
  for (const k of ['Basic usage', 'Target band usage', 'Why it works', 'Register guidance', 'Natural collocations', 'Common pitfall', 'Related expressions', 'Review Later', 'I Got It', 'sound education']) assert.ok(h.nodes['#vbu-play'].innerHTML.includes(k), k);
  h.click('play-next'); h.click('play-prev'); assert.ok(h.nodes['#vbu-play'].innerHTML.includes('Review Later'), 'revealed card stays revealed after Previous/Next');
  const h2 = harness(st); return h2.ready.then(() => { assert.equal(h2.nodes['#vbu-play'].hidden, false, 'open session resumes'); assert.ok(h2.nodes['#vbu-play'].innerHTML.includes('I Got It')); assert.ok(h2.nodes['#vbu-play'].innerHTML.includes('1</b> / 5')) });
});

test('4A: I Got It / Review Later set status once, advance, keep from-status, and finish with a summary', async () => {
  const st = mem(), h = harness(st); await h.ready; h.click('start'); const q = JSON.parse(st.getItem(S.KEY)).session.queueIds;
  h.click('play-reveal'); h.click('play-got'); let sv = JSON.parse(st.getItem(S.KEY)); assert.equal(sv.progress[q[0]].status, 'learning', 'New + Got It = Learning, not Mastered'); assert.equal(sv.session.currentIndex, 1); assert.deepEqual(sv.session.completedIds, [q[0]]); assert.deepEqual(sv.activity[D.dayKeyOf()], [q[0]]);
  h.click('play-prev'); h.click('play-later'); sv = JSON.parse(st.getItem(S.KEY)); assert.equal(sv.progress[q[0]].status, 'learning', 'a card counts once per session: re-rating is ignored'); assert.equal(sv.progress[q[0]].totalAttempts, 1); assert.equal(sv.session.answers[q[0]].from, 'new'); h.click('play-next');
  for (const i of [1, 2, 3]) { h.click('play-reveal'); h.click(i === 2 ? 'play-later' : 'play-got') }
  assert.ok(!h.nodes['#vbu-play'].innerHTML.includes('Session complete'));
  h.click('play-reveal'); h.click('play-got'); sv = JSON.parse(st.getItem(S.KEY)); assert.ok(sv.session.finishedAt); const html = h.nodes['#vbu-play'].innerHTML;
  assert.ok(html.includes('Session complete')); assert.ok(html.includes('5 / 5')); assert.ok(html.includes('Start Another 5-Word Session')); assert.ok(h.nodes['#vbu-dash'].innerHTML.includes('Start 5-Word Session'));
  h.click('play-again'); const n = JSON.parse(st.getItem(S.KEY)).session; assert.equal(n.completedIds.length, 0); assert.ok(!n.queueIds.some(id => q.includes(id)), 'rated words are scheduled for later, so new words come first'); assert.ok(h.nodes['#vbu-dash'].innerHTML.includes('Weak (1)')); assert.equal(h.nodes['#vbu-play'].hidden, false);
});

test('4A/5A: the 3rd consecutive Got It reaches Mastered (+7 days); Finish with unrated cards shows a paused summary and can go back', async () => {
  const id = ITEMS[0].id, prog = Object.fromEntries(ITEMS.filter(u => u.topic === ITEMS[0].topic).map(u => [u.id, row('mastered')])); prog[id] = row('learning', { streak: 2, successCount: 2, totalAttempts: 2, nextReviewAt: '2026-12-01T00:00:00.000Z' });
  const st = mem({ [S.KEY]: JSON.stringify({ version: 1, progress: prog }) }), h = harness(st); await h.ready;
  h.click('topic-practice', { topic: ITEMS[0].topic }); const s = JSON.parse(st.getItem(S.KEY)).session; assert.ok(s.queueIds.includes(id));
  h.click('play-finish'); assert.ok(h.nodes['#vbu-play'].innerHTML.includes('Session paused')); assert.ok(h.nodes['#vbu-play'].innerHTML.includes('Go to unrated cards'));
  h.click('play-unrated'); assert.ok(h.nodes['#vbu-play'].innerHTML.includes('Show Upgrade'));
  h.click('play-unrated'); const i0 = JSON.parse(st.getItem(S.KEY)).session.currentIndex, q0 = s.queueIds[i0];
  if (q0 === id) { h.click('play-reveal'); h.click('play-got'); const r = JSON.parse(st.getItem(S.KEY)).progress[id]; assert.equal(r.status, 'mastered'); assert.equal(r.streak, 3); assert.equal(r.successCount, 3); assert.equal(new Date(r.nextReviewAt).getDate(), 27) }
});

test('4A: keyboard Space/Enter reveal and arrows navigate, but never while typing or on a control; listener leaves with the tab', async () => {
  const st = mem(), h = harness(st); await h.ready; h.click('start');
  assert.equal(h.key(' ', { closest: () => ({}) }), false, 'ignored on a control or input'); assert.deepEqual(JSON.parse(st.getItem(S.KEY)).session.answers, {}, 'nothing revealed');
  assert.equal(h.key('Enter'), true); assert.ok(h.nodes['#vbu-play'].innerHTML.includes('I Got It')); assert.equal(h.key('ArrowRight'), true); assert.equal(JSON.parse(st.getItem(S.KEY)).session.currentIndex, 1); assert.equal(h.key('ArrowLeft'), true); assert.equal(JSON.parse(st.getItem(S.KEY)).session.currentIndex, 0);
  h.click('play-back'); assert.equal(h.key(' '), false, 'not in the card view'); h.click('continue'); h.el.isConnected = false; h.key(' '); assert.equal(h.keys.length, 0, 'listener removed once the tab is gone');
});

test('static: new files cached, CSS present, no forbidden cross-module access, Android-safe imports', () => {
  const sw = rd('sw.js'); for (const f of ['js/vocab-upgrades-core.js', 'js/vocab-upgrades-days.js']) assert.ok(sw.includes(`'${f}'`), f);
  const css = rd('css/styles.css'); for (const c of ['.vbu-tiles', '.vbu-topic', '.vbu-row', '.vbu-drawer', '.vbu-cmp', '.vbu-pit', '.vbu-chips', '.vbu-seg', '.vbu-star']) assert.ok(css.includes(c), c);
  assert.ok(!/#F8FAFC|#FFFFFF|#4F46E5/i.test(css.slice(css.indexOf('Band Upgrades · Step 3'))), 'tokens only');
  assert.ok(rd('js/vocab-upgrades.js').includes("from './speech.js'")); assert.ok(!/analytics|planner|IELTSNotebook|indexedDB/.test(rd('js/vocab-upgrades.js') + rd('js/vocab-upgrades-core.js')));
});
