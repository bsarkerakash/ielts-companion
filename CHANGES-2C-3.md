# Part 2C-3 diff note: empty-data notice on /#planner

Base: planner-2c2 ZIPs. Node tests only (no browser or Playwright suites).

| File | Change |
|---|---|
| `js/planner/regen.js` | + `emptyDataNotice(summary)`: pure; returns the engine's `no-module-data` notice or `null`. `regenerate()` untouched. |
| `js/planner/today.js` | + quiet read-only check on open, `recheck()` handler, **Check again** button in the notice, Dismiss remembered for the page visit. |
| `css/styles.css` | Small block "Study Planner · part 2C-3" (button variant of `.pl-nact`). |
| `sw.js` | `ielts-v43` -> `ielts-v44`. No new files. |
| `tests/planner-regen.mjs` | +3 Node tests (18 total). |
| `ARCHITECTURE.md`, `CHANGES-2C-3.md` | New section / this note. |

Unchanged: header, store, summary, recommend, database, backup/restore, tokens, fonts, module colours, sidebar (no "Soon" badge on Study Planner).
Results: `planner-regen` 18/18, `planner-recommend` 19/19, `planner-summary` 16/16, `planner` 13/13, `run.mjs` 16/16. `node --check` passes on changed JS.
