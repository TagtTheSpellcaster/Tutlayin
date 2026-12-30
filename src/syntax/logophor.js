// The logophoric pronoun: a word of its own for the person whose words or thoughts are reported. "He said that LOG came" is about himself, "he said
// that he came" about somebody else. A new word, singular and without gender; it is always said, even where the verb carries the person.
// Only where the language has indirect speech. Templates mark the subject of the reported clause with `coref`. Pure, no DOM.
import { rng } from '../core/rng.js';
import { lateWords, plainEntry } from '../morphology/late-words.js';

// Shares by morphological type, in per cent: estimates. The mean over the genres was compared with GB167 of Grambank.
export const LOGOPHOR_SHARES = Object.freeze({ isolating: 12, agglutinative: 8, fusional: 3 });
export const LOGOPHOR = 'grammar.logophor';
const HE = 'pronoun.third_person_singular_male';

export const chooseLogophor = (spec, subordination) => rng(`${spec.seed}|logophor`)() * 100 < LOGOPHOR_SHARES[spec.morphology] && subordination.reported !== 'direct';

// Gives a finished lexicon the pronoun. ctx: { choice, spec (mother), motherForms, taken, convert }
export function addLogophor(lexicon, ctx) {
    const he = lexicon.find(e => e.id === HE) ?? lexicon.find(e => e.pos === 'pronoun');
    if (!ctx.choice || !he) return { lexicon, roots: [] };
    const { colexLemmas, ...model } = plainEntry(he);          // "he" may also be the word for "she" and "it"
    const { root, today } = lateWords({ ...ctx, stream: 'logophor' }), protoForm = root();
    const entry = { ...model, id: LOGOPHOR, lemma: 'logophoric pronoun', gloss: undefined, features: { person: 3, number: 'singular', role: 'subject' }, tags: ['third_person', 'singular', 'logophoric'], protoForm, form: today(protoForm) };
    return { lexicon: [...lexicon, entry], roots: [entry] };
}

// ---- what the pages and the exports say ----
export const describeLogophor = has => has
    ? 'In reported speech and thought a pronoun of its own stands for the person who speaks or thinks: in “he said that he came” the second “he” is that word if the two are the same person, the ordinary “he” if they are not. It is never left out.'
    : 'There is no logophoric pronoun: “he said that he came” does not tell whether the two are the same person.';
