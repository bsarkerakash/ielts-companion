# My Widgets (Dashboard)

- Eight read-only widgets; Edit mode with drag, Move up/down, size and Hide/Show.
- Layout only is saved, in localStorage `ielts_dashboard_widgets_v1` (not in backup). No database change.
- Files: js/widgets/{store,data,view}.js, tests/widgets.mjs. `native/` untouched.

## Widgets v217
Gallery (5 categories), multiple instances, restore default, three-dot menu, Small/Medium/Large. Layout payload is version 2 `{uid,type,size,hidden}`; version 1 is migrated on read. Edit mode removed.

## Widgets v218 (Part 3: the 19 widgets; cache ielts-v218)
- Catalogue in js/widgets/catalog.js; pure data rules in model.js; cached read-only loaders in sources.js. data.js is replaced.
- Read-only: no store, key or schema added for learning data; no Progress & Analytics code changed.
- Existing changes outside js/widgets: db.js announces which store was written (event `ielts:db-change` and a BroadcastChannel); vocab.js reads a one-shot sessionStorage view hint (`wg:intent`) so widget links open the right tab.
- Refresh: only the changed record is re-read, and only if a visible widget uses it.
- Definitions: daily goal = planner goal, else profile, else the 60 min default (labelled). Streak = same rule as the Dashboard pill. Weekly = last 7 days of `sessions`.
  Reviews due = reviewed Words and Band Upgrades whose due time has arrived (never-reviewed words are listed separately; Phrases have no review schedule).
  Compounds "practised" = Spelling Bee practice (Compound Words saves no status). Revision queue = the Revision Centre's "Difficult concepts".
  Performance uses saved attempts, submitted writing and completed speaking sessions only; Band Score Engine estimates are not used.
- Earlier widgets (Error Notebook, Saved words, Compound Words, Band estimates, skill classes, shortcuts) are under "More widgets". Saved layouts are kept; only the default arrangement changed.
- Tests: tests/widgets.mjs.

## v219
- Fix: gallery buttons such as "Restore default arrangement" no longer raise a TypeError in the console.
- Widget system documented in ARCHITECTURE.md.
