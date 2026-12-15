# Test report: Reading layout stage

Build: ielts-companion (cache ielts-v9). Browser: Chromium 1280×760 desktop and 390×780 mobile (Playwright). Date: 2026-12-15.

## Result
`node tests/reading-layout.mjs .` : **18 / 18 passed**. `node tests/run.mjs` : **30 / 30 passed** (only the cache-version expectation changed, v8 → v9). No JavaScript or console errors in any run (check X1).

## What was verified (both the original "Keeping the Hours" test and the Stage 2 "The Return of the River Engineers" passage)
| Requirement | Checks |
|---|---|
| Questions appear in groups with heading, instruction, continuous numbering | T1-1, T2-1 (Test 1: 1–3 T/F/NG, 4–5 MC, 6–7 Matching Headings, 8–9 Sentence Completion, 10 Short-answer; Test 2: 1–4 Matching Information, 5–8 T/F/NG, 9–10 MC, 11–13 Summary) |
| All questions visible by natural scrolling, none hidden | T1-1, T1-5, T2-2 |
| Passage and question panels scroll independently; page does not scroll; no horizontal overflow | T1-3, M1 |
| Correct control per type (radio, drop-down, inline/plain text, summary gaps drawn once) | T1-2, T2-1, T2-2 |
| Answers stored and shown; progress and navigator update | T1-4, T2-2 |
| Navigator scrolls to the question/group, focuses it, marks current; Next/Previous stop at the ends | T1-5, T2-3 |
| Resizable divider (mouse and keyboard, 25–75%) | T1-6 |
| Highlighting and notes work and survive resume | T1-7, T1-8 |
| Answers survive Save-and-leave, reload and resume | T1-8, T2-3 |
| Legacy saved attempt (no `qids`) resumes in the new layout | L1 |
| Two-click submission, correct marking, attempt row, alternative answers accepted | T1-9, T1-10, T2-4 |
| Practice Mode unchanged (one question, hint, Check answer, no divider) | P1 |
| Mobile: passage above questions, navigator on screen, no overflow | M1 |
| No console errors | X1 |

## Regression run of the older upgrade suite
`tests/browser.mjs` (Stage 1→2 upgrade scenario) was run with the Stage 2 build as "previous" and this build as "new". Its Exam steps (e.g. B5, C2–C5) drive the old one-question-per-screen exam by clicking the Nth navigator button and reading a single `.qs h3`, so they cannot pass against the new layout by design; their behaviour is covered by `reading-layout.mjs`. Result: 17 steps passed (database unchanged, other pages and sidebar identical, Practice Mode Test 1 and Test 2 incl. hints/retry, other answer interfaces, backup contents, backup/restore of Test 2, offline Test 2, no JS errors). 16 steps failed, and every failure traces to the Exam screen: they use one-question assumptions (`.qs input[type=radio][value="True"]` now matches three radios; Nth navigator button; one text input), or depend on an attempt a failed Exam step was meant to create (Test History, backup of Exam state, library status, one offline Exam). The old suite should be rebased onto the grouped layout in a later stage; it was not edited here to avoid weakening it.

## Not covered / limits
- Real touch devices and Safari/Firefox were not tested (Chromium emulation only).
- Offline mode was not re-run in the new test file; the service-worker file list is unchanged apart from the cache version (verified by `run.mjs`).
- The divider width is not remembered between sessions.
