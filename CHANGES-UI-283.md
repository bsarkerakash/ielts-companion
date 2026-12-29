# v283: compact phone dashboard (colours and gradients unchanged)
- js/app.js: page no longer opens scrolled past "Welcome!"; compact mock test card; removed outdated "Soon / not built" labels on module tiles; version 283.
- css/styles.css: new block at the end (goal row on one line, square widgets, compact mock card, 2x2 module tiles, gallery +/- rows).
- js/widgets/view.js: minus button in Add widgets; sticky Done; ⋮ menu stays on screen.
- js/widgets/store.js: default widgets are small; older saved layouts are shown small once (sizes chosen afterwards are kept).
- sw.js: cache version ielts-v283.

## v284
js/app.js, css/styles.css, sw.js: one-line mock status, smaller mock buttons, square module cards.

## v285
Compact module pages (all four): one-row header, five tabs in one row, compact filters. Files: js/section-tabs.js, js/library.js, js/listening/hub.js, js/writing/hub.js, js/speaking.js, js/app.js, css/styles.css, sw.js.
