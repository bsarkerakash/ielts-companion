# Pronunciation Academy 4A-2: local-only Voice Recorder (Node tests only)

| File | Change |
|---|---|
| `js/pron-recorder.js` | NEW. `createRecorder`: MediaRecorder, tracks stopped, ObjectURLs revoked, clear error messages. |
| `js/pron-shadow.js` | Recorder box beside each model, `paintRecorder`, recorder wiring and route-exit cleanup. |
| `js/pronunciation.js` | Tab switch disposes the recorder. |
| `css/styles.css` | + block "part 4A-2" (`sh-`). |
| `sw.js` | v60 -> v61, 1 file added. |
| `tests/pron-recorder.mjs`, `tests/pron-shadow.mjs`, `tests/pron-board.mjs`, `tests/run.mjs` | NEW 8 tests; 4A-1 tests adjusted; cache v61; +1 import. |
| `.github/workflows/build-apk.yml` (Android only) | Adds RECORD_AUDIO / MODIFY_AUDIO_SETTINGS to the generated manifest. |
| `ARCHITECTURE.md`, `CHANGES-PRON-4A-2.md` | New section / this note. |

Not touched: IndexedDB, Study Planner, backup/restore. Audio is never uploaded or saved.
