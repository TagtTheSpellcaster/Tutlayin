// The voices: files of eSpeak NG written by tools/speech/build.mjs, to be run again after a change here. pitch: lowest and highest, in Hz; formant: position,
// strength and width of each resonance, in % of the standard voice (a shorter vocal tract has higher ones); flutter: how unsteady the voice is.
// speed: % of the speed asked for.
const formants = (n, ...x) => Array.from({ length: 9 }, (_, i) => `formant ${i} ${i ? n : Math.round((n + 100) / 2)} ${x.join(' ')}`).join('\n');
export const VOICES = Object.freeze({
    woman: { label: 'Woman', id: 'tutf', speed: 100, file: `pitch 150 235\n${formants(114, 85, 130)}\nbreath 0 2 3 3 3 3 3 2` },
    man: { label: 'Man', id: 'tut', speed: 100, file: '' },
    child: { label: 'Child', id: 'tutc', speed: 94, file: `pitch 235 350\nflutter 4\n${formants(132, 95, 135)}\nbreath 0 2 3 3 3 3 3 2` }
});
export const DEFAULT_VOICE = 'woman', SPEED = Object.freeze({ min: 70, max: 190, value: 128 }), PITCH = Object.freeze({ min: 15, max: 80, value: 45 });
// Ways of speaking, tuned by ear. pitch: points added; range: how far the melody moves (50: as usual); speed: %; variation: % of that of humanize.js;
// stress: how much louder a stressed vowel is; bright: strength of the high sounds (1: as they are); drive: how much the voice is pressed; loud: loudness;
// fall: loss of strength along a clause; tremor: unsteadiness of the pitch; pause: length of the pauses (1: as usual);
// halt: a short stop, "word" after each word, "one" after one word of the sentence (manner.js does what eSpeak NG cannot)
const PLAIN = { label: 'Plain', pitch: 0, range: 50, speed: 100, variation: 100, stress: 0, bright: 1, drive: 0, loud: 1, fall: 0, tremor: 0, pause: 1, halt: null };
export const MANNERS = Object.freeze({
    plain: PLAIN,
    angry: { ...PLAIN, label: 'Angry', pitch: 12.6, range: 99, speed: 122.4, stress: .98, bright: 2.12, drive: 3.08, loud: 1.63, pause: .44 },
    afraid: { ...PLAIN, label: 'Afraid', pitch: 15.6, range: 57, speed: 113.2, variation: 118, bright: 1.09, loud: .88, tremor: .018, pause: 1.18, halt: 'one' },
    sad: { ...PLAIN, label: 'Sad', pitch: -9.6, range: 32, speed: 86.8, variation: 76, bright: .7, loud: .77, fall: .27, pause: 1.54 },
    solemn: { ...PLAIN, label: 'Solemn', pitch: -10.8, range: 55, speed: 85.6, variation: 61, stress: .18, bright: .91, loud: 1.06, pause: 1.84, halt: 'word' }
});
export const DEFAULT_MANNER = 'plain';
