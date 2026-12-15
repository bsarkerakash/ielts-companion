// One-off migration used in Stage 1: converts the original reading-bank.js (kept untouched in
// tests/legacy/) into the question-bank pack js/qbank/data/reading-01.js.
// Run from the project folder:  node tools/migrate-reading.mjs
import { PASSAGES } from '../tests/legacy/reading-bank.legacy.mjs';
import { writeFileSync } from 'node:fs';

const TYPE_BY_LABEL = {
  'True / False / Not Given': 'true-false-not-given',
  'Multiple Choice': 'multiple-choice',
  'Matching Headings': 'matching-headings',
  'Sentence Completion': 'sentence-completion',
  'Short-answer Questions': 'short-answer',
};
const pad = n => String(n).padStart(2, '0');
const P = PASSAGES[0], testId = P.test, unitId = `${testId}.${P.id}`;
const headings = P.q.find(q => q[0] === 'Matching Headings')[2];

const items = P.q.map(([label, prompt, options, answer, explanation, hint], k) => {
  const type = TYPE_BY_LABEL[label];
  if (!type) throw new Error('Unmapped label ' + label);
  const accepted = [].concat(answer);
  const q = { id: `${unitId}.q${pad(k + 1)}`, module: 'reading', testId, unitId, order: k + 1, type, prompt };
  if (type === 'multiple-choice') q.options = options;
  if (type === 'matching-headings') q.optionsRef = 'headings'; // shared list lives on the unit
  q.answer = accepted[0];
  if (accepted.length > 1) q.alternatives = accepted.slice(1);
  q.explanation = explanation; q.hint = hint; q.marks = 1;
  q.meta = { legacyIndex: k };
  return q;
});

const pack = {
  schema: 1, packId: testId, module: 'reading', version: 1,
  description: 'Migrated from the original js/reading-bank.js (Stage 1). Original IELTS-style content, not official material.',
  tests: [{ id: testId, module: 'reading', title: 'Academic Reading Test 1' }],
  units: [{
    id: unitId, module: 'reading', testId, kind: 'passage', number: P.part, title: P.title, topic: P.topic, difficulty: P.difficulty,
    timeLimitMinutes: 20, legacyId: P.id, content: { paragraphs: P.text }, sharedOptions: { headings },
  }],
  items,
};
writeFileSync(new URL('../js/qbank/data/reading-01.js', import.meta.url),
  '// Reading test 1, passage 1. Edit here to change content; run the tests afterwards (node tests/run.mjs).\nexport default ' + JSON.stringify(pack, null, 2) + ';\n');
console.log(`Wrote ${items.length} items for ${unitId}`);
