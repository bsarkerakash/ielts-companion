# Speaking Tests, Step 1B-3: optional session audio recording
New: js/speaking-record.js, tests/speaking-record.mjs
Changed: js/speaking-run.js (recorder panels, per-attempt playback, leave warnings, cleanup), css/styles.css (Step 1B-3 block at the end), sw.js (web ielts-v90, Android ielts-v97, +js/speaking-record.js), tests/run.mjs (+1 import), ARCHITECTURE.md
Reuses js/pron-recorder.js unchanged. Audio lives only in tab memory (blob: URL); never in localStorage, IndexedDB, ielts_speaking_v1, backups or any upload. Off by default; denied, unsupported, no-microphone and busy states show a notice and never affect timers, scratchpads or saving. Node tests only; no browser or device test was run.
