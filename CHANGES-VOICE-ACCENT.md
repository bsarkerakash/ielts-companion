# Android voice accent fix (US and UK sounded the same)

**Cause.** On Android the app asked the native text-to-speech plugin for `lang: 'en-GB'` or `'en-US'`. The plugin only calls `tts.setLanguage()`, and many engines ignore that and keep their default voice, so both buttons sounded alike.

**Fix.** `js/speech.js` now reads the installed voices (`getSupportedVoices`), picks the best exact `en-GB` / `en-US` voice (offline voices first) and sends its `voice` index with every request, for both accents. If no British voice is installed it falls back to American. Vocabulary, Phrases, Grammar and all Pronunciation tabs share this one function, so all are fixed.

| File | Change |
|---|---|
| `js/speech.js` | + `loadNativeVoices`, `pickVoice`, `nativeHas`; `sayNative` sends `voice`. |
| `js/pron-audio.js` | Native accent status is now real ("voice is ready" / "No British voice installed"). |
| `js/pronunciation.js` | Repaints the status once the voice list has loaded. |
| `sw.js` | v76 -> v77. |
| `tests/speech-accent.mjs` | NEW, 4 tests. |

**Needs a phone.** If the status says no British voice is installed: Android Settings > Text-to-speech > Google engine > Install voice data > English (United Kingdom).
