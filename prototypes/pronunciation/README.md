# Pronunciation prototype
A page apart: the program does not use it. From the main folder run a static server and open `prototypes/pronunciation/`.

- `espeak/`: `@echogarden/espeak-ng-emscripten` 0.3.5 as published (GPL-3.0), 25 MB; needed only by `build.mjs`.
- `build.mjs`: makes `espeak-tut.js` and `espeak-tut.data` (1.5 MB together): no dictionaries, a few voices (`voices.js`) whose table has every sound of `src/ipa.js`.
- `phonemes.js`: IPA to the phonemes of that voice, with the language each added sound comes from. `voice.js`: IPA to samples.
- `humanize.js`: small variations of length and pitch, between words and inside them.
- `breath.js`: loss of strength along the clause, air in the voice, breathing in.
- `pick-words.mjs`, `pick-sentences.mjs`: choose the words (`words.js`) and the ten sentences (`sentences.js`).
- `tones.html`, `tones.js`: ways of speaking (angry, afraid, sad, solemn), tried on the voice of the program (`../../src/speech/`, only read).
