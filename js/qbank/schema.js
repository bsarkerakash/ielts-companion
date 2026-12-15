// Question-bank schema: the registry of modules and question types, plus the validator.
// Pure data and pure functions. No DOM and no IndexedDB, so it can be tested in Node.
//
// Record kinds (one bank serves all four modules):
//   test  - a named set of units: {id, module, title}
//   unit  - a passage (Reading), section (Listening), task (Writing) or part (Speaking)
//   item  - one question or prompt, belonging to a unit
//
// "answerKind" decides which answer interface the UI uses and how marking works:
//   choice        one option (radio)            answer: string
//   choice-multi  several options (checkboxes)  answer: string[]
//   text          typed answer                  answer: string, alternatives: string[]
//   none          not auto-marked (Writing and Speaking prompts)

export const SCHEMA_VERSION = 1;
export const MODULES = ['listening', 'reading', 'writing', 'speaking'];
export const UNIT_KINDS = { listening: 'section', reading: 'passage', writing: 'task', speaking: 'part' };
export const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

const TFNG = ['True', 'False', 'Not Given'];
const YNNG = ['Yes', 'No', 'Not Given'];

// label: shown in the UI. The five labels used by the original Reading module are kept
// exactly, because saved attempts and the mistakes store are keyed by them.
const t = (module, id, label, answerKind, extra = {}) => ({ id, module, label, answerKind, ...extra });

export const TYPES = Object.fromEntries([
  // ---- Reading: the 13 Academic question types ----
  t('reading', 'multiple-choice', 'Multiple Choice', 'choice'),
  t('reading', 'multiple-choice-multi', 'Multiple Choice (more than one answer)', 'choice-multi'),
  t('reading', 'true-false-not-given', 'True / False / Not Given', 'choice', { fixedOptions: TFNG }),
  t('reading', 'yes-no-not-given', 'Yes / No / Not Given', 'choice', { fixedOptions: YNNG }),
  t('reading', 'matching-information', 'Matching Information', 'choice'),
  t('reading', 'matching-headings', 'Matching Headings', 'choice'),
  t('reading', 'matching-features', 'Matching Features', 'choice'),
  t('reading', 'matching-sentence-endings', 'Matching Sentence Endings', 'choice'),
  t('reading', 'sentence-completion', 'Sentence Completion', 'text'),
  t('reading', 'summary-completion', 'Summary Completion', 'text'),
  // note, table and flow-chart completion share one type; item.meta.format says which.
  t('reading', 'note-table-flowchart-completion', 'Note, Table or Flow-chart Completion', 'text'),
  t('reading', 'diagram-label-completion', 'Diagram Label Completion', 'text'),
  t('reading', 'short-answer', 'Short-answer Questions', 'text'),

  // ---- Listening ----
  t('listening', 'multiple-choice', 'Multiple Choice', 'choice'),
  t('listening', 'multiple-choice-multi', 'Multiple Choice (more than one answer)', 'choice-multi'),
  t('listening', 'matching', 'Matching', 'choice'),
  t('listening', 'map-plan-labelling', 'Plan, Map or Diagram Labelling', 'choice'),
  t('listening', 'form-completion', 'Form Completion', 'text'),
  t('listening', 'note-completion', 'Note Completion', 'text'),
  t('listening', 'table-completion', 'Table Completion', 'text'),
  t('listening', 'flow-chart-completion', 'Flow-chart Completion', 'text'),
  t('listening', 'summary-completion', 'Summary Completion', 'text'),
  t('listening', 'sentence-completion', 'Sentence Completion', 'text'),
  t('listening', 'short-answer', 'Short-answer Questions', 'text'),

  // ---- Writing (not auto-marked; evaluation criteria and guidance instead of an answer) ----
  t('writing', 'task1-line-graph', 'Task 1: Line Graph', 'none', { rubric: 'task1' }),
  t('writing', 'task1-bar-chart', 'Task 1: Bar Chart', 'none', { rubric: 'task1' }),
  t('writing', 'task1-pie-chart', 'Task 1: Pie Chart', 'none', { rubric: 'task1' }),
  t('writing', 'task1-table', 'Task 1: Table', 'none', { rubric: 'task1' }),
  t('writing', 'task1-mixed', 'Task 1: Mixed Charts', 'none', { rubric: 'task1' }),
  t('writing', 'task1-map', 'Task 1: Map', 'none', { rubric: 'task1' }),
  t('writing', 'task1-process', 'Task 1: Process', 'none', { rubric: 'task1' }),
  t('writing', 'task2-opinion', 'Task 2: Opinion', 'none', { rubric: 'task2' }),
  t('writing', 'task2-discussion', 'Task 2: Discussion', 'none', { rubric: 'task2' }),
  t('writing', 'task2-advantages-disadvantages', 'Task 2: Advantages and Disadvantages', 'none', { rubric: 'task2' }),
  t('writing', 'task2-problem-solution', 'Task 2: Problem and Solution', 'none', { rubric: 'task2' }),
  t('writing', 'task2-two-part', 'Task 2: Two-part Question', 'none', { rubric: 'task2' }),

  // ---- Speaking ----
  t('speaking', 'part1-question', 'Part 1: Interview Question', 'none'),
  t('speaking', 'part2-cue-card', 'Part 2: Cue Card', 'none'),
  t('speaking', 'part3-discussion', 'Part 3: Discussion Question', 'none'),
].map(x => [`${x.module}/${x.id}`, x]));

