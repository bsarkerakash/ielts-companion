# Minimal app icon + 4 icon options

- **New Minimal style** (`js/appicon.js`, `iconSvg({style:'minimal'})`): navy `#0D1726` rounded square, `#1E293B` track, thick round-cap progress arc, oversized white score centred in the ring. No cap, no text. Arc follows the target band in the app (8.0 on the launcher).
- **4 icons**: Classic Blue-Violet (default), Classic Mint Green, Minimal Blue-Violet, Minimal Mint Green.
- **Settings -> App Icon**: 2x2 preview grid (one column on narrow phones). Saves `iconStyle` + `iconTheme` in localStorage. Sidebar badge reflects style, colour and live target band.
- **Splash**: unchanged (text only); bottom accent bar still follows the colour theme (`data-ic`), which is also updated live when you pick a colour.
- **Android**: 30 new launcher PNGs (6 files x 5 densities: `ic_launcher_min_violet|min_mint` + `_round` + `_fg`), 4 adaptive-icon XMLs, two new aliases (`IconMinVioletAlias`, `IconMinMintAlias`) injected by `native/apply-android.mjs` (idempotent; also upgrades a 2-alias manifest). `AppIconPlugin` now takes `{theme, style}` and enables exactly one of the 4 aliases.
- `sw.js` cache bumped to v75. `.github/workflows/build-apk.yml` untouched.
- New test: `tests/appicon.mjs`.
