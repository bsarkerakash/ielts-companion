# Pronunciation Academy: tappable sounds + Shadowing speaker buttons

## 1. Tap a sound, hear it
All 44 sounds (12 vowels, 8 diphthongs, 24 consonants) now play real audio clips from `audio/sounds/` (about 280 KB in total, works offline).
- **Sound Board cards:** the big symbol (for example `/iː/`) is a button with a small speaker mark. "Play sound" does the same.
- **Articulation Guide:** every symbol is tappable (place and manner lists, voiced/voiceless pairs, and the contrast diagrams).
- Tapping the sound that is playing stops it; tapping another switches to it. Example words still use the device voice.

**Honest note.** The clips are computer-made (espeak-ng, British voice), not a human recording. Plosives, affricates and /h r j w/ carry a very soft schwa because they cannot be said completely alone. The page text says this. To use human recordings later, replace the mp3 files with the same names.

## 2. Shadowing Studio speaker buttons
- A round speaker button (same style as Vocabulary Bank) beside every model sentence plays just that sentence, at the chosen 0.75x / 1x speed.
- "Play Model" now has a speaker icon and still plays the whole answer.

| File | Change |
|---|---|
| `audio/sounds/*.mp3` | NEW, 44 clips. |
| `js/pron-audio.js` | `BUNDLED` lists the 44 clips. |
| `js/pronunciation.js` | Tile is a button; play/stop logic; updated notes (English and Bengali). |
| `js/pron-guide.js` | Guide symbols are buttons. |
| `js/pron-shadow.js` | Per-sentence speaker buttons, speaker icon on Play Model. |
| `css/styles.css`, `sw.js` | Styles; clips added to the cache list; version bumped. |
| `tests/pron-sounds.mjs` | NEW, 4 tests. `pron-board`, `pron-audio` updated; cache-version checks no longer hard-code a number. |

Known, not caused by this change: `tests/pron-overview.mjs` test 4 (navigation links) already failed in the files you sent.
Android: sync `www`, rebuild. The clips use the normal `Audio` element, so no extra plugin is needed.

## Fix: sounds did not play on the user's PC
Clips now play through Web Audio (fetch, decode, play), which does not depend on media range requests, the server's MIME type or how the service worker serves `<audio>`. The old `<audio>` element is the fallback. The service worker now answers range requests with a proper 206. If a clip still cannot play, the message says why: "was not found" (copy the `audio` folder next to `index.html`) or "could not be played". The old, misleading "No recorded audio" message is now only used for a sound that has no clip at all.
Files: `js/pron-audio.js`, `sw.js` (version bumped), `tests/pron-audio.mjs`, `tests/pron-overview.mjs` (the no-network rule now allows reading the app's own clip files).
