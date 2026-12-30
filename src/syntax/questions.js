// Yes/no questions. One system for each language, drawn from the seed:
//   particle     a question particle, at the start, at the end or after the first phrase of the sentence
//   suffix       a suffix that closes the verb (agglutinative only)
//   both         the suffix and the particle together (agglutinative only)
//   intonation   the words of the statement: only the voice tells them apart
//   inversion    the verb before the subject (fusional languages with SVO order that never leave out "be"); the subject pronoun is then said
// Question words (who, what...) are a matter of local.js; the particle they may take is this one, so only languages with the particle have it there.
// Where nothing uses the particle it is not in the lexicon. The suffix is made after every other word and ending. Pure, no DOM.
import { rng } from '../core/rng.js';
import { createAffixFactory } from '../phonology/words.js';

// Shares by morphological type, in per cent: estimates. The means over the genres were compared with chapters 116 and 92 of WALS.
export const QUESTION_SHARES = Object.freeze({
    isolating: Object.freeze({ particle: 80, suffix: 0, both: 0, intonation: 20, inversion: 0 }),
    agglutinative: Object.freeze({ particle: 45, suffix: 32, both: 5, intonation: 18, inversion: 0 }),
    fusional: Object.freeze({ particle: 60, suffix: 0, both: 0, intonation: 25, inversion: 15 })
});
export const POSITION_SHARES = Object.freeze({
    verbFirst: Object.freeze({ initial: 45, final: 40, second: 15 }),        // the verb before the object
    objectFirst: Object.freeze({ initial: 8, final: 80, second: 12 })
});
export const QUESTION_PARTICLE = 'grammar.question_particle';

const drawn = (shares, x) => { for (const [name, share] of Object.entries(shares)) if ((x -= share) < 0) return name; return Object.keys(shares)[0]; };
export const usesParticle = q => ['particle', 'both'].includes(q.system);
export const usesSuffix = q => ['suffix', 'both'].includes(q.system);
const made = (system, position) => Object.freeze({ system, position: usesParticle({ system }) ? position : null });

// { system, position: initial|final|second|null }. copula: the system of copula.js.
export function chooseQuestions(spec, copula) {
    const r = rng(`${spec.seed}|questions`), a = r() * 100, b = r() * 100;          // always the same draws, whatever they are used for
    const drawnSystem = drawn(QUESTION_SHARES[spec.morphology], a), verbFirst = spec.order.indexOf('V') < spec.order.indexOf('O');
    const system = drawnSystem === 'inversion' && !(spec.order === 'SVO' && copula?.system === 'always') ? 'particle' : drawnSystem;
    return made(system, drawn(POSITION_SHARES[verbFirst ? 'verbFirst' : 'objectFirst'], b));
}
// Without the particle in the dictionary the rest of the system is left.
export const availableQuestions = (q, index) => !usesParticle(q) || index.byId.has(QUESTION_PARTICLE) ? q : made(q.system === 'both' ? 'suffix' : 'intonation', null);

// The suffix in the mother's sounds, or null.
export const questionEnding = (spec, q, reserved) => usesSuffix(q) ? createAffixFactory({ ...spec, seed: `${spec.seed}|questions` }, reserved)() : null;

// ---- what the pages and the exports say ----
export function describeQuestions(q, suffix) {
    const place = { initial: 'at the start of the sentence', final: 'at the end of the sentence', second: 'after the first phrase of the sentence' }[q.position];
    return {
        particle: `Yes/no questions take a question particle ${place}.`,
        suffix: `Yes/no questions are marked on the verb, by the suffix -${suffix} after all its other endings.`,
        both: `Yes/no questions are marked twice: by the suffix -${suffix}, after all the other endings of the verb, and by a question particle ${place}.`,
        intonation: 'Yes/no questions have the same words as the statement: only the intonation, in writing the question mark, tells them apart.',
        inversion: 'In yes/no questions the verb comes before the subject: “sees the dog the man?”. A subject pronoun, dropped in a statement, is said in the question.'
    }[q.system];
}
