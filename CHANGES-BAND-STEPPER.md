# Target band: arrows in half-band steps (no free typing)

**Problem.** The target band was a number field. In the Android app it opened a free-typing keyboard with no arrows, so values like 8.6 could be saved (the planner then treated 8.6 as "not set", and the launcher icon had no matching number).

**Fix.** New `js/band-stepper.js`: a read-only field (no phone keyboard) with up/down arrows that move by half a band: 7.0 -> 7.5 -> 8.0 -> 8.5 ... up to 9.0. Down at 4.0 goes back to "Not set"; from "Not set" either arrow starts at 7.0. On a computer, ArrowUp/ArrowDown also work and Backspace/Delete clears.

| Where | Change |
|---|---|
| Dashboard > goal form (Target band) | Stepper, 4.0 to 9.0. |
| Profile > Goals > Target band (optional) | Stepper, 4.0 to 9.0. |
| Profile > Your own level estimate (Listening, Reading, Writing, Speaking) | Same stepper, 0.0 to 9.0 (start 5.0). They had the same typing problem. |
| `js/app.js` | `getProfile()` shows older saved values (8.6, 7.3) as the nearest half band (8.5, 7.5); the saved file changes only when you save. Autosave stores a number. |
| `css/styles.css` | Small `.bstep` block. |
| `sw.js` | v78 -> v79; `js/band-stepper.js` added to the cached files. |
| `tests/band-stepper.mjs` | NEW, 4 tests. `tests/planner-summary-browser.mjs` now taps the arrow instead of typing. |

The launcher icon (previous fix) already rounds to half bands, so it now always matches the value shown.
