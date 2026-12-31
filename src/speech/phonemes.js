// From the IPA of ../ipa.js to the phonemes of the voices that tools/speech/build.mjs makes. Pure. A new sound of ../ipa.js needs a line here.
// ADDED: sounds the common tables of eSpeak NG lack, with the language they are taken from: IPA -> [table, name there, name here]
export const ADDED = {
    'ħ': ['ar', 'H', 'H1'], 'ʕ': ['ar', 'A', 'A1'], 'ʈ': ['hi', 't.', 't1'], 'ɖ': ['hi', 'd.', 'd1'], 'dz': ['it', 'dz', 'dz1'],
    'ɪ': ['is', 'I', 'I1'], 'æ': ['fi', '&', '&1'], 'ø': ['fi', 'Y', 'Y1'], 'y': ['fi', 'y', 'y1'], 'œ': ['de', 'W', 'W1'], 'ɨ': ['ro', 'y', 'i1'], 'ɯ': ['ko', 'u-', 'u1'],
    'aː': ['et', 'a:', 'a:'], 'eː': ['et', 'e:', 'e:'], 'iː': ['et', 'i:', 'i:'], 'oː': ['et', 'o:', 'o:'], 'uː': ['et', 'u:', 'u:']
};
const COMMON = { p: 'p', t: 't', k: 'k', b: 'b', d: 'd', g: 'g', f: 'f', v: 'v', 'θ': 'T', 'ð': 'D', s: 's', z: 'z', 'ʃ': 'S', h: 'h', m: 'm', n: 'n', 'ŋ': 'N', r: 'R2', l: 'l', j: 'j', w: 'w',
    'ɬ': 'l#', 'ʂ': 's.', 'ʐ': 'z.', 'ɽ': 'r.', 'ɳ': 'n.', 'ɭ': 'l.', 'ç': 'C', ts: 'ts', 'ɟ': 'J', c: 'c', 'ʎ': 'l^', 'ɲ': 'n^', 'ʀ': 'r"',
    a: 'a', e: 'e', i: 'i', o: 'o', u: 'u', 'ɛ': 'E', 'ɔ': 'O', 'ʊ': 'U' };
export const PHONEMES = { ...COMMON, ...Object.fromEntries(Object.entries(ADDED).map(([ipa, [, , name]]) => [ipa, name])) };
const VOWEL = new Set('a e i o u ɛ ɪ ɔ ʊ æ ø y œ ɨ ɯ aː eː iː oː uː'.split(' '));
const UNITS = Object.keys(PHONEMES).sort((a, b) => b.length - a.length);
// the sounds of a transcription; a sign that is not a sound, such as a hyphen in a name, is left out
export function soundsOf(ipa) {
    const out = [];
    for (let i = 0; i < ipa.length;) {
        const u = UNITS.find(x => ipa.startsWith(x, i));
        if (u) out.push(u);
        i += u?.length ?? 1;
    }
    return out;
}
// eSpeak NG wants the stress just before the vowel; "|" keeps the names of two phonemes apart
export function toEspeak(ipa) {
    return `[[${ipa.trim().split(/\s+/).filter(word => soundsOf(word).length).map(word => {
        let stress = '';
        return word.split(/(?=[ˈˌ.])/).flatMap(part => {
            if (part[0] === 'ˈ') stress = "'"; else if (part[0] === 'ˌ') stress = ',';
            return soundsOf(part).map(s => { if (!VOWEL.has(s)) return PHONEMES[s]; const x = stress + PHONEMES[s]; stress = ''; return x; });
        }).join('|');
    }).join(' ')}]]`;
}
