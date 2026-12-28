Build audio on a PC: node tools/listening-synth.mjs (usage at the top of that file), then --qc and listen.
When all four parts pass, set audioStatus to "ready" in the test manifest.
Audio is not precached; it is cached the first time it loads. If you replace a released file, bump LAUDIO in sw.js.
