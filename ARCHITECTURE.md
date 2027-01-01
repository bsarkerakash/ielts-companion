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
- **Settings -> App Icon:** a Dark / White **Background** switch (saved as `iconBg`, default dark; one setting for all 7 icons, `iconSvg({surface:'dark'|'white'})`, palette in `ICON_SURFACES`), then seven radio cards in three groups: Classic (Blue-Violet default, Mint Green), Minimal (Blue-Violet, Mint Green) and Bubble (Original multi-colour, Mint Green, Blue-Violet). The catalogue is `ICONS` in `js/appicon.js`; the choice is saved as `iconId` in localStorage (the older `iconStyle`/`iconTheme` keys are read once as a fallback). Choosing one redraws the sidebar badge (`iconById(id,{score,text:false})`, live target band), sets the splash accent (`html[data-ic=mint]` for Mint Green icons and Bubble Original, otherwise violet; `index.html` applies the same rule before the app loads) and calls `Capacitor.Plugins.AppIcon.setIcon({id, style, theme, score, bg})` in the Android app, then toasts "Icon updated! It may take a moment to refresh on your home screen." In a browser it only saves. The Bubble ring is full at 8.0 and above (as in the source artwork) and shorter below. Android has seven `<activity-alias>` entries (`IconVioletAlias` default, `IconMintAlias`, `IconMinVioletAlias`, `IconMinMintAlias`, `IconBubbleAlias`, `IconBubbleMintAlias`, `IconBubbleVioletAlias`, plus the same seven on a white background as `IconWhite<Name>Alias` with resources `ic_launcher_w_<res>`) added by `native/apply-android.mjs`; PNGs come from `tools/make-android-icons.mjs`. Tests: `node tests/appicon.mjs`.
- **Native extras without touching the workflow:** the `capacitor:sync:after` script in `package.json` runs `native/apply-android.mjs` after `cap add` / `cap sync`. It (1) copies `native/res` (launcher PNGs for both themes, adaptive-icon XML, launch colours) into the generated `android/`, (2) patches `styles.xml`, (3) writes `AppIconPlugin.java` + a `MainActivity` that registers it, (4) moves the launcher entry from `MainActivity` to `<activity-alias>` `.IconVioletAlias` (enabled) and `.IconMintAlias` (disabled). Each step is independent and idempotent; if the generated template looks different, that step is skipped with a `[native]` warning and the build still succeeds.
- **Limits:** the launcher icons are fixed PNGs for target 8.0 (only the in-app badge follows the target). The launcher may take a moment to refresh, and some launchers close the app when the icon changes. Not built or run on a device here; the hook, XML, resource references and Java (against stubs) were checked in a scratch Capacitor project.
- Regenerate icons: `npm i sharp --no-save && node tools/make-android-icons.mjs` (also rewrites `icon.svg`).
- Files: `index.html`, `js/app.js`, `js/appicon.js` (NEW), `css/styles.css`, `sw.js` (v73 -> v74, +1 file), `icon.svg`, `capacitor.config.json`, `package.json`, `native/**` (NEW), `tools/make-android-icons.mjs` (NEW), four pron tests (cache string), `ARCHITECTURE.md`. Workflow `build-apk.yml` untouched.

### Launcher icon follows the target band
Android cannot redraw a home-screen icon, so `tools/make-android-icons.mjs` pre-draws one icon per target band for each of the 7 icons on each of the 2 backgrounds: 4.0 to 9.0 in half bands plus "not set" (`ic_launcher_<res>_s<code>`, codes `40`..`90` and `x`; xxxhdpi only; 8.0 keeps the original full-density `ic_launcher_<res>`). `apply-android.mjs` declares 168 launcher aliases (`IconMinVioletS75Alias`, `IconWhiteBubbleSXAlias`, ...; only `IconVioletAlias` starts enabled). `AppIconPlugin.setIcon({style, theme, score, bg})` enables exactly one. In `js/app.js`, `badge(profile)` runs on every profile load and save and calls `syncLauncher()`, which waits 2 s (or runs at once when the app is hidden) and only switches when `localStorage.iconApplied` (`<iconId>|<scoreCode>`, with `|white` appended for the white background so existing dark installs are not re-applied) differs. `scoreCode` in `js/appicon.js` snaps the target to the nearest half band and clamps it to 4.0 to 9.0. After changing `iconSvg`, rerun the tool (`npm i sharp --no-save`; `--only=white` draws just the white set and leaves the dark PNGs untouched).

### Band stepper
`js/band-stepper.js` replaces `<input type="number">` for the Target band (Dashboard goals, Profile) and the four self-reported level estimates (Profile). It is a read-only text input (`inputmode="none"`, so no phone keyboard) plus two arrow buttons (`data-bd="1"` / `"-1"`), stepping by 0.5 (`stepBand`; `snapBand` rounds to the nearest half band within the range). Every change dispatches an `input` event, so the Profile autosave handler works unchanged (inputs with `data-band` store a number). Call `bindBandSteppers(el)` after each render. `getProfile()` snaps older saved values for display.

