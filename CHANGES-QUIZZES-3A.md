# Quizzes Stage 3A: Progress filters and quiz history
- Changed: js/vocab.js, js/vocab-quiz.js, js/vocab-quiz-store.js, css/styles.css. No new JS files, keys or schema changes.
- ARCHITECTURE.md, sw.js and #analytics untouched. Installed copies keep the cached files until the cache name is bumped.
- History: rows with a bad date or counts, or an unknown source, are skipped and counted. Incomplete wrong-answer entries are dropped and flagged. Unreadable or newer-version data shows a notice. Reading never writes.
- Past retry skips items since deleted or edited. It records misses only, like other retry rounds.
- Checked with node --check only.
