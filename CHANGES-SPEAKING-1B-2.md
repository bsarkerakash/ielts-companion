# Speaking Tests, Step 1B-2: Exam and Practice runners
New: js/speaking-run-core.js, js/speaking-run.js, tests/speaking-run.mjs
Changed: js/speaking-core.js (additive `run` field + `setRun`, still version 1), js/speaking.js (Start/Resume buttons, start panel), css/styles.css (Step 1B-2 block at the end), sw.js (web ielts-v89, Android ielts-v96, +2 files), tests/run.mjs (+1 import), ARCHITECTURE.md
Exam: full Parts 1-3 or one part, examiner introductions and transitions, Part 2 timestamp timers (1 min prep, 2 min speaking) that survive inactive tabs, question navigation, interruption recovery, review, completion summary with optional self-assessment.
Practice: independent Parts 1-3, pause/resume/reset timer, scratchpad saved in the session, Band 8+ outline after an attempt, retry, answer comparison.
Untouched: IndexedDB, ielts_error_notebook_v1, ielts_personal_library_v1, Progress & Analytics, backup. No recording. Node tests only; no browser test was run.
