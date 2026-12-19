# Home-screen icon now follows the target band

**Cause.** The in-app badge is drawn live, but the Android launcher icons were fixed PNGs, all generated at 8.0. Android cannot redraw a launcher icon, so the home screen always showed 8.0.

**Fix.** One icon is pre-drawn for every target (4.0 to 9.0 in half bands, plus "not set") for all 7 icons, and the app switches to the matching one whenever the target changes (Profile, Dashboard goals, backup restore, erase). A target like 7.3 shows as 7.5; below 4.0 or above 9.0 is clamped.

| File | Change |
|---|---|
| `js/appicon.js` | + `LAUNCHER_SCORES`, `launcherScore`, `scoreCode`, `launcherRes`. |
| `js/app.js` | `applyLauncherIcon` sends `score`; `syncLauncher()` (2 s debounce, runs when the app is hidden, skips if nothing changed); restore/erase refresh it. |
| `native/java/AppIconPlugin.java.tpl` | `setIcon`/`getIcon` handle `score`; enables one of 84 aliases. |
| `native/apply-android.mjs` | Adds the 77 new aliases (idempotent, upgrades older manifests). |
| `tools/make-android-icons.mjs` | Generates the score variants. |
| `native/res/...` | + 231 PNGs (xxxhdpi) and 154 adaptive-icon XMLs (about +3.6 MB). The 8.0 files are unchanged. |
| `sw.js` | v77 -> v78. |
| `tests/appicon.mjs` | Updated for 84 aliases; + 4 tests. |

**Needs a phone.** The launcher can take a few seconds to refresh, and on some launchers a pinned shortcut briefly disappears when the icon switches. Existing installs get the right icon on first open after updating.
