// The voices: files of eSpeak NG written by build.mjs. pitch: lowest and highest, in Hz; formant: position, strength and width of each resonance, in % of
// the standard voice (a shorter vocal tract has higher ones); flutter: how unsteady the voice is. size: how high the resonances are, for the breath. speed: % of the speed asked for.
const formants = (n, ...x) => Array.from({ length: 9 }, (_, i) => `formant ${i} ${i ? n : Math.round((n + 100) / 2)} ${x.join(' ')}`).join('\n');
export const VOICES = {
    man: { label: 'Man', id: 'tut', speed: 100, size: 1, file: '' },
    woman: { label: 'Woman', id: 'tutf', speed: 100, size: 1.14, file: `pitch 150 235\n${formants(114, 85, 130)}\nbreath 0 2 3 3 3 3 3 2` },
    child: { label: 'Child', id: 'tutc', speed: 94, size: 1.32, file: `pitch 235 350\nflutter 4\n${formants(132, 95, 135)}\nbreath 0 2 3 3 3 3 3 2` }
};
