# IELTS Companion v1.2 (Reading layout stage: cache ielts-v16)
Files: index.html, css/styles.css, js/app.js (router, views), js/db.js (only IndexedDB access), sw.js (offline cache), manifest.webmanifest, icon.svg.
Database: "ielts-companion" v1. Stores: profile, kv, attempts, sessions, mistakes, vocab, writing, speaking, evaluations, plans, notes.
Records the dashboard reads: attempts {module: listening|reading|writing|speaking|overall, band, date: ISO}; sessions {day, area, minutes, note}; mistakes {category, frequency}; vocab {status, createdAt}.
Rules: never rename or delete stores; migrate in onupgradeneeded; bump V in sw.js when cached files change; add new files to FILES.
Done (Stage 1): shell, navigation, dashboard, profile, settings, backup/restore, offline cache.
Not built: Stages 2-6.
v1.2: light design tokens, skill colours (.listening/.reading/.writing/.speaking), optional target ("" = not set), dashboard goal editor, month calendar. No upgrade or paywall UI, by owner requirement.

## Stage 2, part 1 (phases 1-2)
- Sidebar badge shows profile.target (single setting; "–" when unset).
- Dashboard Full Mock Test card; #mocks (setup information) and #history (saved attempts) are real pages.
- New js/bank.js: MOCKS array; a mock counts only with all four modules. Adding one lists it, but the exam engine is not built.
- No database change (still v1). Service worker cache ielts-v4.
- Not built: question bank, four practice modules, exam engine, scoring, detailed history, analytics additions.

## Reading (cache ielts-v5, database still v1)
- js/reading.js: mode selection, exam/practice workspace, highlights, notes. Questions, answers and marking now come from the question bank (see "Question bank" below); js/reading-bank.js no longer exists.
- kv keys read:exam / read:practice hold the current attempt (answers, highlights, timer end). attempts rows store score/total with no band.
- Add questions as data in js/qbank/data/ (see "Question bank" below).
- Limits: no full test, band table, difficulty/topic filters; other modules have no mode selection yet. (Stage 2: every Reading passage in the bank is now launchable; see "Reading content stage 2".)

## Shared test library (cache ielts-v6, no database change)
- js/library.js renders #listening, #reading, #writing, #speaking from CFG: header, mode switch, All/Recent tabs, status filter, search, cards, <dialog> selection.
- reading.js exports launch(el,mode,{choice,timed,saved,back}); the exam workspace is unchanged.
- Only Reading Passage 1 (of each Reading test) has content and an engine. To enable another module or part, add content, then extend the availability checks and launch call in library.js.

## Question bank (content stage 1; cache ielts-v7, database still v1)
One structure serves Listening, Reading, Writing and Speaking. Content is data in `js/qbank/data/`; the examination screens ask `js/qbank/index.js` for it and never import a data file.

### Files
- `js/qbank/schema.js`: registry of modules and question types (13 Reading, 11 Listening, 12 Writing, 3 Speaking) and `validatePack()`. Pure, no DOM.
- `js/qbank/index.js`: the API (below). Validates and registers packs, resolves and freezes items.
- `js/qbank/marking.js`: `mark(item, response)` and `norm()`. The only place that decides right or wrong.
- `js/qbank/answer-ui.js`: `renderAnswer()` / `readAnswer()`, one answer interface per answer kind.
- `js/qbank/manifest.js`: list of packs; each is loaded on demand with `import()`.
- `js/qbank/data/reading-01.js`: the migrated Reading content.
- `tests/run.mjs` (Node), `tests/browser.mjs` (Chromium via Playwright), `tests/fixtures/` (synthetic packs for tests only), `tests/legacy/` (untouched copy of the old reading-bank.js), `tools/migrate-reading.mjs` (the one-off migration).

