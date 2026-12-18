# Pronunciation Academy 4A-1: Shadowing Studio prompts, Play Model, speed, stress cues (Node tests only)

| File | Change |
|---|---|
| `js/pron-shadow-data.js` | NEW. 6 IELTS Speaking-style prompts (Parts 1-3), speeds, Bengali cues. |
| `js/pron-shadow.js` | NEW. Markup (stress cues, speed toggle, Play Model) and audio wiring. |
| `js/pronunciation.js` | Shadowing Studio tab renders and binds the new block. |
| `js/pron-audio.js` | Optional `rate` passed to speech and bundled clips. |
| `js/speech.js` | `speak()` gets optional 4th parameter `rate` (default .9, others unchanged). |
| `css/styles.css` | + block "part 4A-1" (`sh-`). |
| `sw.js` | v59 -> v60, 2 files added. |
| `tests/pron-shadow.mjs`, `tests/run.mjs`, `tests/pron-board.mjs` | NEW 5 tests, +1 import, cache assertion v60. |
| `ARCHITECTURE.md`, `CHANGES-PRON-4A-1.md` | New section / this note. |

Not touched: Voice Recorder (4A-2), IndexedDB, Study Planner, backup/restore.
