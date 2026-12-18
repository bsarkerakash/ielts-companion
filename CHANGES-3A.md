# Part 3A diff note: Focus Timer engine + UI

Base: planner-2c3 ZIPs. Node tests only (no browser or Playwright suites).

| File | Change |
|---|---|
| `js/planner/timer-core.js` | NEW. Pure engine: timestamp maths, transitions, validation, localStorage load/save (injectable). |
| `js/planner/timer.js` | NEW. Focus Timer UI in `[data-slot="timer"]`; dispatches `planner:timer`. |
| `js/planner.js` | + import and one `timer(...)` call. |
| `css/styles.css` | + block "Study Planner · part 3A" (tokens only). |
| `sw.js` | `ielts-v44` -> `ielts-v45`; both new files added to FILES. |
| `tests/planner-timer.mjs`, `tests/run.mjs` | NEW 10 Node tests; +1 import line. |
| `ARCHITECTURE.md`, `CHANGES-3A.md` | New section / this note. |

Unchanged: IndexedDB (still v1), header, Today's plan, recommendations, `sessions`, backup/restore.
Results: `planner-timer` 10/10, `planner-regen` 18/18, `planner` 13/13, `run.mjs` 16/16; `node --check` passes on new and changed JS.