### Records
A pack is `{schema:1, packId, module, version, tests[], units[], items[]}`.
- **test** `{id, module, title}`.
- **unit**: a passage (Reading), section (Listening), task (Writing) or part (Speaking). `{id, module, testId, kind, number, title, topic?, difficulty?, instructions?, timeLimitMinutes?, content?, media?, sharedOptions?, legacyId?, meta?}`. Reading units carry `content.paragraphs`; Listening units carry `media.audio.src` (and may add duration or a transcript reference).
- **item** (one question or prompt): `{id, module, testId, unitId, order, type, prompt, ...}` plus only the fields its type uses:
  - choice types: `options` or `optionsRef` (a key in the unit's `sharedOptions`, e.g. a shared heading list), `answer` (string), `alternatives?`, `hint?`
  - multi-answer choice: `options`, `answer` (array), `selectCount?`
  - completion types: `answer`, `alternatives?`, `wordLimit?`, `hint?`
  - Writing: `criteria` (names a set in `CRITERIA`), `guidance`, `media` for the chart or map
  - Speaking: `cueCard {topic, points[]}`, `prepSeconds`, `speakSeconds` (Part 2); `relatedTo` (Part 3)
  - any type: `difficulty?`, `topic?` (inherited from the unit when absent), `instructions?`, `explanation?`, `marks?` (default 1; number of answers for multi-answer; 0 for Writing and Speaking), `media?`, `meta?`
  - `true-false-not-given` and `yes-no-not-given` need no `options`: the type supplies them.
- The validator rejects unknown fields, fields a type does not use, answers that are not among the options, duplicate ids or orders, and missing units or tests. `register()` is all-or-nothing.

### IDs
Format `<testId>.<unit>.<qNN>`, for example `reading-01.p1.q08`. Unit `reading-01.p1`, test `reading-01`. Never reuse or renumber an id that has been released: saved attempts refer to them.

### API (`import * as Bank from './qbank/index.js'`)
`await Bank.load('reading')` (idempotent) · `getItem(id)` · `getUnit(id)` · `getTest(id)` · `listTests({module})` · `listUnits({module,testId})` · `query({module,testId,unitId,part,type,difficulty,topic,text,ids})` (display order) · `typesIn(filter)` · `answerKey(id)` · `explanation(id)` · `mark(idOrItem, response)` · `register(pack)` · `info()`.

### Answer kinds
`choice` radio, `choice-multi` checkboxes (one mark per correct choice; nothing if more are chosen than required), `text` typed (normalised: trim, lower-case, collapse spaces, one trailing full stop ignored; `alternatives` accepted), `none` (Writing, Speaking: not auto-marked; their own interfaces come in later stages).

### Saved data and compatibility
- No database change: the question bank is code shipped with the app, not stored in IndexedDB, so it is not in backups and cannot be damaged by restore. Backup, restore, Test History and the dashboard read the same stores as before.
- Saved state (`kv` read:exam / read:practice) and attempts still store answers, `wrong` and `ids` by **position** in the question list (0-based), exactly as before. New attempts add `testId`, `unitId` and `qids` (question ids in position order); the position-to-question mapping then comes from `qids`, so reordering or adding questions later cannot corrupt a saved attempt. A saved attempt without `qids` is a pre-bank attempt: it is Passage 1 (`reading-01.p1`) and positions follow the bank's `order`. If a saved attempt refers to a question that no longer exists, the app says so and leaves the data untouched.
- Question-type labels are unchanged for the five types already in use ("True / False / Not Given", "Multiple Choice", "Matching Headings", "Sentence Completion", "Short-answer Questions"), because `byType` in attempts and `mistakes` ids ("reading:<label>") are keyed by them. Do not rename a label that has been used.
- The Practice "question types" choice now uses the type id (`type:true-false-not-given`) instead of the label; it is not stored anywhere.
- `attempts.passage` is still `'p1'` for new rows (the unit's `legacyId`); `attempts.part` is the unit number.

### Adding content
1. Create `js/qbank/data/<pack>.js` (`export default {schema:1, ...}`), copying the shape of `reading-01.js`.
2. Add one line to `js/qbank/manifest.js`.
3. Add the file to `FILES` in `sw.js` and bump `V`.
4. Run `node tests/run.mjs`: the validator reports any mistake with the item id.
A new Reading passage or test needs no engine change to be stored and queried, and (since Stage 2) the Reading library lists and launches every Reading unit in the bank. Listening, Writing and Speaking screens still have no engine.

### Migrated Reading content (reading-01, passage 1 "Keeping the Hours")
Position = the old 0-based question number used in saved attempts.

| Position | Question id | Type | Question | Accepted answer(s) |
|---|---|---|---|---|
| 0 | `reading-01.p1.q01` | true-false-not-given | Sundials could not be used to tell the time at night. | True |
| 1 | `reading-01.p1.q02` | true-false-not-given | The length of a daytime hour was the same all year in many societies. | False |
| 2 | `reading-01.p1.q03` | true-false-not-given | Water clocks were more costly to build than sundials. | Not Given |
| 3 | `reading-01.p1.q04` | multiple-choice | One problem with water clocks was that | the flow rate was not constant |
| 4 | `reading-01.p1.q05` | multiple-choice | According to the writer, early mechanical clocks mattered mainly because they | coordinated community life |
| 5 | `reading-01.p1.q06` | matching-headings | Choose the heading for paragraph 4. | A shared clock for travel |
| 6 | `reading-01.p1.q07` | matching-headings | Choose the heading for paragraph 5. | Objections that faded slowly |
| 7 | `reading-01.p1.q08` | sentence-completion | Keepers corrected early mechanical clocks with the help of ______. (ONE WORD) | sundials / sundial |
| 8 | `reading-01.p1.q09` | sentence-completion | Some public clocks showed two times by having two ______. (NO MORE THAN TWO WORDS) | minute hands |
| 9 | `reading-01.p1.q10` | short-answer | In which decade did British railways begin adopting London time? (ONE NUMBER) | 1840s |

### Running the tests
`node tests/run.mjs` (Node 18+, no installs). `node tests/browser.mjs <old-app-folder> <new-app-folder>` needs Playwright with Chromium; it runs the old app, saves data, then upgrades to the new build in the same browser profile.

### Not built in Stage 1
Reading passages 2 and 3, any Listening/Writing/Speaking content or engine, the Full Mock Test engine, the practice/exam UI for question types without content (the interfaces exist and are tested with synthetic items only), and a user-import path for question packs (Personal Library, later).


## Reading content stage 2 (reading-02; cache ielts-v8, database still v1)
First complete new Reading passage: **Academic Reading Test 2, Passage 1, "The Return of the River Engineers"** (Environment, Medium, 760 words, six paragraphs A-F, 13 questions, 20 min). Test `reading-02`, unit `reading-02.p1`, ids `reading-02.p1.q01` to `q13`. Content is only data: `js/qbank/data/reading-02.js`, one line in `js/qbank/manifest.js`, one entry in `sw.js` FILES. `reading-01.js` is byte-identical to Stage 1 (a test checks its SHA-256).

### Question groups (item `instructions` holds the group text; `meta.paragraph` and `meta.evidence` name the supporting paragraph and the exact quoted text)
| Q | Type | Answer |
|---|---|---|
| 1-4 | matching-information (A-F, letters reusable) | D, A, F, C |
| 5-8 | true-false-not-given | True, Not Given, False, True |
| 9-10 | multiple-choice (4 options) | third option, first option (see data file) |
| 11-13 | summary-completion (ONE word; one summary, one gap per question) | leaky, peak (alt: height), clearer |

### Changes to the Reading module (small, additive; reading-01 behaves as before)
- `js/library.js`: one card per Reading unit (`Bank.listUnits`), each with its own status, last score, dialog, question-type list, Retry and time limit. Pre-bank attempt rows (no `unitId`) count as `reading-01.p1`.
- `js/reading.js`: `slot(mode, unitId)` is the `kv` key of a passage's current attempt. `reading-01.p1` keeps `read:exam` / `read:practice`; every other passage uses `read:exam:<unitId>` / `read:practice:<unitId>`, so starting one passage never replaces another's saved attempt. Exam mode is detected with `startsWith('read:exam')`.
- `js/reading.js`: if an item has `instructions`, they are shown above the prompt (class `gi`). If a unit has `meta.paragraphLabels: 'letters'`, each paragraph gets `data-label="A"...` (drawn by CSS `::before`, so highlight offsets are unaffected). Both are opt-in; reading-01 has neither.
- `js/app.js` Test History: attempts of tests other than `reading-01` read "Passage 1 (Test 2), exam".
- `css/styles.css`: styles for `.gi` and the paragraph letter; radio/checkbox inputs in the question panel no longer inherit the global `input{width:100%}` (options now sit beside their label; this also affects reading-01's options).
- Attempt rows for new passages store `testId`, `unitId`, `qids`; `passage` is the unit id (no legacy id). `byType` and `mistakes` use the type labels ("Matching Information", "Summary Completion" are new labels; existing labels untouched).

### Tests
`node tests/run.mjs` runs the Stage 1 tests (updated for two Reading tests) and `tests/reading-02.mjs` (content, answer keys, evidence, marking, slots, reading-01 unchanged). `node tests/browser.mjs <previous-app-folder> <new-app-folder>` upgrades a Stage 1 profile to the new build and then exercises Test 2 in Exam and Practice mode, saved attempts, backup/restore and offline.

### Known limits
- The Reading engine has no per-group layout: a summary with several gaps is shown as the same summary text in each of its questions (the gap being asked is named). A real shared summary view needs a small engine change (render group content once).
- Typed answers are matched exactly after normalisation (case, extra spaces, one trailing full stop). The word limit is stated in the instructions but not enforced by marking; list valid variants (spelling, plural) in `alternatives`.
- Only Passage 1 exists in each test; Passages 2-3, Full Reading Test, band conversion and other modules are not built.


## Reading layout stage (Exam Mode grouped layout; cache ielts-v9, database still v1)
Exam Mode now looks like the computer-delivered IELTS Reading test: passage on the left, **all question groups on the right**, each panel scrolling on its own. Practice Mode is unchanged (one question at a time, hints, Check answer). No change to the question-bank schema, marking, content, saved-data shape, Listening, Writing or Speaking.

### What changed
- `js/reading.js` (`workspace`): the `exam` flag now selects between two renderers that share one state object `s`.
  - Practice: `show(i)` as before.
  - Exam: `examQs()` renders once; `go(i)` scrolls to a question; the panel is never re-rendered while typing, so focus and the caret are kept.
- `js/qbank/answer-ui.js`: `renderAnswer(item,value,name='a')` and `readAnswer(item,box,target,name='a')` take an optional input name (defaults keep Practice markup identical; the grouped layout passes `a<position>` so radio groups stay separate). New `renderMatch()` draws a drop-down for matching questions.
- `css/styles.css`: appended block "Reading Exam Mode: grouped questions…" (all selectors scoped to `.exam.grouped`, `.qg`, `.q`, `.gut`, `#nums .ng`). `sw.js`: cache `ielts-v9`.

### Grouping rule (from existing metadata; nothing is added to the bank)
Consecutive questions with the same `type` **and** the same `instructions` form one group. Heading = "Questions a–b" (numbers come from the position in the attempt, so they are always continuous) + the type label. The group text is the item's `instructions` with a leading "Questions N–M." removed (the heading already says it). Items with no `instructions` (all of reading-01) get standard wording for their type from `DEFAULT_INS` in reading.js (UI wording only). If an author wants different wording or to split two groups of one type, set `instructions` on the items.

### Answer controls in Exam Mode
| Type | Control |
|---|---|
| true/false/not given, yes/no/not given, multiple choice | radio buttons (multi-answer: checkboxes) |
| matching headings / information / features / sentence endings | drop-down per question; headings/features/endings also get a "List of …" box above the group (letters-only lists are not repeated) |
| sentence completion | text input inside the sentence where the prompt has `______`, otherwise below it |
| summary completion | the summary is drawn **once** per group with an input in each gap (removes the old "same summary in every question" limit). Falls back to one block per question if the prompt text is not the same in every item or its gap count differs from the group size |
| short answer and other completion types | text input |
The stored response is exactly what Practice stores (option text or typed text), so marking, results and saved attempts are unchanged.

### Panels, divider, navigation
- `.split` is two flex children with `overflow:auto`; the page itself never scrolls. A divider (`.gut`, `role=separator`) sits between them: drag with the mouse/touch pointer or use Left/Right arrow keys; passage width is limited to 25–75% and is not remembered between sessions. It replaces the native resize handle in Exam Mode only.
- Footer navigator: question buttons in group clusters; answered = underlined (`done`), current = outlined (`aria-current`). Clicking a number (or Next/Previous) scrolls the right-hand panel to that question and focuses its control; no question is ever hidden. Focusing any control makes it the current question.
- Screens up to 700 px wide: passage stacked above questions (38% height, resizable no longer; divider hidden), compact header/footer, no horizontal overflow.

### Compatibility
- Saved state, attempts, `qids`, positions, timer (`end`), highlights/notes (`marks`), backup/restore, Test History and offline are untouched. A legacy `read:exam` record with no `qids` resumes in the grouped layout with its answers (test L1).
- Submission is unchanged (two-click confirmation, `submit()`).

### Tests
`node tests/reading-layout.mjs <app-folder> [screenshot-folder]` (Playwright; 18 checks on Test 1 and Test 2, desktop and mobile). `node tests/run.mjs` (Node) updated only for the cache version. `tests/browser.mjs` is the Stage 1→2 upgrade suite: its Exam steps assume the old one-question-per-screen Exam Mode and its cache/version checks are tied to v7→v8, so those steps are superseded by `reading-layout.mjs`; its other steps (upgrade, backup/restore, offline, history, console errors) remain valid.

### Known limits
- Passage width set by the divider is not persisted. Practice Mode still shows a multi-gap summary once per question, as before.
- Drop-downs are used for matching (not drag-and-drop). Question groups are inferred from type + instructions; there is no explicit group id in the schema (by design: schema unchanged).

## Reading library: one card per test, Back button (cache ielts-v14)
- Reading shows one card per test. Exam Mode on a 3-passage test is always the full test with one 60-minute timer; Practice Mode opens a dialog with a passage picker, question types and retry.
- Opening a test pushes one history entry; browser Back (popstate) saves and returns to the test list. Save and leave / Back to Reading call history.back() so no stray entry is left.
- The Highlight / Add Note / Save word bar closes on outside click or Escape; the note editor stays until Save, Remove or Close.

## UI redesign: shell + Vocabulary Bank (cache ielts-v15, no data change)
- css/styles.css: colour tokens (--bg #F8FAFC, --panel #fff, --line #E2E8F0, --acc #4F46E5, hover --acc-h #4338CA), font tokens (--f-ui Inter, --f-head Plus Jakarta Sans, --f-bn Hind Siliguri; loaded from Google Fonts in index.html, with system fallbacks offline), dark-mode token set, sidebar pill/"Soon" badges, mobile drawer with scrim (#scrim).
- js/vocab.js: only the presentation layer changed. Storage (DB 'vocab' store), addWords/schedule/isDue, quiz generation, import/export are untouched. Words are cards with expand/collapse; Add/Edit uses a <dialog> modal (main fields + "More details"); Import/Export live in the Data menu; audio uses speechSynthesis (en-US/en-GB, choice kept in localStorage 'vocabAccent'), disabled when unsupported.
- Status labels are display-only: stored `unfamiliar` = "Learning", `learned` = "Mastered". The card action cycles New → Learning → Mastered → New without counting as a review.

## UI redesign: Dashboard (cache ielts-v16, no data change)
- js/app.js `dashboard()` and `mockCard()`: markup only. Same data reads (profile, attempts, sessions, vocab, mistakes), same goal form (#gf, #gt, #gd) and session form handlers. `goal()` now draws a div progress bar (role=progressbar) instead of <progress>.
- Header: welcome + streak pill, target band / exam date / Save in one control card. Mock test card has a gradient top bar, a 4-module strip and a footer with actions. Module tiles use per-module colour (--c) for the icon badge and Practice button; "Soon" pill on modules without practice.

## Module hub redesign (cache ielts-v17, no database change)
- `js/library.js` is still the single hub for #listening, #reading, #writing and #speaking; only its markup and the "Shared module hub" block in `css/styles.css` changed. Storage keys, `slot()`, `launch()` calls, status logic and the `[data-open]`, `[data-resume]`, `[data-start]` hooks are unchanged.
- Layout: header (icon badge, eyebrow, title, subtitle) > Exam/Practice segmented toggle > All Tests/Recent tabs > one filter toolbar (search, Topics/Books, status, Clear) > 3-column card grid (2 below 1180px, 1 below 700px).
- Card: status pill (In progress amber, Available slate, Completed emerald), title, "Exam/Practice · Module", counts line, bulleted passage list, latest-attempt line, footer button pinned to the bottom (solid Indigo "Resume or choose" when in progress, outline "Choose test" otherwise).
- Completed pill shows "Band X" only for a finished 40-question test, estimated with the standard Academic Reading raw-score table (CFG-level `BANDS` in library.js). A single passage has no band, so it shows the raw score (e.g. 11/13). The dashboard still ignores Reading attempts as before: nothing is written to `attempts`.
- A module with no tests (Listening, Writing, Speaking today) shows one empty-state card with its structure line from `CFG[module].stats` and a "View options" button for the existing dialog. Adding tests later: build `cards` for that module like Reading does.
- Topic/Books filter groups tests by the text before " · " in the title ("Cambridge IELTS 10"); others fall under "Original practice". Search also matches passage titles.
- Tests: `tests/run.mjs` expects cache `ielts-v17`; `tests/browser.mjs` no longer compares Listening/Writing/Speaking HTML byte-for-byte with the previous version, and expects "Latest: 11/13" instead of "Last score 11/13".

## Vocabulary Bank: expanded starter pack + synonym/antonym pills (cache ielts-v18)
- js/vocab-data-expanded.js: 345 Band 7.0–9.0 rows (word|ipa|pos|bengali|example|synonyms|antonyms|topic|band). js/vocab-data.js is unchanged. `STARTER` in vocab.js = original 50 + expanded rows, de-duplicated by lowercase word (395 words). The "Add starter words" button adds only words not already saved and never overwrites existing records.
- Storage schema is unchanged (IndexedDB 'vocab': pos, bn, ex, syn, ant as "a; b; c" strings). New optional field `band` (string, e.g. "8.5"), shown as a Band badge. `norm()` also accepts the long names bengali / partOfSpeech / example / synonyms / antonyms (arrays or text), so JSON files in that shape import cleanly; older JSON without them still imports.
- Expanded card shows Synonyms (green) and Antonyms (rose) pills under the example; a row is hidden when empty. Add/Edit modal: comma-separated Synonyms / Antonyms (and Band) under "More details". Export JSON also writes `synonyms` and `antonyms` arrays next to `syn` / `ant`.
- New topic "Language & Thought" added to the topic filter and form.
- tests/vocab.mjs updated (starter count is read from the module) with pill, modal and import checks.

## Grammar Academy (cache ielts-v19, database still v1)
Route `#grammar` is now live (stage 1; the sidebar "Soon" tag is gone). Lessons are data; the screen is `js/grammar.js`, loaded on demand by the router like `vocab.js`.
- `js/grammar-data.js`: pillars, band tags, book labels, `LESSONS` (merged from `js/grammar/tenses.js`, `clauses.js`, `usage.js`), and `check(exercise, response)` / `norm()`, the only place that decides right or wrong.
- Lesson: `{id, p (pillar), band ('6.5'|'7.0'|'7.5+'), title, bnTitle, src ('b1'|'b2'|'both'), refs, rule, bn, formula[], examples[{en,ctx}], mistakes[{x,o,why}], ielts{w,s}, b1[], b2[], ex[]}`. Lesson ids are saved in progress: never rename or reuse one.
- Exercise types: `fill` (typed), `choose` (options, `a` = index), `error` (tap the wrong segment, `a` = index, `fix` text), `transform` (typed; learner can confirm an equivalent answer). Each has `e` (explanation); `alt` lists accepted variants. Matching ignores case, curly quotes, spacing, one final stop and commas.
- Book content is written in this app's own words with original examples; `refs` and the Compare books tab point to where Book 1 (English Grammar in Use) and Book 2 (English Sentence Builder) teach each topic.
- Storage: `kv` record `grammar:progress` = `{lessons:{[id]:{done, doneAt, tries, right, res}}}` (included in backup/restore). A wrong answer adds 1 to `mistakes` row `grammar:<lessonId>` (category "Grammar: <title>"). Filters live in `localStorage` key `grammar:filters`. A lesson completes automatically at 75% correct, or by the manual button.
- CSS: `.gram` block at the end of `styles.css` (prefix `g-`/`g`; `.gbar` is the existing Reading bar and is not reused).
- Tests: `tests/grammar.mjs` (loaded by `tests/run.mjs`).

## Vocabulary read-aloud (cache ielts-v21)
Example sentences, synonym and antonym lists, and each synonym/antonym pill have speaker buttons (data-a="say", text in data-t) using the same speechSynthesis voice and US/UK accent setting as the word button. Flashcard backs have them for the example, synonyms and antonyms.

## Browser Back / history model (cache ielts-v20)
- `js/nav.js` owns history. Every entry the app creates has state `{d}`: 0 Dashboard, 1 main page of a section, 2+ a deeper view (a Grammar lesson, a Reading exam/practice page).
- Back from a deeper view returns to the section's main page; Back from a section's main page returns to the Dashboard. Section-to-section moves (sidebar or in-page `#links`) replace the current entry instead of stacking, so the entry under any section is always the Dashboard. A first visit on `#section` gets a Dashboard entry inserted below it.
- A screen with a deeper view calls `enterSub()` when it opens one and closes it on `popstate` (`subDepth()<1`) or with `history.back()`. Do not call `history.pushState` or set `location.hash` directly. Use `go(route)` from `nav.js` for programmatic navigation.

## Tips & Tricks (cache ielts-v24, database still v1)
Route `#tips` (and `#tips-listening|reading|writing|speaking`, which opens that module's tab) is live; sidebar link sits in the Masterclass group with no "Soon" badge. Quick links: a "Tips & Tricks" button in every module hub header (library.js) and a link under each dashboard module tile.
- `js/tips-data.js`: `TIPS[module] = {name, intro, bn, tips[{id,t,steps[],trap}]}`. Tip ids are saved in progress: never rename or reuse one. Advice only; no statistics.
- `js/tips.js`: loaded on demand by the router. Progress in `kv` record `tips:progress` = `{done:{[tipId]:true}}` (in backup/restore).
- Speaking tab only: `speakingCriteria()` (4 criteria cards, directly under the banner) and `speakingPron()` (pronunciation tips and common mistakes, under the numbered tips) in `tips.js` render `SPEAKING_EXTRA` from `tips-data.js`. Read-only, no saved state; `TIPS` is unchanged.
- CSS: "Tips & Tricks" block at the end of `styles.css`. The global `.card p>b{float:right}` rule used to push the Common trap label right; `.card .trap>b` now resets it. Tests: `tests/tips.mjs`.
- Reading tab sub-switcher (cache ielts-v27): `Tips & Strategy` (default; the existing five tips with Common trap boxes, Bengali note and Mark as tried), `Question Types` and `Examples`. Content lives in `READING_EXTRA` (`qtypes[]`, `examples[]`) in `tips-data.js`; `readingQTypes()` and `readingExamples()` in `tips.js` render it. Read-only, no saved state; `TIPS` and tip ids are unchanged. Model answers sit behind a `<details>`. CSS: block "Tips & Tricks · Reading sub-tabs" at the end of `styles.css` (`.trq`, `.trx`, `.tpass`). Tests: `tests/tips.mjs`.
- Speaking tab sub-switcher, extended (cache ielts-v28): `The 4 Speaking Criteria`, `Pronunciation Tips & Common Mistakes`, `Other Tips` (default, unchanged) plus `Common Topics` and `Examples`. Content is `SPEAKING_EXTRA.topics` (`part1` 8 groups, `part2` 4 groups with a bullet `pat`, `part3` 4 groups; each part has a Bengali `bn`) and `SPEAKING_EXTRA.examples[]` (`{id,part,type,q|cue,thin?,answer[],notes[],own,bn}`; Part 1 and 3 carry a `thin` short answer to contrast with, Part 2 carries a `cue` card). `speakingTopics()` and `speakingExamples()` in `tips.js` render them. Read-only, no saved state; `TIPS`, tip ids, `criteria` and `pron` are unchanged. Model answers sit behind a `<details>`. The switcher gets class `tsub-many` when it has more than four buttons so it wraps on narrow screens. CSS: block "Tips & Tricks · Speaking sub-tabs" at the end of `styles.css` (`.ttop`, `.tcue`, `.tthin`). Tests: `tests/tips.mjs`.
- Speaking `Other Tips` (cache ielts-v34): tips `s6`–`s12` add Part 2 preparation and extension, the Part 3 flow and exam-pressure tactics. A tip may have optional `ex` (example) and `bn` (Bengali takeaway).

## Study Planner, part 1: shell + header (cache ielts-v39, database still v1)
Route `#planner` is live (the sidebar "Soon" badge and the "Planned for Stage 4" screen are gone: `SECTIONS` stage is now 1). Built in four parts; this is part 1. Parts 2-4 are empty containers only.
- `js/planner.js`: entry, loaded on demand by the router (`planner(el,{toast,getProfile,onProfile})`). Renders the header host plus three slots: `[data-slot="today"]` Today's Study Plan (part 2), `[data-slot="timer"]` Focus Timer (part 3), `[data-slot="week"]` Weekly Overview (part 4). A later part replaces the `.empty` placeholder inside its slot.
- `js/planner/store.js`: settings and pure helpers (no DOM; tested in Node). `js/planner/header.js`: the header UI. Both use `js/db.js` only (no localStorage).
- Reads: `profile/me` (`name`, `target`, `examDate`, `dailyMinutes`) and `sessions` (`{day, minutes}`; today's minutes = sum where `day` is today's local date key, the same key the Dashboard writes).
- Writes: **target band and exam date go to `profile/me`** with the same record the Dashboard goal form writes (`{...profile, target, examDate}`; `""` = not set), so Dashboard, Profile and the sidebar badge stay in sync. **Daily goal and active days go to `kv` record `planner:settings`** = `{id, dailyMinutes: number|null, activeDays: [1..7]}` (ISO weekday, Mon=1 ... Sun=7; at least one day is always active; default is all seven). Included in backup/restore/erase like other kv records. No database change.
- Daily goal rule: `planner:settings.dailyMinutes` if set, else the profile's `dailyMinutes` (read-only fallback, never copied), else "Not set". The Dashboard "Today's goals" bar still uses the profile value; the two are independent once the planner goal is saved.
- Active Study Days: Mon-Sun toggles, saved on every click. A day that is off is a rest day: it must not be counted as missed by later parts (use `isActiveDay(settings, date)` from `store.js`).
- Event for later parts: after any save the header dispatches a bubbling `planner:change` on its host, `detail = {profile, settings, goal, todayMinutes, active}`.
- Validation (`validate()`): target empty or 4-9 in 0.5 steps; exam date empty or a real date (past dates allowed, shown as "Date passed"); goal whole minutes 5-720. Nothing is saved when any field is invalid.
- CSS: block "Study Planner · part 1" at the end of `styles.css` (prefix `pl-`; tokens only, so dark mode follows). The 3px top strip uses the four module colours.
- Tests: `tests/planner.mjs` (loaded by `tests/run.mjs`; run it alone with `node tests/planner.mjs`, because the summary of `run.mjs` does not count the suites it imports at the bottom).
- Not built: today's recommendations, the focus timer (and logging its minutes to `sessions`), the weekly grid, missed-day logic.

## Study Planner, part 2A: Today's Study Plan, manual tasks (cache ielts-v40, database still v1)
Fills the `[data-slot="today"]` slot from part 1. Manual tasks only; there is no recommendation engine yet (part 2B). Nothing outside the Today slot changed.
- Files: `js/planner/today.js` (UI, new), task helpers appended to `js/planner/store.js` (pure, Node-tested), one line each in `js/planner.js` (calls `today(slot,{toast})`) and `sw.js` (file added to the cache list, version v39 -> v40). CSS block "Study Planner · part 2A" at the end of `styles.css`.
- Storage: ONE `kv` record `planner:tasks` = `{id:'planner:tasks', day:'YYYY-MM-DD', tasks:[...]}` (same pattern as `planner:settings`, so backup, restore and erase include it; no database change). Opening the page writes nothing; every add, check, edit, delete and reset saves at once (optimistic, rolled back with an error toast if the write fails). Stored data is cleaned on load (`normTasks`): damaged rows are dropped, never fatal.
- Task: `{id, title, module, description, durationMin, completed, isCustom, route, createdAt}`. `module` is listening | reading | writing | speaking. `isCustom` is true for typed-in tasks (part 2B will add generated ones with false). `route` is the page the task belongs to (`#reading` etc.); it is stored for later parts and not shown as a link yet. `createdAt` is `Date.now()`. Limits: title 1-80 characters, note up to 200, `durationMin` whole minutes 5-240.
- Actions: add custom task (title, module, minutes, optional note), check/uncheck, edit title and minutes only, delete (asks first, inline), Reset checklist (unchecks every task and keeps the tasks; disabled when nothing is checked). Checking a task does NOT log minutes to `sessions`; that belongs to the timer part.
- New day: `day` is the local date the checklist was last used. On a different day the tasks are kept and shown unchecked (`rollover` in `store.js`; also applied if the page stays open past midnight). Nothing is deleted by the date change.
- Colours: the existing module classes (`.listening` green #059669, `.reading` blue #2563eb, `.writing` orange #d97706, `.speaking` purple #7c3aed) set `--c` for the row's left strip and dot. Module name is always written out, so colour is never the only cue.
- Event for later parts: after every save `today.js` dispatches a bubbling `planner:tasks` on the slot, `detail = {tasks, total, done, plannedMin, doneMin}` (next to part 1's `planner:change`).
- Tests: Node tests added to `tests/planner.mjs`; browser test `tests/planner-today.mjs` (`node tests/planner-today.mjs [screenshot-folder]`, needs Playwright + Chromium).
- Not built: recommendations / generated tasks, linking tasks to practice pages, the focus timer, the weekly overview, any link between ticking a task and `sessions`.

## Study Planner, part 2B: study summary helper (cache ielts-v41, database still v1)
A read-only helper that turns saved learning data into one plain object. **No UI change and no storage change**: nothing in the planner page calls it yet; part 2C (recommendations) and later parts will.
- File: `js/planner/summary.js` (one new file; `sw.js` FILES + version v40 -> v41). No DOM, no writes. `loadSummary({now?})` reads five records and returns `buildSummary(input, now)`; `buildSummary` is pure and is what the Node tests call. Reads: `profile/me`, `kv bands`, store `vocab`, `kv phrases`, `kv tips:progress`. One unreadable record never stops the others: that source is listed in `errors` and its numbers are `null`.
- Rule for every number: **absent = 0, not tracked or unreadable = null, never invented.** There are no due dates, review dates or other dates in the output; `generatedAt` is the only timestamp.

### Output (JSON-safe)
`{version, generatedAt, bands, vocab, phrases, tips, errors}`
- `bands`: `{hasData, target:{value,source}, savedEstimates, modules:{listening|reading|writing|speaking:{label, assessed, band, reason, gap, meetsTarget}}, assessed[], unassessed[], weakest:{band, modules[], allEqual}|null, overall:{band, gap, meetsTarget}|null}`.
  - `target.source`: `profile` (saved), `app-default` (no saved target, so the app's own default of 8 that the header and Dashboard also show) or `null` (field emptied = not set, or invalid). `gap` = target - band, never below 0; `meetsTarget` says whether it was reached. With no target, gaps are `null` but `weakest` still works.
  - **Assessed means real evidence.** The engine starts every slider at 6.0 and saves all four on the first edit, so a stored 6.0 can be a slider nobody touched. A module counts only if its value is not 6.0, or if the learner has saved at least one estimate (they saw all four values and kept them). Otherwise `assessed:false`, `band:null`, `reason:'untouched-default'`. Other reasons: `no-engine-data`, `invalid-value` (not a number from 0 to 9 in half steps), `read-failed`.
  - `weakest` needs at least two assessed modules (one has nothing to be weaker than); ties list every tied module in Listening, Reading, Writing, Speaking order. `overall` exists only when all four are assessed (same rounding as the engine); it is never averaged from fewer.
  - Only the engine's own record is read. Reading Passage results are not (they store raw scores, no band), and `attempts` rows with a band are not used because nothing writes per-module bands there yet.
- `vocab` and `phrases` share one shape: `{available, total, new, learning, difficult, mastered, reviewReady, byRegister, registerBasis}`. Status labels follow the pages: stored `new` (or missing) = New, `unfamiliar` = Learning, `difficult` = Difficult, `learned` = Mastered. `new + learning + difficult + mastered = total`; `reviewReady` is a separate lens.
  - **Vocabulary**: `reviewReady` = status is not New AND the learner's own review saved a numeric `due` that has arrived (`due <= now`). Words with no saved due time are never review-ready; they are counted in `unscheduled`. This is **stricter than the Vocabulary page's "Due now" tile** (`isDue`), which also counts every never-reviewed word, so right after "Add starter words" the tile shows all of them and `reviewReady` shows 0. If the stricter rule is not wanted, it is the one line `ready=...` in `vocabBlock`.
  - Vocabulary has no register field. `byRegister` uses the two register-like **topics**, `Speaking` and `Academic Writing` (`registerBasis:'topic'`), and `Neutral:null` (not tracked). A word in any other topic is in the totals only.
  - **Phrases**: totals come from the shipped list (`phrases-data.js`); untouched phrases are New, as the tab shows them; saved entries for phrases that no longer exist are ignored. `byRegister` has `Speaking`, `Neutral`, `Academic Writing` (`registerBasis:'register'`) and adds up to `total`. The tab has no Difficult status and no review schedule, so `difficult` and `reviewReady` are `null`, at every level. `hasProgress` = any Learning or Mastered.
- `tips`: `{available, progressAvailable, totalTips, totalTried, modules:{listening|reading|writing|speaking:{name, route:'#tips-<module>', tips, tried, untried, sections:[{key,label,count}], forWeakest}}}`. Counts come from `tips-data.js`; `tried` counts only ids that still exist. `sections` are the sub-tabs that have content (Reading: Question Types, Examples; Writing: 4 Writing Criteria, Examples; Speaking: criteria, pronunciation, Common Topics, Examples), keys as in `tips.js`. `forWeakest` is true for the modules in `bands.weakest`.

### Tests
`tests/planner-summary.mjs` (16 Node tests; loaded by `tests/run.mjs`, or `node tests/planner-summary.mjs`): empty data, no invented dates, target rules, untouched sliders, ties, gaps, invalid values, vocabulary due logic and register split, phrases, tips, unreadable sources, purity, and **drift guards** that read `bands.js`, `vocab.js`, `phrases.js`, `tips.js` and `app.js` so a renamed key, status, default or register fails a test instead of giving wrong counts. `tests/planner-summary-browser.mjs` (`node tests/planner-summary-browser.mjs`; Playwright + Chromium, 12 checks): builds the data through the real UI, compares the summary with what the engine and the Progress tab display, checks that reading it writes nothing, survives backup/restore and damaged records.
- Not built: calling the helper from the planner page, recommendations or generated tasks (part 2C), per-module Band Score Engine history, any change to `bands.js`, `vocab.js` or `phrases.js`. A small later improvement would be for `bands.js` to record which sliders the learner actually moved; the summary would then not need the untouched-default rule.

## Study Planner, part 2C-1: recommendation engine (pure module, not wired to the page yet)
- File: `js/planner/recommend.js` (no DOM, no storage, no clock; imports only `store.js` constants and `summary.js` constants). Added to the `sw.js` file list, cache v41 -> v42. No database change, no UI change.
- Call: `recommend(summary, dailyGoalMin)`; `summary` is the part 2B object (`loadSummary()` / `buildSummary()`), the goal is `effectiveGoal(settings, profile)` from `store.js`.
- Output (JSON-safe): `{version, generatedAt, status:'ok'|'empty', goalMin, plannedMin, unallocatedMin, focus:{type, module, band, gap, reason}, tasks[], notice, notes[]}`. Each task has the planner task fields (`id, title, module, description, durationMin, completed:false, isCustom:false, route, createdAt`) plus `kind` (assessment|focus|vocabulary|phrases), `reason`, `register`, `count`. Ids are stable (`rec-focus-writing`, `rec-vocabulary-speaking`, ...), so a later part can save them as they are.
- Order and rules: (1) the weakest assessed module (ties rotate by the day of `summary.generatedAt`); (2) nothing assessed = one initial-assessment task to `#bands` plus notice `no-module-data`; one module assessed = practise it and add an assessment task for the rest; (3) Vocabulary and Phrases revision tasks only when revision counts exist (vocabulary: due words, else Learning + Difficult; phrases: Learning). New items and unreadable records never create a task (unreadable adds a note).
- Registers: the lead module picks `Speaking` (Speaking), `Academic Writing` (Writing) or `Neutral` (Reading, Listening). The task is scoped to that register only if it has revision items, else it uses all items. Vocabulary has no Neutral (null in the summary), so a vocabulary task never gets one. Revision tasks take the matching module (Speaking / Writing register) or the lead module for their colour.
- Sizing: total never above the goal; every task is a multiple of 5 min (min 5); focus = 60% of the goal when other tasks exist (all of it otherwise), capped at 60; vocabulary 2 words/min, cap 20; phrases 1/min, cap 15; assessment 15 (none yet) or 10 (some missing); at most 4 tasks. A large goal is not filled up: `unallocatedMin` reports the free time.
- Routes used (all exist): `#reading` (Reading practice is built), `#tips-<module>` for modules whose practice is still "Soon" (`PRACTICE_BUILT` lists the built ones; a test compares it with `SECTIONS` in `app.js`), `#bands`, `#vocabulary` (Phrases & Idioms is a tab there), `#planner`.
- Notices: `{code, level:'info'|'warning', title, message, action:{label, route}|null}` with codes `invalid-goal`, `invalid-summary`, `no-module-data`, `module-data-unavailable`. An invalid goal wins over every other notice; a bad or missing summary never throws.
- Tests: `tests/planner-recommend.mjs` (19 Node tests, also loaded by `tests/run.mjs`; run alone with `node tests/planner-recommend.mjs`). No browser test was added or run.
- Not built (later 2C parts): calling `recommend` from the page, saving generated tasks into `planner:tasks`, a notice UI, per-day regeneration rules.

## Study Planner, part 2C-2: Regenerate recommendations in Today's Study Plan
- UI: a **Regenerate recommendations** button in the Today's Study Plan header (and a **Generate recommendations** button in the empty state). Generated tasks show a "Recommended" chip and an "Open →" link to their existing route. An inline notice (`#pl-notice`, role `status` for info, `alert` for warning, dismissible, with an action link when the notice has one) shows the engine's notice payload.
- Files: `js/planner/regen.js` (NEW, pure merge rules, Node-tested), `js/planner/today.js` (button, notice, chip/link, `regen()`), `js/planner.js` (passes `getProfile` to `today()`), `js/planner/store.js` (`edited` flag), CSS block "Study Planner · part 2C-2", `sw.js` (v42 -> v43, `regen.js` added). No database change: tasks still live in the one `kv` record `planner:tasks`.
- Flow: click -> load `summary.js` and `regen.js` on demand -> read summary, planner settings and profile -> goal = `effectiveGoal(settings, profile)` -> `regenerate(st.rec.tasks, summary, goal)` -> if `changed`, ONE save through the existing optimistic `commit` (rolled back with an error toast if the write fails); otherwise no write, only a message. The list used is the one in memory at that moment, so a task added while the data loaded is kept.
- `regenerate(tasks, summary, goalMin)` returns `{status:'changed'|'unchanged'|'blocked', changed, tasks, added[], refreshed[], removed[], skipped[{id,reason}], notice, message, goalMin, remainingMin, plan}`.
- Safety rules: custom tasks (`isCustom !== false`) are never removed, edited or reordered; completed tasks are never overwritten, moved or removed; a recommended task the learner edited (`edited:true`, set by `editTask` on generated tasks only) is theirs and is kept; only generated (`rec-...`), unchecked, unedited tasks are replaceable (refreshed in place, keeping position and `createdAt`, or dropped when no longer recommended; new ones are appended). No duplicates: skipped when the same id is already kept (`already-done` / `already-listed`) or a kept task has the same module and title (`duplicate`). A repeat run is a no-op ("Already up to date").
- Sizing: the engine is asked for `goal - minutes of kept tasks`, so the list never grows past the daily goal. When nothing is free the result is notice `goal-full` (info) and no task is added; unchecked recommendations that no longer fit are removed (custom and completed tasks never).
- Warnings change nothing: `invalid-goal` (link to `#planner`), `invalid-summary` and `module-data-unavailable` return `status:'blocked'` with the list untouched, so a read error never wipes recommendations. `no-module-data` (info) still adds the initial-assessment task and shows its notice.
- Tests: `tests/planner-regen.mjs` (15 Node tests, also loaded by `tests/run.mjs`; run alone with `node tests/planner-regen.mjs`). No browser suite was added or run; the click flow was checked once with a throwaway DOM script that is not part of the project.
- Not built: automatic regeneration on page load or on goal/target change, an undo for Regenerate, the Focus Timer and Weekly Overview slots (parts 3 and 4).

## Study Planner, part 2C-3: empty-data notice (cache ielts-v44, database still v1)
- When `#planner` opens, `today.js` runs one quiet, **read-only** check (`recheck(false)`): it loads `summary.js` and `regen.js` on demand, reads saved progress and calls `emptyDataNotice(summary)`. If no module has a saved band estimate (the engine's own `no-module-data` rule, so untouched default sliders count as no data), the engine's notice "No module data yet" appears in the existing `#pl-notice` box with **Check again**, an **Open Band Score Engine** link (`#bands`) and **Dismiss**. Nothing is written; no scores, counts or dates are shown.
- `emptyDataNotice(summary)` (in `regen.js`, pure) returns the engine's `no-module-data` notice or `null`. Bad summaries and unreadable band data return `null`, so the page never raises an alarm on open.
- Dismiss hides it for the current page visit only (in memory; nothing is stored). It returns on the next visit to `#planner` while there is still no data. A later Regenerate click shows its own notice as before.
- Check again re-reads saved progress: data found -> notice removed and toast "Module data found."; still empty -> notice stays and toast says so; read failure -> error toast, notice unchanged. A notice from Regenerate (or a dismissal) always wins over a slow quiet check on open.
- Regenerate safety rules are unchanged and re-verified by `tests/planner-regen.mjs` (custom tasks never deleted, completed never overwritten, no duplicates, repeat run is a no-op).
- Files: `js/planner/regen.js` (+`emptyDataNotice`), `js/planner/today.js` (+`recheck`, button, `checking`/`dismissed` state), CSS block "Study Planner · part 2C-3", `sw.js` v43 -> v44, 3 more Node tests. No browser suite was added or run.

## Study Planner, part 3A: Focus Timer engine + UI (cache ielts-v45, database still v1)
Fills `[data-slot="timer"]` (the "Coming soon" tag and placeholder are removed). Timer only: **no session history, no daily/weekly minute totals, no goal progress** (part 3B). Nothing is written to IndexedDB (`sessions` is not touched).
- Files: `js/planner/timer-core.js` (NEW, pure engine, Node-tested), `js/planner/timer.js` (NEW, UI), one import + one call in `js/planner.js`, both files added to `sw.js` FILES (v44 -> v45), CSS block "Study Planner · part 3A", `tests/planner-timer.mjs` (10 Node tests, imported by `tests/run.mjs`).
- Controls: presets 25 / 40 / 60 min, **Custom** (whole minutes 1-240, validated), module selector (Listening, Reading, Writing, Speaking use the shared colour classes; Vocabulary and Grammar use the accent, General Study a neutral grey; the module name is always written out), **Start / Pause / Resume / Reset** (Start again after a finished session). Module and length are locked while a session is running or paused; Reset returns to idle and keeps the chosen module and length.
- State: `localStorage` key `planner:timer` = `{v:1, status:'idle'|'running'|'paused'|'done', module, durationMin, custom, startTimestamp, pausedAt, accumulatedPausedMs, completedAt}`. Like `theme`, `navFolded` and `grammar:filters`, it is **not part of backup/restore or erase** (a running timer is transient). Damaged data falls back to an idle timer; an unavailable localStorage shows a toast and the timer simply is not remembered.
- Accuracy: `elapsed = (running ? now : pausedAt) - startTimestamp - accumulatedPausedMs`, `remaining = durationMin*60000 - elapsed`, all from `Date.now()`. The 250 ms `setInterval` only repaints the time and bar (never re-renders, so focus and typing are kept); it is also repainted on `visibilitychange`, stops when the page is left, and a `storage` listener syncs another tab. A clock set backwards never gives negative time. A session that ran out while the page was closed is stored as `done` with `completedAt` = the real finish time (no toast); one finishing while the tab is visible shows "Focus session complete." Display rounds up, so 00:00 means finished.
- Event for part 3B: after every change the slot dispatches a bubbling `planner:timer`, `detail = {event: start|pause|resume|reset|complete|config|sync, status, module, durationMin, startTimestamp, pausedAt, accumulatedPausedMs, completedAt}`. A `done` timer stays until Reset so 3B can log it once.
- Not built: logging to `sessions`, totals, goal bars, sound or system notifications, linking a task to the timer, timer in backup.

## Study Planner, part 3B: completed-session logging + study totals (cache ielts-v46, database still v1)
Connects the Focus Timer (3A) to the existing study log and shows totals under it. No schema change.
- **Where sessions are stored (decision):** the EXISTING IndexedDB store `sessions` (same one the Dashboard "Log a study session" form writes and the planner header already reads for "Studied today"), not a new `localStorage` log. That keeps the header, Dashboard, backup/restore and erase consistent with no new store. The 3A timer state itself stays in `localStorage` (`planner:timer`).
- **Row:** `{id:'timer:<sid>', day, area, minutes, note:'Focus timer', src:'timer', sid, module, durationMin, completedAt (ISO), dateKey}`. `day`/`area`/`minutes`/`note` keep the Dashboard shape (`day` = `dateKey` = local date of `completedAt`; `area` = module, except General Study, saved as `other` because the Dashboard list has no "general"; `module` keeps the real value). Dashboard activity and goal bars therefore include timer sessions.
- **Completion-only:** `makeRow()` returns a row only for a `done` run with a valid `sid`, module, whole minutes and `completedAt`. Idle, running, paused and reset runs are never written. A run that ran out while the page was closed is logged on load, dated by its real `completedAt`.
- **Duplicate prevention (three layers):** (1) `sid` is created at every Start (`timer-core.js`, 3A records without one get a stable fallback); (2) the row id is `timer:<sid>`, so saving the same run again (refresh, second tab, double completion, racing tabs) overwrites one row; (3) after a successful write `logged:true` is stored on the timer state. Start again and Reset are held back (`canLeave`) until a finished run is saved; if the write fails the run stays on screen, an error toast says so and it is retried on the next open or sync.
- **Files:** `js/planner/sessions-core.js` (NEW, pure: `makeRow`, `logSession(state, db)`, `weekKeys`, `totals`, `focusSessions`, `modClass`), `js/planner/focuslog.js` (NEW, read-only UI under the timer), `js/planner/timer-core.js` (+`sid`, `logged`, `markLogged`, `canLeave`, `newSid`), `js/planner/timer.js` (`logDone`, `leave`; the only write path), `js/planner/header.js` (returns `{refresh}`), `js/planner.js` (mounts the log, refreshes the header on `planner:sessions`), CSS block "Study Planner · part 3B", `sw.js` v45 -> v46 (+2 files), `tests/planner-sessions.mjs` (9 Node tests, imported by `run.mjs`).
- **UI (under the timer):** Today and This week (Mon-Sun) minutes, a progress bar toward `effectiveGoal` (or a hint when no goal is set), and "Completed focus sessions" (latest 8, newest first) with module badge, minutes and time; empty state "No focus sessions yet". **Totals count every saved session** (Dashboard entries and timer runs), the same rule as the header, so the numbers always agree; the list shows timer sessions only.
- **Events:** the timer slot dispatches bubbling `planner:sessions` `{sid, module, minutes, duplicate}` after a save. The planner page refreshes the header's "Studied today" from it; the log also refreshes on `planner:change` (goal edits) and when the tab becomes visible.
- Module colours: Listening green, Reading blue, Writing orange, Speaking purple (shared classes); Vocabulary and Grammar use the accent, General Study neutral grey.
- Not built: per-day weekly chart (part 4), deleting or editing a logged session, a Dashboard view of focus sessions, session notes, task-to-timer link.

## Study Planner, part 4: Weekly Overview, weekly targets, quick navigation (cache ielts-v47, database still v1)
Fills `[data-slot="week"]` (the "Coming soon" tag and placeholder are removed). The planner is now complete (parts 1-4). Nothing outside the week slot was redesigned.
- Files: `js/planner/week-core.js` (NEW, pure, Node-tested), `js/planner/week.js` (NEW, UI), `js/planner.js` (imports and starts `week()`), `sw.js` (v46 -> v47, +2 files), CSS block "Study Planner · part 4", `tests/planner-week.mjs` (11 Node tests, imported by `run.mjs`). No change to `db.js`, `store.js`, `today.js`, `timer*.js`, `focuslog.js`.
- **Weekly Overview (Mon-Sun):** previous / This week / next buttons (+-104 weeks), a week summary, seven day cards and a detail panel for the selected day. Card: date, primary focus (module colours: Listening green, Reading blue, Writing orange, Speaking purple; Vocabulary/Grammar/Pronunciation use the accent, General Study neutral grey), studied vs planned minutes, tasks done, status.
- **Where each number comes from (real data only; absent = "-" or "None saved", never invented):**
  - Studied minutes and session lists: store `sessions` (Dashboard entries and timer runs, as in the header and focus log).
  - Tasks, planned minutes: today = the live list (`planner:tasks`, as Today's Study Plan shows it); a past day = its saved record in `planner:history`; a future day has no tasks (tasks are planned on the day itself).
  - Primary focus: the area with most studied minutes that day; with no study, the module with most planned task minutes (labelled "planned"); otherwise "No focus yet".
- **Status rule (`dayStatus`):** Rest day = a day turned off in Active study days (its saved minutes are still shown, never counted as missed). Completed = tasks exist and all are done, or no tasks and the daily goal is reached by saved minutes. Partially completed = some minutes or a task done, not completed. Not started = neither. Future active days read Not started.
- **New kv record `planner:history`** = `{id, days:{'YYYY-MM-DD':[{id,title,module,durationMin,completed}]}}`. Needed because Today's list is one reusable list that is unchecked on a new day, so earlier days would otherwise be lost. Written (serialised, only when it changed) after each `planner:tasks` event for today, and once on open for a day that was left behind and never recorded (read from the raw `planner:tasks` record before it is unchecked). Newest 400 days kept. Days before part 4 have no record and say "No task record was saved for this day". Included in backup / restore / erase (kv).
- **Weekly targets** (kv `planner:weekly` = `{id, minutes, sessions:{listening,reading,writing,speaking}, vocab}`, null = no target; the same targets apply to every week; separate from `planner:settings` because `normSettings` drops unknown fields). Ranges: minutes 10-5040, sessions 1-50, words 1-1000; whole numbers; empty = no target; nothing is saved while a field is invalid. "Clear all targets" resets them.
- **Progress, no double counting:** minutes = every saved session row once (rows de-duplicated by id; ticking a task logs no minutes, so task minutes are never added on top). Module sessions = one per saved session row of that module. Vocabulary words revised = words whose latest `lastReview` falls in the viewed week, each once. Phrases are not included.
- **Quick navigation:** links to `#vocabulary`, `#tips`, `#bands`, `#history`, `#listening`, `#reading`, `#writing`, `#speaking` (a test checks each against `SECTIONS` in `app.js`). Plain `href`s, so the history model in `nav.js` handles them like the other in-page links.
- Refreshes on `planner:tasks`, `planner:sessions`, `planner:change` (goal / active days) and when the tab becomes visible; listeners remove themselves once the page is left. Dispatches `planner:weekly` after targets are saved.
- Limits: a past week's vocabulary count only includes words whose most recent review was in that week (one date is stored per word); individual task completion times are not stored; no per-day regeneration or editing of past days.

## Pronunciation Academy, part 1A: page shell (cache ielts-v48, database still v1)
Route `#pronunciation` is live (the sidebar "Soon" badge and the "Planned for Stage 3" placeholder are gone: `SECTIONS` stage is now 1; position and icon unchanged). Shell only: **no storage is read or written** (IndexedDB, Study Planner records and backup are untouched).
- `js/pronunciation.js` (NEW, loaded on demand by the router): header (Speaking-purple icon badge via the shared `.speaking` class, links to `#speaking` and `#planner`), compact zero-data overview (Sounds explored, Practice attempts, Shadowing sessions, all 0, with a "Nothing recorded yet" line), and an ARIA tab set (**IPA Sound Board**, **Pronunciation Practice**, **Shadowing Studio**; arrow keys, Home/End). Active tab is in memory only. Each panel is a "Not available yet" placeholder with a short English and Bengali description.
- Links to the page: Speaking hub header (`library.js`, Speaking only: "Pronunciation Academy" next to Tips & Tricks) and Study Planner Quick navigation (`QUICK` in `week-core.js`, last entry `#pronunciation`; `tests/planner-week.mjs` updated).
- CSS: block "Pronunciation Academy · part 1A" at the end of `styles.css` (prefix `pn-`; tokens only, so dark mode follows). Fonts: Plus Jakarta Sans (headings), Inter (UI), Hind Siliguri (Bengali), all already bundled.
- `sw.js`: `js/pronunciation.js` added to FILES, v47 -> v48.
- Not built (later parts): accent selector, audio helper, phoneme chart, practice and shadowing tools, any saved progress.

## Pronunciation Academy, part 1B: Accent Preference + audio helper (cache ielts-v49, database still v1)
- **Accent Preference** (header of `#pronunciation`): British `en-GB` / American `en-US` toggle (`aria-pressed` buttons). It uses the existing shared setting, `localStorage` key `vocabAccent` via `getAccent`/`setAccent` in `js/speech.js`, so Vocabulary, Grammar and Pronunciation always agree. Default American. Not in backup/restore (like the other voice settings). No IndexedDB or schema change. A status line under the toggle (`role=status`) says whether that accent's voice is ready, falls back, or is unavailable.
- **`js/pron-audio.js`** (NEW, shared by all Pronunciation tabs; `createAudio(deps)` is injectable for Node tests, `audio` is the default instance): `audio.play({id, kind:'word'|'sentence'|'phoneme', text, accent?, btn?})` -> `{ok, source:'bundled'|'speech'|null, synthetic, code, notice}`; it never throws. `audio.status(accent)` -> `{code, level, message}`; `audio.stop()`.
  1. **Bundled audio first:** `BUNDLED` maps item id -> `{ 'en-GB'?, 'en-US'?, any? }` file paths. It is **empty: no audio files are shipped** and none were fabricated. A listed file that fails to load falls through. Any file added must also be added to `sw.js` FILES.
  2. **Speech fallback (words and sentences only)** through `speech.js` (browser `speechSynthesis`, or the native Capacitor TTS on Android). It prefers the chosen locale; if only another English voice exists the notice names it; if no speech API exists the notice says so. Results from speech are marked `synthetic:true` with the note "Computer-generated voice: a guide for words and sentences, not an authoritative model."
  3. **Isolated phonemes are never spoken by synthesis.** `kind:'phoneme'` without a bundled recording returns `phoneme-no-audio` and the notice "No recorded audio for this sound yet...".
- Android WebView cannot list voices, so a British request there shows an info note that American English is used when no British voice is installed.
- Tests: `tests/pron-audio.mjs` (7 Node tests, imported by `tests/run.mjs`). No browser test.
- Not built: phoneme chart, practice and shadowing tools, any bundled recordings; nothing calls `audio.play` yet (Part 2).

## Pronunciation Academy, part 2A-1a-i: phoneme data + Practiced/Difficult state (cache ielts-v50, database still v1)
Data and helpers only: **no UI, no card, no filter**; nothing in the app calls them yet.
- `js/pron-data.js` (NEW, pure): `PHONEMES` = the 12 British (RP) monophthongs, `{id, ipa, type:'vowel', group:'monophthong', label, words[3], ame, artic, voicing, air, bn}` (`ame` = American English note, `bn` = short Bengali hint for Hind Siliguri). Ids are `v-<ipa>`. `getPhoneme`, `hasPhoneme`, `listPhonemes({type,group})`. Diphthongs and consonants will be more entries of the same shape.
- `js/pron-state.js` (NEW): `createPronState({storage?,now?})` / default `pronState`. `localStorage` `pron:practiced` = `{v:1, items:{[id]:{n,last}}}` (`markPracticed` adds 1, `clearPracticed`); `pron:difficult` = `{v:1, ids:[...]}` (`setDifficult`, `toggleDifficult`, `isDifficult`, `listDifficult`). Only ids present in `pron-data.js` can be saved; damaged data reads as empty; writes never throw and return `{ok, code?}`. Not in backup/restore/erase, like `vocabAccent`. No IndexedDB, Study Planner or backup change.
- `sw.js`: both files added, v49 -> v50. Tests: `tests/pron-data.mjs` (5 Node tests, imported by `run.mjs`; no browser).

## Pronunciation Academy, part 2A-1a-ii: vowel cards on the IPA Sound Board (cache ielts-v51, database still v1)
- `js/pronunciation.js`: the **IPA Sound Board** panel now renders `vowelBoard()` = the 12 British vowel cards from `pron-data.js` (`vowelCard()` is a pure string builder; `bindBoard(root,{st,au})` is one delegated click handler). The other two tabs are unchanged placeholders. Overview counts above the tabs are unchanged (still static 0).
- Card: IPA symbol (Speaking purple via `--c`), label, three example-word buttons, "Sound" button, articulation / voicing / airflow / American English notes, Bengali hint, and two toggle buttons (`aria-pressed`) **Practiced** and **Difficult**, wired to `pronState` (`markPracticed`/`clearPracticed`, `setDifficult`). A failed save reverts the button and says so in the card's `role=status` line.
- Audio (Part 1B helper, no change): word buttons call `audio.play({kind:'word'})` (computer voice, the helper's notice says so). The Sound button calls `kind:'phoneme'`; with no bundled file it is labelled "Sound: no recording yet" and shows the helper's "No recorded audio" notice. Nothing is synthesised for a lone sound. Switching tab or accent stops playback.
- CSS: block "Pronunciation Academy · part 2A-1a-ii" (tokens only). `sw.js` v50 -> v51 (no new files). Tests: `tests/pron-board.mjs` (5 Node tests, in `run.mjs`). No browser suite; one throwaway jsdom smoke run outside the project.
- Not built: diphthongs, consonants, Articulation Guide, search/filters.

## Pronunciation Academy, part 2A-1b: diphthongs (cache ielts-v52, database still v1)
- `js/pron-data.js`: +8 entries, `group:'diphthong'` (`type:'vowel'`, same shape, ids `v-eɪ v-aɪ v-ɔɪ v-əʊ v-aʊ v-ɪə v-eə v-ʊə`); `PHONEME_GROUPS` now `['monophthong','diphthong']`. `ame` carries the BrE/AmE note.
- `js/pronunciation.js`: `vowelBoard()` renders a second "Diphthongs" grid with the same `vowelCard()` layout, audio helper (honest "no recording" label) and Practiced / Difficult toggles; card tag reads "British · diphthong". No consonants, Articulation Guide, search/filters. No storage/Planner/backup change.
- `sw.js` v51 -> v52. Tests updated: `pron-data.mjs`, `pron-board.mjs` (Node only).

## Pronunciation Academy, part 2A-2a: first 12 consonants (cache ielts-v53, database still v1)
- `js/pron-data.js`: +12 entries, `type:'consonant'`; `group:'plosive'` (`c-p c-b c-t c-d c-k c-g`) and `group:'fricative'` (`c-f c-v c-θ c-ð c-s c-z`). `voicing` is `Voiced` or `Voiceless` for consonants (vowels stay `Voiced`). `PHONEME_TYPES`/`PHONEME_GROUPS` extended. `ame` carries the BrE/AmE note. The remaining 12 consonants are for 2A-2b.
- `js/pronunciation.js`: `vowelBoard()` adds "Plosives" and "Fricatives (first 6)" grids using the same `vowelCard()` layout, audio helper (honest "no recording" label) and Practiced / Difficult toggles; tag reads "Consonant · plosive|fricative". No filters/search/Articulation Guide; no storage, Planner or backup change.
- `sw.js` v52 -> v53. Tests updated: `pron-data.mjs`, `pron-board.mjs` (Node only).

## Pronunciation Academy, part 2A-2b: remaining 12 consonants (cache ielts-v54, database still v1)
- `js/pron-data.js`: +12 `type:'consonant'` entries: fricatives `c-ʃ c-ʒ c-h` (fricative group now 9), `affricate` (`c-tʃ c-dʒ`), `nasal` (`c-m c-n c-ŋ`), `approximant` = liquids and glides (`c-l c-r c-j c-w`). All 24 consonants and 44 phonemes in total. `PHONEME_GROUPS` extended.
- `js/pronunciation.js`: `vowelBoard()` adds Affricates, Nasals and "Liquids & Glides" grids (same `vowelCard()` layout, audio helper with honest "no recording" label, Practiced / Difficult toggles); the Fricatives heading is now plain. No filters/search (2A-3), no Articulation Guide (2B); no storage, Planner or backup change.
- `sw.js` v53 -> v54. Tests updated: `pron-data.mjs`, `pron-board.mjs` (Node only).

## Pronunciation Academy, part 2A-3: Sound Board filters, search and real overview counts (cache ielts-v55, database still v1)
- `js/pronunciation.js`: the IPA Sound Board gets a control bar: pills **All, Vowels** (the 12 monophthongs), **Diphthongs, Consonants, Practiced, Difficult** (single choice, `aria-pressed`) plus a search box (matches IPA symbol, example word or sound label; case-insensitive, slashes ignored). `filterSounds({cat,q},st)` is the pure rule; `bindFilters(board)` only toggles `hidden` on the existing cards and on sections with no visible card (no re-render, so audio and focus stay). A `role=status` line says "Showing N of 44 sounds" while a filter is active; no match shows an empty state with a "Show all sounds" button, and a Reset button appears beside the search box while any filter is on. Practiced/Difficult read `pronState` when a pill or the search changes; un-marking a card inside that pill keeps it on screen until the next filter change (focus is not lost).
- **Overview** (above the tabs) now shows real counts, replacing the static zeros: Sounds practiced, Marked difficult, Sounds on the board (44). `pron-state.js` gains `difficultCount()` (like `practicedCount()`: only ids that exist in `pron-data.js`, each once; stale or duplicate stored ids are ignored). A sound can be both Practiced and Difficult, so each count is independent. It refreshes after every successful toggle (`bindBoard` `onChange`). The old "Practice attempts" and "Shadowing sessions" placeholders are gone until those tools exist.
- No storage change (same two `localStorage` keys, no IndexedDB, Study Planner or backup change); filter/search text is in memory only. CSS block "part 2A-3" at the end of `styles.css`. `sw.js` v54 -> v55. Tests: `pron-board.mjs` (+2, Node only). Not built: Articulation Guide (2B), Minimal Pairs, Shadowing.

## Pronunciation Academy, part 2B-1: Articulation Guide, text fundamentals (cache ielts-v56, database still v1)
- `js/pron-guide.js` (NEW, pure data + `guideHtml()`): collapsed-by-default native `<details class="card pn-gd">` ("Articulation Guide") inside the IPA Sound Board tab, between the Bengali note and the filter bar, so filters, search and the cards are unaffected. Five short sections: place of articulation (8: bilabial, labiodental, dental, alveolar, post-alveolar, palatal, velar, glottal), manner (plosive, fricative, affricate, nasal, liquid, glide), 8 voiced/voiceless pairs with a throat-touch tip, vowel height / backness / lip rounding (+ diphthong note), and airflow. IPA symbols are chips; a brief Bengali hint (Hind Siliguri via `.pn .bn`) sits on each place and manner and on the voicing, vowel and airflow notes. Liquids and glides follow the board's own "Liquids & Glides" group; /r/ is listed post-alveolar and /w/ under bilabial with a note.
- Card look uses existing tokens (`--panel` #FFFFFF, `--line` #E2E8F0, `--acc` #4F46E5, Speaking purple `--c`), so dark mode follows. CSS block "part 2B-1" at the end of `styles.css`. No script wiring, no SVG, no contrast breakdowns (2B-2). No storage, IndexedDB, Study Planner or backup change.
- `sw.js`: `js/pron-guide.js` added, v55 -> v56. Tests: `tests/pron-guide.mjs` (4 Node tests, in `run.mjs`: every consonant in exactly one place and one manner, every monophthong in one height/backness/lip row, pairs match `pron-data.js` voicing, markup is collapsed and diagram-free); `pron-board.mjs` updated.

## Pronunciation Academy, part 2B-2: Articulation Guide contrast diagrams (cache ielts-v57, database still v1)
- `js/pron-guide.js`: new 6th guide section "Tricky contrasts" with six cards: /θ/ vs /ð/, /v/ vs /w/, /ʃ/ vs /s/, /ʒ/ vs /dʒ/, /r/ vs /l/, /ɪ/ vs /iː/. Each side is a schematic inline-SVG side view (`diagramSvg()`, viewBox 124x80, face to the right): tongue, lips, teeth, dashed airflow arrow, a full-stop bar for /dʒ/, a contact dot for /l/, and a zigzag voice buzz at the throat for voiced sounds. One short English tip and one Bengali hint (Hind Siliguri via `.pn .bn`) per contrast; diagrams have `role="img"` and an `aria-label`.
- Zero libraries or image assets: one zero-size SVG holds the arrowhead `<marker id="pn-arr">`. Colours are existing tokens (`--panel`, `--line`, `--acc`, Speaking purple `--c`), so dark mode follows. CSS block "part 2B-2" at the end of `styles.css`.
- No storage, IndexedDB, backup, Study Planner or script-wiring change. `sw.js` v56 -> v57. `tests/pron-guide.mjs`: section count 5 -> 6, svg no longer banned (external refs still are), +1 test (Node only).


## Pronunciation Academy, part 3A: Minimal Pairs (cache ielts-v58, database still v1)
- The **Pronunciation Practice** tab now holds Minimal Pairs (the "Not available yet" placeholder is gone for this tab only; Shadowing Studio keeps its placeholder). Word Stress & Intonation (3B) and Shadowing (Part 4) are not built.
- `js/pron-pairs-data.js` (NEW, pure): `PAIRS` = `/ɪ/ vs /iː/`, `/v/ vs /w/`, `/θ/ vs /s/`, `/ʃ/ vs /s/`, `/æ/ vs /e/`, `/r/ vs /l/`; each `{id:'mp-…', a, b, tip, bn, items:[[wordA,wordB]×8]}`. `bn` is a short Bengali hint (Hind Siliguri via `.pn .bn`).
- `js/pron-pairs.js` (NEW): pure `makeQuestion` / `judge` / `feedbackText` / `practiceHtml`, `createPairState` and `bindPairs(root,{st,au,rng,ask,onChange})`. Layout: real stats strip, six pair pills, tip + Bengali hint, "Compare the words" (tap-to-play), **Listen & Identify** (random word is played, two answer buttons, instant feedback, Next word), per-pair accuracy list, Reset pair stats.
- Audio: the Part 1B helper `audio.play({kind:'word'})` (bundled -> speech -> notice). Answer buttons stay disabled until a word has really played; if audio is unavailable the notice is shown ("Cannot run this check") and nothing is counted.
- Storage: `localStorage` `pron:pairs` = `{v:1, pairs:{[pairId]:{n,c,last}}}` (n = answers, c = correct). Only real answers are recorded; damaged data reads as empty; writes never throw and a failed save is stated on screen. Not in backup/restore. No IndexedDB, Study Planner or backup change; the overview counts above the tabs are unchanged.
- CSS block "Pronunciation Academy · part 3A" (prefix `pp-`, tokens only). `sw.js` v57 -> v58, 2 files added. Tests: `tests/pron-pairs.mjs` (7 Node tests, in `run.mjs`).

## Pronunciation Academy, part 3B: Word Stress and Sentence Stress & Intonation (cache ielts-v59, database still v1)
- The **Pronunciation Practice** tab now continues below Minimal Pairs with a `.ps` block (`stressHtml()`), bound by `bindStress()` in `pronunciation.js`. Shadowing Studio (Part 4) is not built.
- `js/pron-stress-data.js` (NEW, pure): `STRESS_GROUPS` = word families (photograph / photography / photographic, economy / economic / economist, politics / political / politician), noun-vs-verb pairs (present, record, increase, import, produce; played as a sentence so the voice picks the right word) and 10 common IELTS words; items `{id, syl[], s, tag?, say?}`. `PATTERNS` = falling, rising, fall-rise (3 sentences each), written as `"I *live in a *small ^town."` (`*` stressed, `^` nucleus). `pitchLevels`/`columnPath` turn that into the pitch line; each group and pattern has a Bengali hint.
- `js/pron-stress.js` (NEW): stressed syllable in CAPITALS with a big dot (small dots elsewhere); sentences show stressed words in CAPITALS plus an inline-SVG pitch line (stressed-word dots, thick nucleus glide, arrow ↘ ↗ ↘↗). Each visual has an `aria-label` text equivalent. Audio only through `audio.play()` from `pron-audio.js` (`ws-<id>` words, `ss-<id>` sentences); failures are shown in a `role=status` line. Own `data-sw` / `data-ss` hooks, so the Minimal Pairs click handler ignores them.
- Listen-only: nothing is scored or saved. No localStorage, IndexedDB, backup or Study Planner change; overview counts unchanged. CSS block "part 3B" (`ps-`, tokens only). `sw.js` v58 -> v59, 2 files added. Tests: `tests/pron-stress.mjs` (9 Node tests, in `run.mjs`); `pron-board.mjs` cache assertion updated. No browser test.

## Pronunciation Academy, part 4A-1: Shadowing Studio prompts (cache ielts-v60, database still v1)
- The **Shadowing Studio** tab now shows 6 IELTS Speaking-style prompts (2 each for Part 1, 2, 3; the "Not available yet" placeholder is gone for this tab). Each has a short model answer (2-3 sentences), a **Play Model** button, a one-line Bengali cue (Hind Siliguri `.bn`) and stress cues: stressed words in CAPITALS with a big dot, other words with a small dot, and ↘ on the last important word. Visuals carry `aria-label` text equivalents. A panel-wide **Speed** toggle (**0.75x** / **1x**, default 1x, `aria-pressed`) applies to the next Play; changing it stops playback.
- `js/pron-shadow-data.js` (NEW, pure): `SHADOW_PROMPTS {id, part, q, model[], bn}` using the 3B markup (`*stress`, `^nucleus`), `SPEEDS`. `js/pron-shadow.js` (NEW): `shadowHtml()`, `bindShadow(root,{au})`; own `data-sh-*` hooks, one listener on `.sh`. Reuses `parseSentence`/`plainText` from `pron-stress-data.js`.
- Audio: only the Part 1B helper, `audio.play({id:'sh-<promptId>', kind:'sentence', text, rate, btn})`. Honest fallback: bundled clip -> device computer voice -> notice shown in a `role=status` line (e.g. no speech available). No bundled model recordings exist; the page says the voice is a guide, not a recording.
- Helper change (additive): `play()` accepts optional `rate` and passes it to `speak(text,btn,lang,rate)` in `speech.js` (new 4th parameter, default `.9`, so Vocabulary, Grammar and every other caller are unchanged; out-of-range values fall back to `.9`) and to `playbackRate` for bundled clips. Speed 1x = rate 1, 0.75x = rate 0.75.
- Not built: Voice Recorder / `MediaRecorder` (4A-2). Listen-only: nothing recorded, scored or saved; speed is in memory. No IndexedDB, localStorage, Study Planner or backup/restore change; overview counts unchanged.
- CSS block "part 4A-1" (prefix `sh-`, tokens only). `sw.js` v59 -> v60, 2 files added. Tests: `tests/pron-shadow.mjs` (5 Node tests, in `run.mjs`); `pron-board.mjs` cache assertion v60. No browser test.

## Pronunciation Academy, part 4A-2: local-only Voice Recorder (cache ielts-v61, database still v1)
- Each Shadowing Studio prompt now has a **Your recording** box beside the model (`.sh-cmp`: model left, recorder right; stacked below 760px): **Record**, **Stop**, playback in a native `<audio controls>`, **Re-record**, **Delete**. Pressing Record stops model playback; pressing Play Model finishes a take in progress. One take records at a time; each prompt keeps its own latest take until cleanup. Auto-stop at 2 minutes (take kept, with a note).
- `js/pron-recorder.js` (NEW): `createRecorder(deps)` (injectable for Node) -> `{supported, get, start, stop, discard, dispose, subscribe}`; uses `navigator.mediaDevices.getUserMedia({audio:true})` + `MediaRecorder`. `js/pron-shadow.js`: `recorderHtml`, `paintRecorder` (pure DOM paint), `bindShadow(root,{au,rec,win})` now also wires the recorder and exit cleanup and returns `{speed, rec, dispose}`.
- **Privacy:** audio is kept only as in-memory chunks and a `blob:` ObjectURL. No upload or network code, no `localStorage`/`sessionStorage`/IndexedDB, no base64, not in backup/restore, no Study Planner or overview change. The page says so in English and Bengali (Hind Siliguri `.bn`).
- **Cleanup:** microphone tracks are stopped the moment Stop is pressed (or the limit hits, or the take is cancelled); the previous ObjectURL is revoked when a re-record begins and on Delete; `dispose()` (cancel take, stop tracks, revoke all, repaint idle) runs on **tab switch** (`pick()` in `pronunciation.js`), on **route exit** (`hashchange` away from `#pronunciation`, or the block leaving the DOM) and `pagehide`. A hidden page only finishes the current take. A permission prompt answered after leaving the tab is released immediately.
- **Fallbacks (shown in a `role=status` line, Record disabled where unsupported):** unsupported browser/app or insecure page; permission denied; no microphone; microphone busy; start failed; nothing captured; 2-minute limit. Playing the model and speaking aloud still work.
- **Android:** `npx cap add android` generates the manifest at build time, so `.github/workflows/build-apk.yml` has a new step adding `RECORD_AUDIO` and `MODIFY_AUDIO_SETTINGS` after `cap add android`. Local builds that run `cap add android` need the same two permissions in `android/app/src/main/AndroidManifest.xml`. Capacitor then shows the system microphone prompt. Not verified on a device here.
- `sw.js` v60 -> v61, 1 file added. Tests: `tests/pron-recorder.mjs` (8 Node tests, fake MediaRecorder/URL/tracks, in `run.mjs`); `pron-shadow.mjs` and `pron-board.mjs` updated. No browser test.

## Pronunciation Academy, part 4B: overview sync + final checks (cache ielts-v62, database still v1)
- The compact overview above the three tabs now shows four numbers, all from saved data only: **Sounds practiced (of 44)**, **Marked difficult** (the bookmarks), **Minimal-pair answers** and **Pair accuracy** (`—` until the first answer). `overviewCounts(st, ps)` / `overviewHtml(st, ps)` in `pronunciation.js` read `pronState` and `pairState`; ids that no longer exist, unknown pairs, damaged JSON and duplicates are ignored (a correct count is never above attempts). The old static "Sounds on the board" card is gone (44 now appears as "of 44"). It repaints after every saved change on the IPA board **and** in the Minimal Pairs drill (`bindPairs` got `onChange`; Reset pair stats repaints too). Word/sentence stress, intonation, Shadowing and the recorder save nothing, so they add no number.
- **Storage keys (all `localStorage`, small JSON, not in backup/restore/erase):** `pron:practiced` `{v:1,items:{id:{n,last}}}`, `pron:difficult` `{v:1,ids:[]}`, `pron:pairs` `{v:1,pairs:{pairId:{n,c,last}}}`, plus the shared `vocabAccent`. Voice recordings are never stored anywhere (memory + ObjectURL only, released on stop, re-record, tab and route exit).
- **Unchanged and verified:** `js/db.js` (IndexedDB `ielts-companion` v1, same 11 stores, `exportAll`/`importAll`/`clearAll`), `js/planner.js`, `js/planner/*`, `js/app.js` (backup/restore UI) and `js/library.js` are byte-identical to Part 3B. Links: Pronunciation header -> `#speaking`, `#planner`; Speaking hub header -> `#pronunciation`; Planner quick navigation -> `#pronunciation` and `#speaking`.
- `sw.js` v61 -> v62 (no new files). Tests: `tests/pron-overview.mjs` (5 Node tests: real counts, damaged data, link and route checks, IndexedDB/db.js scope, key list); `pron-board.mjs` overview test updated. Checks run: `node --check` on all 57 `js/` files plus `sw.js`; a throwaway jsdom render of the page (outside the project) with no console or page errors. No browser test.

## Error & Revision Notebook, Step 1A: shell, storage, Add Error (cache ielts-v63, database still v1)
Route `#notebook` is live (the sidebar "Soon" badge and the "Planned for Stage 4" placeholder are gone: `SECTIONS` stage is now 1). Shell + storage + Add Error only.
- Files: `js/notebook-core.js` (NEW, pure, storage injectable), `js/notebook.js` (NEW, UI, loaded on demand by the router: `notebookPage(el,{toast})`), `js/app.js` (import, `window.IELTSNotebook`, router branch, stage 1), CSS block "Error & Revision Notebook · Step 1A" (prefix `nb-`, tokens only, Speaking-purple badge/numbers via the shared `.speaking` class), `sw.js` (+2 files, v62 -> v63). No IndexedDB change; Study Planner, Pronunciation and backup untouched.
- Storage: `localStorage` key `ielts_error_notebook_v1` = `{v:1, entries:[...]}` (a bare array is also read). Like `theme` and `vocabAccent` it is NOT in backup/restore/erase. Missing, empty or damaged JSON reads as an empty notebook (reading never writes); the first write after damaged data keeps the old text once under `ielts_error_notebook_v1_bad`. No seed data.
- Entry: `{id, skill, title, myMistake, correction, note, sourceModule, attemptId, questionId, status:'needs-review'|'mastered', reviewCount, createdAt, updatedAt}`. `skill` is listening, reading, writing, speaking, vocabulary, grammar, pronunciation or general (unknown -> general). Required: title (max 120) and myMistake (max 500).
- API (`notebook-core.js`): `list()` newest first, `get`, `add`, `update` (skill, title, myMistake, correction, note, status, reviewCount), `remove`, `stats()`; `add` returns `{ok, added, duplicate?, entry}` or `{ok:false, code, message}`. `window.IELTSNotebook.addError(entry)` = `add`, available on every page. Writes dispatch `ielts:notebook-change`.
- Dedupe: `sourceModule + attemptId + questionId` when all three are present, otherwise normalised (trim, lower-case, collapsed spaces) `skill + title + myMistake`. A duplicate saves nothing and returns the existing entry.
- UI: header with **Add Error** (modal `<dialog>`: skill, title, what I got wrong, correct answer, why), live overview (Total, Needs Review, Mastered, Total Reviews; Needs Review = not mastered), empty state, and a plain read-only list of the latest 10. Overview refreshes on add, on the change event and on `storage` from another tab.
- Not built: edit/delete cards, filters, auto-hooks from Reading/Grammar/Vocabulary, Revision Quiz. No tests were added or run; the four pron tests that name the cache version were changed to `ielts-v63`.

## Error & Revision Notebook, Step 1B: edit, delete, status toggle (cache ielts-v64, database still v1)
Same `#notebook` page; storage key and entry shape unchanged (`ielts_error_notebook_v1`). No filters/search, hooks or Revision Quiz yet.
- Files changed: `js/notebook-core.js` (`update`/`remove` rules), `js/notebook.js` (cards + actions), CSS block "Step 1B" (`nb-acts`, `nb-st`, `dng`), `sw.js` v63 -> v64 (+ the four pron tests that name the cache version).
- UI: every saved error is listed (the 10-row cap is gone, since older rows would otherwise be unreachable). Each card has a status chip, **Mark mastered / Mark needs review**, **Edit** (the Add Error modal reused, prefilled, "Save changes") and **Delete** (confirmation dialog, Cancel focused first). Order stays newest-created first; edits do not move a card.
- Rules: a real edit or toggle sets `updatedAt` and keeps `id`/`createdAt`; saving without changes writes nothing. An edit that would match a different saved error (same dedupe key) is refused (`code:'duplicate'`) and both records stay untouched; add-duplicates still return the original. Status toggles never change `reviewCount` (reserved for the Step 4 quiz). Status is stored as `needs-review`; `needs_review` is accepted on input. A row deleted in another tab is reported, not resurrected.
- Overview (Total, Needs Review, Mastered, Total Reviews) is computed from stored entries on every paint and on the change/`storage` events. Study Planner, Pronunciation, IndexedDB and backup untouched. No tests were added or run.

## Error & Revision Notebook, Step 2A: filters and search (cache ielts-v65, database still v1)
Same `#notebook` page; storage key, entry shape, IndexedDB, Study Planner, Pronunciation and backup are untouched. Card layout and metadata are unchanged (polish is 2B).
- Files changed: `js/notebook-core.js` (+ pure `filterEntries(entries,{status,skill,q})`), `js/notebook.js` (controls + filtered paint), CSS block \"Step 2A\" (`nb-pills`, `nb-pill`, `nb-q`, `nb-cnt`), `sw.js` v64 -> v65 (+ the four pron tests that name the cache version).
- Controls (shown only when at least one error exists): status pills All / Needs Review / Mastered, skill pills All Skills / Listening / Reading / Writing / Speaking / Grammar / Vocabulary / Pronunciation, and a search box. All three combine with AND. Search is case-insensitive over `title`, `myMistake`, `correction` and `note` (the stored field is `correction`); every typed word must match somewhere in those fields. The `general` skill shows under All Skills only.
- Filter state lives in memory only (resets when the page is left; nothing new is stored). The 4-stat overview always counts every saved error, never the filtered view. The search box is never re-rendered, so typing keeps focus.
- States: no entries -> the original empty state with **Add Error**; entries but no match -> \"No matching errors\" with **Reset Filters** (clears pills and search, focuses the search box). While filtering, a \"Showing X of Y\" line appears.
- Not built: card polish (2B), auto-hooks (Step 3), Revision Quiz (Step 4). No tests were added or run.

## Error & Revision Notebook, Step 2B: card polish (cache ielts-v66, database still v1)
Presentation only: storage key, entry shape, filters, IndexedDB, Study Planner, Pronunciation and backup are untouched, and no dependency was added.
- Files changed: `js/notebook.js` (`row()`), `css/styles.css` (block \"Step 2B\"; the old `.nb-r`/`.nb-rh` rules were replaced), `sw.js` v65 -> v66 (+ the four pron tests that name the cache version).
- Card: white `--panel` surface, 1px `--line` border (#E2E8F0), Speaking-purple left accent (`--c` via `.speaking`; green when mastered), indigo `--acc` for primary actions. Order: compact metadata row, title, then **My mistake** (red-tinted, red bar) beside **Correct form** (green-tinted, green bar, bold) which stack on narrow screens, then the optional note, then actions. The correct-form box is omitted when `correction` is empty.
- Metadata row: skill badge, source module (`sourceModule`, prettified; hidden when empty), status pill, `Reviewed N×` (`reviewCount`), `Added <createdAt>` and, only after an edit or toggle, `Updated <updatedAt>`. There is no stored last-reviewed date until the Step 4 quiz writes one, so none is shown.
- Bengali notes: the existing `note` field (no new field). It renders in the hint font (Hind Siliguri via `--f-bn`) with generous line height; a note containing Bengali script is also tagged `lang=\"bn\"`. Text is escaped and line breaks are kept.
- Colors use tokens, so dark mode follows (`--nb-good` is the only new variable). No tests were added or run.

## Error & Revision Notebook, Step 3A: Pronunciation Academy hooks (cache ielts-v67, database still v1)
Pronunciation Academy gets a **Save to Notebook** action that calls `window.IELTSNotebook.addError(...)` (`skill: 'Pronunciation'`, `sourceModule: 'Pronunciation Academy'`). Nothing else hooked yet; Study Planner, IndexedDB and backup/restore untouched.
- Files: `js/pron-notebook.js` (NEW: `missEntry`, `soundEntry`, `saveEntry`, inline message helper), `js/pron-pairs.js` (button appears after a missed Listen & Identify answer), `js/pronunciation.js` (button on each sound card, shown only while Difficult is on), CSS block "Step 3A" (`pn-nb`, `pn-nbm`, `pp-nb`), `sw.js` v66 -> v67 (+ new file in FILES; four pron tests that name the cache version).
- De-duplication uses the existing key (sourceModule + attemptId + questionId): attemptId `minimal-pairs` with questionId `<pairId>:<heard>|<chosen>`, and attemptId `difficult-sound` with the phoneme id. Feedback: "Saved" / "Already in Notebook" (or the API's error text); the button never changes existing Practiced/Difficult or pair stats.

## Error & Revision Notebook, Step 3B: Reading hook (cache ielts-v68, database still v1)
- **Reading:** after a passage or full-test attempt is scored and saved, `saveReadingErrors()` (`js/reading-notebook.js`, NEW) calls `window.IELTSNotebook.addError(...)` once per **answered, wrong** question (`skill: 'Reading'`, `sourceModule: 'Reading'`, `attemptId: 'attempt-<attempts row id>'`, `questionId: <bank id>`). Unanswered questions and unmarked items are never recorded; scoring, `attempts` and `mistakes` writes are unchanged (the hook runs after them, in try/catch, and `reading.js` only keeps the row id `DB.put` already returned). Submitting the same attempt cannot duplicate; a retry or new attempt has a new row id, so its errors are new records and older ones stay.
- **Listening: not hooked.** There is no Listening question pack, answer engine or attempt record yet (`qbank/manifest.js` lists Reading packs only; the library shows an empty state), so no wrong answers, question ids or attempt ids exist to hook. Add the hook when a Listening evaluation flow exists.
- Writing and Speaking were not in scope. Study Planner, Pronunciation Academy, IndexedDB and backup/restore untouched. Files: `js/reading-notebook.js`, `js/reading.js` (import, `attemptKey`, one call), `sw.js`, `ARCHITECTURE.md`, four pron tests naming the cache version.

## Error & Revision Notebook, Step 3C: storage hardening (cache ielts-v69, database still v1)
- Audit of `ielts_error_notebook_v1`: missing, empty, malformed JSON, `null`, a string/number, `{entries:"x"}`, non-object rows and duplicate ids already read as an empty or partial notebook without throwing, so `#notebook` never crashes. Reading still never writes.
- Fixes in `js/notebook-core.js` only: (1) valid JSON whose rows were all or partly unusable used to be silently overwritten by the next write; the old text is now kept once under `ielts_error_notebook_v1_bad`, as for unparsable JSON. (2) A write is refused (`storage-unavailable`) when the read itself threw, so unreadable data is never replaced by an empty list.
- **Backup:** not changed. `DB.exportAll/importAll/clearAll` iterate the fixed IndexedDB `STORES` list, not localStorage keys, so there is no safe module-key iteration to join; the notebook stays outside backup/restore/erase (like `theme`, `vocabAccent`, `pron:*`). Limitation: notebook entries are not in the backup file.
- Files: `js/notebook-core.js`, `sw.js` v68 -> v69 (+ the four pron tests that name the cache version), `ARCHITECTURE.md`. Study Planner, Pronunciation, IndexedDB untouched. No tests added.

## Error & Revision Notebook, Step 4A: Revision Quiz (cache ielts-v70, database still v1)
- `#notebook` gets two tabs, **Notebook** and **Revision Quiz**. The quiz queues entries with status `needs-review` (stored spelling; optional skill filter with counts), least recently reviewed first. One item at a time: title + `myMistake`; **Show answer** reveals `correction` and, when present, the `note` as a Hint (Hind Siliguri; `lang="bn"` for Bengali script). Revealing never changes data.
- **Still Learning** keeps `needs-review`; **Mastered** sets `mastered`. Both go through `notebook.review(id, 'learning'|'mastered')` in `notebook-core.js`: `reviewCount` +1, new field `lastReviewedAt`, `updatedAt` = now, one write to `ielts_error_notebook_v1` (old rows without `lastReviewedAt` read as ''). Cards show "Last reviewed" once set. New core helper `queue(skill)`.
- Progress bar and "Item X of N"; completion screen (mastered / still learning counts, **Return to Notebook**, **Start another round** if more remain). Queue state = ids and outcomes only, in `sessionStorage` `ielts_notebook_quiz_v1`: a refresh resumes the same queue on the quiz tab (answer hidden again); ids deleted or mastered elsewhere are skipped. Empty state when nothing needs review; no seed data.
- Files: `js/notebook-quiz.js` (NEW), `js/notebook-core.js`, `js/notebook.js`, `css/styles.css` (block "Step 4A", `nbq-`), `sw.js` v69 -> v70 (+1 file), four pron tests (cache string), `ARCHITECTURE.md`. IndexedDB, Study Planner, Pronunciation, backup untouched. No tests added.

## Error & Revision Notebook, Step 4B: final check (cache ielts-v70, database still v1)
- **Overview counters** (Total, Needs Review, Mastered, Total Reviews) are computed only from `notebook.stats()` = a fresh read of `ielts_error_notebook_v1` on every paint; there is no cached or seeded number. They refresh after add, edit, delete, status toggle, each quiz answer (`ielts:notebook-change`), tab changes and cross-tab `storage` events. Audit result: no code change was needed.
- **Navigation:** `#notebook`, `#speaking` and `#planner` are ordinary hash routes; `render()` gives each route a fresh view element, and the notebook's window listeners remove themselves once their element is detached. Checked by reading the code, not in a browser.
- **Unchanged vs the Step 3B ZIP (byte-identical):** `js/db.js` (IndexedDB, `exportAll/importAll/clearAll`), `js/app.js`, `js/planner.js`, `js/planner/*`, all `js/pron-*.js`, `js/pronunciation.js`, `js/library.js`, `js/reading*.js`.
- **Storage:** `localStorage` `ielts_error_notebook_v1` (+ `_bad` safety copy); `sessionStorage` `ielts_notebook_quiz_v1` (quiz queue). Neither is in backup/restore/erase.
- **Limitations:** notebook entries are not in the backup file; clearing browser data deletes them. Auto-hooks exist only for Pronunciation and Reading (no Listening, Writing or Speaking hook). The quiz shows each item once per round and has no spaced-repetition scheduling. No automated or browser tests were run for Steps 3C to 4B.

## Error & Revision Notebook, Step 4C: cache bump (cache ielts-v71, database still v1)
- `sw.js` is cache-first, so a device that already cached an older `#notebook` kept serving it. Cache name bumped v70 -> v71 so every installed copy drops the old files and loads the full notebook (filters, search, Revision Quiz tab, cards with Edit/Delete/status toggle). No notebook code, storage key, IndexedDB, Study Planner, Pronunciation or backup change.
- Files: `sw.js`, `ARCHITECTURE.md`, four pron tests that name the cache version (string only).

## Vocabulary Bank Progress: drill-down and Reset Progress (cache ielts-v72, database still v1)
- `js/vocab.js` Progress tab: the stat cards (Saved, Known, Difficult, Unfamiliar, Due now, Bookmarked) are `<button aria-pressed>` elements; the selected one is highlighted and clicking it again clears it. Counts and the list use the search box and topic (`base()`); the "word set" menu is disabled on this tab because the cards replace it. Total reviews stays a plain tile.
- Word list under the Mastery bar (`#vdrill`): word, Bengali hint, status badge, review count, speaker (follows the UK/US setting), a status menu (manual change, same `setStatus` as the cards in Words, not counted as a review) and **Open in Words** (sets search to that word, clears topic/set, expands the card). 50 rows at a time with Show more.
- **Reset Progress** (Mastery header): two-step `<dialog>` (warning with counts, then "Are you sure?"). It deletes only `status, box, due, reviews, lastReview, bookmarked` from each record in the IndexedDB `vocab` store and keeps the words and all other fields. No other store, `ielts_error_notebook_v1`, `vocabAccent`, schema or backup code is touched. The Study Planner's derived "words revised" count falls because it reads `lastReview` from the same store.
- Files: `js/vocab.js`, `css/styles.css` (end of file), `sw.js` v71 -> v72 (+ the four pron tests that name the cache version), `ARCHITECTURE.md`. No tests added or run.

## Fix: tabs and filters reset on each visit (cache ielts-v73, database still v1)
- Band Score Engine (`js/bands.js`): `s.tab` was saved with the `bands` record and restored; it is now forced to `overall` on every open. Scores, raw marks and saved results are still restored.
- Grammar Academy (`js/grammar.js`): module-level `state` (view, open lesson, lesson tab) and the filters kept in `localStorage` `grammar:filters` survived between visits; `grammar()` now resets them (list view, All Pillars, no search/band/source/status filter) and removes the stored key.
- Reading Practice (`js/library.js`, `js/app.js`): module-level `ui` (Exam/Practice mode, category, status, source, search) survived between visits; the router calls `resetLibraryUi()` on each route visit. Returning from a test still keeps them (it calls `library()` directly).
- Left as is on purpose: Notebook Revision Quiz resumes after refresh (documented), Vocabulary/Tips/Pronunciation already start on their first tab.
- Files: `js/bands.js`, `js/grammar.js`, `js/library.js`, `js/app.js`, `sw.js` v72 -> v73 (+ four pron tests that name the cache version), `ARCHITECTURE.md`. No tests added or run.

## Android: text-only splash, app icon + icon theme (cache ielts-v74, database still v1)
- **Splash (`index.html`, inline, runs before any script loads):** full-screen text stack "IELTS Companion" / "Built by Bishal", no logo, thin accent line at the bottom (Blue-Violet `#7C83FF`, or Mint `#10B981` when `iconTheme` is `mint`). Colours come from `localStorage` `theme`, else `prefers-color-scheme`: dark `#0D1726` / title `#fff` / subtitle `#94A3B8`; light `#F8FAFC` / `#0D1726` / `#64748B`. Fades in, holds at least ~1.3 s, then fades out when `app.js` fires `ielts:ready` after the first render (hard stop at 4 s). `prefers-reduced-motion` turns the animation off.
- **Native launch background:** `native/res/values/ielts_launch.xml` (`#F8FAFC`) and `values-night/` (`#0D1726`) feed `windowBackground`, the Android 12+ system splash background and a blank splash icon (so the system splash shows no logo). It follows the **device** dark mode (the native side cannot read the in-app theme setting). `capacitor.config.json` `android.backgroundColor` is now transparent so the WebView no longer paints a white box over it.
- **Icon artwork (`js/appicon.js`):** `iconSvg({score,theme,bg,text,scale})` draws navy tile, `#1E293B` track, progress arc = target / 9, white cap, score, IELTS, COMPANION. The sidebar badge (`.brand b.bsvg`, no small text), the Settings previews and the launcher PNGs all use it. `getIconTheme()/setIconTheme()` = `localStorage` `iconTheme` (`violet` default, `mint`); not in backup/restore. The badge target comes from Profile (`badge(p)`), colour from Settings.
- **Settings -> App Icon:** seven radio cards in three groups: Classic (Blue-Violet default, Mint Green), Minimal (Blue-Violet, Mint Green) and Bubble (Original multi-colour, Mint Green, Blue-Violet). The catalogue is `ICONS` in `js/appicon.js`; the choice is saved as `iconId` in localStorage (the older `iconStyle`/`iconTheme` keys are read once as a fallback). Choosing one redraws the sidebar badge (`iconById(id,{score,text:false})`, live target band), sets the splash accent (`html[data-ic=mint]` for Mint Green icons and Bubble Original, otherwise violet; `index.html` applies the same rule before the app loads) and calls `Capacitor.Plugins.AppIcon.setIcon({id, style, theme})` in the Android app, then toasts "Icon updated! It may take a moment to refresh on your home screen." In a browser it only saves. The Bubble ring is full at 8.0 and above (as in the source artwork) and shorter below. Android has seven `<activity-alias>` entries (`IconVioletAlias` default, `IconMintAlias`, `IconMinVioletAlias`, `IconMinMintAlias`, `IconBubbleAlias`, `IconBubbleMintAlias`, `IconBubbleVioletAlias`) added by `native/apply-android.mjs`; PNGs come from `tools/make-android-icons.mjs`. Tests: `node tests/appicon.mjs`.
- **Native extras without touching the workflow:** the `capacitor:sync:after` script in `package.json` runs `native/apply-android.mjs` after `cap add` / `cap sync`. It (1) copies `native/res` (launcher PNGs for both themes, adaptive-icon XML, launch colours) into the generated `android/`, (2) patches `styles.xml`, (3) writes `AppIconPlugin.java` + a `MainActivity` that registers it, (4) moves the launcher entry from `MainActivity` to `<activity-alias>` `.IconVioletAlias` (enabled) and `.IconMintAlias` (disabled). Each step is independent and idempotent; if the generated template looks different, that step is skipped with a `[native]` warning and the build still succeeds.
- **Limits:** the launcher icons are fixed PNGs for target 8.0 (only the in-app badge follows the target). The launcher may take a moment to refresh, and some launchers close the app when the icon changes. Not built or run on a device here; the hook, XML, resource references and Java (against stubs) were checked in a scratch Capacitor project.
- Regenerate icons: `npm i sharp --no-save && node tools/make-android-icons.mjs` (also rewrites `icon.svg`).
- Files: `index.html`, `js/app.js`, `js/appicon.js` (NEW), `css/styles.css`, `sw.js` (v73 -> v74, +1 file), `icon.svg`, `capacitor.config.json`, `package.json`, `native/**` (NEW), `tools/make-android-icons.mjs` (NEW), four pron tests (cache string), `ARCHITECTURE.md`. Workflow `build-apk.yml` untouched.
