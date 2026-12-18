# Pronunciation Academy 4B: overview sync and final checks (Node tests, syntax and jsdom console check only)

| File | Change |
|---|---|
| `js/pronunciation.js` | Overview = Sounds practiced, Marked difficult, Minimal-pair answers, Pair accuracy (real saved data); Minimal Pairs drill repaints it. |
| `css/styles.css` | + small block "part 4B" (4 overview columns, 2 on phones). |
| `sw.js` | v61 -> v62. |
| `tests/pron-overview.mjs` | NEW, 5 tests. `tests/run.mjs` +1 import; `pron-board.mjs`, `pron-shadow.mjs`, `pron-recorder.mjs` cache assertion v62 (overview test updated). |
| `ARCHITECTURE.md`, `CHANGES-PRON-4B.md` | New section / this note. |

## Pronunciation Academy in three tabs
1. **IPA Sound Board** - 44 sounds (12 vowels, 8 diphthongs, 24 consonants), Articulation Guide, filters and search, Practiced / Difficult marks (saved).
2. **Pronunciation Practice** - Minimal Pairs (Listen & Identify, accuracy saved), Word Stress, Sentence Stress & Intonation (listen only).
3. **Shadowing Studio** - 6 Speaking prompts, Play Model, 0.75x / 1x, stress cues, local-only Voice Recorder (never saved).

## Storage and backup
`localStorage`: `pron:practiced`, `pron:difficult`, `pron:pairs`, `vocabAccent`. None is in the backup file, restore or erase (same as other small settings), so restoring a backup does not change them. IndexedDB v1 / 11 stores, Study Planner and backup code are unchanged. Recordings are never stored.

## Remaining limits (not verifiable here)
- No real-browser or device run: speech voices, accent availability, MediaRecorder formats, microphone prompts and playback need a check in Chrome/Edge/Safari and on an Android phone.
- Android microphone permission is added in the CI manifest step (`build-apk.yml`); local `cap add android` builds need it added by hand.
- Model audio is the device computer voice (no bundled recordings), so stress and 0.75x speed are only approximate; single IPA sounds have no audio.
- Pronunciation progress is per browser/device and is not backed up; Study Planner does not read it.
