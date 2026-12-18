# Part 3B diff note: completed session logging + study totals

Base: planner-3a ZIPs. Node tests only (no browser or Playwright suites).

| File | Change |
|---|---|
| `js/planner/sessions-core.js` | NEW. Pure: row builder (completion-only), idempotent `logSession`, Mon-Sun week keys, totals, focus-session list. |
| `js/planner/focuslog.js` | NEW. Read-only UI under the timer: Today / This week, goal bar, completed sessions list + empty state. |
| `js/planner/timer-core.js` | + `sid`, `logged`, `newSid`, `markLogged`, `canLeave` (3A records still load). |
| `js/planner/timer.js` | + `logDone` / `leave` (single write path), "saved" status text. |
| `js/planner/header.js` | Returns `{refresh}` so "Studied today" updates after a save. |
| `js/planner.js` | Mounts the log; refreshes header on `planner:sessions`. |
| `css/styles.css` | + block "Study Planner · part 3B" (tokens only). |
| `sw.js` | `ielts-v45` -> `ielts-v46`; 2 new files added. |
| `tests/planner-sessions.mjs`, `tests/planner-timer.mjs`, `tests/run.mjs` | NEW 9 tests; one 3A assertion updated; +1 import. |
| `ARCHITECTURE.md`, `CHANGES-3B.md` | New section / this note. |

Storage: existing IndexedDB `sessions` store (database still v1). Timer state stays in localStorage `planner:timer`.
Results: `planner-sessions` 9/9, `planner-timer` 10/10, `planner-regen` 18/18, `planner` 13/13, `run.mjs` 16/16; `node --check` passes on all changed JS.
