// Answer interfaces: one renderer per answer kind. The examination screens call these
// instead of building inputs themselves, so a new question type needs no change to the engine.
// Markup for 'choice' and 'text' is identical to what the original Reading module produced.
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// `name` is the input name; the default 'a' is what Practice Mode (one question on screen) uses. The grouped Exam layout
// shows several questions at once, so it passes a unique name per question (radio buttons are grouped by name).
export function renderAnswer(item, value, name = 'a') {
  switch (item.answerKind) {
    case 'choice':
      return item.options.map(o => `<label><input type="radio" name="${name}" value="${esc(o)}" ${o === value ? 'checked' : ''}> ${esc(o)}</label>`).join('');
    case 'choice-multi': {
      const on = [].concat(value ?? []);
      return `<p class="mute">Choose ${item.answer.length} answers.</p>` + item.options.map(o => `<label><input type="checkbox" name="${name}" value="${esc(o)}" ${on.includes(o) ? 'checked' : ''}> ${esc(o)}</label>`).join('');
    }
    case 'text':
      return `<input name="${name}" aria-label="Answer" autocomplete="off" spellcheck="false" value="${esc(value ?? '')}">`;
    default:
      return ''; // Writing and Speaking get their own interfaces in later stages.
  }
}

// Drop-down list for matching questions (Matching Headings / Information / Features / Sentence Endings) in the grouped Exam layout.
// The stored response is the option text, exactly as a radio choice would store it, so marking is unchanged.
export function renderMatch(item, value, name, label) {
  return `<select name="${name}" aria-label="${esc(label)}"><option value="">Select…</option>` +
    item.options.map(o => `<option value="${esc(o)}" ${o === value ? 'selected' : ''}>${esc(o)}</option>`).join('') + '</select>';
}

// Reads the learner's response after an input event. `box` is the element holding the inputs.
export function readAnswer(item, box, target, name = 'a') {
  if (item.answerKind === 'choice-multi') return [...box.querySelectorAll(`input[name="${name}"]:checked`)].map(i => i.value);
  return target.value;
}
