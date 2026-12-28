# Writing Studio, part 2 of 4: Exam and Practice editor (cache ielts-v185, database still v1)

## Files
- New: js/writing/ {engine, editor, reference, review}.js
- Edited: js/writing/ {store, studio, visual, hub}.js, css/styles.css, sw.js, tests/writing.mjs

## Behaviour
- Exam clock: timestamp based, cannot pause, keeps running while away. A full test is one 60-minute clock. Warnings at 10 and 5 minutes. Expiry submits.
- A paper with nothing written is never saved as an attempt.
- Practice: untimed, stopwatch or countdown; pauses when closed. A countdown that ends becomes a stopwatch.
- Draft fields added: plans, timer, activeTask. Attempts carry plans and meta (title, timing, finishReason, prompt snapshots).
- Display settings: localStorage ielts_writing_display_v1 (not part of backup).
- Autosave: 0.8 s debounce, 4 s maximum wait, ordered writes, journal on flush.

## Part 3 contract
setReviewLauncher((attemptId,{el,back})=>...) in js/writing/review.js. Read with writingStore.getAttempt(attemptId); save with saveEvaluation / saveRevision / saveNote.
