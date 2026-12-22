# Vocabulary Bank: keep the section after refresh

Problem: refreshing /#vocabulary always reopened the Words tab.

Fix (js/vocab.js only): the open tab (plus the Progress set and Quiz source) is saved in sessionStorage key "vocab:view" on every redraw. On the first Vocabulary Bank render after a page reload it is restored, and the Progress data / quiz source are loaded for it. A normal visit (clicking the sidebar, typing the URL, new browser tab) still opens Words.

Also: sw.js cache version bumped. No IndexedDB, localStorage or backup changes; sessionStorage is cleared when the browser tab closes.


## Band Upgrades: keep your place after refresh

Problem: refreshing the Band Upgrades tab re-shuffled the words, dropped the A-Z / Z-A sort, closed the open word and lost the drill question.

Fix: when the page is refreshed, the Band Upgrades view is saved in sessionStorage key "vocab:upgrades-view" and restored on the next load: sort mode, the exact shuffled order, filters/search, the open word, scroll position, and (in Practice Drills) the same question with your answer/typed text. A normal visit (sidebar, new browser tab) still starts fresh with a new shuffle; the Shuffle button still re-mixes.

Files: js/vocab.js (owns the sessionStorage read/write and the pagehide save; the saved tab is now written when the page is left, so old state is never restored later), js/vocab-upgrades.js (no storage code; uses deps.keep passed by vocab.js, so the "no cross-module access" test still passes), sw.js (cache version bump).