## Personal Library, Step 1A: inspection, storage and shell (cache ielts-v81, database still v1)
Route `#library` is live (the sidebar "Soon" badge and the "Planned for Stage 6" placeholder are gone: `SECTIONS` stage for `library` is now 1; position and icon unchanged). Shell + storage + live stats only.
- Inspected first: this file, the router and `SECTIONS` in `js/app.js` (`pending()` produced the placeholder), `sw.js` (`FILES` + cache name `V`), the colour/font tokens in `css/styles.css` and the notebook module as the pattern. `js/library.js` is the Listening/Reading/Writing/Speaking test hub and is NOT this page (it was left untouched).
- Files: `js/personal-library-core.js` (NEW, pure, storage injectable), `js/personal-library.js` (NEW, UI, loaded on demand by the router: `personalLibraryPage(el,{toast})`), `js/app.js` (`library` stage 6 -> 1, one router branch), CSS block "Personal Library" (prefix `pl-`, tokens only: `--bg` #F8FAFC, `--panel` #fff, `--line` #E2E8F0, `--acc` #4F46E5, `--f-head` Plus Jakarta Sans, `--f-ui` Inter, `--f-bn` Hind Siliguri for Bengali lines), `sw.js` (+2 files, v80 -> v81) and `tests/appicon.mjs` (its cache-version string).
- Storage: `localStorage` key `ielts_personal_library_v1` = `{version:1, materials:[], packages:[], collections:[]}`. Zero seed data. Like `ielts_error_notebook_v1` it is NOT in backup/restore/erase. The page creates the key on first visit. Missing, empty or malformed JSON (or a non-object) becomes an empty library; unreadable text is kept once under `ielts_personal_library_v1_bad` before it is replaced, and so is text whose rows were dropped as unusable. A missing/old `version` is migrated to 1 on the next write. Data with a NEWER `version` is shown but never rewritten (`code:'newer-version'`).
- Rows: material `{id,title,type(link|note|document|audio|video|other),url,note,pinned,createdAt,updatedAt}`, package `{id,title,module,description,pinned,createdAt,updatedAt}`, collection `{id,name,itemIds,createdAt,updatedAt}`. `title` is required (max 120). Ids (`mat_`/`pkg_`/`col_` + time + random) are unique across the whole library; repeated ids in stored data are re-issued. Timestamps are ISO strings.
- Duplicates: a material by normalised `url` (else `type + title`), a package by `module + title`; `add(kind,input)` saves nothing for a duplicate and returns `{ok:true,added:false,duplicate:true,item}`. Stored duplicates are dropped when the data is cleaned.
- UI: header with **+ Add Material** and **Import Package**, a 4-stat overview (Total Items, Pinned, Materials, Test Packages; computed from storage on every paint and on `ielts:library-change` / `storage`), accessible **Materials** / **Test Packages** tabs (arrow keys, Home/End) with counts, and a clean empty state per tab. Stored rows, once any exist, are listed pinned-first then newest. Responsive: stats 4 -> 2 columns and full-width buttons under 640px.
- Not built: the Add Material form, package import, edit/pin/delete, search, collections UI. The two buttons only show a "next step" message and save nothing. IndexedDB, `ielts_error_notebook_v1`, Vocabulary Bank, Study Planner, Pronunciation Academy and backup are untouched. No tests were added or run.

## Personal Library, Step 2A: Materials CRUD and cards (cache ielts-v82, database still v1)
- Files: `js/personal-library-core.js` (schema, validation, update/pin/remove), `js/personal-library.js` (Add/Edit dialog, cards, delete confirm), CSS block "Personal Library · Step 2A" (prefix `pl-`, tokens only), `sw.js` (ielts-v82; no new files). Router, `app.js`, IndexedDB, `ielts_error_notebook_v1`, Vocabulary Bank and backup/restore/erase are untouched. Same localStorage key and `version:1` (additive change).
- Material row: `{id, kind(note|excerpt|cue_card), skill(Listening|Reading|Writing|Speaking|Grammar|Vocabulary|General), title(<=120), content(<=10000, required), bengaliNote(<=1000, Hind Siliguri), tags[](<=10, each <=30, case-insensitive unique, leading # dropped), pinned, collectionId(''|existing collection id), createdAt, updatedAt}`. Step 1A rows `{type,url,note}` are read as kind `note`, skill `General`, content = `note`; a stored `url` is kept but never shown or linked. Materials are no longer de-duplicated (two notes may share a title); packages still are. A `collectionId` that points at no collection is cleared on read.
- API: `validateMaterial(input,{collections})` -> `{ok,errors:{field:msg},value}`; `library.add('material',input)`, `update(id,input)`, `setPinned(id,bool)`, `remove(id)` all return `{ok}` or `{ok:false,code,errors?,message}` and fire `ielts:library-change`. `updatedAt` changes on edit only (pin does not); cards sort pinned first, then `updatedAt` newest.
- Validation is inline (message under the field, `aria-invalid`, focus on the first bad field). On any error the dialog stays open with every field as typed; over-long text is reported, never silently cut. A failed save (storage blocked, newer-version data) shows a message in the dialog footer and keeps the input.
- Cards: skill and type chips, title, content preview (4-line clamp; "Show more/less" when over 240 characters or 4 lines), Bengali note, tags, "Updated <date, time>", Pin/Unpin, Edit, Delete (separate confirm dialog). The 4-stat bar repaints from storage on every change.
- Safe rendering: every stored or typed string passes `esc()` before entering markup (text content only); the form is filled with `.value`/`.checked`, never interpolated; control characters are stripped on save. Collections have no UI yet (the Collection select appears only when a collection exists). Not built: package import, search/filters.

## Personal Library, Step 2B: search, filters and collections (cache ielts-v83, database still v1)
- Files: `js/personal-library-core.js`, `js/personal-library.js`, CSS block "Personal Library · Step 2B", `sw.js` (ielts-v83; no new files), plus the tests that name the cache version. Test Packages, IndexedDB, `ielts_error_notebook_v1`, Vocabulary Bank, Study Planner and backup/restore/erase are untouched. Same localStorage key, `version:1`; no new fields (collections already existed as `{id,name,itemIds,createdAt,updatedAt}`).
- Filtering (`filterMaterials(list,{q,skill,pinned,col,sort})`, pure): every search word must occur in title, content, Bengali note or tags (case-insensitive, NFC, a leading `#` ignored), combined with one skill pill, **Pinned Only**, and a collection (All / Unassigned / one collection). Sort: Pinned first (default, then recently updated), Recently updated, Recently added, Title A-Z. **Reset Filters** appears whenever a filter or sort is active and in the no-results state (an empty collection has its own message). The summary line reads "Showing X of Y materials". Filter state is per visit and not saved; the stat bar always shows library totals.
- The toolbar and the search box are never re-rendered while typing (only the collection chips and the list are), so Bengali input composition is not interrupted. The filter row is hidden while the library has no materials.
- Collections: `addCollection(name)`, `renameCollection(id,name)`, `removeCollection(id)`, `moveMaterial(id,collectionId)`. Names: required, <= 80 characters, unique ignoring case and spacing, at most 50 collections; errors show inline in the dialog with the typed name kept. A material's `collectionId` is the source of truth; `itemIds` is recomputed from it on every write (non-material ids already stored are kept).
- Deleting a collection (confirm dialog states how many materials are affected) only clears `collectionId` on its materials and removes the collection in a single write, so materials are never deleted and keep their content and `updatedAt`. Moving a material (card menu or the Edit form) and pinning do not change `updatedAt`. Adding a material while a collection is selected preselects it.

## Personal Library, Step 3A: test package import and management (cache ielts-v84, database still v1)
- Files: `js/personal-library-core.js`, `js/personal-library.js`, CSS block "Personal Library · Step 3A", `sw.js` (ielts-v84; no new files), plus the tests that name the cache version. The Cambridge question banks (`js/qbank/*`), IndexedDB, `ielts_error_notebook_v1`, Vocabulary Bank and backup/restore/erase are untouched: an imported package is only text in `ielts_personal_library_v1` and is never registered with the question bank, run, rendered or marked.
- Package row: `{id,name,version,itemCount,enabled,source,rawJson,createdAt,updatedAt}` (`source` = `file: <name>` or empty for pasted JSON; `rawJson` = the exact text that passed validation). `id` is always generated by the app (`pkg_...`), never taken from the file. Step 1A rows with `title` are read as `name`. A duplicate is the same name + version (case-insensitive); at most 20 packages.
- Import format (`parsePackage(text)`, pure): `{schema:1, name, version, items:[{id, prompt, type?, options?, answer?, explanation?}], description?, module?}`. Rejected with a list of clear messages: empty input, invalid JSON (engine message shown), top level not an object, empty object, more than 1,000,000 characters (2,000 items), nesting over 10 levels, the keys `__proto__`/`constructor`/`prototype`, missing or unsupported `schema`, missing/invalid `name`, `version`, `items`, and per item: a bad or repeated `id` (1-64 of letters, digits, `. _ : -`), missing `prompt`, bad `type`/`options`/`answer`/`explanation`. Up to 8 item problems are listed. Unknown extra fields are allowed and stay only inside `rawJson`. `answer` is stored as data; nothing is scored.
- UI: **Import Package** (header and empty state) opens a dialog with a .json file picker (read with FileReader into the text box) and a paste box. Errors show inline in a list; the dialog stays open and the text is kept. Success switches to the Test Packages tab. Cards show name, version, item count, source, import date, an Enabled/Disabled switch (`role=switch`; changes neither `updatedAt` nor counts) and a confirmed Delete. Total Items and Test Packages follow storage. Disabled packages still count in the stats. There is no practice/launch from packages yet.

## Personal Library, Step 3B: package preview and export (cache ielts-v85, database still v1)
- Files: `js/personal-library-core.js`, `js/personal-library.js`, CSS block "Personal Library · Step 3B", `sw.js` (ielts-v85; no new files), plus the tests that name the cache version. No storage change: status is computed from the stored `rawJson`, never saved. Cambridge question banks, IndexedDB, `ielts_error_notebook_v1`, Vocabulary Bank and backup are untouched.
- `inspectPackage(rawJson)` (pure) -> `{status, errors, summary?}`: **Valid & Compatible** (`compatible`: passes `parsePackage`, schema supported), **Valid (Unsupported Format)** (`unsupported`: the structure passes the same rules but `schema` is a positive integer this build does not support, e.g. data written by a newer version), **Invalid** (`invalid`: damaged or hand-edited stored text, or no stored text such as a Step 1A row). Badges use a symbol and text as well as colour. Results are cached per package id + `updatedAt` + length in the page, so repaints do not re-parse.
- Preview (card button, a dialog): badge and explanation, the validation errors if any, name, version, schema, module, description, item count, source, import date, status, size; item types with counts, how many items have options / an answer field (stored only) / an explanation; the first 50 items as escaped text (id, type, prompt cut at 160 characters). It always states that enabling a package keeps it separate from the built-in exam engines and the Cambridge question banks, and that nothing is executed or scored.
- Export JSON (card and preview): downloads the stored text verbatim as `application/json` named `<name>-v<version>.json` (`exportFileName`, ASCII-safe, Bengali-only names become `package`), so it re-imports byte-for-byte; the id is new on import and a package with the same name + version must be deleted first. Works for invalid and unsupported packages too (the stored text is never lost). Preview also has **Copy JSON** (clipboard) as a fallback where downloads are blocked. The download uses the same anchor-and-Blob method as the existing backup export; on the Android app it depends on the WebView allowing downloads, which was not tested on a device.

## Personal Library, Step 4A: cross-module Save to Library (cache ielts-v86, database still v1)
- Files: `js/personal-library-core.js`, `js/app.js`, `js/vocab.js`, `js/notebook.js`, CSS block "Step 4A" (`.lib-fb`), `sw.js` (ielts-v86; no new files), plus the tests that name the cache version. No storage change: same key `ielts_personal_library_v1`, `version:1`. `ielts_error_notebook_v1`, revision tracking, IndexedDB (`vocab` store) and backup are untouched.
- API: `window.IELTSLibrary.saveMaterial(item)` (installed by `app.js` from the core file, like `window.IELTSNotebook`) -> `{status:'saved'|'exists', id}`, or `{status:'error', code, message}` (storage blocked, newer-version data, no usable title/content). `item = {title, content, skill?, kind?, bengaliNote?, tags?, sourceModule?, sourceId?}`; over-long text is cut, an unknown skill becomes General and an unknown kind becomes note. Id is `mat_...`, unique across the library. A write fires `ielts:library-change`, so an open Personal Library page repaints its stats at once.
- Duplicates: same `sourceModule` + `sourceId`; if either is missing, same kind + skill + title + content. Material rows gain optional `sourceModule`/`sourceId` (kept through edits, never shown). Deleting the library copy allows saving again.
- Vocabulary Bank: **Save to Library** in the card actions -> `cue_card`, skill Vocabulary, title = word, content = part of speech, definition, Bengali meaning, example, synonyms, antonyms, collocations, family, context, notes; Bengali meaning and translation also in `bengaliNote`; tag = topic; source `vocabulary` + word id. Notebook: **Save to Library** on cards -> `note`, skill mapped from the entry (pronunciation -> Speaking), content = mistake, correction, explanation; source `notebook` + entry id. Both show inline Saved / Already in Library (Could not save / Library unavailable otherwise) in a `role=status` span.
- Nothing is imported between the modules (they call `window.IELTSLibrary` if present) and the source word or error is only read, never written. The Personal Library page imports only its own core and works without them.

## Personal Library, Step 4B: backup check and final handoff (no code change, cache unchanged)
- **Backup status: Personal Library is NOT in backup/restore/erase (deliberate).** `db.js` `exportAll/importAll/clearAll` cover only the 11 IndexedDB stores, and restore is one all-or-nothing IndexedDB transaction. localStorage cannot join that transaction, so adding `ielts_personal_library_v1` could leave a half-restored state (library replaced, stores not, or the reverse), and a newer-version library could be overwritten. Like `ielts_error_notebook_v1`, `theme` and `vocabAccent`, it stays outside. `db.js` and the backup UI in `app.js` are byte-identical to Step 3B. Workaround today: Test Packages can be exported one by one (Step 3B); materials have no export yet.
- Verified (static only): `sw.js` lists `personal-library-core.js`, `personal-library.js`, `vocab.js`, `notebook.js`, `notebook-core.js`, `app.js`, `styles.css`, and every listed file exists; IndexedDB is still `ielts-companion` v1 with the same 11 stores; `js/db.js`, `js/planner*`, `js/pron-*`, `js/notebook-core.js`, `js/notebook-quiz.js`, `js/personal-library.js` are byte-identical to Step 3B; all `js/*.js` pass a syntax check.
- Remaining limitations: no backup of library or notebook; saved copies are snapshots (editing a word or error later does not update its library copy); a deleted library copy can be saved again; the Save buttons need `app.js` loaded (otherwise \u201CLibrary unavailable\u201D); Android downloads (package export) and the Save buttons were not tried on a device.

## Progress & Analytics, Step 1A: read-only aggregator and shell (cache ielts-v87, database still v1)
- Files: new `js/analytics-core.js` (pure aggregator, imports only `bands-core.js` and `planner/summary.js` for the shared band/target rules), new `js/analytics.js` (loader + `#analytics` page, lazy-imported by the router like the other modules), `js/app.js` (analytics stage 5 -> 1, which removes the sidebar "Soon" badge and the placeholder; router branch), `css/styles.css` (`.an-*` block, tokens only), `sw.js` (both new files registered, cache bumped), `ARCHITECTURE.md`.
- Strictly read-only: the page only calls `DB.get/DB.all` and `localStorage.getItem`. No put/delete/setItem anywhere in the two files. Sources read: IndexedDB `profile`, `attempts`, `sessions`, `vocab`; kv `bands`, `grammar:progress`, `tips:progress`, `planner:tasks`; localStorage `ielts_error_notebook_v1` ({v, entries}), `ielts_personal_library_v1` ({version, materials, packages}), `pron:practiced`. Every source is read independently (`Promise.allSettled`); invalid JSON or a read error makes only that source "Unavailable".
- Status model per KPI: `ok` (real figure), `empty` (read fine, nothing recorded: a genuine 0 for tests/hours/streak, "-" where 0 would be misleading: band, accuracy) and `unavailable` (could not be read, never shown as 0). Data from a newer schema (notebook `v>1`, library `version>1`) is reported unavailable, never interpreted.
- KPI definitions: Completed Tests = attempts with a valid score (0<=score<=total, total>0) or a valid band+date (Reading writes score/total only; nothing writes `band` yet, but such rows are honoured). Overall Accuracy = sum(score)/sum(total) over scored attempts. Estimated Overall Band = mean of the latest test band in all four skills (Dashboard rule), else the Band Score Engine overall (all four skills assessed by the learner, untouched 6.0 sliders ignored), else none; sources are never mixed. Target Band = profile target; an unset profile shows the app default 8 labelled "App default", an emptied field shows "Not set". Recorded Study Hours = sum of valid `sessions.minutes` (0 < m <= 1440, valid `day`); rows that fail are skipped and counted in `ignored`. Study Streak = consecutive local days with a session, ending today or yesterday (a session-free today does not break it until the day is over); longest streak shown too.
- Live sync: the page re-reads on open, Refresh, window focus, tab visible, `storage` and `ielts:library-change`; listeners remove themselves once the page is replaced. Stale reads are dropped by a sequence counter. "Last updated" is the read time; "latest activity" is the newest test or session date.
- Not built yet (later steps): charts, band history, accuracy by question type, per-skill breakdowns, vocabulary/notebook trends.
- Not in backup: analytics stores nothing; its figures come from stores that backup covers (attempts, sessions, vocab, kv) and from localStorage keys that backup does not (notebook, library, pronunciation), as documented in Step 4B.

## Progress & Analytics, Step 1B: band history, accuracy breakdown, period filters (cache ielts-v88, database still v1)
- Files: new `js/analytics-range.js` (period windows, date parsing), `js/analytics-trends.js` (history, breakdown, notebook, comparison; pure), `js/analytics-charts.js` (inline SVG builders, CSS bars); changed `js/analytics-core.js` (`buildAnalytics(input, now, {range})`), `js/analytics.js` (page), `css/styles.css` (`.an-*` Step 1B block), `sw.js` (three files registered, cache bumped). No new reads and no writes: same sources as Step 1A, same storage keys and IndexedDB schemas; the selected period is a module variable, never saved.
- Periods: 7 Days / 30 Days = the last 7 or 30 local days including today; All Time = everything, including rows whose date cannot be read (those are never placed in a 7/30 window). A filter click recalculates from the records already read (no storage access); Refresh, focus, tab-visible, `storage` and `ielts:library-change` re-read. Completed Tests, Overall Accuracy, Recorded Study Hours, both panels and the notebook figures follow the period. Estimated Overall Band, Target Band and Study Streak describe where you stand now, carry a "Current" tag and are not filtered. Data sources are always all-time.
- Three kinds of result are never mixed: official scores (no storage exists: shown as "Not tracked yet", never 0), full mock bands (attempts rows with a valid `band` and `module:'overall'`), and single-skill practice (attempts with score/total, shown as accuracy %, plus skill-module `band` rows). Band Score Engine estimates (`kv bands.saved[].overall`, a 4-skill self-estimate; the saved date is a locale label such as "19 Dec 2026, 10:30", parsed by `parseStamp`, unreadable ones are counted but not charted) are a fourth, labelled series. No overall band is derived from one skill and no raw score is converted to a band. Target comes from `resolveTarget` (profile; the app default 8 is labelled as such). Charts: overall-band chart (mock solid, estimate dotted, target dashed) and a 0-100% practice chart (full tests as rings); each chart has a table with the same points. No scored data: "No scored tests yet" (or "...in this period" when other periods have data) with links to Reading Practice and Mock Examinations (`#mocks`; no mock engine saves bands yet).
- Breakdown: per skill and per question type from `attempts.byType` ({label:[correct,total]}, Reading today). Counted per question; unanswered = questions minus non-blank saved `answers` (capped at the wrong count), shown "-" when any contributing attempt has no `answers`; attempts without `byType` count marks instead (flagged). Per-type unanswered is not saved, so types show "Not correct". Strongest/weakest need >= 5 questions in at least two areas, are skipped when all are equal and list ties. Notebook (`ielts_error_notebook_v1`, read only): entries created in the period, needs-review vs mastered (`STATUSES`), % mastered, reviewed in period (`lastReviewedAt`), per skill; undated entries count in All Time only; `v>1` is unavailable.
- Previous period (7/30 only, never for All Time): compared only when both periods have data: tests >= 1 each, accuracy >= 2 scored attempts each, hours >= 1 session each, mock/estimate latest >= 1 each. Otherwise nothing is compared and a one-line hint appears.
- Not built: per-question-type trends over time, Listening/Writing/Speaking results (nothing saves them yet), grammar/pronunciation accuracy (undated, so not filterable).

## Progress & Analytics, Step 2A: study time, module snapshots, data transparency (cache ielts-v89, database still v1)
- Files: new `js/analytics-modules.js` (pure: `buildStudy`, `buildSnapshots`, `buildTransparency`); changed `js/analytics.js` (three new panels, three extra read-only reads), `js/app.js` (the router passes its own `SECTIONS` list to `analyticsPage`, so "Soon" modules are detected from the app's real stages, not a copy), `css/styles.css` (`.an-*` Step 2A block), `sw.js` (file registered, cache bumped). No new storage keys, no schema change, no writes. Extra reads: kv `planner:settings`, `planner:weekly`, `planner:history`.
- Study Time & Planner Consistency: logged minutes come only from the `sessions` store (Dashboard "Log a study session" rows and completed Focus Timer rows, told apart by `src:'timer'`). Nothing is inferred from page visits; the running/unfinished timer state (`planner:timer`) is deliberately not read. Reuses the Planner's helpers (`normSettings`, `effectiveGoal`, `normTasks`, `rollover`, `normHist`, `dayModel`, `weeklyProgress`, `rowFocus`) so numbers match the Study Planner. Totals, split (timer vs by hand), per-focus table follow the 7/30/All filter; the 7-day strip, today's checklist and the weekly targets are fixed windows (last 7 days, today, current Monday-Sunday week) and are tagged so. The daily goal is the planner goal else the saved profile goal; the app's built-in 60 is never treated as a chosen goal (no goal = no indicator). Rest days (turned off in the planner) are never counted as missed. Task completion is only known for today (live; the checklist resets each day) and for days the planner saved to `planner:history`; anything else reads "Not tracked". Weekly targets show only those the learner set.
- Module Progress Snapshot: Vocabulary (Known = stored `learned`, Learning = `unfamiliar`, Due reviews = studied words whose saved due time has arrived, the Planner's stricter rule, so it can be lower than the Vocabulary page's "Due now" tile, which also counts never-reviewed words); Notebook (needs review = every non-mastered entry, mastered; `v>1` unavailable); Tips (tried of total; "Completed" is Not tracked because Tips has a single tried tick); Grammar (lessons with `done:true` that still exist, of {LESSONS.length}); Pronunciation (sounds marked practised that exist in `pron-data`; "Completed lessons" is Not tracked because the Academy records practised sounds only); Personal Library (materials, packages; `version>1` unavailable). A field is "Not tracked" (module does not record it) or "Unavailable" (could not be read), never 0.
- Data Transparency: per module `connected` (readable saved data), `awaiting activity` (built, readable, nothing saved), `soon` (stage above 1 in `SECTIONS`) or `unrecognised` (saved but unreadable, wrong shape or newer schema; never interpreted or changed). Reading Practice is connected by scored reading attempts; Mock Examinations by saved full-mock bands (none exist yet); Study Planner combines sessions, tasks, settings, weekly targets and history (any unrecognised part flags it).
- Limits: Listening, Writing and Speaking practice and the Masterclass and Tutor are unbuilt, so they show Soon. Planner task history only exists for days the planner saved. Pronunciation and Tips have no completion records.

## Progress & Analytics, Step 2B: Focus Next, Copy Summary, Print, final handoff (cache ielts-v90, database still v1)
- Files: new `js/analytics-focus.js` (pure: `buildFocus`, `summaryText`); changed `js/analytics.js` (Focus Next card, Copy summary, Print / Save report), `css/styles.css` (`.an-*` Step 2B block incl. `@media print`), `sw.js` (file registered, cache bumped), `ARCHITECTURE.md`. No new reads, no new storage keys, no writes.
- Focus Next: up to 3 priorities, fixed order, offline and deterministic (no AI, no network): (1) overdue Vocabulary Bank reviews (studied words whose saved due time has arrived, the Planner's rule), (2) incomplete tasks in today's planner checklist (the checklist resets each day, as in the Planner), (3) Notebook entries that are not mastered (status needs-review), (4) the weakest question type, else the weakest skill, in the selected period (needs >= 5 questions in at least two areas; never when all are equal). Each links to its module (#vocabulary, #planner, #notebook, #reading or the skill page). Items never share a destination. An unreadable source is skipped, never guessed. Empty state "Nothing urgent right now"; if none of the four inputs can be read: "Unavailable". Priorities 1-3 describe now; priority 4 follows the 7/30/All filter.
- Copy summary: builds plain text from the figures on screen (`summaryText`) and uses `navigator.clipboard` (secure context) or a select-and-copy fallback; if both fail the text is shown in a read-only box to copy by hand. Print / Save report: `window.print()` with a print stylesheet (navigation, buttons and filters hidden, cards kept whole, a header line with period and time); if printing is unavailable (some WebViews) it says so and points to Copy summary. Neither touches any storage.

### Final handoff: read-only storage map (Progress & Analytics never writes)
| Source | Where | Used for |
|---|---|---|
| profile/me | IndexedDB `profile` | target band, daily goal |
| attempts | IndexedDB `attempts` | tests, accuracy, band history, breakdown |
| sessions | IndexedDB `sessions` | study hours, streak, 7-day strip, timer vs by hand |
| vocab | IndexedDB `vocab` | known, learning, due reviews, weekly vocabulary revisions |
| kv `bands` | IndexedDB `kv` | Band Score Engine estimates |
| kv `grammar:progress`, `tips:progress` | IndexedDB `kv` | lessons done, tips tried |
| kv `planner:tasks`, `planner:settings`, `planner:weekly`, `planner:history` | IndexedDB `kv` | today's tasks, goals, weekly targets, saved plans |
| `ielts_error_notebook_v1` | localStorage | needs review, mastered, per skill |
| `ielts_personal_library_v1` | localStorage | materials, packages |
| `pron:practiced` | localStorage | sounds practised |
Not read: `planner:timer` (a running timer is not study time), `pron:difficult`, `vocabAccent`, `theme`, phrases, mistakes store, backup data.
- Unsupported metrics / limitations: no official-score storage; no mock-exam bands yet (nothing saves them); Listening, Writing, Speaking results do not exist yet; per-type unanswered is not saved; Tips has no "completed" and Pronunciation no "completed lessons"; Grammar and Pronunciation are undated so they cannot follow the period filter; task completion history exists only for days the Planner saved; Band Score Engine estimates with an unreadable saved date are not charted; the notebook, library and pronunciation keys are outside Settings & Backup (documented in Step 4B), so analytics derived from them is not restored by a backup restore.

## Speaking Tests, Step 1A: inspection, storage and active shell (cache ielts-v94, database still v1)
Route `#speaking` is live as a shell (the sidebar "Soon" badge and the "Coming soon" placeholder are gone: `SECTIONS` stage for `speaking` is now 1). There are still no Speaking tests, no question pack and no session player, so the grid shows a clean empty state. Inspected first: this file, `sw.js` (`FILES` + `V`), the router and `SECTIONS` in `js/app.js`, the shared hub in `js/library.js`, the tokens in `css/styles.css`, and the storage patterns of `window.IELTSNotebook` (`ielts_error_notebook_v1`) and `window.IELTSLibrary` (`ielts_personal_library_v1`).
- Files: `js/speaking-core.js` (NEW, pure, storage injectable), `js/speaking.js` (NEW, page, loaded on demand), `js/library.js` (3 lines: `speaking` is delegated to `speakingHub(el)`; Listening/Reading/Writing untouched), `js/app.js` (stage 2 -> 1), CSS block "Speaking Tests · Step 1A" (prefix `sp-`, tokens only: `--bg` #F8FAFC, `--panel` #fff, `--line` #E2E8F0, `--acc` #4F46E5, `--f-head` Plus Jakarta Sans, `--f-ui` Inter, `--f-bn` Hind Siliguri; dark mode follows), `sw.js` (+2 files, cache bumped), `tests/speaking.mjs` (Node only; imported by `tests/run.mjs`, run alone with `node tests/speaking.mjs`). IndexedDB, Notebook, Library, Vocabulary Bank, Pronunciation Academy, Study Planner, Progress & Analytics and backup are untouched. No browser test was run.
- Storage: `localStorage` key `ielts_speaking_v1` = `{version:1, tests:[], sessions:[]}`, written only by `speaking-core.js`. Like the Notebook and Library keys it is NOT in backup/restore/erase (`db.js` backs up IndexedDB stores only; a localStorage key cannot join its all-or-nothing restore). Zero seed data and no demo attempts: a fresh install has `tests:[]` and `sessions:[]`, and **reading never writes** (the key is created by the first real save).
- Rows (all rebuilt from a whitelist of fields, so nothing else can be stored): test metadata `{id, title(<=120), topic(<=80), source(<=80), parts:[1|2|3], createdAt, updatedAt}`; session `{id, testId, mode:'exam'|'practice', status:'in-progress'|'completed', part:1|2|3|null, itemIndex, startedAt, updatedAt, completedAt, answers:[{itemId, part, text(<=5000), notes(<=2000), updatedAt}], selfAssessment:{fluency, lexical, grammar, pronunciation (each null or 0-9 in 0.5 steps), comment(<=1000), assessedAt}|null}`. A session missing a valid id, test id, mode, status or start time is dropped on read, never repaired with invented values. **Audio is never stored:** no field accepts a Blob/ArrayBuffer, and text that starts with `data:`/`blob:` or contains a long `;base64,` payload is refused (recordings, when added later, belong in memory or IndexedDB, not here).
- Safety: missing or empty data = empty module. Damaged JSON, a non-object, a non-array `tests`/`sessions`, or a `version` that is not a whole number >= 1 reads as empty with `damaged:true`; the page then shows a notice with **Start fresh** (`recover()`), and the first write (or recover) keeps the unreadable text once under `ielts_speaking_v1_bad`. Valid JSON whose rows were partly unusable keeps the old text under `_bad` before the first rewrite, as the Notebook does. A missing `version` is read as 1 and written as 1 on the next write; a `version` above 1 is shown but never rewritten (`newer-version`). Blocked storage = `unavailable` (writes refuse, nothing throws). A write over 1,500,000 characters is refused (`too-large`).
- API (`speakingStore`, `createSpeakingStore({storage,notify})`): `read()`, `listTests()`, `listSessions()`, `getSession(id)`, `registerTest({id,title,topic?,source?,parts?})` (metadata only; same id updates), `startSession({testId,mode})` (one in-progress session per test + mode; asking again returns it with `resumed:true`), `saveAnswer(id,{itemId,part?,text?,notes?})` (both empty removes it), `setProgress(id,{part,itemIndex})`, `setSelfAssessment(id,{...})` (also after completion; invalid bands return `errors` per field), `completeSession(id)`, `removeSession(id)`, `recover()`. Writes return `{ok}` or `{ok:false, code, message}` and fire `ielts:speaking-change`. Finished sessions refuse new answers and progress.
- Page (`speakingHub`): same hub markup and classes as the other modules and the same controls: Exam/Practice toggle, All Tests/Recent tabs, search, Topic/Book filter, Status filter, **Clear**, and the **Tips & Tricks** (`#tips-speaking`) and **Pronunciation Academy** (`#pronunciation`) links. The catalogue is the question bank's `speaking` tests plus metadata saved in this module (`buildCatalog`); the Topic/Book options are the distinct source and topic values of that catalogue. Status is per mode (In progress / Completed / Available from saved sessions); Recent = tests with a saved session in the selected mode. Filters combine with AND; search matches title, topic and source. **Clear** resets search, Topic/Book and Status (not mode or tab). Mode, tab and filters are per visit and not saved. Empty states: no tests (the format card: Part 1 4-5 min, Part 2 3-4 min incl. 1 min preparation, Part 3 4-5 min; filters disabled), no match (with Clear filters), and Recent with nothing recent (with Show all tests). A 4-figure strip (Tests, In progress, Completed, Self-assessed) is computed from storage on every paint; it repaints on `ielts:speaking-change` and cross-tab `storage` events, and the listeners remove themselves once the page is replaced. Cards open a read-only details dialog (progress, saved answers count, self-assessment); there is no Start button yet.
- Not built: Speaking tests/question pack, the session player (Parts 1-3, timers), audio recording, any write path from the UI (the page only reads; the API is ready for the next step), Analytics/Notebook/Planner hooks. The Dashboard's Speaking tile still reads "Soon / Practice is not built yet" (its `soon` flag is `m!=='reading'` and was left alone). Progress & Analytics "Data Transparency" now lists Speaking as "Awaiting activity" (it reads the app's own stage list) and does not read `ielts_speaking_v1` yet.

## Speaking Tests, Step 1B-1: offline question bank (web cache ielts-v88, Android ielts-v95, database still v1)
`/#speaking` now lists 6 complete IELTS Academic Speaking sets from the offline question bank. Inspected first: this file, `js/qbank/{schema,index,manifest}.js`, `js/speaking-core.js`, `js/speaking.js`, `sw.js` and the Step 1A tests. No session player, no write path, no recording yet; the page still only reads.
- **Content is original.** The sets are written for this app in the style of common IELTS Speaking topics. They are not taken from Cambridge IELTS books or any official test, and nothing claims official status: every set has `meta.official:false`, source label "Original practice (not official)" and an attribution line that the details dialog shows. Books are the app's own packs, `IELTS Companion Pack 1` and `IELTS Companion Pack 2`.
- **Files:** `js/qbank/speaking-build.js` (NEW, expands compact set data into a normal pack; schema unchanged), `js/qbank/data/speaking-cp1.js` and `speaking-cp2.js` (NEW, 3 sets each), `js/qbank/manifest.js` (+2 lines), `js/speaking-core.js` (catalogue extras, `facetGroups`, wider search), `js/speaking.js` (cards, study view, grouped filter, load-failure state), `sw.js` (+3 files, cache bumped), CSS block "Speaking Tests · Step 1B-1" (prefix `sp-`, tokens only), `tests/speaking-bank.mjs` (NEW, Node only; imported by `tests/run.mjs`). Three counts in `tests/run.mjs` now include the Speaking pack (items 231, units 32, tests 12; Speaking fixture count 51; the reading-only "Hard" check is scoped to Reading).
- **Ids (stable, never renumber):** test `spk-<book>-s<n>` (`spk-cp1-s1` ... `spk-cp2-s3`), unit `<test>.part<1-3>`, item `<test>.p<part>.q<nn>` (Part 2 is always `.p2.q01`; Part 3 items carry `relatedTo` = that cue card). Saved sessions in `ielts_speaking_v1` point at the test id.
- **Shape:** each set = Part 1 (4 questions), Part 2 (1 cue card, 60 s preparation, up to 120 s), Part 3 (3 questions). Test `meta` = `{bookId, book, testNo, theme, topics[], official, source, attribution}`; unit `topic` + `difficulty` (Easy, Medium, Hard) + `meta.part`; every item has `meta.support` = `{hint:{en,bn}, hard[{w,bn}], vocab[{w,bn}], coll[], ideas[], outline[], level}`. Bengali (`bn`) is rendered with class `.bn` (Hind Siliguri). The outline is a list of development moves for a Band 7-8+ answer in the learner's own words, never a model script.
- **To add a set:** append to `sets` in a data file (next `n`; 6-8 is the planned size, more are allowed) or add a new `speaking-cp3.js` built with `makePack`, add one line to `manifest.js` and the file to `FILES` in `sw.js`, bump the cache name, run `node tests/speaking-bank.mjs`.
- **Page:** the catalogue is `catalogFromBank(Bank)` (one row per set: topic = Part 2 theme, `topics` = every part topic, book, test number, per-part counts, search text built from prompts, cue points, vocabulary and collocations, including the Bengali meanings) merged by `buildCatalog` with metadata saved in `ielts_speaking_v1`. Cards show Part counts, "Also covers" topics and a Bengali-support chip. Search matches title, topics, book, set number and that search text (every word must match). The Topic / Book select is `id="lsrc"` as before, now with two groups, "Books and sources" and "Topics" (any part's topic). Status and Recent are per mode and unchanged. **View details** opens the study view: Parts 1-3 as expandable questions, each with prompt hint (English and Bengali), difficult words, useful vocabulary, collocations, idea prompts and the Band 7-8+ outline; the cue card shows its points and timing.
- **Empty states:** no sets at all (format card; if the bank failed to load it says so and a notice appears), no match (hint text and Clear filters), Recent with nothing recent (Show all tests). A failed or partial bank load never blocks the page and never touches saved data.
- **Untouched:** `ielts_speaking_v1` (reading never writes; the page calls no `registerTest`, `startSession`, `saveAnswer` or other write method, and a test checks this), IndexedDB, backup, Notebook, Library, Vocabulary, Pronunciation Academy, Study Planner, Analytics, Dashboard and the other hubs. No browser test was run.

## Speaking Tests, Step 1B-2: Exam and Practice runners (web cache ielts-v89, Android ielts-v96, database still v1)
`/#speaking` cards and the details dialog now start real sessions. Inspected first: this file, `js/speaking-core.js`, `js/speaking.js`, `js/qbank/{index,speaking-build}.js`, `js/speech.js`, `sw.js` and the 1A/1B-1 tests. No route was added (`app.js` is unchanged): the runner replaces the hub's content in the same view and "Save and exit" redraws the hub. No recording, no microphone, no audio of any kind.
- **Files:** `js/speaking-run-core.js` (NEW, pure, no DOM/storage/clock: steps, examiner script, timestamp timers, practice timer, attempts, comparison, summary), `js/speaking-run.js` (NEW, UI, loaded on demand by `speaking.js`: `begin(el,{testId,mode,scope,restart,onExit})`, plus exported pure HTML builders), `js/speaking-core.js` (additive `run` field + `setRun`), `js/speaking.js` (Start/Resume buttons, start panel, launch), CSS block "Speaking Tests · Step 1B-2" (prefixes `sp-`, `spr-`, tokens only), `sw.js` (+2 files), `tests/speaking-run.mjs` (NEW, Node only; imported by `tests/run.mjs`).
- **Storage (still `ielts_speaking_v1`, `version:1`, additive):** a session may carry `run = {v,scope:'full'|'1'|'2'|'3'|'',step,cur,ph:'think'|'talk'|'',endsAt,accMs,since,voice,leftAt,seen[],skipped[],flags[],secs{id:s},px{id:{a,f,s}},attempts{id:[{t,s}]}}`, rebuilt from a whitelist by `cleanRun` (ids, ints, short text; audio-like text is blanked). Sessions without it read exactly as before. `setRun(id,{run,part?,itemIndex?})` writes cursor, timestamps and flags in one write and is refused once a session is finished. Typed answers (`text`) and scratchpad notes (`notes`) still use `saveAnswer`; autosave is debounced (500 ms) and flushed on exit, hide and navigation. `speaking.js` still calls none of the store's write methods (a test checks this); every write is in the runner. IndexedDB, backup, `ielts_error_notebook_v1`, `ielts_personal_library_v1`, Progress & Analytics and the Study Planner are untouched and do not read this data.
- **Starting:** card button Start / Resume (Exam or Practice) opens the details dialog with a start panel. Exam: scope radio (Full test, Part 1, Part 2, Part 3 only). Practice: no scope (Parts 1-3 are independent tabs inside one session). One in-progress session per test + mode: **Resume** keeps the saved scope; **Discard and start over** (confirmed) removes it and starts a new one with the chosen scope.
- **Exam Mode:** steps `intro, q..., bridge, p2intro, prep, speak, bridge, q..., closing, review, summary` (single parts keep their own intro). Examiner lines are original wording in the style of the real test (greeting and name, "Let's talk about <topic>", the Part 2 instructions and "Do you understand?", "start speaking now", "Thank you", the Part 3 transition, the closing line). Optional **Examiner voice** (`speech.js`, off by default, saved in `run.voice`) reads them and the questions aloud. Question screen: Previous (inside the part; Part 2 is never re-entered), Skip, Flag for review, Next / Finish Part n, numbered question buttons, optional notes, a quiet count-up timer with a time guide. **Part 2:** cue card and notes pad; 1-minute preparation then up to 2 minutes of speaking (taken from the item's `prepSeconds`/`speakSeconds`); "I'm ready" and "Finish speaking" end a phase early. **Review:** each question with Answered / Skipped / Not reached, time, flag and notes; Open (read-only prompt + notes) and Finish exam. **Completion summary** (session is completed): answered/skipped, time answering, Part 2 speaking time, notes and flags, elapsed time, and an optional self-assessment (four criteria in half bands, comment) saved with `setSelfAssessment`; buttons Back to Speaking tests and Practise this set.
- **Timers survive inactive tabs:** a Part 2 phase stores `endsAt` (a timestamp), never a tick count. The 250 ms interval, `visibilitychange`, `pageshow` and `focus` all call the same `advanceTimed(run,steps,now)`, which chains prep -> speak -> next step from the *real* end times, so a throttled or hidden tab loses nothing; the display is recomputed from `endsAt - now`. Cues ("30 seconds left", "10 seconds left", "Time is up") go to a polite live region once each.
- **Interruption recovery:** leaving (Save and exit, route change, reload) saves the run. On return `resumeRun` carries on from the timestamp if the Part 2 phase is still running; if it ran out while the person was away, Part 2 restarts from the beginning of preparation with a notice (the timer was not visible to them). Non-timed steps resume exactly where they were. A "Welcome back" line says where.
- **Practice Mode:** Part tabs 1/2/3, per-part question buttons, prompt/cue card, collapsible **Prompt help** (hint, vocabulary, collocations, ideas; the outline is not in it), a **timer** (Part 1/3 count up; Part 2 has a 1-minute preparation countdown, then a 2-minute speaking countdown, or Skip preparation) with Start / Pause / Resume / Reset on timestamps (`accMs` + `since`), a **scratchpad** (`notes`) and an optional typed/dictated answer (`text`), both saved in the session. **Finish attempt** stops the timer, records the speaking seconds and reveals the **Band 8+ outline** (the set's own outline steps, shown only after an attempt) and **Compare your answers**: per attempt, words typed, speaking time, words per minute and the useful phrases (vocabulary + collocations of that question) the typed text really contains, a "since the last attempt" line, phrases not used yet, and the typed texts. **Retry** archives the attempt (last 4 kept in `run.attempts`), clears the typed answer (the scratchpad stays), resets the timer and hides the outline again. Leaving or moving to another question pauses/resets the timer; reopening says so. **Finish practice** completes the session.
- **Tests (Node only, no browser):** `node tests/speaking-run.mjs` (18 tests: steps and scopes, script, navigation, timestamp chaining over hidden-tab gaps, resume rules, practice timer arithmetic, retry/compare, storage field safety and refusals, every screen's markup and escaping, hub buttons and start panel, the real bank's six sets, static checks: no recording or direct storage APIs, files cached, styles present, analytics/notebook/library/db do not reference the key).
- **Limits:** not run on a device or in a real browser (checked with Node tests and a throwaway DOM emulation outside the project). Exam notes are typed; spoken answers are not captured or scored. `pron-overview` test 4 and `planner-recommend` test 18 already failed before this step (Speaking is a built page but not in the Planner's `PRACTICE_BUILT`; unchanged here). The Dashboard Speaking tile and Progress & Analytics still do not read `ielts_speaking_v1`.

## Speaking Tests, Step 1B-3: optional session audio recording (web cache ielts-v90, Android ielts-v97, database still v1)
The Exam and Practice runners can record the person's spoken answers with `MediaRecorder`. It is **off until the person turns it on** and never required: timers, scratchpads, notes, typed answers and `ielts_speaking_v1` behave identically with it off, unsupported or failing.
- **Files:** `js/speaking-record.js` (NEW: Speaking wording, `recKey`, pure panel/clip builders, `speakingRecorder()`), `js/speaking-run.js` (panels, wiring, leave warnings), CSS block "Speaking Tests · Step 1B-3" (`spr-rec`, `spr-clips`), `sw.js` (+1 file), `tests/speaking-record.mjs` (NEW, Node only; imported by `tests/run.mjs`). The recorder itself is the existing `js/pron-recorder.js` (`createRecorder`), reused unchanged. `speaking-core.js`, `speaking.js`, `speaking-run-core.js`, IndexedDB, the Notebook, the Personal Library, Progress & Analytics and backup are untouched. Android needs no new step: `RECORD_AUDIO` is already added to the generated manifest by `build-apk.yml` (Pronunciation 4A-2).
- **Where audio lives:** only in the recorder's memory (chunks) and as a `blob:` object URL for the `<audio controls>` player. No localStorage, sessionStorage, IndexedDB, backup, upload or download path exists in these files, and `setRun`/`saveAnswer` have no field a recording could reach (a test feeds them blob URLs, data URLs and base64 and checks the saved JSON). Recorder state is never part of `run`.
- **Slots:** Exam = one per question (`exam:<itemId>`); Practice = one per question and attempt (`practice:<itemId>@<n>`), so earlier attempts can be replayed in "Compare your answers" (a Recording row) and on the final screen.
- **Controls (panel on each Exam question, Part 2 preparation and speaking, and Practice question):** Turn on recording -> Record -> Stop -> playback -> Re-record (the old take is released only when the new one has really started, so a refused permission keeps it) -> Delete recording. Review "Open" pages show playback and Delete only. A Part 2 take started in preparation carries on into speaking; it stops when that question is left, the speaking phase ends, an attempt is finished or retried, or the exam is finished.
- **What the person is told (in the panel, always visible when on):** optional; kept in this tab's memory only; not saved to the device, not uploaded, not in backups; lost on leaving the page, reloading, closing the app, Re-record or Delete; stops at 2.5 minutes (`MAX_SECONDS` 150), in the background, or when the question is left; playback quality depends on the browser or phone. The final screens list the recordings with "Listen now: these are lost when you leave", Save and exit / Practise this set ask for confirmation when recordings exist (`leaveWarning`), and `beforeunload` asks the browser to confirm a reload or close while recordings exist (WebViews may ignore it).
- **Failures (shown as a notice in the panel, nothing else changes):** unsupported browser/app or insecure page (the panel says so and offers no buttons), permission denied (how to allow it in browser or Android settings), no microphone, microphone busy, could not start, nothing captured, time limit reached, app went to the background (the part recorded so far is kept). A prompt left open while moving on is cancelled without leaving the microphone on.
- **Cleanup:** leaving the runner (Save and exit, route change, finishing) calls `dispose()`: take cancelled, microphone tracks stopped, every object URL revoked. Hiding the tab or app stops an active take; Part 2 timers keep running on their timestamps meanwhile, so recording can never pause, delay or restart them. `ielts_speaking_v1` recovery, `_bad` copies and the newer-version/unavailable rules are unchanged.
- **Tests (Node only):** `node tests/speaking-record.mjs` (the real recorder with a fake microphone: start/stop/re-record/delete/dispose, every failure code, panel states and wording, screens with panels, per-attempt playback, no audio in storage, static checks). Not run in a real browser or on a device; permission prompts and WebView behaviour on Android are unverified here.
- **Limits:** recordings are not saved, exported or scored; they cannot be restored after a reload; browsers pick the audio format (usually WebM/Opus, MP4 on Safari); Android WebView may stop capture when the screen locks.

## Speaking Tests, Step 2A-1a: self-assessment, post-session review and indicative summary (web cache ielts-v91, Android ielts-v98, database still v1)
The finish screen of both runners (Exam "Exam complete", Practice "Practice finished") now holds a session review, a 4-criterion self-assessment with written notes, and an indicative summary. No route, no new file in `FILES`, no new storage key. Not run in a browser or on a device (Node tests only).
- **Files:** `js/speaking-core.js` (additive `selfAssessment.notes`, `LIMITS.critNote` 500), `js/speaking-run-core.js` (pure: `CRIT_GUIDE`, `reviewModel`, `ratingsView`, `indicativeLines`, `INDICATIVE_NOTE`), `js/speaking-run.js` (`sessionReviewHtml`, `assessFormHtml`, `savedRatingsHtml`; `summaryHtml` gets a 6th `model` argument, `practiceSummaryHtml` gets `note, errors`; the submit handler also sends the notes), CSS block "Speaking Tests · Step 2A-1a" (`spr-crit`, `spr-ratings`, `spr-indic`, `spr-notetext`; tokens only), `sw.js` (cache bump only), `tests/speaking-assess.mjs` (NEW, Node only; imported by `tests/run.mjs`). IndexedDB, backup, Progress & Analytics, the Study Planner, the Notebook, the Library and `js/speaking.js` are untouched; none of them reads the new field.
- **Storage (`ielts_speaking_v1`, still `version:1`):** `selfAssessment` = `{fluency, lexical, grammar, pronunciation (null or 0-9 in half bands), comment (<=1000), notes?:{fluency?, lexical?, grammar?, pronunciation?} (each <=500), assessedAt}`. `notes` is written only when at least one note exists, so rows saved before this step keep their exact shape and read unchanged. A row with only notes is valid. Audio-like text (`data:`, `blob:`, long base64) is blanked as everywhere else. `setSelfAssessment` reports `errors.note_<criterion>` for an over-long note and refuses the whole save; it can be called after the session is completed (it always could).
- **Session review (`reviewModel(items, run, ses, mode)`):** per part: completed or partly done, questions answered (Exam: seen) or attempted (Practice: finished an attempt), time, notes count; then every question note the person wrote (`answers[].notes`), with the Flag marker. Time = seconds the app’s own timers measured and saved in `run` (Exam: time on the question and the Part 2 speaking phase; Practice: speaking time of the latest finished attempt, kept across Retry). The length of a recording is never read (recordings are not kept) and typed answers are not counted.
- **Self-assessment form:** four fieldsets (Fluency & Coherence, Lexical Resource, Grammatical Range & Accuracy, Pronunciation), each with a one-line reflection prompt in the app’s own words (not the official descriptors), a band select (Not rated, 3.0-9.0 in half bands; a saved value outside that list is added to the list) and a notes box; plus the overall comment. Everything is optional.
- **Saved ratings and indicative summary:** built from what is **saved**, not from unsaved form values, and shown below the form. Lines: the plain average of the person’s own four ratings (only when all four are rated, rounded to the nearest half band, worded as their own estimate), highest and lowest criteria, measured timer time, Part 2 speaking time (with the one-to-two-minute reminder when under a minute), number of questions with notes, number of criterion notes. A fixed note says it is not an official IELTS result and nothing is scored automatically. There is no automated band, no speech recognition, no filler-word, pace or pronunciation scoring anywhere in these files (a test checks the source).
- **Tests (Node only):** `node tests/speaking-assess.mjs` (7 tests: note storage, caps, refusals, old shape, completed sessions, Exam and Practice review models, rounding and wording, escaped screens in both modes, static checks incl. cache and untouched modules).
- **Limits:** the review is shown on the finish screen only; a finished session is not reopened from the hub (the hub details dialog still shows the saved ratings and comment, not the criterion notes). Recordings still disappear on leaving the page.

## Speaking Tests, Step 2A-1b-i: Recent attempts list, Review Attempt, Delete Attempt (web cache ielts-v92, Android ielts-v99, database still v1)
The **Recent** tab on `/#speaking` now lists saved attempts (sessions) from `ielts_speaking_v1` instead of filtering the test cards. Inspected first: this file, `js/speaking.js`, `js/speaking-core.js` (`removeSession`, change event), `js/speaking-run.js` and the 1A to 2A-1a tests. Node tests only; a throwaway jsdom smoke run (outside the project) exercised the tab, the dialog and the delete flow. No browser or device test was run.
- **Files:** `js/speaking-attempts.js` (NEW: pure builders plus `deleteAttempt`), `js/speaking.js` (imports it; Recent tab, Review dialog and Delete wiring), `js/speaking-run.js` (`savedRatingsHtml` gets a read-only flag), `js/speaking-run-core.js` (`indicativeLines` read-only wording), CSS block "Speaking Tests · Step 2A-1b-i" (prefix `sp-att`, tokens only), `sw.js` (+1 file, cache bump), `tests/speaking-attempts.mjs` (NEW, imported by `tests/run.mjs`), `tests/speaking-bank.mjs` (the Recent empty-state string moved to the new module, so that check now reads `speaking-attempts.js`). `speaking-core.js` is unchanged: `filterCatalog` keeps its own `cat:'recent'` meaning (tests with a saved session in a mode), it is just no longer what the tab shows.
- **List:** every session in every mode, newest first (completed: `completedAt`; otherwise `updatedAt`), 20 at a time with **Show more**. The Exam / Practice switch only changes what Start does; each card shows its own mode. Search matches the test title, topic, book, set number, question text and the mode or status words; the Topic / Book filter works as on All Tests; the Status filter matches the attempt (In progress or Completed; "Available" is disabled on this tab). A session whose test is not in the bank or the saved metadata is still listed as "Test not found (<id>)" and can be reviewed and deleted.
- **Card:** test title, mode, status, date, part chips (`Part n · completed (done/total)` or `done of total`, counted by the runner’s `reviewModel`; an Exam with scope 1/2/3 counts only that part; "No part progress saved yet" or "Part details are not available" when there is nothing to count), a self-assessment line (average of the four own ratings when all are rated, otherwise "n of 4 rated" or "Not self-assessed", with F/L/G/P bands) and a scratchpad-notes line (count and the first note, shortened). Buttons: **Review attempt**, **Delete**.
- **Review Attempt:** the page’s existing `<dialog>`, read-only: dates, scope, the runner’s session review (parts, time measured by the timers, every note), typed answers, saved ratings and the indicative summary (same builders as the finish screens, worded "No ratings were saved for this attempt" when empty). No form, no recording, no write. Footer: **Delete attempt**, **Close**.
- **Delete Attempt:** `confirm()` naming the test, mode and date and saying it is permanent and that other attempts are not affected; on OK `deleteAttempt(store, id)` calls `removeSession(id)` only. Success closes the dialog, repaints and announces "Attempt deleted." in a status line that takes focus; a repeated delete says it was already deleted; storage unavailable, quota or a newer data version show the store’s message and change nothing. The store fires `ielts:speaking-change`, so another open tab repaints too. Saved test metadata, other sessions (byte for byte), all other localStorage keys, IndexedDB, backup, Progress & Analytics, the Planner, the Notebook and the Library are untouched (tests check the stored JSON and the key list).
- **Empty states:** no sessions at all ("No attempts yet" with Show all tests), and sessions that the filters exclude ("No attempts match these filters" with Clear filters). Reading never writes.
- **Writes:** `js/speaking.js` still calls no store write method (a test checks the source); `speaking-attempts.js` contains exactly one, `removeSession`.
- **Limits:** attempts cannot be resumed or restarted from this list (use the card on All Tests); recordings are not stored, so none is listed; the dialog and `confirm()` follow the browser or WebView.

## Speaking Tests, Step 2A-1b-ii: overview stats strip above Recent (web cache ielts-v93, Android ielts-v100, database still v1)
A compact read-only strip sits above the attempts list on the **Recent** tab (hidden on All Tests). No new file, no new storage key, no write. Node tests plus a throwaway jsdom smoke run outside the project; no browser or device test.
- **Files:** `js/speaking-attempts.js` (`speakingSecs`, `speakingStats`, `minutesText`, `statsHtml`), `js/speaking.js` (a `.sp-ovwrap` slot filled on every repaint of the Recent tab), CSS block "Speaking Tests · Step 2A-1b-ii" (`sp-ov`, `sp-ned`; tokens only), `sw.js` (cache bump only), `tests/speaking-attempts.mjs` (3 tests added).
- **Source:** computed from `store.read().sessions` on every paint, from all saved attempts and ignoring the search and filters below it; nothing is cached or stored. Analytics, the Planner, the Notebook, the Library, IndexedDB and backup are untouched.
- **Figures:** *Exam tests completed* and *Practice sessions completed* are plain counts of completed sessions in each mode (a real 0 shows as 0). *Speaking time measured* = seconds the app’s timers saved in each session’s `run` (Exam: time on each question plus the Part 2 speaking phase; Practice: every finished attempt, including archived ones), shown as whole minutes, "Under 1 min", or **Not enough data** when nothing was measured. It is not the length of a recording: recordings are never stored. *Self-assessment averages*: for each of the four criteria, the mean of the saved ratings for that criterion (one decimal) with the number of ratings, or **Not enough data** when none exists, so there are no zero placeholders. A note says the averages are the person’s own ratings, not an official score.
- **Progress & Analytics:** still does not read `ielts_speaking_v1`; no duplicate analytics storage was added (tests check that the Analytics files and `db.js` mention neither the key nor the new module, and that drawing the strip performs no storage write).

## Speaking Tests, Step 2A-2: cross-module bridges (web cache ielts-v94, Android ielts-v101, database still v1)
Speaking now hands content to the Personal Library, the Error Notebook and the Vocabulary Bank through their existing public APIs, and links to Pronunciation Academy. No new storage key, no schema change, no change to any other module. Inspected first: this file, `app.js` (the two `window` APIs), `personal-library-core.js` `saveMaterial`, `notebook-core.js` `add`/`dedupeKey`, `vocab.js` `addWords`, `pron-notebook.js` and the Vocabulary/Notebook Save-to-Library code as the patterns. Node tests plus a throwaway jsdom smoke run outside the project (real library, notebook and vocab cores, fake IndexedDB); no browser or device test.
- **Files:** `js/speaking-bridge.js` (NEW: pure builders, the three API calls, small click/submit helpers; owns no storage), `js/speaking.js` (study view buttons, dialog wiring), `js/speaking-run.js` (Practice buttons, review section on both finish screens, wiring), `js/speaking-attempts.js` (`attemptReviewHtml` takes the section as an optional 3rd argument), CSS block "Speaking Tests \u00B7 Step 2A-2" (`spr-brg`, `spr-bridge`, `spr-nbform`; tokens only), `sw.js` (+1 file, cache bump), `tests/speaking-bridge.mjs` (NEW, 11 Node tests; imported by `tests/run.mjs`).
- **Save to Library (Part 2 only):** `window.IELTSLibrary.saveMaterial` with `kind:'cue_card'`, `skill:'Speaking'`, `sourceModule:'speaking'`. Two separate materials so the Practice rule "outline unlocks after an attempt" still holds: the **cue card** (`sourceId` = item id; title `Cue card: <topic>`; the points, timing, the set's related Part 3 questions, prompt hint, vocabulary, collocations, idea prompts; Bengali hint and Bengali word meanings in `bengaliNote`; tags Speaking, Part 2, topic) and the **outline** (`sourceId` = `<item id>#outline`; the Band 8+ steps with the cue card for context). Buttons: study view in the details dialog (both), Practice Part 2 (cue card always; outline only after Finish attempt) and the post-exam "Open" view (cue card). Not on the timed Exam screens. Feedback is inline and de-duplicated by the library's own rule: Saved / Already in Library (Could not save / Library unavailable otherwise). The same question saved from the study view, Practice or the exam review is one material. Deleting the library copy allows saving again (library rule).
- **Add to Vocabulary Bank:** the existing `addWords(list)` export of `vocab.js` (imported only when the button is pressed): hard + vocabulary words of the question with their Bengali meaning, `topic:'Speaking'` (the register-like topic the Planner and Analytics already read), a short `note`, `createdAt`. Words already saved are skipped and never overwritten; no `source`, status or schedule fields are set. Message: Added n words / Added n, m already saved / Already in Vocabulary Bank. Study view (every question) and Practice "Prompt help".
- **Send to Notebook (finish screens and Review Attempt):** the review section lists the session's questions; the person picks a question and Phrasing or Grammar, writes **What I said**, an optional better version and note, or picks a sentence from their own typed answer. Audio is never analysed, so nothing is suggested or sent automatically. `window.IELTSNotebook.addError`: `skill:'Speaking'` (stored `speaking`), `sourceModule:'Speaking'`, `attemptId` = the session id, `questionId` = `<item id>:<kind>:<hash of the text>`, title `Speaking Phrasing|Grammar: <text>`, `myMistake`, `correction`, `note` (question and set + the person's note). The notebook's own key de-duplicates: the same text twice = Already in Notebook; a different mistake on the same question is a new entry; a new attempt is a new session id. After Saved the text boxes clear (question and type stay); the draft and message survive a repaint (e.g. saving the self-assessment). Existing entries and `ielts_error_notebook_v1` (`v:1`) are only appended to through that API (a test compares an older entry byte for byte).
- **Pronunciation Academy:** a plain `#pronunciation` link in the same section (worded as a reminder when the person's own Pronunciation rating is low or lowest), plus links to the Notebook, Vocabulary Bank and Personal Library. Nothing from the Academy is imported or copied, and none of its storage is read. In the runner the links ask the same "recordings will be lost" confirmation as Save and exit when recordings exist.
- **Untouched (checked by tests):** `ielts_speaking_v1` (the bridge calls none of the store's write methods), `vocab.js`, `notebook-core.js`, `personal-library-core.js`, `pron-*`, `app.js`, `db.js`, Analytics, Planner, backup. Analytics still does not read the Speaking key.
- **Android mirror:** identical `js/` and `tests/` files; Android keeps its own `sw.js` (ielts-v101). **Fix found while mirroring:** the Android `css/styles.css` was missing the Step 2A-1b-ii stats-strip block (`sp-ov*`, `sp-ned`) that the web build has, so that strip was unstyled there; the block is now identical in both.
- **Limits:** Library, Notebook and the saved words are outside Settings backup (as before). Saved Library copies are snapshots. Not run in a real browser or on an Android device. `pron-overview` test 4 and `planner-recommend` test 18 still fail as before this step.

## Vocabulary Bank, Band Upgrades Step 1: sub-tab shell and isolated storage (web cache ielts-v95, Android ielts-v102, database still v1)
A sixth sub-tab, **Band Upgrades**, sits after Progress in the Vocabulary Bank (`/#vocabulary`). It is a shell: no dataset, no progress and no stats yet (Step 2 adds the offline set). Inspected first: this file, `sw.js`, the router in `app.js`, `js/vocab.js` (tabs, `TOPICS`, `addWords`, `draw()`), `js/phrases.js` (the other lazily drawn tab), `js/speech.js`, `notebook-core.js` and the Planner modules. Node tests only; no browser run (a Playwright-based `tests/vocab.mjs` was run once by mistake and passed; it is not part of this step's verification).
- **Findings for Step 2A:** tabs are `words, phrases, cards, quiz, progress` (generic `[data-tab]` handler, `draw()` switches the body). Topics (`TOPICS` in `vocab.js`, not exported): Education, Environment, Technology, Science, Health, Society, Culture, Economy, Business, Globalisation, Government, Crime, Media, Urbanisation, Psychology, Academic Writing, Speaking, Language & Thought. TTS: `speech.js` exports `canSpeak`, `speak(text,btn,lang?,rate?)`, `getAccent`, `setAccent` (accent in localStorage `vocabAccent`); `vocab.js` uses `data-a="say"` buttons with the text in `data-t`. Add-word: `addWords(list)` exported by `vocab.js` (de-duplicates on lower-cased word, never overwrites, returns the count added; fields whitelisted from `FIELDS` + status/box/due/reviews/bookmarked/createdAt/source). Notebook: `window.IELTSNotebook.addError(entry)` (set in `app.js`; `notebook-core.js` key `ielts_error_notebook_v1`; skill `vocabulary` is valid; de-duplicates by sourceModule + attemptId + questionId, else skill + title + myMistake; title <=120, myMistake <=500). Study Planner: no public add-task API (`window` exposes only `IELTSNotebook` and `IELTSLibrary`); tasks are generated by `planner/recommend.js` + `regen.js` from a summary and saved in `kv` `planner:tasks`, and `ROUTES.vocabulary` already opens `#vocabulary`. A Band Upgrades task would need a new recommendation kind in the engine, so none is added now and the Planner is untouched.
- **Files:** `js/vocab-upgrades-store.js` (NEW, pure, injectable storage), `js/vocab-upgrades.js` (NEW, the tab; imported on demand by `vocab.js`), `js/vocab.js` (one tab entry + `draw()` branch that hides the search bar like Phrases and loads the module with a safe fallback message), CSS block "Vocabulary Bank · Band Upgrades · Step 1" (`vbu-*`; tokens only, dark mode follows), `sw.js` (+2 files, cache bump), `tests/vocab-upgrades.mjs` (NEW, 12 Node tests; imported by `tests/run.mjs`).
- **Storage:** localStorage `ielts_vocabulary_upgrades_v1` = `{version:1, progress:{[upgradeId]:{status:'new'|'learning'|'mastered', bookmarked, updatedAt}}}`, rebuilt from a whitelist (nothing else, no audio-like data). Ids are letters, digits and `. _ : -` (<=80). Reading never writes; the key is created by the first real save. Damaged JSON, a non-object, a bad `version` or a non-object `progress` reads as empty with `damaged:true`; the tab then shows **Start fresh** (`recover()`), and the first write or recover keeps the unreadable text once under `ielts_vocabulary_upgrades_v1_bad`. Partly unusable rows are dropped and backed up the same way. A missing `version` is read as 1 and written as 1; a version above 1 is shown but never rewritten; `recover()` never replaces readable or newer data. Blocked storage = `unavailable`; writes over 1,500,000 characters are refused. Step 1 has no UI that saves progress; the API (`read`, `getProgress`, `setProgress`, `recover`, event `ielts:vocab-upgrades-change`) is ready for Step 2.
- **Isolation (checked by tests):** no IndexedDB, `db.js`, sessionStorage, Notebook, Library, Planner or Analytics access from the new files, and none of `db.js`, `notebook-core.js`, `personal-library-core.js`, `analytics*.js` or `planner.js` mentions the key. Existing vocabulary records, the `vocab` store, `vocabAccent`, backup and Progress & Analytics are untouched. Like the Notebook and Library keys, the new key is NOT in Settings & Backup.
- **Android mirror:** identical new files, `vocab.js` change, CSS block and test; Android keeps its own `sw.js` (ielts-v102).

## Vocabulary Bank, Band Upgrades Step 2A: curated dataset, Batch 1 of 4 (web cache ielts-v96, Android ielts-v103, database still v1)
Adds the offline dataset module only; the tab is still the Step 1 shell (no UI, progress or stats change). Node syntax and data checks only; no browser tests.
- **Files:** `js/vocab-upgrades-data.js` (NEW, pure data, no imports/network/storage; registered in `sw.js`), `tests/vocab-upgrades-data.mjs` (NEW, 6 Node tests; imported by `tests/run.mjs`).
- **Exports:** `BATCH_1` (50 frozen entries), `BATCH_2`/`BATCH_3`/`BATCH_4` (empty, reserved; later steps append only), `BATCHES`, `VOCABULARY_UPGRADES` (all batches), `byId`, `byTopic`, `SCHEMA_VERSION`, `SKILLS`, `DIFFICULTIES`, `TOPICS`.
- **Batch 1:** Education `edu_01`-`edu_25` and Environment `env_01`-`env_25` (50/50 supplied pairs). `topic` uses the existing Vocabulary Bank names (`Education`, `Environment`). Ids are stable and are the keys for the Step 1 progress store.
- **Entry schema:** `id, topic, commonWord, upgradeWord, alternatives[], bengali (Hind Siliguri text), nuance, skills (Speaking|Writing|Both), registerNote, difficulty (Core|Intermediate|Advanced), basicSentence, targetBandSentence, whyItWorks, collocations[2-3], pitfall, audioText (= targetBandSentence, for speak()), relatedExpressions[1-3]`, plus `seedPair` (the supplied pair, verbatim) and `refined` (true when `upgradeWord` differs from the supplied one).
- **Audit refinements (`refined:true`):** edu_13, 14, 16, 17, 18, 24 and env_04, 06, 10, 12, 16, 17, 18, 20, 25. Others keep the supplied wording and gain nuance/pitfall notes (for example edu_14 splits Expertise from Understanding; env_25 flags "future generations of inhabitants" as a pitfall; env_22 notes scale).
- **Teaching stance:** no word is labelled a guaranteed band; entries teach precision, collocation and register.
- **Android mirror:** identical data file, test and `run.mjs` line; Android keeps its own `sw.js` (ielts-v103).

## Vocabulary Bank, Band Upgrades Step 2B: curated dataset, Batch 2 of 4 (web cache ielts-v97, Android ielts-v104, database still v1)
Appends Batch 2 to `js/vocab-upgrades-data.js`; Batch 1 is unchanged (checked by test). The tab is still the Step 1 shell. Node syntax and data checks only; no browser tests.
- **Batch 2:** Technology `tech_01`-`tech_25` and Health `hlth_01`-`hlth_20` (45/45 supplied pairs), exported as `BATCH_2`. The dataset is now **95 / 200** (`BATCH_3` and `BATCH_4` still empty and reserved). Same schema as Batch 1 (`seedPair`, `refined`, `audioText = targetBandSentence`); `topic` is `Technology` or `Health`.
- **Refined pairs (`refined:true`, 17):** tech_03, 07, 08, 10, 12, 13, 15, 16, 20, 25 and hlth_01, 03, 07, 13, 15, 16, 18. Examples: tech_10 "Computers offer practical utility" becomes "Computers are versatile tools" (flagged as robotic, with "indispensable in daily life" as an alternative); tech_25 "Technological accessibility" becomes "Equal access to digital technology" (accessibility means usability for disabled users); hlth_13 notes that "medical services" is narrower, not stronger, than "healthcare services".
- **Annotated, not changed:** register of clinical terms (hlth_05 psychological well-being, hlth_10 medical intervention: Task 2/Part 3, not everyday speech), tech_11 e-commerce vs online shopping, tech_18 digital literacy vs skills, hlth_11/12 broader collective terms.
- **Tests:** `tests/vocab-upgrades-data.mjs` now 8 Node tests (counts, ids, 95 seed pairs, Batch 1 untouched, schema over all entries).
- **Android mirror:** identical data file and test; Android keeps its own `sw.js` (ielts-v104).

## Vocabulary Bank, Band Upgrades Step 2C: curated dataset, Batch 3 of 4 (web cache ielts-v98, Android ielts-v105, database still v1)
Appends Batch 3 to `js/vocab-upgrades-data.js`; Batches 1-2 are unchanged (checked by test). The tab is still the Step 1 shell. Node syntax and data checks only; no browser tests.
- **Batch 3:** Society `soc_01`-`soc_25` and Economy/employment `econ_01`-`econ_20` (45/45 supplied pairs), exported as `BATCH_3`. The dataset is now **140 / 200**; `BATCH_4` is still empty and reserved for Step 2D. `topic` is `Society` or `Economy` (the existing Vocabulary Bank names).
- **Refined pairs (`refined:true`, 15):** soc_02, 11, 13, 14, 15, 17, 19, 20, 23, 24, 25 and econ_07, 09, 17, 20. Main reasons: meaning shifts (gender equity is not gender equality, so soc_14 uses "Gender parity"; "equal entitlements" means benefits, so soc_15 uses "Equal legal rights"; "domestic challenges" is ambiguous, so soc_20 uses "Family tensions"; "demographic expansion" is unnatural, so soc_19 uses "Rapid population growth"), and unnatural collocations (econ_17 "Limited remuneration" becomes "Inadequate remuneration", with "a modest salary" and "low pay" for Speaking).
- **Annotated, not changed:** soc_06 "Youngsters / Minors" (youngsters conversational, minors legal/policy only), soc_21 "Coexist within communities" and econ_03 "Expend financial resources" (formal Task 2 institutional use; Speaking alternatives given), econ_11 affordable vs cheap, econ_13 redundant vs dismissed.
- **Tests:** `tests/vocab-upgrades-data.mjs` now 10 Node tests (adds Batch 3 counts, ids, 140 seed pairs, Batches 1-2 untouched, register audit).
- **Android mirror:** identical data file and test; Android keeps its own `sw.js` (ielts-v105).

## Vocabulary Bank, Band Upgrades Step 2D: curated dataset, Batch 4 of 4, final (web cache ielts-v99, Android ielts-v106, database still v1)
Appends the final 60 entries to `js/vocab-upgrades-data.js`; Batches 1-3 (140 entries) are byte-for-byte unchanged (checked by test). The tab is still the Step 1 shell. Node syntax and data checks only; no browser tests.
- **Batch 4:** Culture `cult_01`-`cult_15`, Government `gov_01`-`gov_15`, Science `sci_01`-`sci_10`, Daily Life `daily_01`-`daily_20`, exported as `BATCH_4`. The dataset is now **200 / 200**, 200 unique ids, ten topics. `TOPICS` now lists `Education, Environment, Technology, Health, Society, Economy, Culture, Government, Science, Daily Life` (counts 25/25/25/20/25/20/15/15/10/20). Nine are existing Vocabulary Bank names; **`Daily Life` is new** (it is not in `TOPICS` of `vocab.js`), so Step 3 should map it deliberately rather than assume a match.
- **Refined pairs (`refined:true`, 13):** cult_02 (variations), 03 (deeply rooted), 04 (regional customs: "indigenous" means original peoples), 05 (rich cultural heritage: "inherited legacy" is redundant), 08 (age-old festivals: "cultural celebrations" loses "traditional"), 10 (foreign cultural influences), 14 (traditional cuisine: "regional" is a different meaning), gov_07 (British "transport", infrastructure means physical systems), gov_08 (road network), gov_10 (formulate a policy; decisions are made or reached), gov_12 (safeguard citizens), sci_01 (cutting-edge research), sci_03 (innovative solution; invention and innovation differ).
- **Register annotations (kept as supplied):** gov_04 "Violate legal provisions" is formal Writing Task 2 only (Speaking: break the law/rules); gov_13 "Allocate public funds" is Writing (Speaking: spend taxpayers' money, fund public services); gov_06 and gov_15 give "fund public services" and "tackle social issues" for Speaking; daily_01 "In contemporary society" is a Writing opening (Speaking: These days, Currently).
- **Slash alternatives (daily_02-06, 14-20):** the supplied string is kept verbatim in `seedPair`/`upgradeWord`; `nuance` explains each word's own meaning and collocation (crucial = decisive, essential = necessary; illustrate with an example vs demonstrate a trend; facilitate a process vs assist a person; transform vs modify). The target sentence uses the words in their natural patterns.
- **Tests:** `tests/vocab-upgrades-data.mjs` now 13 Node tests (adds Batch 4 counts, ids, 60 seed pairs verbatim, Batches 1-3 untouched, 200 unique ids and topic counts, Batch 4 register audit). The old "Batch 4 is empty" test was replaced.
- **Android mirror:** identical data file and test; Android keeps its own `sw.js` (ielts-v106).

## Vocabulary Bank, Band Upgrades Step 3: overview, topic cards and browse experience (web cache ielts-v100, Android ielts-v107, database still v1)
Replaces the Step 1 placeholder in the **Band Upgrades** sub-tab (`/#vocabulary`) with a working overview, topic cards, search/filters and an accordion browse list over the 200-entry `vocab-upgrades-data.js`. Inspected first: this file, `vocab.js` (tab wiring, `say` buttons), `speech.js` (`canSpeak`, `speak(text,btn)`), the Step 1 store and tests. Node syntax and logic tests only; no browser tests.
- **Overview (real data only):** Total Upgrades (200), Learned (status Learning, Review Later or Mastered), Mastered, Due for Review (status Review Later, or a saved `dueAt` that has passed), Today's Progress (distinct words studied today / daily target 5) and Current Streak. Nothing is seeded: an empty store shows zeros and no streak. The streak tile appears only when consecutive local days with recorded study exist (today, or yesterday if nothing yet today).
- **Session button:** **Start 5-Word Session** picks 5 ids (Review Later/due first, then Learning, then New, dataset order; Mastered only if nothing else is left) and saves them as `session`. A saved session turns the button into **Continue Session** (plus Discard) and opens a panel listing the 5 words with TTS. Active-recall scoring is Step 4A; the panel says so and nothing is scored. **Practice Topic** does the same for one topic and never overwrites an unfinished session.
- **Topic cards:** all 10 topics (labels Economy & Employment, Culture & Tradition, Government & Public Policy, Science & Innovation, Daily Life & General Opinions over the dataset names), count, learned, progress bar, **Filter Topic** (toggles the Topic filter) and **Practice Topic**.
- **Search and filters:** live match over `commonWord`, `upgradeWord`, `alternatives` and `bengali` (case-insensitive, all typed terms must match); Topic, Skill (exact: Speaking, Writing, Both), Mastery (New, Learning, Review Later, Mastered), Difficulty, **Favourites Only**, **Clear Filters**. Typing repaints only the list, so the input keeps focus.
- **Accordion list:** collapsed row = `common → upgrade`, short Bengali gloss (text before the first sentence stop; full Bengali in the drawer), topic badge, skill badge, mastery pill, TTS button (`speak(upgradeWord)`, hidden when `canSpeak` is false) and a favourite star saved at once. One drawer open at a time: Basic vs Target usage, Why it works, Register guidance, collocation chips, Common pitfall callout, Related expressions, alternatives, and a **Mark as** control (New, Learning, Review Later, Mastered) that makes the Mastery filter and overview meaningful. Marking a word Learning, Review Later or Mastered records it as studied today.
- **Storage (additive, version stays 1):** `STATUSES` gains `review`; rows may carry `dueAt`; the file may carry top-level `activity` (`{YYYY-MM-DD:[ids]}`, max 400 days, 200 ids/day) and `session` (`{ids[<=5],index,startedAt,topic?}`). They are written only once they hold data, rebuilt from a whitelist, and kept by every other write; older files read and write unchanged. New store calls: `markStudied(id,day?)`, `startSession(ids,topic?)`, `clearSession()`. IndexedDB, Vocabulary Bank words, Progress and Analytics are untouched (Analytics stays read-only).
- **Files:** `js/vocab-upgrades-core.js` (NEW, pure: overview, topic summaries, filters, gloss, session picking), `js/vocab-upgrades-days.js` (NEW, pure: local day key, streak), `js/vocab-upgrades.js` (rewritten tab UI), `js/vocab-upgrades-store.js` (additive), CSS block "Band Upgrades · Step 3" (`vbu-*`, tokens only), `sw.js` (+2 files, cache bump), `tests/vocab-upgrades-browse.mjs` (NEW, 15 Node tests, imported by `tests/run.mjs`), `tests/vocab-upgrades.mjs` (placeholder tests replaced by Step 3 shell tests).
- **Handoff to Step 4A:** the saved `session` and `markStudied` are the hooks; Step 4A advances `session.index`, sets row `status`/`dueAt` and records `activity` per reviewed word.

## Vocabulary Bank, Band Upgrades Step 4A: learning card and 5-word active-recall session (web cache ielts-v101, Android ielts-v108, database still v1)
Wires **Start 5-Word Session**, **Continue Session** and **Practice Topic** to a focused card view inside the Band Upgrades sub-tab. It replaces the Step 3 preview panel (`#vbu-sess` and `sessionHtml` are gone). No files were added, so `sw.js` only gets a cache bump. Node syntax and logic tests only; no browser tests.
- **View switching:** the tab has `#vbu-browse` (overview, topics, filters, list) and `#vbu-play`; only one is visible. **Back to Browse** returns with filters and the open drawer intact.
- **Selection:** 5 unique ids, Review Later/due first, then New, then Learning (Mastered only if nothing else is left), dataset order inside each group; scoped to the topic when launched from a topic card; fewer than 5 eligible = all of them, no duplicates. (Step 3 ranked Learning before New; changed here per the brief.) An unfinished session is never overwritten: Start shows Continue, Practice Topic shows a note. A finished session is replaced by the next start.
- **Card front:** `n / 5`, progress bar (rated cards), topic and skill badges, `basicSentence` with the common word highlighted (exact phrase, else any word of it by stem; all 200 entries match), an optional typed answer and **Show Upgrade**. Space/Enter reveals, Left/Right move; keys are ignored while typing or on a focused control, outside the card view and on the summary, and the listener removes itself when the tab is gone.
- **Reveal:** `upgradeWord` with TTS, alternatives, the typed answer, Bengali, nuance, Basic vs Target usage (TTS on the target sentence), Why it works, Register guidance, collocation chips, Common pitfall box, Related expressions, then **Review Later** / **I Got It**. Previous/Next keep every card's reveal, typed text and rating.
- **Mastery rule:** opening or revealing a card never touches status or "studied today". Only a rating does, in one write (`store.rateCard`): **Review Later** = `review`; **I Got It** = `learning` if the word was New or Review Later, `mastered` if it was already Learning or Mastered. The status before the first rating in the session is kept as `from`, so re-rating a card never double-promotes it. A rating also records the word as studied today and then moves to the next unrated card.
- **Summary:** after the last rating (or **Finish** on card 5) shows items reviewed, I Got It, Review Later, and Not rated if any, with each word's outcome. All rated = **Session complete** and **Start Another 5-Word Session** (same topic if the session had one); otherwise **Session paused** with **Go to unrated cards**, and the session stays resumable.
- **Saved session (key `ielts_vocabulary_upgrades_v1`, version still 1):** `session = {queueIds[<=5], currentIndex, answers:{[id]:{text?,revealed?,result?:'got'|'review',from?}}, completedIds, startedAt, topic?, open?, finishedAt?}`. Saved at once on start, reveal, each typed character, every move and every rating. `completedIds` is derived from `answers`; `open` marks that the card view was showing, so a refresh or tab switch resumes the same card (or the summary); Back to Browse clears it. Step 3 sessions (`ids`, `index`) still read and are rewritten in the new shape on the next save. New store calls: `updateSession(patch)`, `rateCard(id,{result,status,from?})`; `startSession` now opens the view.
- **Untouched:** IndexedDB, Vocabulary Bank words, Progress and Analytics (read-only).
- **Files:** `js/vocab-upgrades.js` (card, summary, controller), `js/vocab-upgrades-core.js` (`statusAfterRating`, `highlightParts`, `sessionSummary`, `firstUnrated`, selection order), `js/vocab-upgrades-store.js`, CSS block "Band Upgrades · Step 4A" (`vbp-*`, tokens only), `sw.js` (cache bump), `tests/vocab-upgrades-browse.mjs` (19 tests), `tests/vocab-upgrades.mjs`.
- **Handoff to Step 4B:** more practice modes can reuse `rateCard`/`updateSession` and the `answers` map; ratings already feed `status` and `activity`.

## Vocabulary Bank, Band Upgrades Step 4B: lightweight practice drills (web cache ielts-v102, Android ielts-v109, database still v1)
Adds a **Practice Drills** view to the Band Upgrades sub-tab (`/#vocabulary`). Every question is generated at run time from the 200-entry offline `vocab-upgrades-data.js` (no network, CDN, API or invented vocabulary). Node syntax checks only; no browser tests.
- **View switcher:** a three-way control above the tab body: **Overview & Browse** | **5-Word Session** | **Practice Drills** (`#vbu-modes`). The session button continues the saved session or starts one; opening Drills closes the session card view (the session stays saved and resumable). Browse filters and the open drawer are kept.
- **Drill pane (`#vbu-drill`):** six mode chips, an optional **Topic** filter (the ten dataset topics), run tiles (Answered / Correct / Accuracy), the question card, **Next Question** (enabled after an answer) and **Reset Drill**. Keys: 1-4 answer, N or Right arrow for the next question (ignored while typing). Opening the pane never writes.
- **Six modes (`js/vocab-upgrades-drills-core.js`, pure, seeded via `makeRng`):** pool size is the number of entries that can support the mode.
  - **Upgrade the Sentence (200):** `basicSentence` with `commonWord` highlighted; 4 options (the `upgradeWord` + three same-topic upgrades of other ideas) or a typed answer. A typed answer matches only an accepted wording (`upgradeWord`, each slash part, any `alternatives`; case, punctuation and a leading article ignored); a non-match is recorded as **revealed**, not wrong. The full explanation is shown after every answer.
  - **Choose the Best Expression (200):** the idea (`commonWord` plus the short Bengali gloss) with 4 options; one distractor is the pitfall's "do not say" form when a clean one exists.
  - **Collocation Challenge (200):** either a gap inside one of the entry's own `collocations` (when it has context around the upgrade wording or an alternative) or a pairing of the idea with its natural collocation against collocations of other same-topic ideas and, when available, the pitfall's unidiomatic form.
  - **Spot the Mistake (78):** one unnatural form sliced from `pitfall` ("Do not say 'X'", "say 'Y', not 'X'") among natural options (`upgradeWord`, `collocations`, `alternatives`). Forms whose sentence hedges about register, context or tone are skipped, so only clear grammar/collocation errors are used. Feedback is the pitfall text.
  - **Speaking Application (129) / Writing Application (129):** the labelled forms in `registerNote` ("Speaking: '...'. Writing: '...'", or "in Speaking say '...'"); the wrong options are the opposite register of the same entry (plus the plain `commonWord` for Writing), so the clash is about register, not meaning. If fewer than three options result, other entries' labelled forms fill in. Feedback names the register clash and quotes the `registerNote`.
  - **Feedback:** immediate verdict (Correct / Not quite / Answer shown), one line on why the picked option fits or clashes, then the upgrade, target sentence, register guidance and pitfall (the full card for Upgrade the Sentence, including collocations and Bengali). TTS buttons (`speak`, hidden when unavailable) read the best wording and the target sentence.
  - **Selection:** an unseen entry of the pool each time (the run's `seen` list), never the same entry twice in a row; when the pool is exhausted the pane says so and **Reset Drill** starts over. A mode/topic with no supported entries shows an empty note.
- **Saved state (key `ielts_vocabulary_upgrades_v1`, version still 1):** new optional top-level `drills = {stats:{[mode]:{attempts,correct,wrong,revealed,lastAt}}, errors:{[id]:{[mode]:{n,lastAt}}} (wrong answers only), log:[{at,mode,id,result}] (last 300), run?:{mode,topic?,asked,correct,wrong,revealed,seen[<=250],startedAt}}`. Rebuilt from a whitelist on every read, written only once it holds data, and kept by every other write (`write()` now carries it). New store calls: `recordDrill({mode,id,result,topic?})` (one write per answered question; a run for another mode/topic is replaced) and `resetDrill()` (clears only the current run; stats, errors and the log stay). A drill never changes a word's status, favourite or studied-today record, so the overview, Progress & Analytics (read-only) and the Vocabulary Bank IndexedDB words are unaffected. Older files read and write unchanged.
- **Files:** `js/vocab-upgrades-drills-core.js` (NEW, pure; added to `sw.js`), `js/vocab-upgrades.js` (switcher, drill pane, controller), `js/vocab-upgrades-store.js` (`cleanDrills`, `recordDrill`, `resetDrill`), CSS block "Band Upgrades · Step 4B" (`vbu-mode*`, `vbd-*`, tokens only), `sw.js` (+1 file, cache bump). No existing test file was changed.
- **Handoff to Step 5 (spaced repetition and cross-module integration):** `drills.errors` (most-missed words per mode), `drills.log` (timestamped attempts) and `mostMissed()` are the inputs for scheduling; ratings from Step 4A still set `status` and `dueAt`.

## Vocabulary Bank, Band Upgrades Step 5A: deterministic spaced repetition, Weak / Missed queue, favourites (web cache ielts-v103, Android ielts-v110, database still v1)
Adds a transparent review schedule and a Weak / Missed queue to the **Band Upgrades** sub-tab (`/#vocabulary`). Node syntax and logic tests only; no browser tests. Only `ielts_vocabulary_upgrades_v1` is written. `My Words`, Error Notebook, Study Planner and Progress & Analytics are untouched (their bridges are Step 5B).
- **Schedule (`js/vocab-upgrades-srs.js`, NEW, pure, `now` injected).** Counted in local calendar days; an item rated on any day is due at 00:00 of the target day. Review Later or an incorrect recall: **+1 day**, streak reset to 0, status `review_later`. Consecutive successful recalls: 1st **+1 day** (`learning`), 2nd **+3** (`learning`), 3rd **+7** (`mastered`, streak >= 3), 4th **+14**, 5th and later **+30** (`mastered`). A miss restarts the ladder.
- **Row fields (additive, version stays 1):** `status` (`new|learning|review_later|mastered`), `lastReviewedAt`, `nextReviewAt`, `successCount`, `incorrectCount`, `totalAttempts`, plus `streak` (consecutive successes, drives the ladder; invariant: new/review_later = 0, learning <= 2, mastered >= 3). **Migration is in memory on read and never writes:** status `review` reads as `review_later`, `dueAt` reads as `nextReviewAt`, counters default to 0, a legacy `mastered` row gets streak 3, anything else 0. The next save rewrites rows in the new shape (the old `dueAt` and `review` names are gone from storage). New-status names are the only ones `setProgress` accepts.
- **What counts as a recall attempt:** only a session rating (`store.rateCard`: **I Got It** = success, **Review Later** = miss). Each card counts once per session; a rated card's buttons are disabled so attempts cannot double-count (this replaces Step 4A's re-rating and its `from`-based promotion; `statusAfterRating` is kept only for old imports). The **Mark as** control reschedules (`applyManual`: Review Later = +1 day, Mastered = streak 3 and +7 days, New clears the date) but is **not** an attempt, adds no counters, and no longer records a study day. Drills never change status or schedule.
- **Manual review anytime:** each open drawer shows next review (Due now / Tomorrow / In N days), recalled, missed, attempts and last reviewed, and a **Review now** button that starts a one-card recall session for that word (any status, due or not). It is refused while another session is unfinished.
- **Overview:** Learned = status not New; Mastered = status Mastered; **Due for Review** = studied and `nextReviewAt` has arrived (Mastered words come due too; a legacy Review Later row with no date counts as due); new **Weak / Missed** tile; **Current Streak** always shown (0 days when none) and computed strictly from real review days = the `activity` map (written only by session ratings) plus the local day of each row's `lastReviewedAt`; today or yesterday anchors, a gap resets.
- **Weak / Missed queue:** a word is weak if it is Review Later, or has **2+ misses** (recall misses + wrong drill answers from `drills.errors`) and is not Mastered. New **Weak / Missed Queue** checkbox in the filter bar (combines with search, topic, skill, mastery, difficulty, favourites) and **Practice Weak Items (N)** in the dashboard (disabled at 0). It starts a saved 5-card recall session (`session.kind:'weak'`, optional field) of the due weak words first, then the most missed, then dataset order. It never overwrites an unfinished session. Session starts (**Start 5-Word Session**, **Practice Topic**) now rank due words first (earliest date first), then New, then Learning.
- **Favourites:** unchanged storage (`bookmarked` on the row); a favourite toggle never touches the schedule and survives migration. The star, **Favourites Only** and search all read only `localStorage`, so they work fully offline (also covered by `tests/vocab-upgrades-srs.mjs`).
- **Files:** `js/vocab-upgrades-srs.js` (NEW; added to `sw.js`), `js/vocab-upgrades-store.js`, `js/vocab-upgrades-core.js`, `js/vocab-upgrades.js`, CSS block "Band Upgrades · Step 5A" (+ `.vbu-pill.review_later`), `sw.js` (+1 file, cache bump), `tests/vocab-upgrades-srs.mjs` (NEW, 8 tests, imported by `run.mjs`); `tests/vocab-upgrades.mjs` and `tests/vocab-upgrades-browse.mjs` updated for the new row shape and rules.
- **Handoff to Step 5B (cross-module bridges):** read `nextReviewAt`, `status`, `incorrectCount`, `weakIds()`/`isWeak()` and `isDue()` from the core/srs modules; `drills.errors` and `session.kind:'weak'` are available. Nothing outside this key was written in 5A.

## Vocabulary Bank, Band Upgrades Step 5B: cross-module bridges (web cache ielts-v104, Android ielts-v111, database still v1)
Two optional buttons on the **open browse row** and the **revealed learning card** (not on the card front, not on a closed row). Node syntax and logic tests only; no browser tests. Verified APIs only; every failure shows a message and never throws.
- **Add to My Words:** uses the Vocabulary Bank's own `addWords(list)` exported by `js/vocab.js` (loaded on click with a dynamic `import('./vocab.js')`, which avoids a circular import). `addWords` de-duplicates by lower-cased word and never overwrites a saved record, so a second press cannot create a duplicate: it returns 0 and the button reports **Already in My Words**. A new word reads **Added to My Words** (button disabled). Record: `word` = `upgradeWord`, `bn` = Bengali, `ex` = target-band sentence, `syn` = alternatives, `coll` = collocations, `note` = "Band upgrade for <common word>. <nuance>", `band` (Advanced 8.0, Intermediate 7.0, Core blank), `source:'band-upgrades'`, `createdAt`; `topic` only when the topic is also a Vocabulary Bank topic (Daily Life is left blank). Status, box, due and reviews are not set, so it starts as New in My Words. The Band Upgrades schedule and My Words schedule stay independent.
- **Log Pitfall to Notebook:** `window.IELTSNotebook.addError(entry)` (app.js -> `notebook-core.js`, key `ielts_error_notebook_v1`). Entry: `skill:'vocabulary'`, `title` "common -> upgrade", `myMistake` = the common (basic) sentence and weak word, `correction` = the natural target sentence and the upgrade, `note` = "Pitfall: ..." text, `sourceModule:'vocabulary-band-upgrades'`, `attemptId:'band-upgrades'`, `questionId` = the upgrade id, so the notebook's own de-duplication gives one entry per word (**Logged to Notebook** / **Already in Notebook**). A missing API, a thrown error or a refused entry shows a message ("The Notebook is not available on this page.", the API's message, or "Could not log to the Notebook.") and leaves the button usable. All 200 entries pass `cleanEntry` (title <=120, myMistake <=500, correction <=500, note <=1000; longer text is cut with an ellipsis).
- **Feedback** is kept in memory for the page visit only (it is not saved); reopening the tab re-asks the APIs, which answer "Already in ..." for words saved before.
- **Study Planner: no bridge built (deliberate).** Re-checked: the planner exposes no public task API (`window` carries only `IELTSNotebook` and `IELTSLibrary`); tasks live in `kv` `planner:tasks` and are written only by the planner's own store/regeneration, whose task `module` is limited to Listening, Reading, Writing and Speaking, and generated tasks use engine-owned ids that regeneration replaces. A "Review Due Band Upgrades" task would mean writing that record directly (altering planner internals and risking duplicates), so none was added. Step 6 or a later Planner step needs a recommendation kind in `planner/recommend.js` first. `js/planner*` is byte-identical to Step 5A.
- **Progress & Analytics: unchanged and read-only.** No analytics file references the Band Upgrades key or was edited.
- **Files:** `js/vocab-upgrades-bridge.js` (NEW, builders + two injectable save functions; added to `sw.js`), `js/vocab-upgrades.js` (buttons, feedback map, controller), CSS block "Band Upgrades · Step 5B" (`vbu-bridge`, `vbu-bmsg`), `sw.js` (+1 file, cache bump), `tests/vocab-upgrades-bridge.mjs` (NEW, 7 tests, imported by `run.mjs`). The bridge file is the only Band Upgrades file that touches other modules (`vocab.js`, `IELTSNotebook`); the store, core, srs and days files keep their isolation guards. Band Upgrades storage is not written by a bridge.
- **Handoff to Step 6:** offline audit should confirm `js/vocab-upgrades-bridge.js` and `js/vocab.js` are cached (both are in `sw.js`), and decide whether to add a Planner recommendation kind for due Band Upgrades.

## Vocabulary Bank, Band Upgrades Step 6: final polish, offline parity audit and delivery (web cache ielts-v105, Android ielts-v112, database still v1)
Audit and polish only; no behaviour change. Node syntax checks and the Node tests only; no browser run.
- **Dataset audit (`vocab-upgrades-data.js`):** 200 entries, 200 unique ids, 200 unique common to upgrade pairs, zero empty required fields (every entry has all 17 fields; Bengali text contains Bengali script in all 200). Topics: Education 25, Environment 25, Technology 25, Society 25, Health 20, Economy 20, Daily Life 20, Culture 15, Government 15, Science 10 (= 200, ten topics). Skills in the data are Writing and Both only. No `http(s)` URL, `fetch`, `XMLHttpRequest` or CDN reference in any `vocab-upgrades*.js`; the whole feature is offline.
- **Cache audit (`sw.js`):** all nine Band Upgrades files (data, store, srs, core, days, drills-core, bridge, ui) plus `vocab.js` are precached; every `./` import in them is in `FILES`; every `FILES` path exists, no duplicates. New in Step 6: `fonts/fonts.css`, the eight `hind-siliguri` CSS files and the eight Hind Siliguri `.woff2` files are precached, so Bengali renders correctly on the first offline start (before, fonts were only cached after first use).
- **Isolation audit:** compared with the Step 4B ZIP, no JS file outside `vocab-upgrades*.js` changed in Steps 5A to 6 (`db.js`, `vocab.js`, `app.js`, analytics, planner, notebook-core, personal-library all byte-identical); IndexedDB is still `ielts-companion` v1 with the same stores; Band Upgrades files make no IndexedDB call (the My Words bridge goes through `vocab.js addWords` and only on a button press). Progress & Analytics has no reference to the Band Upgrades key.
- **Polish:** Skill filter lists only skills present in the data (the empty "Speaking" option is gone; the filter code is unchanged); Bengali glosses, drill hints and typed answers use line-height 1.7 (conjunct marks no longer clip) and wrap long lines; on narrow screens the Practice Weak button, the bridge buttons and **Review now** go full width. Tokens only; dark mode follows.
- **Residual risks (manual, on device):** nothing was run in a browser or on a device. Check: (1) airplane-mode start after one online load, then Band Upgrades, a 5-Word Session, a drill and a favourite star; (2) Bengali text in Hind Siliguri in the row gloss, drawer, card and Spot the Mistake hint; (3) the first start after the update replaces the old cache (`ielts-v104` web / `ielts-v111` Android -> v105 / v112); (4) one Add to My Words and one Log Pitfall press, then check My Words and the Notebook; (5) the Review Later / Weak queue after a miss, and the streak after two days; (6) text-to-speech voices on the device. Known limits: Band Upgrades data is in `localStorage` and not in Settings & Backup; no Study Planner task hook exists (Step 5B); the My Words and Band Upgrades schedules are separate.

## Vocabulary Bank, Band Upgrades Step 6 (final): compact editorial polish and parity audit (web cache ielts-v107, Android ielts-v114, database still v1)
UI only; no change to storage (`ielts_vocabulary_upgrades_v1`), the dataset, the SRS, the session, the six drills or the bridges. Syntax and Node tests only; no browser tests were run for this step.
- **Slim hero (`dashHtml`):** one dark indigo/slate row: **Start 5-Word Session** (or **Continue Session** with `n/5 rated`), **Practice Drills** (`data-vbu="view" data-view="drills"`), a **Weak (N)** pill (`practice-weak`, shown only when N > 0) and a mastery ring with `learned / 200 · due · streak`. The old six-tile overview is gone; the same numbers still come from `core.overview`.
- **Topic strip (`topicsHtml`):** one scrolling row of pills `All (200)`, `Education (25)` ... (`topic-filter`; the All pill clears the topic; tapping the active pill also clears it). Practice <topic> (`topic-practice`) appears at the end of the strip only while a topic is chosen. The Topic select left the toolbar; the strip drives `filters.topic`.
- **One-line toolbar (`filtersHtml`):** search, Skill, Mastery, Difficulty, Favourites, Weak queue, Clear and the result count (wraps on narrow screens). Selects keep their ids and `aria-label`s. The duplicate `id="vbu-browse"` inside the filters was removed.
- **Cards:** `#vbu-list` is a 2-column grid (1 column under 820px), tighter padding; an open row spans both columns. Bengali stays in Hind Siliguri (`--f-bn`, line-height 1.6-1.7); `common -> upgrade`, TTS, star, status, collocations, pitfall and both bridges are unchanged.
- **Files:** `js/vocab-upgrades.js`, `css/styles.css` (block "Step 6: compact editorial polish"), `tests/vocab-upgrades-browse.mjs` (markup asserts), `sw.js`. Web and Android carry identical Band Upgrades JS, data, store and CSS.
- **Audit:** 200 entries, 200 unique ids and pairs, 10 topics (Education 25, Environment 25, Technology 25, Society 25, Health 20, Economy 20, Daily Life 20, Culture 15, Government 15, Science 10). No URL, fetch, XHR, CDN or IndexedDB reference in `vocab-upgrades*.js`; every `vocab*.js` file and the Hind Siliguri fonts are in `sw.js` FILES.

## Vocabulary Bank, Band Upgrades final UI match (web cache ielts-v108, Android ielts-v115, database still v1)

- **Scope:** visual match to the supplied mockup plus the quick card actions it shows. Web and Android carry identical Band Upgrades JS and CSS. `vocab-upgrades-data.js` (200/200), `vocab-upgrades-srs.js`, `-core.js`, `-bridge.js`, `-drills-core.js`, `vocab.js`, the `ielts_vocabulary_upgrades_v1` key and its shape, the cross-module bridges and the read-only Progress & Analytics are unchanged.
- **Banner (`dashHtml`):** one dark indigo/slate card. Left: `+ Band Upgrade Accelerator` tag, title, one-line subtitle, then **Start 5-Word Session** (or **Continue Session**), **Practice Drills** and a **Weak Words (N)** pill that exists only when N > 0. Right: a compact panel with the mastery ring and `learned / 200`, `due for review`, `N-day streak`, `Target: Band 7.5+` (a fixed label: the app stores no target band). The count shown is `overview().learned` (any word past New), as before.
- **No duplicate mode bar:** the `Overview & Browse / 5-Word Session / Practice Drills` bar (`modesHtml`, `#vbu-modes`) was removed. Start/Continue and Practice Drills live in the banner; the session view keeps its own "Back to Browse" and the drills view gained one (`data-vbu="view" data-view="browse"`).
- **Topic tiles (`topicsHtml`):** one horizontally scrolling row of compact tiles (icon, short name, count): All Upgrades (200), Education (25), Environment (25), Technology (25), Health (20), Society (25), Economy (20), Culture (15), Government (15), Science (10), General Opinions (20; the `Daily Life` topic). Tiles keep `data-vbu="topic-filter"`; the active tile is outlined; Practice <topic> still appears at the end of the row. Topic colours come from `[data-topic]` in CSS.
- **Filter bar (`filtersHtml`):** one wrapping row (`min-width:0` on every control): search, Skill, Mastery, Difficulty, Favourites toggle, Weak queue toggle, Clear (shown only while a filter is active) and `Showing N of 200 upgrades`. Mastery and Weak queue are not in the mockup; they stay because they are existing features.
- **Cards (`rowHtml`):** 2-column compact grid (1 column under 820px), topic-coloured left edge. Top line: topic + skill badges (plus a status pill once studied), speaker and star at the top right. Then `common -> upgrade`, then the Bengali gloss (Hind Siliguri, line-height 1.6) with **Review Later** / **I Got It** at the bottom right. The whole card still opens the drawer (collocations, pitfall, Related expressions, Add to My Words, Log Pitfall to Notebook, SRS facts, Review now, Mark as).
- **Quick actions (`store.rateQuick`, new, additive):** runs the same `applyRecall` rule as a session rating ('got' = success, 'review' = miss) and records today's studied day. It needs no session and never reads or changes one. One quick rating per word per local day: afterwards both buttons rest and the one used stays highlighted. The write keeps saved session, activity and drills as they were. No new storage field.
- **Files:** `js/vocab-upgrades.js`, `js/vocab-upgrades-store.js` (rateQuick only), `css/styles.css` (block "Band Upgrades · Final UI match" replaces the Step 6 block), `tests/vocab-upgrades-browse.mjs` (markup asserts updated, not run), `sw.js`.
- **Checks run:** `node --check` on every JS file in both trees only. No browser, Playwright or unit-test run, so the layout is unverified on screen and `rateQuick` has no test yet. Check on device: banner wrap on a phone, tiles scroll, filter row wrap, quick buttons not overlapping a long Bengali gloss, and that rating a word updates Progress & Analytics.

## Vocabulary Bank, Band Upgrades card layout and sorting (web cache ielts-v109, Android ielts-v116, database still v1)

- **Cards (`rowHtml`):** matched to the supplied photo. Top row: topic and skill badges at the left, chevron, star and speaker at the right. Then `common -> upgrade`. Bottom row: Bengali gloss at the left, status pill (`\u2022 New`, Learning, Review Later, Mastered) at the right. The whole card still opens the drawer. The bottom-right Review Later / I Got It buttons from the previous step moved into the drawer's SRS line (same `store.rateQuick`, one per word per day).
- **Sorting (`SORTS`, `sortItems`, `shuffleIds`):** a Sort select in the filter bar. **Random** (default): one shuffled order per page visit, so cards do not jump when you star, expand or filter; a Shuffle button (shown only in Random) mixes again. **A-Z / Z-A** sort by the common word shown first on the card. **In order** is the dataset order. **Highly prioritised**: weak words (Review Later or often missed), then due for review, then favourites, then New, Learning, Mastered; ties keep the dataset order. Sort is in memory only: nothing is saved, no storage change.
- **Files:** `js/vocab-upgrades.js`, `css/styles.css`, `sw.js`. Only `node --check` was run; the layout and sort are unverified on screen.

## Vocabulary Bank, Band Upgrades colour polish and Minimise (web cache ielts-v110, Android ielts-v117, database still v1)

- **Upgraded phrase colour:** in the card grid `.vbu-u` is now a muted slate-indigo (`--acc` mixed with `--ink`, weight 700) and the arrow is softer; both themes use the same tokens, so no hard-coded colours.
- **Minimise (`data-vbu="collapse"`):** a centred button in the open card's last row (between the difficulty tag and Mark as). It closes the card, scrolls back to that card's place in the list (centred, so the next word is visible) and plays a short glow/bump (`vbu-flash`, about 2 s; under `prefers-reduced-motion` it is a static ring instead). The chevron at the top still just toggles the card. View state only; nothing is saved.
- **Files:** `js/vocab-upgrades.js`, `css/styles.css`, `sw.js`. Only `node --check` was run.

## Service worker: pronunciation sounds no longer fetched at install (web cache ielts-v118, database unchanged)

- **Symptom:** download-helper browser extensions (for example one showing "Download audio from this page") listed or saved the `audio/sounds/*.mp3` files whenever the app was opened or refreshed, on any tab, not only in Pronunciation Academy.
- **Cause:** `sw.js` precached every file in `FILES` at install, which fetched all 44 sound files in one burst (the six files that appeared in Downloads are the first six in that list). The page itself never downloads audio: `pron-audio.js` only fetches a sound when you play it, and the only download links in the app are the JSON backup and export buttons.
- **Fix:** the install step skips `audio/`. A sound is cached the first time it is played (the normal fetch handler stores it), so replays work offline afterwards. Trade-off on web: a sound you have never played online is not available offline until played once. The Android app is unaffected (sounds are bundled in the APK; the service worker is not registered there).
- **Files:** `sw.js` only. `node --check` run.

## Vocabulary Bank: Words toolbar moved below the filter bar (web cache ielts-v119)

- **Problem:** `+ Add word`, `Add starter words` and `Data` sat in the page header beside the title on the Words tab only, so the header height changed and the tab strip shifted when switching tabs.
- **Fix:** `#vact` now sits between the filter bar (`.vbar`) and the list (`#vbody`). It is still hidden on every tab except Words (`$('#vact').hidden=tab!=='words'` unchanged), so the title and tab strip are identical on all tabs. Buttons, `data-a` actions and the Data menu are unchanged.
- **Files:** `js/vocab.js`, `css/styles.css`, `sw.js`. `node --check` run.

## Quizzes, Stage 1 of 3: three sources (cache ielts-v120, database still v1)
- `js/vocab-quiz.js` (new) holds formats, generators and views; `js/vocab.js` holds state. Sources: Words (IndexedDB `vocab`, numeric `id`), Band Upgrades (dataset `id`; progress in `ielts_vocabulary_upgrades_v1`), Phrases & Idioms (no id, keyed by `phrase`; `kv` record `phrases`).
- Each source has 4 formats, 5/10/15/20 questions, and separate search/topic filters. Word set applies to Words only.
- Weak items: Words = difficult or unfamiliar; Upgrades = existing `isWeak`; Phrases = Learning (`unfamiliar`).
- Writes: only a missed Words question (existing `schedule(v,'difficult')`). Upgrades and Phrases quizzes are read-only. No history is saved yet.

## Quizzes, Stage 2 of 3: grading, progress and history (cache ielts-v121, database still v1)
- `js/vocab-quiz-store.js` (new): grading, progress bridges, history, Notebook logging. Replaces the Stage 1 "writes" rule.
- Grading: MCQ exact; typed answers normalised (case, spacing, apostrophes, hyphens, outer punctuation), no synonyms.
- Mastery: 3 successful days; a miss resets. Retry rounds record misses only. Upgrades use `rateQuick` (first rating of the day wins, including a later miss).
- Words: `vocab` fields only (status, box, due, reviews, lastReview). Phrases: status in `kv` `phrases`, bookmarks kept. Words/Phrases streaks: `ielts_quiz_progress_v1`.
- History: `ielts_quiz_history_v1`, newest 50, saved after each answer. Damaged data is copied to `<key>_bad`; newer versions are not written.
- New localStorage keys are not in Settings & Backup.

## Quizzes, Stage 3 of 3: progress, history, dataset mapping (cache ielts-v122, database still v1)
### Progress tab (3A)
- Filters `All | Words | Band Upgrades | Phrases & Idioms`. Counts are computed on demand and stored nowhere. Words keeps its legacy cards, drill-down, mastery bar and reset.
- Saved = bank rows (Words) or bookmarks (Upgrades, Phrases). Phrases have no due date or review count; their Difficult = Learning (`unfamiliar`).
- Quiz accuracy = correct / answered over stored sessions, retries included; separate from mastery. `/#analytics` stays read-only and reads none of this.
### Storage contracts
- `ielts_quiz_history_v1` = `{version:1,sessions:[{sid,at,src,label,retry,total,answered,correct,mastered,wrong:[{id,text,given,ans}]}]}`, newest 50. Invalid rows are skipped on read, never rewritten by reading. Damaged data goes to `_bad` before the next write; newer versions are not written.
- `ielts_quiz_progress_v1` = `{version:1,words:{[id]:{tag,streak,day}},phrases:{[phrase]:{tag,streak,day}}}`.
- `ielts_vocabulary_upgrades_v1`: keyed by dataset `id`. `kv` `phrases`: `{items:{[phrase]:{status,bookmarked}}}`. IndexedDB `vocab`: numeric `id`.
- Past-session retry stores nothing extra: each miss is matched again by id, question text and answer; unmatched ones are skipped.
### Dataset editing contract
- Upgrades `id` is permanent: never renumber or reuse. The phrase text is the phrase key: renaming it starts fresh progress. Duplicates of either share or shadow progress.
- Totals, topics/categories and MCQ distractors come from the current data. Lookups are by key, never by saved array position.
- A mode skips entries missing the fields it needs. MCQs need at least two distinct options (drills: three).
- Orphaned progress keys are kept in storage and left out of dataset totals. They still count toward history, streak days and the store's size limits. A saved session naming a removed id is not offered.
- Word seed data reaches a user's bank only through "Add starter words", which adds new words and never overwrites saved ones.

## Phrases & Idioms, Stage 1 of 3: audit and enrichment of the first 48 entries (cache unchanged; database still v1)
- **Live schema (`js/phrases-data.js`):** 48 entries in three categories (Speaking Idioms 16, Discourse Markers & Hedging 16, Academic Collocations 16). Rows are tuples `[phrase, kind, register, meaning, bengali, usage, example, exampleBn, band]` mapped to objects, plus `category` and `status:'new'`. There is no numeric `id`: **the phrase text is the id** (`kv` `phrases` `{items:{[phrase]:{status,bookmarked}}}`, `ielts_quiz_progress_v1.phrases`, quiz history `wrong[].id`, Notebook `questionId` `phrases:<format>:<phrase>`). Renaming a phrase starts fresh progress; new entries need a unique phrase (case and spacing ignored).
- **Auto-mapping:** Quizzes take items straight from the default export (`itemId` = phrase, topic = `category`, distractors share `kind`); formats Phrase → meaning, Meaning → phrase, Bengali → phrase and Fill in the blank (`example` with the exact phrase text; 40 of 48 are usable, the other 8 use an inflected form). Progress reads the same list through `status`, bookmarks and `category`; the planner reads `register`. No consumer lists object keys, so added fields are safe. Past-session retry matches by id, question text and answer, so `phrase`, `meaning`, `bengali` and `example` are frozen.
- **Added fields (all entries):** `ieltsExample` (second IELTS-style sentence, 25 words at most), `exampleFor` (`Speaking`, `Writing` or `Both`), `registerNote` (one or two short sentences, 32 words at most) and `caution` (array of tags from the exported `CAUTIONS` map: `informal-idiom`, `avoid-in-writing`, `formal-alternative`, `overused`, `use-once`, `hedging-frame`, `discourse-marker`, `strong-claim`, `too-formal-for-speaking`, `fixed-collocation`, `direction-of-cause`, `negative-meaning`, `adapt-pronoun`). Informal idioms and hedging frames never share a tag. The enrichment lives in one block after the rows (keyed by phrase text), so the original rows are byte-identical; entries without a record get `''`/`[]`.
- **Not done yet:** the Phrases tab, quizzes and Notebook do not show the new fields; no new entries; `sw.js` not touched (the cache version must be raised at release for installed copies to pick up the file). `tests/phrases-data.mjs` (5 Node tests) checks the frozen fields by hash, the schema, the enrichment shape and the tag rules.

## Phrases & Idioms, Stage 2A
`js/phrases-data.js` now holds 88 entries. Entries 49-88 are Speaking idioms (category `Speaking Idioms`) exported after all earlier entries; keep new entries appended at the end. Totals come from the list length. `sw.js` not bumped yet.

## Phrases & Idioms, Stage 2B
138 entries. Entries 89-138 are collocations (26 `Neutral`, 24 `Academic Writing`), category `Academic Collocations`, appended after Stage 2A. Totals come from the list length. `sw.js` not bumped yet.

## Phrases & Idioms, Stage 3: parity and release
- No new fields since Stage 1. Web and Android ship an identical `js/phrases-data.js` (138 entries; the phrase text is the id).
- Quiz gating is by available data: a format uses only entries where both question and answer are non-empty. Fill in the blank needs the exact phrase inside `example` (125 of 138).
- Saved status, bookmarks and past-quiz ids for phrases not in the list are ignored, not deleted.
- `sw.js` cache is now `ielts-v129` in this build.

## Phrases & Idioms, Stage 4: delta import
188 entries. Entries 139-188 are Speaking idioms appended after Stage 2B; no schema or storage changes. `sw.js` cache is now `ielts-v130` in this build.

## Vocabulary Bank: Compound Words (cache ielts-v133, no database change)
- Files: `js/compounds-data.js` (base rows by form), `js/compounds-extra.js` (relevance, IPA, collocations, variants), `js/compounds-core.js` (pure builder and counter), `js/compounds.js` (view).
- View (cache ielts-v140): two-card word-count rule banner (1 word / each word counted); one toolbar (search, form, skill, part of speech incl. adverb, Traps toggle, count). Layout follows container width: single row from 760px, wraps between, at 560px and below the cards stack and the toolbar is a two-column grid. Rows reuse the Words `.wc` disclosure card with `{n}w · Form` and optional `Trap` pills plus US/UK audio. IPA, part of speech, skill, difficulty, trap note, variants, example and collocations are in the body.
- Schema: `id` (stable, `cw-` + slug), `term`, `compoundForm` (closed|hyphenated|open|multiword), `partOfSpeech` (noun|adjective|verb|adverb), `wordCount`, `ipa`, `bn`, `ieltsRelevance` (listening|reading|both), `variants` ([{term,wordCount,use,kind,interchangeable:false}]), `trapNote`, `wordLimitTrap`, `example`, `collocations`, `difficulty`, `tags`. `difficulty` and `tags` are rule-derived.
- `countIeltsWords(text)`: split on spaces and en/em dashes; hyphenated forms are 1 word; tokens without a letter or digit are ignored. `wordCount` is computed by it, never typed.
- Variant `kind`: `spelling` (leading `=` in `compounds-extra.js`; orthographic form that IELTS keys may accept within the word limit) or `contrast` (different grammar or meaning; strict warning). Tags: `spelling-variant`, `contrast`. `interchangeable` stays false for both, so quizzes must read `kind`.
- A spelling variant can still change the word count (`dataset` 1, `data set` 2), so such entries may also be Word-Limit Traps (`wordLimitTrap`, set by a leading `!` on the trap note).
- Dedup ignores case, hyphens and spaces, so contrasting forms (check-in / check in) live in `variants`.
- Storage: localStorage `ielts_compound_words_v1` = `{filter,rel,pos,traps}` (old `{filter}` still loads; old `filter:'traps'` becomes `traps:true`). Listening and Reading filters include `both`. No SRS, Progress, quiz or backup writes.
- Future Spelling Bee / Word-Count Trap quizzes: import `COMPOUNDS` from the core module.

Counts (150 entries):

| Form | Entries | Word-Limit Traps |
|---|---|---|
| closed | 56 | 21 |
| hyphenated | 40 | 39 |
| open | 39 | 15 |
| multiword | 15 | 15 |
| Total | 150 | 90 |

`open` is a form, not a length: `air conditioning unit` and `renewable energy source` are open with `wordCount` 3.

## Spelling Bee (ielts-v134)
- Entry: Vocabulary Bank > Quizzes > Spelling Bee pill (`js/vocab.js` flag `bee`; UI `js/spelling-bee.js`; pure logic `js/spelling-bee-core.js`).
- Reads Words (IndexedDB `vocab`), Band Upgrades, Phrases (single words only) and Compound Words. Never writes to them. IDs are `source:id`; a session works on a cloned snapshot.
- State: localStorage `ielts_spelling_bee_v1` = {version, items, prefs}. Like other localStorage keys it is not in backup/restore/erase.
- UK/US acceptance uses curated word families in the core file; extend the lists there. Compound `kind:'spelling'` variants are accepted; `contrast` ones are not.
- Not part of quiz history or Progress.

## Spelling Bee: Notebook and Quiz History (ielts-v135)
- A wrong answer calls `window.IELTSNotebook.addError` with sourceModule and attemptId `spelling-bee` and questionId `source:id`. The notebook's existing dedupe keeps one entry per item and never edits an existing one.
- A finished session adds one row to `ielts_quiz_history_v1.spelling` (cap 50), apart from `sessions`, so Progress totals and the other quizzes' history cap are unaffected. Exited sessions are not recorded.
- Rows show under "Quiz history" on the quiz setup screens, not on the Progress tab. Fields: sid, at, seconds, pool, difficulty, attempted, exact, variants, incorrect, accuracy, hints, longest.

## Spelling Bee setup layout (cache ielts-v137)
- `js/vocab.js` renders one `.vpanel.vq-setup` card (Quizzes heading, source tabs, `.sbee` host). `js/spelling-bee.js` renders its views inside the host; setup uses a two-column `.sb-grid` (one column at 420px and below), the open-compounds checkbox, the ready count, Start and Quiz history. Weak practice is the `Weak Spelling Items` pool. No grading or storage change.
- Click delegation (cache ielts-v138): the `root.onclick` handler in `js/vocab.js` ignores detached buttons. A child view that re-renders on click detaches its button before the event reaches the root, where `.closest('.sbee')` no longer matches and `data-b` would be read as a Progress bucket.
- Single open row (cache ielts-v139): in Words, Phrases & Idioms and Compound Words, expanding a `.wc` row collapses the previously open one.

## IELTS Masterclass, Batch 1 (cache ielts-v141, no database change)
- Files: `js/masterclass-data.js` (54-class registry: 12 L, 12 R, 16 W, 14 S; lessons), `js/masterclass.js` (hub, track list, lesson engine, inline SVG).
- Routes: `#masterclass`, `#masterclass-<track>`, `#masterclass-<track>-<no>`.
- Full lesson: listening-9. Preview only: writing-2. Other classes show Coming soon.
- Storage: localStorage `ielts_masterclass_v1` = `{v,done,notes,practice,last}`; unreadable text is copied to `_bad`.
- Revision: writes to the Error Notebook with `sourceModule:'masterclass'`.

## Listening Masterclass (cache ielts-v142, no database change)
- `js/masterclass-listening.js`: classes 01-08 and 10-12; class 09 stays in `masterclass-data.js`. Short answers are part of class 08.
- Practice is script-based (no audio). `#vocabulary-compounds` opens the Vocabulary Bank on Compound Words.

## Masterclass track views (cache ielts-v143, no database change)
- `js/masterclass-track.js` renders `#masterclass-<track>`: hero, overview, searchable lesson list and a right rail that collapses below 900px container width.
- Levels are assigned by position (thirds); Speaking filters by Part from the class title. In Progress = last opened, has notes or practice answers, and not completed.
- Revision count reads Error Notebook entries with `sourceModule:'masterclass'`; schemas unchanged.

## Masterclass right rail and bookmarks (cache ielts-v144)
- `ielts_masterclass_v1` gains an additive `saved` map `{classId: isoDate}`; older data loads unchanged.
- `#masterclass-revision` lists bookmarked lessons. The rail counts bookmarks, not Error Notebook entries.
- Third card: milestone (Listening, Reading), band targets (Writing), assessment criteria (Speaking).

## Masterclass syllabus status (cache ielts-v145, no route or component change)
- `ielts_masterclass_v1` gains an additive `opened` map so In Progress survives opening another lesson.
- Status order: Completed, In Progress, Start Class (Preview for preview-only); unbuilt lessons show Coming soon with no link.

## Masterclass module shell, Part 3A (cache ielts-v146, no route or storage change)
- Track rows are numbered with inline state icons; per-row art is removed (the hero banner stays). Tags are one line: level, minutes (Speaking adds Part).
- `masterclass-data.js`: every class has `mins` (estimates); `reading-1..12` also have `focus` (3 points). Registry stays 54 classes: L12, R12, W16, S14.
- Reading has syllabus metadata only, no lessons: rows show a Class outline disclosure instead of Coming soon. Writing and Speaking unbuilt rows still show Coming soon.

## Reading Masterclass, Part 3B (cache ielts-v147, no route or storage change)
- `js/masterclass-reading.js`: lessons `reading-1..12` (original passages, 3 checks each, inline SVG evidence maps, T/F/NG and Y/N/NG trees, flow chart). Uses the existing lesson engine; progress stays in `ielts_masterclass_v1`.
- Reading lessons link to `#reading` and `#masterclass-revision`. This replaces the 3A note that Reading has metadata only; `focus` outlines are no longer shown for classes with lessons.

## Writing Masterclass Task 1, Part 3C (cache ielts-v148, no route or storage change)
- `js/masterclass-writing.js`: lessons `writing-1..8` with inline SVG/HTML charts, map and process, band 6.5 to 8.0 rewrites, model reports (150+ words, classes 2-8) and 3 checks each. Drafts go in the lesson notes (3000 characters).
- Titles of classes 3, 4, 5 and 8 changed; ids did not. Class 8 was General Training Letters, which is no longer in the registry. `writing-2` is now a full lesson (replaces the preview).

## Writing Masterclass Task 2 (cache ielts-v149, no route or storage change)
- `js/masterclass-writing-t2.js`: lessons `writing-9..16` with SVG blueprints, band diffs, annotated essays (classes 10-14 and 16), 3 checks, a timed prompt and an Error Notebook link. Essays are illustrative, not examiner-scored.
- Titles of classes 10-16 changed; ids and `ielts_masterclass_v1` did not.

## Speaking Masterclass and Revision Centre (cache ielts-v150, no new route or store)
- `js/masterclass-speaking.js`: lessons `speaking-1..14` (SVG answer maps, intonation figure in class 12, band diff, worked example, 2 checks). Samples are illustrative. Lessons link to `#pronunciation`, `#speaking`, `#notebook`.
- `js/masterclass-revision.js`: `#masterclass-revision` with skill filter: bookmarks, notes, difficult concepts (unmastered Notebook entries with `sourceModule:'masterclass'`), check history. Replaces the bookmark-only list.
- `ielts_masterclass_v1` gains an additive `history` map `{classId:[{at,score,total}]}` (last 10 full attempts). Earlier answers have no dates and show as current only.
- Masterclass lessons now cover L, R, W (1-16) and S (1-14); this supersedes the unbuilt notes above for the Masterclass.

## Masterclass lesson header and contents, Pass 1A-1 (mirrored on Android in cache ielts-v151; no route or storage change)
- `js/masterclass-contents.js`: Learn / Practice / Revision switcher and Lesson Contents (sidebar above 860px, `<dialog>` drawer at 860px and below) for full lessons.
- Modes only show or hide blocks. Learn: lesson + notes. Practice: Practice Zone + notes. Revision: introduction, core notes, Band Booster, Common Trap, notes. This replaces the side-by-side two-zone layout.
- Mode, read progress and the folded sidebar are not saved; each lesson visit starts in Learn.

## Masterclass callouts and worked blocks, Pass 1A-2 (cache ielts-v151; no route, storage or schema change)
- `js/masterclass-blocks.js`: `callout()`, `calloutSection()`, `noteCards()`, `workedExample()`. Lesson data is unchanged.
- Callouts: Band Booster (`booster`), Common Trap (`trap`), Remember (`takeaway`, previously shown only as "Key Takeaway" on previews), Examiner Insight (`insight`) and Pro Tip (`tip`). No lesson has `insight` or `tip` text yet, so those two do not render.
- Worked examples are numbered steps with the answer behind a disclosure. Existing 4-item arrays and `['Worked task', …]` rows are adapted; `{steps, reveal, summary}` objects are also accepted.
- Revision mode now also shows Remember (and Examiner Insight / Pro Tip when present).
- Web and Android carry identical Masterclass JS and lesson CSS, including Pass 1A-1 (`js/masterclass-contents.js`).

## Masterclass Practice Zone and Revision summaries, Pass 1B (web cache ielts-v146, Android ielts-v152)
- `js/masterclass-drills.js`: `drills(L)`, `isRight()`, `drillZone()`, `takeaways()`, `summary()`. Drills are generated from lesson notes (right/wrong, name the idea, typed recall); lessons with fewer than 3 notes get none.
- `lessonNav(box,start,onMode)`: the Learn / Practice / Revision mode is now restored per lesson (replaces the 1A-1 note that mode is not saved).
- `ielts_masterclass_v1` gains additive `drills` `{classId:{key:answer}}`, `retried` `{classId:1}` and `view` `{classId:mode}`. `practice`, `notes`, `saved`, `done` and `history` keep their shapes. A check history entry is not added after a single-question retry until practice is reset.

## Masterclass Pass 2, Listening Class 09 flagship (web cache ielts-v147, Android ielts-v153; no route, storage, schema or engine API change)
- `listening-9` in `js/masterclass-data.js`: retitled "Recognising Distractors and Paraphrasing"; 6 core notes, 4 worked examples, Examiner Insight, Pro Tip, Remember, 8 lesson checks and two inline SVG diagrams.
- The first 4 notes and first 4 checks keep their positions, because saved answers are stored by position. Append only.
- Check history entries saved before this pass have a total of 4; new ones have 8.

## Masterclass Practice Zone label fix (web cache ielts-v148, Android ielts-v154; no storage or API change)
- The global `button` rule sets `color:var(--acc-ink)`. Any button rule that sets a panel background must also set `color`, or the label is invisible in light and dark themes.

## Masterclass hero and right rail, Part 1 (web cache ielts-v149; Android NOT yet mirrored)
- `hero()` in `js/masterclass.js`; the ring counts completed classes in the current track.
- `lessonNav().frame(body,rail)`: the rail (My notes, Bookmark, Revision, Complete) sits under Lesson Contents in `.mc-side`, and stacks below the lesson at 860px and below. "My notes" is no longer a Contents entry.
- No route, storage, schema or lesson data change.

## Masterclass cards and callouts, Part 2 (web cache ielts-v150; Android NOT yet mirrored)
- Worked examples have a header tab and a full-width explanation disclosure. Callouts are solid colour with white text. No storage, schema or lesson data change.


## Masterclass SVG library, Part 3 (web cache ielts-v151, Android ielts-v155)
- `js/masterclass-svg.js`: `timeline()`, `flow()`, `mapping()`, `badge()`, `scoreBars()`. Returns inline markup; not yet used by any lesson.
- Parts 1 and 2 are now mirrored on Android (replaces the "NOT yet mirrored" notes).

## Masterclass SVG library, Part 3 (web cache ielts-v151, Android ielts-v155)
- `js/masterclass-svg.js`: `timeline()`, `flow()`, `mapping()`, `badge()`, `scoreBars()`. Returns inline markup; not yet used by any lesson.
- Parts 1 and 2 are now mirrored on Android (replaces the "NOT yet mirrored" notes).

## Masterclass Listening visuals, Part 4 (web cache ielts-v152, Android ielts-v156)
- Classes 01-08 and 10-12 gain a figure built with `masterclass-svg.js`, a second worked example and a Remember callout, added by the `UP` table at the end of `js/masterclass-listening.js`. This replaces the "library not yet used" note.
- Notes and lesson checks are unchanged, so saved answers stay valid.

## Masterclass Reading and Speaking visuals, Part 5 (web cache ielts-v153, Android ielts-v157)
- `masterclass-svg.js` adds `tree()` and `cueMap()`.
- All Reading classes gain a figure and a Remember callout; all Speaking classes gain a figure and a Pro Tip. Added by a loop at the end of each lesson file. Notes and checks are unchanged.

## Masterclass Writing visuals and Revision Centre, Part 6 (web cache ielts-v154, Android ielts-v158)
- `masterclass-svg.js` adds `criteriaCard(task,focus,note)`. All 16 Writing classes gain a structure map and criteria cards.
- Revision Centre uses the banner, pill filters and card rows. No storage or schema change.

## Masterclass hero width fix and track accents (cache ielts-v159; no storage or schema change)
- The lesson and Revision Centre hero is `.mc-lhero`. `.mc-banner` belongs to the track view (`masterclass-track.js`) and must not be reused.
- Lesson pages carry `.mc-k-<track>`, which sets `--t` for note cards, worked examples and callout borders.

## Masterclass Visual Lock A (web cache ielts-v156, Android ielts-v160; no route, storage or schema change)
- `js/masterclass-benchmark.js`: `BENCH[classId]={subtitle,body,example}` replaces Introduction, Core notes and figure, and the first worked example. Only `listening-1` uses it.
- `workedExample` accepts `title`. Marking a lesson complete now opens the next class in the track (the track page after the last).

## Masterclass Visual Lock B (web cache ielts-v157, Android ielts-v161; no storage or schema change)
- `lessonBody(L)` in `js/masterclass-benchmark.js` renders Section 1, the figure (or a `flow()` map of note headings) and Section 2 mechanic cards for every class without a `BENCH` entry.

## Masterclass final colour and polish pass (web cache ielts-v158, Android ielts-v162; no route, storage or schema change)
- Diagram nodes in `masterclass-svg/speaking/writing-t2/reading.js` are solid fills with white labels; Listening practice boxes and timeline rows are tinted. Vertical flows use thin arrows that stop between nodes.
- Track accents: Listening indigo, Reading emerald, Writing rust, Speaking indigo with a teal hero.
- `css/styles.css` (last block): tinted figure and Core Mechanics surfaces, Worked Example ribbon, gradient Booster/Trap callouts, wrapping Practice option buttons.

## Masterclass exact token override pass (web cache ielts-v159, Android ielts-v163; CSS only)
- Last block of `css/styles.css`: Part 1-4 gradients and arrows, compact transfer pill, Step N pills, ribbon, callouts, right-rail sizing.

## Masterclass Part 2: Android mirror and track tokens (web cache ielts-v161, Android ielts-v164; no data, route or schema change)
- Android now has Part 1: uncapped Masterclass width and the `.mc-split` layout.
- Tracks set `--t`/`--t2`: Listening indigo/violet, Reading emerald/teal, Writing rust/amber, Speaking indigo/teal.
- Diagram generators tag shapes `mc-node` (`alt`), `mc-link` and `mc-tint`; CSS colours them by track. Chart data and red/amber decision colours are unchanged.

## Masterclass Part 3: Listening and Reading alignment (web cache ielts-v162, Android ielts-v165; no data, route or schema change)
- Audit of all 24 classes: each has a diagram, a worked example, a Booster and a Trap; none has per-lesson container overrides.
- Listening Class 09 diagrams (`masterclass-data.js`) now use filled, track-tagged nodes and links.

## Masterclass Part 4: Writing and Speaking alignment (web cache ielts-v163, Android ielts-v166; no data, route or schema change)
- Audit of 16 Writing and 14 Speaking classes: all have a figure, worked example, Booster and Trap, and use the shared `.mc-split` pairing.
- Writing process and map boxes (`masterclass-writing.js`) are tinted; process connectors are thin arrows that stop between boxes. Chart data lines are unchanged.

## Masterclass Part 5: Revision Centre, Practice Zone and parity audit (web cache ielts-v164, Android ielts-v167; no data, route or schema change)
- Revision Centre rows and Practice Zone questions and feedback use the track tokens.
- Static audit: 54 classes have complete lesson checks; no external or raster references in the web files; Masterclass JS and CSS match across builds. Not browser tested.

## Masterclass Back navigation fix (web cache ielts-v165, Android ielts-v168; no data, route or schema change)
- `nav.js`: Back goes lesson -> track (or Revision Centre) -> Masterclass home -> Dashboard. Next lesson replaces the current one. Masterclass history state is `{d,t}`; a reload stays on the lesson.
- `masterclass.js` uses `go()` for Complete and Continue instead of setting `location.hash`.

## Masterclass shared disclosure engine, Expansion Part 1 (web cache ielts-v169; mirrored to Android in Part 5; no data, route or schema change)
- `js/masterclass-disclosure.js`: `diagram(items,label,{tone,tint})`, `tray(title,body)`, `disclosure(box)`. Triggers are `<button type="button" data-disc aria-expanded aria-controls>`; the panel is the next sibling. Escape closes.
- Timelines and linear flows (`timeline()`, `flow()`, lesson map, Reading flow chart, Writing process and essay blueprint, Speaking answer map) are now HTML lists, not SVG, with one open inspector per diagram. Steps without written detail show their position and neighbouring steps.
- Mechanic cards and the Listening class 1 four-part timeline use an `Expand Details` tray. The four-part timeline keeps one tray open; mechanic cards open independently.
- Open panels survive Practice Zone redraws. They are not saved.
- Branching figures (decision trees, mapping, cue map, evidence map, Listening class 9 figures) are still static SVG.

## Masterclass Expansion Part 2: branching figures (web cache ielts-v170; mirrored to Android in Part 5; no route change)
- `branch(rows,label,{arrow})` in `masterclass-disclosure.js` renders mapping, decision tree, cue map, evidence map and Listening class 9 figures as HTML buttons with one inspector below each figure. Enter, Space and Escape; no hash change.
- Node inspectors restate the relationships already in each figure. Authored text can replace them through `expansion.nodes[nodeId]` (plain text).
- Revision mode opens mechanic cards (`.mc-mech`) by default; a collapse lasts for the visit. Learn mode is unchanged.
- `canonical(L)` in `masterclass-blocks.js`: `expansion` {mechanics, examples, booster, trap, nodes}, falling back to `details`, then the original lesson fields. Lesson data is not rewritten.
- `ielts_masterclass_v1` gains `exploredNodeIds: {classId:[nodeId]}` (additive). Node id is `figure label|node text`. It never affects `done`.

## Masterclass Expansion Part 3: Listening and Reading content (web cache ielts-v171; no route or storage change)
- `js/masterclass-expansion.js` sets `expansion.mechanics` and `expansion.nodes` for listening-2 to 12 and reading-1 to 12. `nodes` are keyed by node title or full node id.
- Values are a string or {e,t,i,c,k} (example, trap, insight, correction, takeaway). listening-1 keeps its benchmark content.

## Masterclass Expansion Part 4A: Writing content (web cache ielts-v172; mirrored to Android in Part 5; no route, storage or schema change)
- `js/masterclass-expansion-writing.js`: `WRITING_X` sets `expansion.mechanics` (54 cards) and `expansion.nodes` (102 diagram steps) for writing-1 to 16. Merged by `expand()` in `masterclass-expansion.js`.
- Nodes are keyed by step title, mechanic cards by note heading. Renaming either needs the matching key renamed, or that item falls back.
- `fields()` adds two labels: `b` Basic, `u` Improved. Improved examples are clearer or better developed, not harder vocabulary, and carry no band number.

## Masterclass Expansion Part 4B: Speaking content (web cache ielts-v173; mirrored to Android in Part 5; no route, storage or schema change)
- `js/masterclass-expansion-speaking.js`: `SPEAKING_X` sets `expansion.mechanics` and `expansion.nodes` for speaking-1 to 14. Merged by `expand()`.
- Keys are step or node titles and note headings; renaming one needs the matching key renamed.

## Masterclass Expansion Part 5: Android mirror and audit (web and Android cache ielts-v174)
- Android carries the same `js/masterclass*.js` files and disclosure CSS as web, so all 54 classes match. Android-only files (app icon, band stepper, native voices, splash) are unchanged.
- listening-1 keeps its benchmark body; the other 53 classes have `expansion` payloads.
- `exploredNodeIds` is additive: missing or malformed values load as `{}`. It never gates completion or Practice Zone.

## Masterclass track hub polish (web and Android cache ielts-v175; no route, storage or schema change)
- Scope: `#masterclass-<track>` only. Overrides sit in one `.mc-track` block at the end of `css/styles.css`, identical on both builds.
- Hero gradients: Listening violet to indigo, Reading emerald, Writing rust, Speaking indigo to teal.
- Row tag "In Progress" is now "Explored" (opened, not completed). "Completed" still comes only from `done`.
- The disclosure number badge is scoped to `.mc .mc-step .mc-num`; unscoped it squashed the lesson-row number column.
- The right rail reopens when the container grows past 900px.

## Masterclass track hubs Part A: links and row shades (web cache ielts-v176; Android not yet mirrored)
- Scope: `#masterclass-<track>` only; no route, storage or schema change.
- Tokens per track: `--tx` (accent text), `--r1..r4` (row tint, light and dark), `--e1..e4` (row edge). Shades cycle by class position, so filtering keeps each class's shade.
- Breadcrumb is `.mc-crumb`; rail links are `.mc-chip`. The right rail is 300px above 900px container width.

## Masterclass track hubs Part B: class icons (web cache ielts-v177; Android not yet mirrored)
- `js/masterclass-icons.js`: `ICONS` (54 inline SVG bodies), `CLASS_ICON` (classId to name, matched by topic), `classIcon(id)` returns the `.mc-tile` markup with a generic fallback.
- Tiles are 44px (40px at 560px container width and below) and use the row's `--edge` and the track's `--tx`. Number and state icon sit in `.mc-cue` under the tile.
- No route, filter, storage or schema change. Not browser tested.

## Masterclass track hubs Part C: Android mirror and audit (web and Android cache ielts-v178; no route, storage or schema change)
- Android now carries Parts A and B: the same `js/masterclass-track.js`, `js/masterclass-icons.js` and track hub CSS. This supersedes the "not yet mirrored" notes above.
- Static audit only: syntax, parity, icon mapping and colour contrast. Not tested in a browser or WebView.

## Masterclass track hub link polish (web and Android cache ielts-v179; CSS only)
- `.mc-chip` label stays on one line (wraps only at 300px container width and below); the arrow shifts on hover and keyboard focus, off under reduced motion.
- The older `.mc-track .mc-rail a` padding rule now excludes `.mc-chip`.
- If the three links render as plain underlined text, the running `js/masterclass-track.js` is older than v176: check the served folder and service worker.
- JS syntax checks only. Not tested in a browser or WebView.

## Track hub link fallback (web and Android cache ielts-v180; CSS only)
- The three hub links are also matched by `href`, so markup without `.mc-crumb`/`.mc-chip` is styled. Not browser tested.

## Masterclass lesson audio summary, Part B: Android mirror and speech lifecycle (web and Android cache ielts-v182; no route, storage or schema change)
- Android now carries Part A (`js/masterclass-say.js`, lesson hero controls, CSS block, router stop). This supersedes the "Android NOT yet mirrored" note.
- `js/speech.js` is identical on web and Android (web gains the native voice-selection code, inert in a browser).
- `stop()` now ends a pending native `speak()` (the plugin's `stop()` leaves it unsettled), nothing is spoken if stopped while voices load, and `pagehide` also stops speech.
- App backgrounding relies on the WebView's `visibilitychange`. JS syntax checks only; not tested in a browser or on a device.

## Masterclass content depth, batch 1: Listening (web and Android cache ielts-v183; no route, storage or schema change)
- `js/masterclass-depth.js`: extra node and mechanic-card detail for `listening-2..12`, merged by `deepen()` after `expand()`. Keys are node and card titles.
- Opened flow nodes now keep their role line and add the detail under it.
- Not yet covered: `listening-1`, figures without authored entries, and all Reading, Writing and Speaking classes.
- JS syntax checks only. Not tested in a browser or on a device.

## Writing Studio, part 1 (cache ielts-v184, database still v1)
See CHANGES-WRITING-1.md. Writing content: js/qbank/writing/. Writing storage and UI: js/writing/. Stores used: writing, evaluations, notes.

## Writing Studio, part 2 (cache ielts-v185)
See CHANGES-WRITING-2.md. Editor: js/writing/editor.js; pure rules: js/writing/engine.js; review hook: js/writing/review.js.

## Writing Studio, part 3 (cache ielts-v186, database still v1)
See CHANGES-WRITING-3.md. Review: js/writing/review-view.js; self-evaluation rules: js/writing/criteria.js; history records: js/writing/history.js.

## Listening foundation, Phase 1 part 1 (web cache ielts-v211; database still v1)
- Bank: `js/qbank/listening/` (its own manifest schema and strict marking; separate from `qbank/schema.js` and `marking.js`). UI: `js/listening/hub.js`, `player.js`.
- Audio: `assets/audio/listening/<testId>/part-N.mp3`, never precached, held in cache `listening-audio-v1`. No TTS fallback.
- `test-001` is a structural stub (`pending_audio`). No Listening data is saved yet, so backup/restore is unchanged.
- No exam or practice engine yet. "Choose TWO" either-order marking is not supported.

## Listening Phase 1 part 2 (web cache ielts-v212)
- `test-001` Parts 1–2 (Q1–20) written, `partial:true`, `pending_audio`; Parts 3–4 empty. New fields: `groups[]` (instructions, table rows, inline SVG map), `evidence`, transcript `pause` (seconds).
- TTS manifests: `assets/audio/listening/test-001/part-N.manifest.json`, built by `node tools/listening-manifest.mjs`. Rebuild after any script edit.

## Listening Phase 1 part 3 (web cache ielts-v213)
- `test-001` is complete (4 parts, 40 questions), still `pending_audio`.
- `tools/listening-synth.mjs` (local PC only, not precached): Google Cloud TTS or ElevenLabs to MP3 via ffmpeg, plus `--qc`. Rebuild manifests first after script edits.

## Listening Phase 1 part 4: Android mirror and audio pipeline (cache ielts-v214 on both, database still v1)
- Shared byte for byte by Web and Android: `js/listening/`, `js/qbank/listening/`, `assets/audio/listening/`, `tools/listening-*.mjs`, `tests/listening.mjs`.
- Pipeline: script in `tests/test-001.js` -> `tools/listening-manifest.mjs` -> `tools/listening-synth.mjs` (PC only) -> `--qc` and listening check -> copy MP3s to both projects -> `audioStatus:'ready'`.
- Web: `sw.js` caches each MP3 on first load (`listening-audio-v1`). APK: no service worker; MP3s are bundled from `assets/` (`sync-www.ps1`, `build-apk.yml`) and played locally.
- Pause on background: `visibilitychange`, `pagehide`, and `ielts:pause` from `MainActivity.onPause`. Route change, dialog close and part change release the audio.
- Check: `node tools/listening-verify.mjs [other-project-folder]`.

## My Widgets (Dashboard)

- Eight read-only widgets; Edit mode with drag, Move up/down, size and Hide/Show.
- Layout only is saved, in localStorage `ielts_dashboard_widgets_v1` (not in backup). No database change.
- Files: js/widgets/{store,data,view}.js, tests/widgets.mjs. `native/` untouched.

## Widgets v217
Gallery (5 categories), multiple instances, restore default, three-dot menu, Small/Medium/Large. Layout payload is version 2 `{uid,type,size,hidden}`; version 1 is migrated on read. Edit mode removed.

## Dashboard widgets ("My Widgets", cache ielts-v219; no database change)
A presentation layer on the Dashboard. It reads saved records and never writes learning data.

### Files (js/widgets/)
| File | Role |
|---|---|
| `view.js` | Grid, gallery, three-dot menu, drag, live refresh |
| `catalog.js` | One entry per widget: title, route, sources, markup per size |
| `model.js` | Pure rules: raw records in, numbers out; tolerates missing or damaged rows |
| `sources.js` | Read-only loaders, cached per Dashboard visit |
| `store.js` | Layout config only |
| `intent.js` | One-shot Vocabulary view hint |

Styles: the "Widgets" blocks in `css/styles.css`. No widget assets; icons are text or CSS.

### Layout config
localStorage key `ielts_dashboard_widgets_v1` (the name is kept; the payload is **version 2**). Not part of backup, restore or erase.
`{"version":2,"items":[{"uid":"d0","type":"countdown","size":"2x1","hidden":false}]}`
- `size`: `1x1` (Small), `2x1` (Medium), `2x2` (Large). Invalid values become `1x1`. At most 60 items; the same type may repeat.
- Version 1 rows (`id` instead of `type`) are migrated on read. Damaged text shows the default layout and is left as it is until the user changes the layout.
- A version above 2 is never overwritten; editing controls are hidden.
- Never rename a type id: saved layouts refer to it. Unknown types are kept but not shown.
- Default: countdown, continue, study, vocab, plan, skills, tests, wotd.

### Sources
| Source | Record |
|---|---|
| profile, kv, sessions, vocab, attempts, writing | IndexedDB stores of the same name |
| master | localStorage `ielts_masterclass_v1` |
| notebook | localStorage `ielts_error_notebook_v1` |
| upgrades | localStorage `ielts_vocabulary_upgrades_v1` |
| bee | localStorage `ielts_spelling_bee_v1` |
| speaking | localStorage `ielts_speaking_v1` |

Shipped content supplies totals: `masterclass-data.js`, `vocab-upgrades-data.js`, `phrases-data.js`, `compounds-core.js`.
kv records used: `planner:settings`, `planner:tasks`, `phrases`, `bands` (legacy Band estimates widget only), `read:exam*` / `read:practice*`.

### Widgets

#### General & Productivity
| Type id | Title | Opens | Reads |
|---|---|---|---|
| `study` | Daily study goal | `#planner` | sessions, kv, profile |
| `streak` | Study streak | `#planner` | sessions, kv, profile |
| `week` | Weekly activity | `#analytics` | sessions, kv, profile |
| `countdown` | Exam countdown | `#planner` | profile |

#### IELTS Masterclass
| Type id | Title | Opens | Reads |
|---|---|---|---|
| `masterclass` | Masterclass progress | `#masterclass` | master, notebook |
| `continue` | Continue learning | `#masterclass` | master, notebook |
| `favourites` | Favourite classes | `#masterclass-revision` | master, notebook |
| `revision` | Revision queue | `#masterclass-revision` | master, notebook |

#### Vocabulary Bank
| Type id | Title | Opens | Reads |
|---|---|---|---|
| `vprogress` | Vocabulary progress | `#vocabulary` | vocab, kv, upgrades, bee |
| `wotd` | Word of the day | `#vocabulary` | vocab |
| `vocab` | Revision reminder | `#vocabulary` | vocab, kv, upgrades, bee |
| `bee` | Spelling Bee progress | `#vocabulary` | bee |
| `recent` | Recently added | `#vocabulary` | vocab, kv, upgrades, bee |

#### IELTS Performance
| Type id | Title | Opens | Reads |
|---|---|---|---|
| `skills` | Four skills overview | `#history` | attempts, writing, speaking |
| `tests` | Recent practice | `#history` | attempts, writing, speaking |
| `target` | Target band progress | `#bands` | profile, attempts, writing, speaking |

#### Quick Access
| Type id | Title | Opens | Reads |
|---|---|---|---|
| `plan` | Today's tasks | `#planner` | kv |
| `launch` | Quick launch | `#dashboard` | nothing |
| `resume` | Continue practice | `#reading` | kv, writing, speaking, master, notebook |

#### More widgets
| Type id | Title | Opens | Reads |
|---|---|---|---|
| `errors` | Error Notebook | `#notebook` | notebook |
| `words` | Saved words | `#vocabulary` | vocab, kv, upgrades, bee |
| `compounds` | Compound Words | `#vocabulary-compounds` | vocab, kv, upgrades, bee |
| `bands` | Band estimates | `#bands` | profile, kv |
| `mc-listening` | Listening classes | `#masterclass-listening` | master, notebook |
| `mc-reading` | Reading classes | `#masterclass-reading` | master, notebook |
| `mc-writing` | Writing classes | `#masterclass-writing` | master, notebook |
| `mc-speaking` | Speaking classes | `#masterclass-speaking` | master, notebook |
| `go-listening` | Listening | `#listening` | nothing |
| `go-reading` | Reading | `#reading` | nothing |
| `go-writing` | Writing | `#writing` | nothing |
| `go-speaking` | Speaking | `#speaking` | nothing |
| `go-pronunciation` | Pronunciation | `#pronunciation` | nothing |
| `go-grammar` | Grammar | `#grammar` | nothing |
| `go-tips` | Tips & Tricks | `#tips` | nothing |

Some values and rows link further: Profile, Planner, Analytics, Mock test, History, individual lessons (`#masterclass-<id>`) and the Revision Centre.

### Rules
- Daily goal: planner goal, else profile goal, else the 60 minute default (labelled).
- Streak: same rule as the Dashboard pill. Weekly activity: last 7 days of `sessions`.
- Continue learning: last opened unfinished lesson, else the first unfinished published lesson.
- Revision queue: open Error Notebook entries with `sourceModule:'masterclass'`.
- Reviews due: reviewed Words and Band Upgrades whose due time has arrived. Phrases have no schedule.
- Compound Words "practised": Spelling Bee rows with `compound:` ids.
- Performance: saved attempts, submitted writing, completed speaking. No Band Score Engine estimates. Overall needs all four skills.

### Refresh and integrations
- `db.js` announces written store names (`ielts:db-change`, plus a BroadcastChannel for other tabs).
- Also heard: `storage`, `ielts:vocab-upgrades-change`, `ielts:speaking-change`, `ielts:notebook-change`, and `visibilitychange` (new day).
- Only the changed source is re-read, and only if a visible widget uses it.
- Vocabulary links store `{tab,q?,bee?}` in sessionStorage `wg:intent`; `vocab.js` reads and removes it. No new routes.

### Offline and Android
- Every widget module is in `sw.js` FILES. Adding one means adding it there and bumping `V`.
- Under Capacitor the service worker is not registered; files come from the APK. Run `sync-www.ps1` before building.

### Adding a widget
Add one `def(...)` in `catalog.js`, with any new rule in `model.js`. A new source goes in `sources.js`. Test: `node tests/widgets.mjs`.

## Widget soft tints (cache ielts-v220; CSS and header markup only, no data change)
- Tinted types: `countdown`, `masterclass`, `errors`, `vocab`, `plan`, `bands`, `tests`, `compounds`. All others stay neutral.
- Tokens in the "soft per-widget tints" block of `css/styles.css`: `--t` (surface and border hue), `--i` (icon), `--wash` 4% light / 7% dark, `--hair` for borders.
- Masterclass progress bars use `--mc-l/r/w/s` (violet-indigo, emerald, rust, teal) inside that widget only; the shared skill colours are unchanged.
- Icon tiles: `ICONS` in `js/widgets/view.js` (inline SVG, offline). Hidden on one-column cards at widths up to 560px and 1100-1499px.
- Drag grips, menu buttons and empty-state links are deliberately quieter. Widget ids, types, layout payload and stores are unchanged.

## Listening card spacing and sidebar badge (cache ielts-v221, no data change)
- `Listening Practice` is stage 1 in `SECTIONS` (js/app.js): no sidebar `Soon` pill, and Data Transparency shows it as "Awaiting activity" instead of "Soon".
- Listening test cards use `.tc.ltest` for spacing only. The `pending_audio` exam gate and the script preview are unchanged.

## Settings page redesign (cache ielts-v222, no data change)
- js/app.js `themeCard()`: the theme `<select>` is now three radio preview cards inside `#th`; same `theme` localStorage key and values (`auto`, `light`, `dark`).
- Styles use the `set-` prefix. Control ids `ex`, `im`, `ps`, `cf`, `cl` and their handlers are unchanged. Saved data stays a `<table>`, styled as tiles.
- Copy now states the real scope: backup, restore and erase cover the IndexedDB stores only, not the localStorage records (Masterclass, Error Notebook, Personal Library and others).

## Premium dark theme (cache ielts-v223, CSS only)
- The last block of `css/styles.css` restyles dark mode: tokens, page glow, raised surfaces, sidebar, controls, widget tints, and replacements for colours chosen for white pages. Light mode and print are unaffected.
- It holds two identical copies (`data-theme=dark`, and `prefers-color-scheme: dark` without `data-theme=light`); change both.
- The Reading exam (`.exam`) and Writing exam (`.wx-exam`) screens keep their own colours.

## Highlighted widget shades (cache ielts-v224)
- Light mode only: the last block of `css/styles.css` gives every Dashboard widget a stronger gradient, coloured top edge, solid icon tile and coloured metric. Replaces the quieter v220 washes; dark mode is unchanged.

## Study Planner colour (cache ielts-v225, CSS only)
- Last block of `css/styles.css`: one colour per weekday (day toggles and week cards), dashed hollow rest days, ringed today, tinted summary and section cards. Light and dark share the rules through `var(--panel)`.

## Dashboard lower cards colour (cache ielts-v226, CSS only)
- The `.dash` cards are coloured by position (`:nth-child`), so reordering or adding a card in `dashboard()` needs the matching block in `css/styles.css` updated. Icons are inline SVG data URIs (offline).

## Uncountable & Zero-Plural nouns (cache ielts-v257)
- Data: js/vocab/uncountable-nouns.js (Categories 1-2, exports NOUNS) and js/vocab/uncountable-more.js (Categories 3-5). 200 entries: 55/40/40/40/25.
- UI: js/vocab/uncountable-ui.js (Vocabulary Bank tab). Quiz: js/vocab/uncountable-quiz.js (six modes; source 'unc' in the existing quiz history).
- localStorage 'ielts_uncountable_nouns_v1' = {id:'learning'|'mastered'}. Backup files carry it in a top-level `local` field (js/db.js). Erase data does not clear it.

## Tongue Twisters, part 1: data, storage, backup (cache ielts-v266, database still v1)
- Built web-first; mirrored to Android in part 3. Part 1 had no page or UI.
- `js/pronunciation/tongue-twisters.js`: 40 static entries (`TONGUE_TWISTERS`): 10 beginner, 14 intermediate, 10 advanced, 6 marathon (`format:'paragraph'`; the others are `'line'`). `par30/45/60` = target clean repetitions per 30/45/60 s round (estimates from syllable count, not measured). `targetSounds` are `pron-data.js` ids. It is precached.
- `js/pronunciation/tongue-twisters-store.js`: localStorage `ielts_tongue_twisters_v1` = `{version:1, preferences:{difficulty,seconds}, personalBests:{[id]:{[seconds]:{reps,at}}}, progression:{[id]:{attempts,lastAt}}, attemptHistory:[{id,twisterId,seconds,reps,at}] (max 50, oldest first), selfAssessments:{[attemptId]:{rating,at}}}`. Assessments are pruned with their attempts; personal bests and progression are kept. Damaged data reads as empty and is copied to `_bad` before the first overwrite; newer versions are never overwritten.
- Backup: `db.js` puts the key in the backup file's `local` field and validates it on export and restore. A missing or invalid value leaves the device's data unchanged. Erase data does not clear it. IndexedDB, Progress & Analytics unchanged.

## Tongue Twisters, part 2: tab, Challenge Arena, results (cache ielts-v267, database still v1)
- Built web-first; mirrored to Android in part 3.
- Fourth tab in `#pronunciation`: `twisters`. `js/pronunciation/twister-arena-core.js` (pure: pool pick without immediate repeat, timestamp round, rating) and `twister-arena.js` (UI, guide, results). CSS block "Tongue Twisters" (`tt-`). `pronunciation.js` changes: import, tab entry, panel, bind, hide/show on tab switch.
- Round: Start/Pause/Resume is one button. +1 only while running; -1 while running or paused, floor 0. Hidden page or other sub-tab pauses and resumes on return; a manual pause stays paused. Leaving the route, Reset, New Random Twister discard an unfinished round. A finished round is saved once, at 0, with its count locked.
- Results: Standard Cleared = reps >= par. New Personal Best = beats an earlier saved best (the first result is noted, not celebrated). App rating by reps/par: Warming Up < 0.5, Steady < 1, Sharp < 1.3, Razor-Sharp. Self-assessment values are now `needs-improvement | fair | clear` (replaces part 1's unused values).
- Audio: shared `pron-audio.js` helper, always `en-GB` here, whatever the page accent toggle says.

## Tongue Twisters, part 3: Practice Library, My Performance, Android parity (cache ielts-v268, database still v1)
- Views inside the tab: Challenge (arena + guide), Practice Library, My Performance. `js/pronunciation/twister-views.js` (UI) and `twister-stats-core.js` (pure summaries). Switching away from Challenge pauses a round; Load into Challenge asks before ending one.
- Mastery (from personal bests): New, Practising (run, par not reached), Cleared (par reached for one round length), Mastered (all three).
- Performance: round-length and level filters; runs, average % of par, average reps per length, best/hardest twister by average % of par, self-rated clarity, change from the previous run of the same twister and length. History-based figures cover the latest 50 runs; personal bests are all-time. Nothing feeds Progress & Analytics.
- Network: the module has no fetch, remote URL or web font. Audio uses the device's speech voice; some browser voices need a connection.

## Watch gallery and stronger beep (cache ielts-v275)
- js/pronunciation/twister-watch-gallery.js replaces the Watch drop-down: side panel when 340px or more is free beside the arena, modal pop-up otherwise and always in the native app. Choice stays in localStorage ttWatch.
- createBeeper: square + sine layers through a compressor, three beeps.

## v280: Compound Words skill colours
`.cmpd .wc` cards carry `data-rel` (listening, reading, both), which sets `--tc` (green, amber, violet) and a matching skill badge. Display only; no data or storage changes.

## v281
Version label matches the sw.js cache. Appearance already precedes App Icon.

## v305: Vocabulary view tiles
`.vtabs` in `js/vocab.js` renders from `TABS` (key, label, full name, icon). 4 x 2 grid, one row from 900px. Display only; tab keys unchanged.

## v306: default starter words
`seedOnce()` in `js/vocab.js` adds missing starter words the first time the Vocabulary Bank opens, then sets kv `vocabSeeded`. No database version change.

## Word Tools widget: tile swells and background
- `wp_wave_*` now fill each tile (`match_parent`); tiles use `wp_tile_*` (soft gradient). `wp_bg_tools` redrawn; new `wp_leaf`, `wp_spark`. Daily Word widget unchanged. Native only.
- Tile shades now follow the pastel reference: a small left-corner sliver and a low right swell.

## Premium Today and Continue Learning widgets (native only)
- Same style as Daily Word, Tongue Twister and Word Tools: wave vector backgrounds (`wp_bg_td`, `wp_bg_ln`), icon badge header, soft tiles (`wp_tile_ex`, `wp_tile_st`), `wp_study` illustration. Colours in `widget_premium3_colors.xml` (light and dark).
- Today now redraws on resize. Under 150dp high the header is hidden; under 320dp wide the tile icons are hidden. Continue Learning hides header and grammar line when short, illustration under 300dp wide.
- Data sent to the widgets, tap targets and stores are unchanged.