// Public criteria names (descriptors are not reproduced here). Writing items point at these.
export const CRITERIA = {
  task1: ['Task Achievement', 'Coherence and Cohesion', 'Lexical Resource', 'Grammatical Range and Accuracy'],
  task2: ['Task Response', 'Coherence and Cohesion', 'Lexical Resource', 'Grammatical Range and Accuracy'],
  speaking: ['Fluency and Coherence', 'Lexical Resource', 'Grammatical Range and Accuracy', 'Pronunciation'],
};

export const typeOf = (module, id) => TYPES[`${module}/${id}`] || null;
export const typesFor = module => Object.values(TYPES).filter(x => x.module === module);

// ---------- allowed fields ----------
const BASE = ['id', 'module', 'testId', 'unitId', 'order', 'type', 'difficulty', 'topic', 'instructions', 'prompt', 'marks', 'meta', 'explanation', 'media'];
const BY_KIND = {
  choice: ['options', 'optionsRef', 'answer', 'alternatives', 'hint'],
  'choice-multi': ['options', 'optionsRef', 'answer', 'selectCount', 'hint'],
  text: ['answer', 'alternatives', 'hint', 'wordLimit'],
  none: [],
};
const NONE_EXTRA = {
  writing: ['criteria', 'guidance'],
  speaking: [],
};
const SPEAKING_EXTRA = { 'part2-cue-card': ['cueCard', 'prepSeconds', 'speakSeconds'], 'part3-discussion': ['relatedTo'] };

export function allowedItemFields(type) {
  const kind = BY_KIND[type.answerKind];
  return new Set([...BASE, ...kind, ...(type.answerKind === 'none' ? NONE_EXTRA[type.module] || [] : []), ...(type.module === 'speaking' ? SPEAKING_EXTRA[type.id] || [] : [])]);
}
const UNIT_FIELDS = new Set(['id', 'module', 'testId', 'kind', 'number', 'title', 'topic', 'difficulty', 'instructions', 'content', 'media', 'sharedOptions', 'timeLimitMinutes', 'legacyId', 'meta']);
const TEST_FIELDS = new Set(['id', 'module', 'title', 'meta']);
const PACK_FIELDS = new Set(['schema', 'packId', 'module', 'version', 'description', 'tests', 'units', 'items']);

