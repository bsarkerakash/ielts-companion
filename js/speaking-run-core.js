// Speaking Tests, Step 1B-2: pure logic of the Exam and Practice runners. No DOM, no storage, no clock of its own (every function takes `now` in ms).
// Timers are timestamps, never tick counts: a Part 2 phase stores the moment it ends (`endsAt`), so a hidden tab, a throttled interval or a reload cannot make it drift.
// Nothing here records audio. Only text, numbers and ids reach `ielts_speaking_v1`, through speaking-core.js.
export const PREP_MS = 60000, SPEAK_MS = 120000;
export const PART_NAME = { 1: 'Introduction and Interview', 2: 'Individual Long Turn', 3: 'Two-way Discussion' };
export const SCOPES = [['full', 'Full test (Parts 1\u20133)'], ['1', 'Part 1 only'], ['2', 'Part 2 only'], ['3', 'Part 3 only']];
export const scopeLabel = s => (SCOPES.find(x => x[0] === s) || SCOPES[0])[1];

const lc = t => String(t || '').trim().toLowerCase();

/* ---------- content -> ordered steps ---------- */
// content = {units:[{number, topic, items:[{id, prompt, cueCard?, prepSeconds?, speakSeconds?}]}]} (the shape speaking.js bankContent returns).
export function partsOf(content) { return ((content && content.units) || []).filter(u => u && Array.isArray(u.items) && u.items.length).sort((a, b) => a.number - b.number) }
export function itemsOf(content) { return partsOf(content).flatMap(u => u.items.map((it, i) => ({ ...it, part: u.number, n: i + 1, of: u.items.length, topic: u.topic || '' }))) }

// Step kinds: intro, q, p2intro, prep, speak, bridge, closing, review, summary. `ms` marks a timed step.
export function buildSteps(content, scope = 'full') {
  const ps = partsOf(content), want = scope === 'full' ? [1, 2, 3] : [Number(scope)], steps = [];
  const use = ps.filter(u => want.includes(u.number)), full = scope === 'full';
  use.forEach((u, idx) => {
    const topic = u.topic || '';
    if (u.number === 2) {
      const it = u.items[0];
      if (full && idx > 0) steps.push({ k: 'bridge', from: 1, to: 2, topic });
      steps.push({ k: 'p2intro', part: 2, id: it.id, topic });
      steps.push({ k: 'prep', part: 2, id: it.id, ms: (it.prepSeconds || 60) * 1000 });
      steps.push({ k: 'speak', part: 2, id: it.id, ms: (it.speakSeconds || 120) * 1000 });
    } else {
      if (u.number === 3 && full && idx > 0) steps.push({ k: 'bridge', from: 2, to: 3, topic: (use.find(x => x.number === 2) || {}).topic || topic, next: topic });
      else steps.push({ k: 'intro', part: u.number, topic, full });
      u.items.forEach((it, i) => steps.push({ k: 'q', part: u.number, id: it.id, n: i + 1, of: u.items.length, topic }));
    }
  });
  if (steps.length) steps.push({ k: 'closing' }, { k: 'review' }, { k: 'summary' });
  return steps;
}
export const isTimed = s => !!s && (s.k === 'prep' || s.k === 'speak');
export const questionSteps = steps => steps.map((s, i) => ({ s, i })).filter(x => x.s.k === 'q' || x.s.k === 'speak');
export const stepOfItem = (steps, id) => steps.findIndex(s => (s.k === 'q' || s.k === 'p2intro') && s.id === id);

// Previous / next question inside the same part (Exam navigation). Part 2 is never re-entered once started; the review screen opens it read-only.
export function prevQuestion(steps, i) {
  const s = steps[i]; if (!s || s.k !== 'q') return -1;
  for (let j = i - 1; j >= 0; j--) { if (steps[j].k === 'q' && steps[j].part === s.part) return j; if (steps[j].k !== 'q') return -1 }
  return -1;
}
export const nextStep = (steps, i) => Math.min(steps.length - 1, i + 1);

