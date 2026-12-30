// Reduplication: an adjective repeated for "very" (big-big), a verb repeated for "again and again" (call-call). One system for each language,
// drawn from the seed; the plural made by saying a noun twice is a matter of ../syntax/plural.js.
//   full     the whole stem: tamu -> tamutamu. A stem of more than three syllables repeats the first two only: kasimota -> kasikasimota
//   partial  the first consonant and vowel: tamu -> tatamu; a stem that begins with a vowel goes up to its first consonant: api -> apapi
// A language with partial reduplication always has full reduplication too, as in nature: partial is therefore found only where adjectives and
// verbs are both repeated. Isolating languages have full reduplication only and write two words: "tamu tamu".
// The copy is made on the stem as it is in that form of the word, after the sound changes: it is always transparent. Endings are not repeated.
// Where nothing is repeated the language has the words "very" and "again", made after every other word (late-words.js). Pure, no DOM.
import { rng } from '../core/rng.js';
import { lateWords, plainEntry } from './late-words.js';

// Shares in per cent, by morphological type: estimates.
export const REDUPLICATION_SHARES = Object.freeze({
    isolating: Object.freeze({ both: 45, adjectives: 20, verbs: 15, none: 20 }),
    agglutinative: Object.freeze({ both: 35, adjectives: 10, verbs: 20, none: 35 }),
    fusional: Object.freeze({ both: 15, adjectives: 15, verbs: 10, none: 60 })
});
export const PARTIAL_SHARE = 60;           // of the languages with both that are not isolating: one is full and the other partial
export const MAX_SYLLABLES = 3;            // the longest stem that is repeated whole
export const VERY = 'grammar.very', AGAIN = 'function.again';
const MODEL = 'grammar.more';              // the adverb the entry of "very" is modelled on

// { system: both|adjectives|verbs|none, adjective: full|partial|null, verb: full|partial|null }
export function chooseReduplication(spec) {
    const r = rng(`${spec.seed}|reduplication`), a = r() * 100, b = r() * 100, c = r();          // always the same draws, whatever they are used for
    let x = a, system = 'none';
    for (const [name, share] of Object.entries(REDUPLICATION_SHARES[spec.morphology])) if ((x -= share) < 0) { system = name; break; }
    const mixed = system === 'both' && spec.morphology !== 'isolating' && b < PARTIAL_SHARE;
    return Object.freeze({
        system,
        adjective: ['both', 'adjectives'].includes(system) ? (mixed && c < 0.5 ? 'partial' : 'full') : null,
        verb: ['both', 'verbs'].includes(system) ? (mixed && c >= 0.5 ? 'partial' : 'full') : null
    });
}
export const NO_REDUPLICATION = Object.freeze({ system: 'none', adjective: null, verb: null });

// What is repeated of a stem. A run of vowels counts as one syllable.
export function copyOf(stem, kind, vowels) {
    const isVowel = ch => vowels.includes(ch), letters = [...stem], first = letters.findIndex(isVowel);
    if (first < 0) return stem;
    if (kind === 'partial') {
        if (first > 0) return letters[0] + letters[first];
        const consonant = letters.findIndex(ch => !isVowel(ch));
        return consonant < 0 ? stem : letters.slice(0, consonant + 1).join('');
    }
    const ends = letters.flatMap((ch, i) => isVowel(ch) && !isVowel(letters[i + 1] ?? '') ? [i + 1] : []);          // where each run of vowels ends
    return ends.length > MAX_SYLLABLES ? letters.slice(0, ends[1]).join('') : stem;
}

// Gives a finished lexicon the words for what the language does not say by repeating. "Again" may be there already.
// ctx: { choice, again (its entry in the dictionary, or undefined), spec (mother), motherForms, taken, convert }. Returns { lexicon, roots }.
export function addDegreeWords(lexicon, ctx) {
    const { choice, again } = ctx, byId = new Map(lexicon.map(e => [e.id, e])), model = plainEntry(byId.get(MODEL) ?? lexicon[0]);
    const wanted = [];
    if (!choice.adjective && !byId.has(VERY)) wanted.push({ ...model, id: VERY, lemma: 'very', pos: 'adverb', domain: 'grammar', group: 'degree', tier: 'core', tags: [], features: {}, relations: {} });
    if (!choice.verb && !byId.has(AGAIN) && again) wanted.push({ ...model, ...again });
    if (!wanted.length) return { lexicon, roots: [] };
    const { root, today } = lateWords({ ...ctx, stream: 'reduplication' });
    const roots = wanted.map(entry => { const protoForm = root(); return { ...entry, protoForm, form: today(protoForm) }; });
    return { lexicon: [...lexicon, ...roots], roots };
}

// ---- what the pages and the exports say ----
export function describeReduplication({ adjective, verb }, spec) {
    const isolating = spec.morphology === 'isolating';
    const how = (kind, what, meaning, sample) => isolating ? `${what} is said twice for “${meaning}”: “${sample} ${sample}”`
        : kind === 'full' ? `${what} is repeated for “${meaning}”: “${sample}-${sample}”` : `${what} repeats its first sounds for “${meaning}”: “${sample.slice(0, 2)}-${sample}”`;
    const said = [adjective && how(adjective, 'An adjective', 'very', 'big'), verb && how(verb, 'A verb', 'again and again', 'call')].filter(Boolean);
    const words = [!adjective && 'the word “very” before the adjective', !verb && 'the word “again” at the end of the clause'].filter(Boolean);
    return [
        ...said.map(x => `${x}.`),
        ...([adjective, verb].includes('full') ? ['Of a word of more than three syllables only the first two are repeated.'] : []),
        said.length ? words.length ? `For “${adjective ? 'again and again' : 'very'}” the language has ${words[0]}.` : '' : `Nothing is repeated: the language uses ${words.join(' and ')}.`
    ].filter(Boolean).join(' ');
}
