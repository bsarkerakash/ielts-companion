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
