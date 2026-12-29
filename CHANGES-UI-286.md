# v286: one-row search and filters on phones (Listening, Reading, Writing, Speaking)
- New js/filter-sheet.js: a filter button beside search opens a bottom sheet with the two filters as chips (Reset, live "Show N tests", Android Back closes it). The original <select>s remain the source of truth.
- css/styles.css: new block at the end (up to 560px wide; wider screens unchanged). Module colours unchanged.
- js/library.js, js/listening/hub.js, js/writing/hub.js, js/speaking.js: add the button.
- sw.js: cache ielts-v286, filter-sheet.js added to FILES. js/app.js: version 286.
