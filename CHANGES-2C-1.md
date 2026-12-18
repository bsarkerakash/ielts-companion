# Part 2C-1 diff note: recommendation engine

Base: planner-2b ZIPs. Node tests only (no browser or Playwright run).

| File | Change |
|---|---|
| `js/planner/recommend.js` | NEW. Pure `recommend(summary, dailyGoalMin)` (see ARCHITECTURE.md, part 2C-1). |
| `tests/planner-recommend.mjs` | NEW. 19 Node tests incl. drift guards (`PRACTICE_BUILT` vs `SECTIONS`, purity, `normTask` round trip). |
| `tests/run.mjs` | +1 line: `await import('./planner-recommend.mjs');` |
| `sw.js` | `ielts-v41` -> `ielts-v42`; `'js/planner/recommend.js'` added to FILES (after `summary.js`). |
| `ARCHITECTURE.md` | New section for part 2C-1. |
| `CHANGES-2C-1.md` | This note. |

Unchanged: UI, `planner.js`, `today.js`, `store.js`, `summary.js`, CSS, database, `TEST-REPORT.md`.
Results: `planner-recommend` 19/19, `planner-summary` 16/16, `planner` 13/13, `run.mjs` 16/16.
