# Listen button on Speaking model answers

Tips & Tricks > Speaking > Examples: every model answer (Part 1, 2 and 3) now has a **Listen** button in its header. It works without opening the answer; tap again (it shows **Stop**) to stop.

- Reads the whole answer sentence by sentence using the shared `js/speech.js` (browser voice on the website, native Android text-to-speech in the app).
- Uses the same US / UK accent you picked in Vocabulary Bank.
- Stops automatically when you switch tab, sub-tab or leave the page.

| File | Change |
|---|---|
| `js/tips.js` | + `listenBtn`, click handler (does not toggle the `<details>`), `stopSpeech()` on redraw. |
| `css/styles.css` | + `.tspk` pill button styles (44px touch target on phones). |
| `sw.js` | cache version bumped. |
| `tests/tips.mjs` | + 1 test. |

Android: after copying to `www`, run your usual sync and rebuild. If it stays silent on a phone, install an English voice in Android Settings > Text-to-speech.
