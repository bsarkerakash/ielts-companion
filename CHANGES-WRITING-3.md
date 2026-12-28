# Writing Studio, part 3 of 4: review, self-evaluation and history (cache ielts-v186, database still v1)

## Files
- New: js/writing/{review-view,criteria,history}.js
- Edited: js/writing/{review,store,hub}.js, js/qbank/writing/{task1,task2}.js (expressions), css/styles.css, sw.js, tests/writing.mjs

## Data (existing stores, so backup, restore and erase cover it)
- Attempts are never modified after submission.
- evaluations `eval|attemptId`: criteria (bands), detail[task][criterion] {checks, notes, weaknesses, actions}, comment, status (in-progress | reviewed), reviewedAt. Rows without status count as reviewed.
- writing revision rows gain category and taskId.
- Error Notebook: written only through notebook.add() (skill writing, sourceModule writing, attemptId, no questionId). An existing Writing entry with the same mistake is left unchanged. The notebook stays in localStorage and, as before, is not part of backup.

## Rules
- Indicative estimate only with all four ratings: mean to the nearest half band (.25 and .75 go up). Full test: (Task 1 + 2 x Task 2) / 3, same rounding. Companion rules, never shown as official.
- A reviewed attempt opens read-only until "Edit self-evaluation" is pressed.
