# Part 2C-2 diff note: Regenerate recommendations

Base: planner-2c1 ZIPs. Node tests only (no browser or Playwright suites).

| File | Change |
|---|---|
| `js/planner/regen.js` | NEW. Pure `regenerate(tasks, summary, goalMin)`: runs the 2C-1 engine and merges it into the list (never deletes custom tasks, never overwrites completed or edited tasks, never duplicates). |
| `js/planner/today.js` | "Regenerate recommendations" button (+ "Generate recommendations" in the empty state), inline notice box, "Recommended" chip and "Open →" link on generated tasks, `regen()` handler (engine loaded on demand, one save). |
| `js/planner.js` | Passes `getProfile` to `today()` (for the daily-goal fallback). |
| `js/planner/store.js` | `editTask` marks an edited generated task `edited:true`; `normTask` keeps that flag (only when true, only on generated tasks). |
| `css/styles.css` | New block "Study Planner · part 2C-2" (chip, link, notice). Tokens only, so dark mode follows. |
| `sw.js` | `ielts-v42` -> `ielts-v43`; `'js/planner/regen.js'` added to FILES. |
| `tests/planner-regen.mjs` | NEW. 15 Node tests. |
| `tests/run.mjs` | +1 line importing the new test file. |
| `ARCHITECTURE.md`, `CHANGES-2C-2.md` | New section / this note. |

Unchanged: `recommend.js`, `summary.js`, header, database, `TEST-REPORT.md`.
Results: `planner-regen` 15/15, `planner-recommend` 19/19, `planner-summary` 16/16, `planner` 13/13, `run.mjs` 16/16.
