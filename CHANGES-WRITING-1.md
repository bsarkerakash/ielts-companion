# Writing Studio, part 1 of 4: foundation, storage, question bank, hub (cache ielts-v184, database still v1)

## Files
- New: js/qbank/writing/ {index, schema, task1, task2, full-tests}.js and assets/*.svg
- New: js/writing/ {store, db-store, studio, visual, hub}.js, tests/writing.mjs
- Edited: js/library.js (delegates #writing), js/db.js (add(); clears the autosave journal on restore/erase), js/app.js (nav "Soon" removed; backup recovers the journal first), css/styles.css, sw.js

## Storage (existing stores; already included in backup, restore and erase)
| Store | kind | key |
|---|---|---|
| writing | draft | draft\|mode\|questionId\|attemptId |
| writing | attempt | attempt\|attemptId (add only, so no duplicates) |
| writing | revision, prompt | rev-*, prompt\|questionId |
| evaluations | writing-self | eval\|attemptId |
| notes | writing-notebook | wnote-* |
localStorage `ielts_writing_journal_v1` holds a draft only while its IndexedDB write is unconfirmed.

## Part 2 contract
Call `setStudioLauncher(session => ...)` (js/writing/studio.js). The session fields are documented at the top of that file.
Autosave with `createDraftSaver(writingStore)`; call `flush()` on pagehide and visibilitychange. Submit with `completeAttempt()`.

## Question bank
The writing bank is separate from js/qbank/index.js because it needs fields (model answers, visual data, origin) the shared schema rejects.
Add a question to task1.js or task2.js; `node --test tests/writing.mjs` validates it. Add any new asset to FILES in sw.js.
