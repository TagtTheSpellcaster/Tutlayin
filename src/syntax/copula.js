// The copula: how a language says "you are my friend", "I am hungry", "the water is here". One system for each language, drawn from the seed.
//   always    the verb "be" in every sentence, as in English
//   nominal   "be" with nouns and places, none with adjectives: "you are my friend", "I hungry" (isolating only)
//   present   none in the present: "I hungry", but "I was hungry" (languages with tense only)
//   never     none at all; "be" is then not in the lexicon (isolating only: elsewhere the tense would be lost)
// In the last two a place is said with "exist" in every tense ("the water exists here") or like a noun ("the water here"): a second draw.
// Templates and stories always say "be" and the realiser asks this module for the verb of the clause. Pure, no DOM.
import { rng } from '../core/rng.js';

// Shares by morphological type, in per cent: estimates. The mean over the genres was compared with chapter 120 of WALS, the share of "exist" with chapter 119.
export const COPULA_SHARES = Object.freeze({
    isolating: Object.freeze({ always: 25, nominal: 35, present: 0, never: 40 }),
    agglutinative: Object.freeze({ always: 50, nominal: 0, present: 50, never: 0 }),
    fusional: Object.freeze({ always: 60, nominal: 0, present: 40, never: 0 })
});
export const PLACE_EXIST_SHARE = 70;
export const BE = 'verb.be';
const BE_REFS = new Set([BE, 'be:verb']), EXIST = 'verb.exist';

export function chooseCopula(spec) {
    const r = rng(`${spec.seed}|copula`);
    let x = r() * 100, system = 'always';
    for (const [name, share] of Object.entries(COPULA_SHARES[spec.morphology])) if ((x -= share) < 0) { system = name; break; }
    const exist = r() * 100 < PLACE_EXIST_SHARE;
    return Object.freeze({ system, place: !['present', 'never'].includes(system) ? 'be' : exist ? 'exist' : 'none' });
}
// Without "exist" in the dictionary a place is said like a noun.
export const availableCopula = (choice, index) => choice.place === 'exist' && !index.resolve(EXIST) ? Object.freeze({ ...choice, place: 'none' }) : choice;

const list = x => x == null ? [] : Array.isArray(x) ? x : [x];
export const saysBe = template => list(template.V?.head).some(h => BE_REFS.has(h));

// What a word says of the subject: a place, a quality (adjectives and quantities) or, for all the rest, what it is. Times go with nouns.
function kindOf(entry) {
    if (!entry) return 'noun';
    if (entry.id === 'interrogative.where') return 'place';
    if (entry.domain === 'time' || entry.group === 'time') return 'noun';
    if (['adverb', 'adposition'].includes(entry.pos)) return 'place';
    return ['adjective', 'determiner', 'numeral'].includes(entry.pos) ? 'quality' : 'noun';
}
const verbFor = (kind, copula) => copula.system === 'always' ? 'be'
    : copula.system === 'nominal' ? (kind === 'quality' ? 'none' : 'be')
    : kind === 'place' ? copula.place : 'none';

// The verb of a clause with "be": [{ verb: 'be' | 'exist' | 'none', heads }]. More than one group when the alternatives of the predicate
// ("she is [here|good]") do not take the same verb: heads are then those of each group.
export function copulaGroups(template, copula, index) {
    const { O, A, initial } = template, one = kind => [{ verb: verbFor(kind, copula) }];
    if (O?.adp) return one('place');
    if (O) {
        const groups = [];
        for (const head of list(O.head)) {
            const verb = verbFor(kindOf(index.resolve(head)), copula), g = groups.find(x => x.verb === verb);
            if (g) g.heads.push(head); else groups.push({ verb, heads: [head] });
        }
        return groups.length ? groups : one('noun');
    }
    if (initial?.length) return one(kindOf(index.resolve(list(initial.at(-1).head)[0])));
    if (A?.adp) return one('place');
    return [{ verb: copula.system === 'never' && index.resolve(EXIST) ? 'exist' : copula.system === 'never' ? 'none' : 'be' }];      // nothing is said of the subject: "it is"
}
// In a language with tense the copula is missing only from a plain statement or question in the present. `host`: a suffix needs a verb to stand on.
export const copulaShown = (template, copula, tense, host) => copula.system === 'present' && (tense !== 'present' || !!template.mood || host);
export const EXIST_REF = EXIST;

export function describeCopula(copula, spec) {
    const place = { be: '', exist: ' A place is said with the verb “exist”: “the water exists here”.', none: ' The same holds for places: “the water here”.' }[copula.place];
    const back = spec.morphology === 'agglutinative' ? 'It is used in the other tenses, and in the present when a suffix needs a verb, as in negation: “I was hungry”, “you are not my friend”.' : 'It is used in the other tenses: “I was hungry”.';
    return {
        always: 'The verb “be” joins the subject to a noun, an adjective or a place, and is never left out.',
        nominal: 'The verb “be” is used with nouns and places, not with adjectives: “you are my friend”, but “I hungry”.',
        present: `There is no verb “be” in the present: “you my friend”, “I hungry”. ${back}${spec.morphology === 'isolating' ? '' : ' Without it a subject pronoun is always expressed.'}${place}`,
        never: `There is no verb “be”: “you my friend”, “I hungry”.${place}`
    }[copula.system];
}
