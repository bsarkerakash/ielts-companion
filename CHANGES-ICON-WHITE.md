# White background option for every launcher icon

All 7 icons (Classic x2, Minimal x2, Bubble x3) can now be used on a **white** background as well as the original dark navy one.

- **Settings -> App Icon**: new **Background: Dark | White** switch above the icon cards. The 7 previews, the sidebar badge and the Android home-screen icon all follow it. Saved as `iconBg` in localStorage (default dark; not part of backup/restore, like the icon itself). Existing users see no change until they pick White.
- **Artwork** (`js/appicon.js`): `iconSvg({surface:'dark'|'white'})` and `ICON_SURFACES`. White = white plate with a thin light-grey edge, navy score / text / cap / tassel, light-grey ring track and Bubble pointer, white outline between the Bubble cap and board (instead of navy), no glow gradient on Bubble Original. Accent colours (Blue-Violet, Mint Green, the Bubble Original multi-colour) are unchanged. The dark output is byte-for-byte the same as before (checked for all 140 icon x band x shape variants).
- **Android**:
  - 504 new files: 336 launcher PNGs + 168 adaptive-icon XMLs, named like the dark ones with a `w_` prefix (`ic_launcher_w_violet`, `ic_launcher_w_bubble_mint_s75_fg`, ...). 8.0 in all five densities, every other band at xxxhdpi only, same as the dark set. About +4 MB in `native/res`.
  - New colour `ic_launcher_background_white` (#FFFFFF) used by the white adaptive icons.
  - 84 new aliases (`IconWhiteVioletAlias` ... `IconWhiteBubbleVioletAlias` and their `S<code>` target-band variants), 168 in total, added by `native/apply-android.mjs` (idempotent; also upgrades a 4-, 7- or 84-alias manifest). `AppIconPlugin.setIcon/getIcon` take and return `bg` (`'dark'` default), and enable exactly one of the 168.
  - `iconApplied` gets a `|white` tail only for white, so existing installs do not re-switch their icon after updating.
- **Tool**: `tools/make-android-icons.mjs` draws both sets; `--only=white` draws just the white set and leaves the dark PNGs alone (that is how these were made).
- Also fixed the Settings hint, which still said the home-screen icon "always shows 8.0".
- `sw.js` cache v79 -> v80. `.github/workflows/build-apk.yml` untouched.
- `tests/appicon.mjs`: 23 tests (was 17): white palette for Classic / Minimal / Bubble, dark unchanged by default, persistence and fallbacks, `launcherRes` white names, 168 aliases, white resources + adaptive backgrounds for 14 icons x 12 bands (154 distinct number icons), plugin and app wiring.

**Needs a phone**: the launcher can take a few seconds to refresh when the background changes, and on some launchers a pinned shortcut briefly disappears while the icon switches (same as for the target-band switch).
