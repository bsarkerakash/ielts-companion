// Reading -> Error & Revision Notebook (Step 3B). Pure: builds Notebook entries from a finished, already-scored Reading attempt. No storage, no DOM, no scoring.
// Only ANSWERED questions that were marked wrong become entries. Unanswered questions, unmarked items and unfinished attempts never do.
// De-duplication key = sourceModule + attemptId + questionId: submitting the same attempt twice adds nothing; a new attempt (new attempts row id) is a new record, so history is kept.
import { isAnswered } from './qbank/marking.js';
export const SOURCE = 'Reading';
const txt = v => [].concat(v ?? []).map(x => String(x).trim()).filter(Boolean).join(', ');
// res = [{i, m, ok}], Q = question items by attempt position, a = answers by position, attemptKey = id the attempts row got, getUnit = Bank.getUnit.
export function readingErrors({ res, Q, answers, attemptKey, mode, getUnit = () => null }) {
  if (attemptKey == null || attemptKey === '') return [];
  const out = [];
  for (const { i, m, ok } of res || []) {
    const q = Q && Q[i]; if (ok || !q || !q.id || !m || m.status !== 'marked' || !isAnswered(answers && answers[i])) continue;
    const u = getUnit(q.unitId), ev = q.meta && q.meta.evidence, para = q.meta && q.meta.paragraph;
    out.push({ skill: 'Reading', sourceModule: SOURCE, attemptId: 'attempt-' + attemptKey, questionId: q.id,
      title: `Reading: ${q.typeLabel || 'Question'}, ${u ? u.title : 'passage'} (Q${q.order})`,
      myMistake: `Question: ${q.prompt} My answer: ${txt(answers[i])}.`,
      correction: `Correct answer: ${m.expected}.${q.explanation ? ' ' + q.explanation : ''}`,
      note: `From a ${mode === 'exam' ? 'timed exam' : 'practice'} attempt.${para ? ' Paragraph ' + para + '.' : ''}${ev ? ' Evidence: ' + ev : ''}` });
  }
  return out;
}
// Runs after scoring and saving. Never throws and never touches the result screen.
export function saveReadingErrors(args, api = globalThis.IELTSNotebook) {
  try { if (!api || typeof api.addError !== 'function') return 0; let n = 0; for (const e of readingErrors(args)) { const r = api.addError(e); if (r && r.ok && r.added) n++; } return n; } catch { return 0; }
}
