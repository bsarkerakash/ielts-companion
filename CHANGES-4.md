# Part 4 diff note: Weekly Overview, weekly targets, quick navigation (final part)

Base: planner-3b ZIPs. Node tests only (no Playwright or browser suites); one throwaway jsdom smoke run outside the project.

| File | Change |
|---|---|
| `js/planner/week-core.js` | NEW. Pure: week maths, day status, day/week model, saved task history, weekly targets and progress, quick-link list. |
| `js/planner/week.js` | NEW. UI for the week slot; writes only `planner:history` and `planner:weekly`. |
| `js/planner.js` | Imports and starts `week()` (before Today's plan loads, so an earlier day's list can be kept). |
| `css/styles.css` | + block "Study Planner · part 4" (tokens only). |
| `sw.js` | `ielts-v46` -> `ielts-v47`; 2 new files added. |
| `tests/planner-week.mjs`, `tests/run.mjs` | NEW 11 tests; +1 import. |
| `ARCHITECTURE.md`, `CHANGES-4.md` | New section / this note. |

Storage: IndexedDB version unchanged (v1). New kv records `planner:history` and `planner:weekly` (in backup / restore / erase). No new localStorage keys.
Results: planner 13/13, planner-summary 16/16, planner-recommend 19/19, planner-regen 18/18, planner-timer 10/10, planner-sessions 9/9, planner-week 11/11; `run.mjs` 16/16.