const isStr = v => typeof v === 'string' && v.trim() !== '';
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const ID_RE = /^[a-z0-9][a-z0-9._-]*$/;

// Validate a pack against the schema. Returns a list of problem strings; empty means valid.
// knownUnits/knownTests let a pack reference records that were registered earlier.
export function validatePack(pack, { knownUnits = new Map(), knownTests = new Map(), knownItemIds = new Set() } = {}) {
  const errs = [], err = (where, msg) => errs.push(`${where}: ${msg}`);
  if (!isObj(pack)) return ['pack: must be an object'];
  for (const k of Object.keys(pack)) if (!PACK_FIELDS.has(k)) err('pack', `unknown field "${k}"`);
  if (pack.schema !== SCHEMA_VERSION) err('pack', `schema must be ${SCHEMA_VERSION}`);
  if (!isStr(pack.packId)) err('pack', 'packId is required');
  if (!MODULES.includes(pack.module)) err('pack', `module must be one of ${MODULES.join(', ')}`);
  for (const k of ['tests', 'units', 'items']) if (!Array.isArray(pack[k])) err('pack', `${k} must be an array`);
  if (errs.length) return errs;

  const tests = new Map(knownTests), units = new Map(knownUnits), ids = new Set(knownItemIds);
  for (const x of pack.tests) {
    const w = `test ${x?.id}`;
    if (!isObj(x) || !isStr(x.id) || !ID_RE.test(x.id)) { err(w, 'needs a lowercase id'); continue }
    for (const k of Object.keys(x)) if (!TEST_FIELDS.has(k)) err(w, `unknown field "${k}"`);
    if (x.module !== pack.module) err(w, 'module differs from the pack');
    if (!isStr(x.title)) err(w, 'title is required');
    if (tests.has(x.id)) err(w, 'duplicate test id'); else tests.set(x.id, x);
  }
  const unitNumbers = new Set();
  for (const u of pack.units) {
    const w = `unit ${u?.id}`;
    if (!isObj(u) || !isStr(u.id) || !ID_RE.test(u.id)) { err(w, 'needs a lowercase id'); continue }
    for (const k of Object.keys(u)) if (!UNIT_FIELDS.has(k)) err(w, `unknown field "${k}"`);
    if (u.module !== pack.module) err(w, 'module differs from the pack');
    if (!tests.has(u.testId)) err(w, `testId "${u.testId}" does not exist`);
    if (u.kind !== UNIT_KINDS[pack.module]) err(w, `kind must be "${UNIT_KINDS[pack.module]}"`);
    if (!Number.isInteger(u.number) || u.number < 1) err(w, 'number must be a positive integer');
    if (u.difficulty != null && !DIFFICULTIES.includes(u.difficulty)) err(w, `difficulty must be one of ${DIFFICULTIES.join(', ')}`);
    if (units.has(u.id)) err(w, 'duplicate unit id'); else units.set(u.id, u);
    const key = `${u.testId}#${u.number}`;
    if (unitNumbers.has(key)) err(w, `another unit in ${u.testId} already has number ${u.number}`); unitNumbers.add(key);
    if (pack.module === 'reading' && !(Array.isArray(u.content?.paragraphs) && u.content.paragraphs.every(isStr))) err(w, 'reading units need content.paragraphs (array of strings)');
    if (pack.module === 'listening' && !isStr(u.media?.audio?.src)) err(w, 'listening units need media.audio.src');
  }
  const orders = new Set();
  for (const q of pack.items) {
    const w = `item ${q?.id}`;
    if (!isObj(q) || !isStr(q.id) || !ID_RE.test(q.id)) { err(w, 'needs a lowercase id'); continue }
    if (ids.has(q.id)) { err(w, 'duplicate item id'); continue }
    ids.add(q.id);
    if (q.module !== pack.module) err(w, 'module differs from the pack');
    const u = units.get(q.unitId);
    if (!u) err(w, `unitId "${q.unitId}" does not exist`);
    else if (u.testId !== q.testId) err(w, `testId "${q.testId}" does not match its unit's test "${u.testId}"`);
    if (!Number.isInteger(q.order) || q.order < 1) err(w, 'order must be a positive integer');
    const ok = `${q.unitId}#${q.order}`; if (orders.has(ok)) err(w, `order ${q.order} is used twice in ${q.unitId}`); orders.add(ok);
    const type = typeOf(pack.module, q.type);
    if (!type) { err(w, `unknown ${pack.module} type "${q.type}"`); continue }
    const allowed = allowedItemFields(type);
    for (const k of Object.keys(q)) if (!allowed.has(k)) err(w, `field "${k}" is not used by type ${q.type}`);
    if (q.difficulty != null && !DIFFICULTIES.includes(q.difficulty)) err(w, 'invalid difficulty');
    if (q.marks != null && !(Number.isInteger(q.marks) && q.marks > 0)) err(w, 'marks must be a positive integer');
    if (type.answerKind !== 'none' && !isStr(q.prompt)) err(w, 'prompt is required');
    if (pack.module === 'writing' && !isStr(q.prompt)) err(w, 'prompt is required');
    if (pack.module === 'speaking' && q.type !== 'part2-cue-card' && !isStr(q.prompt)) err(w, 'prompt is required');
    if (q.type === 'part2-cue-card' && !(isStr(q.cueCard?.topic) && Array.isArray(q.cueCard?.points) && q.cueCard.points.length)) err(w, 'cueCard needs topic and points');
    if (pack.module === 'writing') for (const c of q.criteria || []) if (!(c in CRITERIA)) err(w, `unknown criteria set "${c}"`);
    checkAnswerShape(q, type, u, err, w);
  }
  return errs;
}

