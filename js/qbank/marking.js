// Marking: the only place that decides whether an answer is right. Pure functions, no DOM.
// Works from a resolved bank item (see index.js), so Exam Mode and Practice Mode share it.

// Same normalisation the original Reading module used: trim, lower-case, collapse spaces,
// ignore one trailing full stop.
export const norm = s => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.]$/, '');

export const isAnswered = response => Array.isArray(response) ? response.length > 0 : norm(response) !== '';

// The answer shown to the learner as "Correct: ...".
export const expectedText = item => item.answer == null ? '' : [].concat(item.answer).join(', ');

// Returns {status, correct, score, max, expected}.
//   status 'unmarked' means the item has no answer key (Writing, Speaking): nothing is scored.
// Multi-answer items give one mark per correct choice, and nothing if more choices are made than required.
export function mark(item, response) {
  const max = item.marks ?? 1, expected = expectedText(item);
  if (item.answer == null) return { status: 'unmarked', correct: false, score: 0, max: 0, expected: '' };
  if (Array.isArray(item.answer)) {
    const chosen = [...new Set([].concat(response ?? []).map(norm))].filter(Boolean), key = item.answer.map(norm);
    const hits = chosen.length > key.length ? 0 : chosen.filter(c => key.includes(c)).length;
    const score = Math.round(max * hits / key.length * 1e6) / 1e6;
    return { status: 'marked', correct: hits === key.length && chosen.length === key.length, score, max, expected };
  }
  const accepted = [item.answer, ...(item.alternatives || [])].map(norm);
  const correct = !Array.isArray(response) && accepted.includes(norm(response));
  return { status: 'marked', correct, score: correct ? max : 0, max, expected };
}
