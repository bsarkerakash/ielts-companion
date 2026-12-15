// Small synthetic packs used ONLY by tests, to prove the one structure carries all four modules
// and the question types the app does not ship content for yet. Not part of the app, not cached offline.
export const readingExtra = {
  schema: 1, packId: 'fixture-reading', module: 'reading', version: 1,
  tests: [{ id: 'fixture-reading', module: 'reading', title: 'Fixture reading' }],
  units: [{ id: 'fixture-reading.p1', module: 'reading', testId: 'fixture-reading', kind: 'passage', number: 1, title: 'Fixture', topic: 'Science', difficulty: 'Hard',
    content: { paragraphs: ['Para A.', 'Para B.'] }, sharedOptions: { features: ['Alpha', 'Beta', 'Gamma'] } }],
  items: [
    { id: 'fixture-reading.p1.q01', module: 'reading', testId: 'fixture-reading', unitId: 'fixture-reading.p1', order: 1, type: 'multiple-choice-multi',
      prompt: 'Which TWO are true?', options: ['One', 'Two', 'Three', 'Four'], answer: ['Two', 'Four'], explanation: 'Because.' },
    { id: 'fixture-reading.p1.q02', module: 'reading', testId: 'fixture-reading', unitId: 'fixture-reading.p1', order: 2, type: 'matching-features',
      prompt: 'Who said it?', optionsRef: 'features', answer: 'Beta', explanation: 'Beta said it.' },
    { id: 'fixture-reading.p1.q03', module: 'reading', testId: 'fixture-reading', unitId: 'fixture-reading.p1', order: 3, type: 'yes-no-not-given',
      prompt: 'The writer agrees.', answer: 'Not Given' },
    { id: 'fixture-reading.p1.q04', module: 'reading', testId: 'fixture-reading', unitId: 'fixture-reading.p1', order: 4, type: 'note-table-flowchart-completion',
      prompt: 'Step 1: ______', answer: 'heat', alternatives: ['heating'], meta: { format: 'flow-chart' } },
  ],
};
export const listening = {
  schema: 1, packId: 'fixture-listening', module: 'listening', version: 1,
  tests: [{ id: 'fixture-listening', module: 'listening', title: 'Fixture listening' }],
  units: [
    { id: 'fixture-listening.s1', module: 'listening', testId: 'fixture-listening', kind: 'section', number: 1, title: 'Booking', topic: 'Travel', difficulty: 'Easy',
      media: { audio: { src: 'audio/fixture-s1.mp3', durationSec: 300 } } },
    { id: 'fixture-listening.s2', module: 'listening', testId: 'fixture-listening', kind: 'section', number: 2, title: 'Tour', difficulty: 'Medium',
      media: { audio: { src: 'audio/fixture-s2.mp3' } } },
  ],
  items: [
    { id: 'fixture-listening.s1.q01', module: 'listening', testId: 'fixture-listening', unitId: 'fixture-listening.s1', order: 1, type: 'form-completion', prompt: 'Name: ______', answer: 'Smith', alternatives: ['smyth'] },
    { id: 'fixture-listening.s2.q01', module: 'listening', testId: 'fixture-listening', unitId: 'fixture-listening.s2', order: 1, type: 'map-plan-labelling', prompt: 'Where is the cafe?', options: ['A', 'B', 'C'], answer: 'B', media: { kind: 'image', src: 'img/map.png', alt: 'Site plan' } },
  ],
};
export const writing = {
  schema: 1, packId: 'fixture-writing', module: 'writing', version: 1,
  tests: [{ id: 'fixture-writing', module: 'writing', title: 'Fixture writing' }],
  units: [
    { id: 'fixture-writing.t1', module: 'writing', testId: 'fixture-writing', kind: 'task', number: 1, title: 'Task 1', timeLimitMinutes: 20 },
    { id: 'fixture-writing.t2', module: 'writing', testId: 'fixture-writing', kind: 'task', number: 2, title: 'Task 2', timeLimitMinutes: 40 },
  ],
  items: [
    { id: 'fixture-writing.t1.q01', module: 'writing', testId: 'fixture-writing', unitId: 'fixture-writing.t1', order: 1, type: 'task1-bar-chart', topic: 'Energy', difficulty: 'Medium',
      prompt: 'Summarise the chart.', media: { kind: 'image', src: 'img/bar.png', alt: 'Bar chart' }, criteria: ['task1'], guidance: { minWords: 150, notes: 'Describe trends.' } },
    { id: 'fixture-writing.t2.q01', module: 'writing', testId: 'fixture-writing', unitId: 'fixture-writing.t2', order: 1, type: 'task2-opinion', topic: 'Education', difficulty: 'Medium',
      prompt: 'To what extent do you agree?', criteria: ['task2'], guidance: { minWords: 250 } },
  ],
};
export const speaking = {
  schema: 1, packId: 'fixture-speaking', module: 'speaking', version: 1,
  tests: [{ id: 'fixture-speaking', module: 'speaking', title: 'Fixture speaking' }],
  units: [1, 2, 3].map(n => ({ id: `fixture-speaking.p${n}`, module: 'speaking', testId: 'fixture-speaking', kind: 'part', number: n, title: `Part ${n}`, topic: 'Hometown' })),
  items: [
    { id: 'fixture-speaking.p1.q01', module: 'speaking', testId: 'fixture-speaking', unitId: 'fixture-speaking.p1', order: 1, type: 'part1-question', prompt: 'Where do you live?' },
    { id: 'fixture-speaking.p2.q01', module: 'speaking', testId: 'fixture-speaking', unitId: 'fixture-speaking.p2', order: 1, type: 'part2-cue-card',
      cueCard: { topic: 'Describe a place you like.', points: ['where it is', 'what you do there'] }, prepSeconds: 60, speakSeconds: 120 },
    { id: 'fixture-speaking.p3.q01', module: 'speaking', testId: 'fixture-speaking', unitId: 'fixture-speaking.p3', order: 1, type: 'part3-discussion', prompt: 'Why do cities grow?', relatedTo: 'fixture-speaking.p2.q01' },
  ],
};
