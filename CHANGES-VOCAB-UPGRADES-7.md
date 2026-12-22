# CHANGES: Band Upgrades Step 7 (bug fixes, tab order)
- **Tab order:** Vocabulary Bank tabs are now Words, Band Upgrades, Phrases & Idioms, Flashcards, Quizzes, Progress.
- **Fix (main bug):** every button click inside Band Upgrades also reached the Vocabulary Bank's own click handler (`js/vocab.js`), which ended in `draw()` and rebuilt the tab. Open drawers, filters, drill questions and answers were wiped on each click. The handler now ignores buttons inside the Band Upgrades tab.
- **Fix:** opening any Vocabulary Bank tab reloads the saved words first, so a word added with "Add to My Words" shows in Words straight away (it needed a page reload before).
- **Fix:** after "Add to My Words" / "Log Pitfall to Notebook" succeeds, the message no longer repeats the disabled button's label. "Already in ..." and failures are still shown.
- Modified: js/vocab.js, js/vocab-upgrades.js, tests/vocab-upgrades.mjs (tab order), sw.js (cache bump). No storage change.
