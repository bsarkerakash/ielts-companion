// Speaking question-pack builder (Step 1B-1). Pure data helpers, no DOM, no storage.
// Expands compact set data (see data/speaking-cp1.js) into a normal question-bank pack, so the schema and validator are unchanged.
// IDs are stable and lowercase: test `spk-<book>-s<n>`, unit `<test>.part<1-3>`, item `<test>.p<1-3>.q<nn>`. Never renumber a published id:
// saved sessions in 'ielts_speaking_v1' point at the test id.
export const OFFLINE_NOTE = 'Original practice material written for IELTS Companion. It is not taken from Cambridge IELTS books or any official IELTS test, and it is not affiliated with or endorsed by Cambridge University Press & Assessment, the British Council or IDP.';
export const SOURCE_LABEL = 'Original practice (not official)';
const PART_TYPE = { 1: 'part1-question', 2: 'part2-cue-card', 3: 'part3-discussion' };
const PART_TITLE = { 1: 'Part 1: Introduction and Interview', 2: 'Part 2: Individual Long Turn', 3: 'Part 3: Two-way Discussion' };
const DIFF = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };
const pad = n => String(n).padStart(2, '0');

// x = {h:[english hint, Bengali hint], hard:[[word, Bengali]], v:[[word or phrase, Bengali]], c:[collocations], i:[idea prompts], o:[outline moves]}
const support = x => ({
  hint: { en: x.h[0], bn: x.h[1] },
  hard: (x.hard || []).map(([w, bn]) => ({ w, bn })),
  vocab: (x.v || []).map(([w, bn]) => ({ w, bn })),
  coll: x.c || [], ideas: x.i || [], outline: x.o || [], level: 'Band 7\u20138+',
});

// set = {n, theme, p1:{topic, q:[x...]}, p2:{topic, cue:{topic, points[]}, ...x}, p3:{topic, q:[x...]}}; each q has {q:'question text', ...x}
export function makePack({ packId, bookId, book, description, sets }) {
  const tests = [], units = [], items = [];
  for (const s of sets) {
    const T = `spk-${bookId}-s${s.n}`;
    const parts = [[1, s.p1], [2, s.p2], [3, s.p3]];
    tests.push({ id: T, module: 'speaking', title: `${book} \u00B7 Speaking Set ${s.n}: ${s.theme}`,
      meta: { bookId, book, testNo: s.n, theme: s.theme, topics: [...new Set(parts.map(([, p]) => p.topic))], official: false, source: SOURCE_LABEL, attribution: OFFLINE_NOTE } });
    const p2Item = `${T}.p2.q01`;
    for (const [num, p] of parts) {
      const U = `${T}.part${num}`;
      units.push({ id: U, module: 'speaking', testId: T, kind: 'part', number: num, title: PART_TITLE[num], topic: p.topic, difficulty: DIFF[num],
        meta: { part: num, theme: s.theme } });
      if (num === 2) {
        items.push({ id: p2Item, module: 'speaking', testId: T, unitId: U, order: 1, type: PART_TYPE[2], prompt: p.cue.topic,
          instructions: 'You have one minute to prepare. Then speak for one to two minutes. Use the points as a guide, not a script.',
          cueCard: { topic: p.cue.topic, points: p.cue.points }, prepSeconds: 60, speakSeconds: 120, meta: { support: support(p) } });
      } else {
        p.q.forEach((x, i) => items.push({ id: `${T}.p${num}.q${pad(i + 1)}`, module: 'speaking', testId: T, unitId: U, order: i + 1, type: PART_TYPE[num],
          prompt: x.q, ...(num === 3 ? { relatedTo: p2Item } : {}), meta: { support: support(x) } }));
      }
    }
  }
  return { schema: 1, packId, module: 'speaking', version: 1, description, tests, units, items };
}