function checkAnswerShape(q, type, unit, err, w) {
  const kind = type.answerKind;
  if (kind === 'none') return;
  let options = q.options ?? (q.optionsRef ? unit?.sharedOptions?.[q.optionsRef] : null) ?? type.fixedOptions;
  if (q.optionsRef && !unit?.sharedOptions?.[q.optionsRef]) err(w, `optionsRef "${q.optionsRef}" not found in the unit's sharedOptions`);
  if (q.options && q.optionsRef) err(w, 'use options or optionsRef, not both');
  if (kind === 'choice' || kind === 'choice-multi') {
    if (!Array.isArray(options) || options.length < 2 || !options.every(isStr)) return err(w, 'needs at least two options');
    if (new Set(options).size !== options.length) err(w, 'options must be distinct');
  }
  if (kind === 'choice') {
    if (!isStr(q.answer)) return err(w, 'answer (string) is required');
    for (const a of [q.answer, ...(q.alternatives || [])]) if (!options.includes(a)) err(w, `answer "${a}" is not one of the options`);
  } else if (kind === 'choice-multi') {
    if (!(Array.isArray(q.answer) && q.answer.length >= 2 && q.answer.every(isStr))) return err(w, 'answer must be an array of at least two options');
    if (new Set(q.answer).size !== q.answer.length) err(w, 'answer entries must be distinct');
    for (const a of q.answer) if (!options.includes(a)) err(w, `answer "${a}" is not one of the options`);
    if (q.selectCount != null && q.selectCount !== q.answer.length) err(w, 'selectCount must equal the number of answers');
    if (q.alternatives) err(w, 'alternatives are not supported for multi-answer items');
  } else if (kind === 'text') {
    if (!isStr(q.answer)) err(w, 'answer (string) is required');
    if (q.alternatives != null && !(Array.isArray(q.alternatives) && q.alternatives.every(isStr))) err(w, 'alternatives must be an array of strings');
  }
  if (q.explanation != null && !isStr(q.explanation)) err(w, 'explanation must be a non-empty string when present');
}