/* ---------- examiner script (original wording in the style of the real test) ---------- */
export function examinerLines(step, ctx = {}) {
  const t = lc(step.topic), name = ctx.name || '';
  switch (step.k) {
    case 'intro':
      if (step.part === 1) return [step.full ? 'Good morning. This is the Speaking test. My name is the examiner.' : 'This is Part 1 of the Speaking test.',
        step.full ? 'Could you tell me your full name, please? And what shall I call you?' : '', `Now, in this first part I\u2019d like to ask you some questions about yourself.${t ? ` Let\u2019s talk about ${t}.` : ''}`].filter(Boolean);
      if (step.part === 3) return ['This is Part 3 of the Speaking test.', `I\u2019d like to discuss with you one or two more general questions${t ? ` about ${t}` : ''}.`];
      return [];
    case 'p2intro': return ['Now, I\u2019m going to give you a topic, and I\u2019d like you to talk about it for one to two minutes.',
      'Before you talk, you\u2019ll have one minute to think about what you\u2019re going to say. You can make some notes if you wish.', 'Here is your topic. Do you understand?'];
    case 'bridge': return step.to === 2 ? ['Thank you. Now we\u2019ll move on to Part 2.'] : [`Thank you. We\u2019ve been talking about ${t || 'that topic'}, and now I\u2019d like to discuss with you one or two more general questions related to this.${step.next ? ` Let\u2019s consider ${lc(step.next)}.` : ''}`];
    case 'closing': return ['Thank you. That is the end of the Speaking test.'];
    default: return [];
  }
}
export const P2_START_LINE = 'Remember, you have one to two minutes for this, so don\u2019t worry if I stop you. I\u2019ll tell you when the time is up. Can you start speaking now, please?';
export const P2_END_LINE = 'Thank you.';

/* ---------- Exam: timestamp timers ---------- */
export const emptyRun = (scope = 'full') => ({ v: 1, scope, step: 0, cur: '', ph: '', endsAt: 0, accMs: 0, since: 0, voice: false, leftAt: 0, seen: [], skipped: [], flags: [], secs: {}, px: {}, attempts: {} });

