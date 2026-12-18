# Bubble icon style: 7 selectable icons

- **New Bubble style** (`js/appicon.js`, `iconSvg({style:'bubble'})`), traced from the supplied artwork: speech-bubble ring open at the bottom with a bottom-right pointer, graduation cap above `8.0`, `IELTS` / `COMPANION` below, on `#0D1726`.
  - **Original**: teal + amber + dark-teal ring segments, amber cap, soft navy glow behind the art.
  - **Mint Green** (`#10B981`) and **Blue-Violet** (`#7C83FF`): white text, every shape (ring, pointer, cap) in one colour.
- **Catalogue**: Classic Blue-Violet (default), Classic Mint, Minimal Blue-Violet, Minimal Mint, Bubble Original, Bubble Mint, Bubble Blue-Violet. Saved as `iconId` in localStorage (old `iconStyle`/`iconTheme` values migrate automatically).
- **Settings -> App Icon**: grouped previews (Classic / Minimal / Bubble), 7 cards, responsive.
- **In-app badge**: follows the chosen icon and the live target band. Bubble ring: full at 8.0 and above (matches the artwork), proportionally shorter below (7.0 = 87.5%).
- **Splash**: still text only. Accent bar: mint for Mint Green icons and Bubble Original, violet for Blue-Violet icons.
- **Android**: 45 new launcher PNGs, 6 new adaptive-icon XMLs, three new aliases (`IconBubbleAlias`, `IconBubbleMintAlias`, `IconBubbleVioletAlias`) injected by `native/apply-android.mjs` (idempotent, also upgrades a 4-alias manifest). `AppIconPlugin` now takes `{style, theme}` and enables exactly one of the 7 aliases.
  - New resources: `ic_launcher_bubble`, `ic_launcher_bubble_mint`, `ic_launcher_bubble_violet`, each with `_round` and `_fg`, in mdpi/hdpi/xhdpi/xxhdpi/xxxhdpi (45 PNGs), plus `mipmap-anydpi-v26/ic_launcher_bubble*.xml`.
- `sw.js` cache bumped to v76. `.github/workflows/build-apk.yml` untouched.
