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
// Ways of speaking (angry, afraid, sad...): only the plain one for now. pitch: points added; speed: %; variation: % of the variations of humanize.js
export const MANNERS = Object.freeze({ plain: { pitch: 0, speed: 100, variation: 100 } });