// Enter a step. Timed steps get an end timestamp; `base` lets a chained phase start where the previous one ended.
export function enterStep(run, steps, i, now, base = now) {
  const idx = Math.max(0, Math.min(steps.length - 1, i)), s = steps[idx], r = { ...run, step: idx, endsAt: isTimed(s) ? base + s.ms : 0 };
  if (s && s.id) r.cur = s.id;
  return r;
}
export const remainingMs = (run, now) => run.endsAt ? Math.max(0, run.endsAt - now) : 0;
// Called on every tick and whenever the tab becomes visible again. If the end time has passed it moves on, chaining prep -> speak -> next step from the real end times.
export function advanceTimed(run, steps, now) {
  let r = { ...run }, moved = false;
  for (let g = 0; g < 4; g++) {
    const s = steps[r.step];
    if (!isTimed(s) || !r.endsAt || now < r.endsAt) break;
    const base = r.endsAt, nx = steps[r.step + 1];
    r = enterStep(r, steps, r.step + 1, now, base); moved = true;
    if (!isTimed(nx)) { r.endsAt = 0; break }
  }
  return { run: r, moved };
}
// Reopening after the page was left or reloaded. A Part 2 phase that is still running carries on from its timestamp; one that ran out while the person was away
// restarts from the beginning of preparation (nobody can speak to a timer they could not see). -> {run, notice}
export function resumeRun(run, steps, now) {
  const s = steps[run.step];
  if (!isTimed(s) || !run.endsAt || now < run.endsAt) return { run: { ...run, leftAt: 0 }, notice: '' };
  const pi = steps.findIndex(x => x.k === 'prep' && x.id === s.id);
  return { run: { ...enterStep(run, steps, pi < 0 ? run.step : pi, now), leftAt: 0 },
    notice: 'Your Part 2 timer ran out while you were away, so Part 2 restarts with one minute of preparation.' };
}
export const clock = msv => { const t = Math.max(0, Math.ceil((Number(msv) || 0) / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` };
export const secsOf = (a, b) => Math.max(0, Math.round((b - a) / 1000));

// Bookkeeping for Exam navigation.
const addId = (list, id) => list.includes(id) ? list : [...list, id];
const dropId = (list, id) => list.filter(x => x !== id);
export const markSeen = (run, id) => ({ ...run, seen: addId(run.seen, id), skipped: dropId(run.skipped, id) });
export const markSkipped = (run, id) => ({ ...run, skipped: addId(run.skipped, id), seen: dropId(run.seen, id) });
export const toggleFlag = (run, id) => ({ ...run, flags: run.flags.includes(id) ? dropId(run.flags, id) : addId(run.flags, id) });
export const addSecs = (run, id, sec) => sec > 0 ? { ...run, secs: { ...run.secs, [id]: Math.min(86400, (run.secs[id] || 0) + sec) } } : run;

// Review and completion summary. answers = session.answers (typed notes); items = itemsOf(content).
export function examSummary(items, run, answers = [], session = {}) {
  const note = id => (answers.find(a => a.itemId === id) || {}).notes || '';
  const rows = items.map(it => {
    const status = run.skipped.includes(it.id) ? 'Skipped' : run.seen.includes(it.id) ? 'Answered' : 'Not reached';
    return { id: it.id, part: it.part, n: it.n, of: it.of, prompt: it.cueCard ? it.cueCard.topic : it.prompt, status, secs: run.secs[it.id] || 0, flagged: run.flags.includes(it.id), notes: note(it.id) };
  });
  const count = s => rows.filter(r => r.status === s).length, p2 = rows.find(r => r.part === 2);
  const end = Date.parse(session.completedAt || '') || 0, start = Date.parse(session.startedAt || '') || 0;
  return { rows, answered: count('Answered'), skipped: count('Skipped'), notReached: count('Not reached'), flagged: rows.filter(r => r.flagged).length, withNotes: rows.filter(r => r.notes).length,
    totalSecs: rows.reduce((n, r) => n + r.secs, 0), part2Secs: p2 ? p2.secs : null, elapsedSecs: end && start ? secsOf(start, end) : null, total: rows.length };
}
export const mmss = sec => { const t = Math.max(0, Math.round(Number(sec) || 0)); return t >= 60 ? `${Math.floor(t / 60)} min ${t % 60} s` : `${t} s` };

/* ---------- Practice: pausable timer, attempts, retry, comparison ---------- */
// Timer state lives in the run: {accMs, since}. since>0 = running, accMs>0 with since=0 = paused or ended, both 0 = idle.
export const limitFor = (part, ph) => part === 2 ? (ph === 'think' ? PREP_MS : SPEAK_MS) : 0;
export const timerMs = (run, now) => run.accMs + (run.since ? Math.max(0, now - run.since) : 0);
export const timerState = (run, part, now) => {
  const lim = limitFor(part, run.ph), el = timerMs(run, now);
  if (run.since) return lim && el >= lim ? 'ended' : 'running';
  if (lim && run.accMs >= lim) return 'ended';
  return run.accMs > 0 ? 'paused' : 'idle';
};
export const timerStart = (run, now) => run.since ? run : { ...run, since: now };
export const timerPause = (run, now) => run.since ? { ...run, accMs: timerMs(run, now), since: 0 } : run;
export const timerReset = run => ({ ...run, accMs: 0, since: 0 });
// Stops a countdown that has reached its limit (so it never runs past it). -> {run, ended}
export function timerSettle(run, part, now) {
  const lim = limitFor(part, run.ph);
  if (run.since && lim && timerMs(run, now) >= lim) return { run: { ...run, accMs: lim, since: 0 }, ended: true };
  return { run, ended: false };
}
export const startPhase = part => part === 2 ? 'think' : 'talk';
export const px = (run, id) => run.px[id] || { a: 1, f: false, s: 0 };
// Part 2 preparation is over: move to the speaking timer (idle, ready to start).
export const toTalk = run => ({ ...run, ph: 'talk', accMs: 0, since: 0 });
// Moving to another question: the timer belongs to the question on screen.
export const gotoItem = (run, id, part) => ({ ...run, cur: id, ph: startPhase(part), accMs: 0, since: 0 });
// Finish the attempt on screen: stop the timer, remember how long the answer was, unlock the Band 8+ outline.
export function finishAttempt(run, id, part, now) {
  const talkMs = run.ph === 'talk' || part !== 2 ? timerMs(run, now) : 0, cur = px(run, id);
  return { ...run, accMs: 0, since: 0, px: { ...run.px, [id]: { a: cur.a, f: true, s: Math.min(7200, Math.round(talkMs / 1000)) } } };
}
// Retry: the finished attempt's text and length go into history (last 4 kept), the question is clean again and the outline is hidden again.
export function retryAttempt(run, id, part, text) {
  const cur = px(run, id), hist = (run.attempts[id] || []).concat([{ t: String(text || '').slice(0, 2000), s: cur.s }]).filter(a => a.t || a.s).slice(-4);
  return { ...run, ph: startPhase(part), accMs: 0, since: 0, px: { ...run.px, [id]: { a: Math.min(99, cur.a + 1), f: false, s: 0 } }, attempts: { ...run.attempts, [id]: hist } };
}
export const wordCount = text => (String(text || '').match(/[A-Za-z\u00C0-\u024F'\u2019-]+/g) || []).length;
const fold = s => ` ${String(s || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[\u2019]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()} `;
// Useful phrases (vocabulary + collocations of the question) that the typed answer really contains.
export function usedPhrases(text, support) {
  const hay = fold(text), list = [...((support && support.vocab) || []).map(x => x.w), ...((support && support.coll) || [])];
  return [...new Set(list)].filter(p => { const f = fold(p).trim(); return f.length > 2 && !/\.\.\./.test(p) && hay.includes(` ${f} `) });
}
// Rows for the comparison table: earlier attempts first, then the one on screen. Only what can be measured is reported.
export function compareAttempts(history, current, support) {
  const rows = (history || []).map((a, i) => ({ label: `Attempt ${i + 1}`, text: a.t, secs: a.s })).concat([{ label: `Attempt ${(history || []).length + 1}`, text: current.text, secs: current.secs }]);
  return rows.map(r => { const words = wordCount(r.text), used = usedPhrases(r.text, support);
    return { label: r.label, text: r.text, words, secs: r.secs || 0, wpm: r.secs >= 10 && words ? Math.round(words / r.secs * 60) : null, used }; });
}
export const deltaText = (a, b, unit) => { const d = b - a; return d === 0 ? 'no change' : `${d > 0 ? '+' : '\u2212'}${Math.abs(d)} ${unit}` };

// The "time is up" and halfway cues announced politely to screen readers; each fires once per phase.
export const cueFor = (remaining, total) => remaining <= 0 ? 'Time is up.' : remaining <= 10000 && total > 20000 ? '10 seconds left.' : remaining <= 30000 && total > 60000 ? '30 seconds left.' : '';

/* ---------- Step 2A-1a: self-assessment guide, post-session review model, indicative summary ---------- */
// Everything here is arithmetic and wording over what the person typed or rated and what the app's own timers measured. Nothing listens to the voice:
// there is no automated band, no filler-word, pronunciation or fluency scoring, and a recording's length is never read (recordings are not kept).
export const CRIT_KEYS = ['fluency', 'lexical', 'grammar', 'pronunciation'];
export const CRIT_NAME = { fluency: 'Fluency & Coherence', lexical: 'Lexical Resource', grammar: 'Grammatical Range & Accuracy', pronunciation: 'Pronunciation' };
// Reflection prompts in the app's own words (not the official band descriptors).
export const CRIT_GUIDE = {
  fluency: 'Did I keep going without long pauses, and link my ideas so they were easy to follow?',
  lexical: 'Did I use a range of words that fitted the topic, and explain myself when I could not find a word?',
  grammar: 'Did I mix simple and more complex sentences, and did mistakes get in the way of meaning?',
  pronunciation: 'Was I easy to understand, with clear stress, rhythm and individual sounds?',
};
export const INDICATIVE_NOTE = 'Indicative only. This is not an official IELTS result and nothing here is scored automatically: the ratings and notes are yours, and the app only measures how long its timers ran.';
export const roundHalf = n => Math.round(n * 2) / 2;
const listJoin = a => a.length < 3 ? a.join(' and ') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;

// What happened in the session, per question and per part. mode 'exam' uses the Exam run (seen/skipped/secs); 'practice' uses attempts (px, attempts).
// Time = seconds the timers measured (Exam: time on the question, Part 2 speaking phase; Practice: the speaking time of the latest attempt).
export function reviewModel(items, run, ses, mode) {
  const r = run || emptyRun(''), answers = (ses && ses.answers) || [], note = id => (answers.find(a => a.itemId === id) || {}).notes || '', exam = mode === 'exam';
  const label = it => `Part ${it.part} \u00B7 ${it.part === 2 ? 'Cue card' : `Q${it.n}`}`;
  const rows = (items || []).map(it => {
    const base = { id: it.id, part: it.part, n: it.n, of: it.of, label: label(it), prompt: it.cueCard ? it.cueCard.topic : it.prompt, notes: note(it.id), flagged: (r.flags || []).includes(it.id) };
    if (exam) return { ...base, status: r.skipped.includes(it.id) ? 'Skipped' : r.seen.includes(it.id) ? 'Answered' : 'Not reached', done: r.seen.includes(it.id), secs: r.secs[it.id] || 0, attempts: 0 };
    const st = px(r, it.id), hist = r.attempts[it.id] || [], finished = (st.f ? st.a : st.a - 1), tried = st.f || finished > 0 || hist.length > 0;
    return { ...base, status: tried ? 'Attempted' : 'Not attempted', done: tried, secs: st.f ? st.s : (hist.length ? hist[hist.length - 1].s : 0), attempts: Math.max(finished, hist.length, st.f ? 1 : 0) };
  });
  const parts = [1, 2, 3].filter(n => rows.some(x => x.part === n)).map(n => {
    const rs = rows.filter(x => x.part === n), done = rs.filter(x => x.done).length;
    return { part: n, name: PART_NAME[n], total: rs.length, done, complete: done === rs.length, secs: rs.reduce((t, x) => t + x.secs, 0), withNotes: rs.filter(x => x.notes).length };
  });
  const p2 = rows.find(x => x.part === 2);
  return { mode: exam ? 'exam' : 'practice', rows, parts, total: rows.length, done: rows.filter(x => x.done).length, withNotes: rows.filter(x => x.notes).length, flagged: rows.filter(x => x.flagged).length,
    secs: rows.reduce((t, x) => t + x.secs, 0), part2Secs: p2 ? p2.secs : null };
}

// Ratings the person saved -> plain facts. avg exists only when all four are rated and is the plain average of the person's own ratings.
export function ratingsView(sa) {
  const s = sa && typeof sa === 'object' ? sa : {}, notes = s.notes && typeof s.notes === 'object' ? s.notes : {};
  const rows = CRIT_KEYS.map(k => ({ key: k, name: CRIT_NAME[k], band: typeof s[k] === 'number' ? s[k] : null, note: notes[k] || '' }));
  const rated = rows.filter(x => x.band !== null), hi = rated.length ? Math.max(...rated.map(x => x.band)) : null, lo = rated.length ? Math.min(...rated.map(x => x.band)) : null;
  return { rows, rated: rated.length, avg: rated.length === 4 ? roundHalf(rated.reduce((t, x) => t + x.band, 0) / 4) : null,
    high: hi === null ? null : { band: hi, names: rated.filter(x => x.band === hi).map(x => x.name) }, low: lo === null || lo === hi ? null : { band: lo, names: rated.filter(x => x.band === lo).map(x => x.name) },
    comment: s.comment || '', notesCount: rows.filter(x => x.note).length, assessedAt: s.assessedAt || '', any: rated.length > 0 || !!s.comment || rows.some(x => x.note) };
}
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
// Short sentences for the indicative summary. Only ratings, notes and timer durations feed it.
export function indicativeLines(view, model, readOnly = false) {
  const L = [];
  if (!view.rated) L.push(readOnly ? 'No ratings were saved for this attempt.' : 'No ratings are saved yet. Rate the four criteria above and press Save to see your summary.');
  else {
    L.push(view.avg !== null ? `Average of your four ratings: ${view.avg.toFixed(1)} (your own estimate, rounded to the nearest half band).` : `You have rated ${view.rated} of 4 criteria. Rate all four to see the average of your ratings.`);
    if (view.rated > 1 && view.low) L.push(`Highest: ${listJoin(view.high.names)} (${view.high.band.toFixed(1)}). Lowest: ${listJoin(view.low.names)} (${view.low.band.toFixed(1)}). Your next practice could start with ${listJoin(view.low.names)}.`);
    else if (view.rated > 1) L.push('You rated the criteria the same, so your notes on specific moments in your answers will show where to focus.');
  }
  if (model && model.total) {
    const exam = model.mode === 'exam';
    L.push(exam ? `Timers measured ${mmss(model.secs)} of answering across ${model.done} of ${model.total} questions.` : `Your latest attempts add up to ${mmss(model.secs)} of speaking time across ${model.done} of ${model.total} questions.`);
    if (model.part2Secs !== null) L.push(model.part2Secs > 0 ? `Part 2 speaking time: ${mmss(model.part2Secs)}${model.part2Secs < 60 ? ' (the task asks for one to two minutes)' : ''}.` : 'Part 2 speaking time was not measured.');
    if (model.withNotes) L.push(`${plural(model.withNotes, 'question')} with your own notes.`);
  }
  if (view.notesCount) L.push(`${plural(view.notesCount, 'criterion note')} written.`);
  return L;
}
