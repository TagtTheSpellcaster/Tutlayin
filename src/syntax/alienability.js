// Inalienable possession: whether "my hand", "my mother" are built like "my dog". Drawn from the seed.
//   none   one construction for every noun
//   both   kinship terms and body parts have a construction of their own
//   kin    only kinship terms
//   body   only body parts
// The inalienable noun has the shorter construction. The realiser (realize.js) builds the phrases:
//   isolating       "I hand", "man hand": the possessor stands next to the noun; the others keep "my dog", "dog of man"
//   agglutinative   "hand-my", "man hand-his": the possessor suffix is only on these nouns; the others have "my dog", "man-GEN dog"
// Fusional languages make no distinction. Pure, no DOM.
import { rng } from '../core/rng.js';
import { PRONOUN_IDS } from '../morphology/pronouns.js';

// Languages that make the distinction, in per cent of each morphological type: estimates. The mean over the genres was compared with chapter 59 of WALS.
export const ALIENABILITY_SHARES = Object.freeze({ isolating: 45, agglutinative: 55, fusional: 0 });
// Which nouns are inalienable in those languages, in per cent: estimates.
export const INALIENABLE_SHARES = Object.freeze({ both: 60, kin: 25, body: 15 });

// The lists are closed: the domains "family" and "body" also hold matchmakers, childbirth and hairdressers.
const KIN_GROUPS = new Set(['kinship']), BODY_GROUPS = new Set(['body_parts']);
const KIN = new Set([
    ...['elder_sister', 'younger_sister', 'sister_in_law', 'mother_in_law', 'daughter_in_law', 'stepmother', 'great_aunt', 'great_grandmother'].map(x => `family.${x}`),
    ...['grandparent', 'grandchild', 'nephew', 'niece'].map(x => `society.${x}`), 'body.granddaughter'
]);
const BODY = new Set(['body.brow', 'body.eyebrow', 'body.eyelid']);

export function chooseAlienability(spec) {
    const r = rng(`${spec.seed}|alienability`), distinct = r() * 100 < ALIENABILITY_SHARES[spec.morphology];
    let x = r() * 100;
    if (!distinct) return 'none';
    for (const [which, share] of Object.entries(INALIENABLE_SHARES)) if ((x -= share) < 0) return which;
    return 'both';
}

const isKin = e => KIN_GROUPS.has(e.group) || KIN.has(e.id), isBodyPart = e => BODY_GROUPS.has(e.group) || BODY.has(e.id);
export const isInalienable = (entry, which) => entry.pos === 'noun' && ((['both', 'kin'].includes(which) && isKin(entry)) || (['both', 'body'].includes(which) && isBodyPart(entry)));

// The pronoun that stands for a possessive word: "I hand" for "my hand".
const P = 'pronoun.', PRONOUN = {
    'function.my': `${P}first_person_singular`, 'function.your': `${P}second_person_singular`, 'function.his': `${P}third_person_singular_male`,
    'function.her': `${P}third_person_singular_female`, 'function.its': `${P}third_person_singular_neutral`, 'function.our': `${P}first_person_plural`,
    [PRONOUN_IDS.ourInclusive]: PRONOUN_IDS.inclusive, 'function.their': `${P}third_person_plural`
};
export const pronounFor = possessive => PRONOUN[possessive.id] ?? null;

// A noun to show the possessor suffixes on: `noun`, unless this language does not put them on it.
const EXAMPLES = ['family.mother', 'family.father', 'body.hand', 'body.head', 'family.child', 'body.eye'];
export function suffixedNoun(noun, lexicon, which) {
    if (which === 'none' || (noun && isInalienable(noun, which))) return noun;
    const found = lexicon.filter(e => isInalienable(e, which));
    return EXAMPLES.map(id => found.find(e => e.id === id)).find(Boolean) ?? found[0] ?? null;
}

const NOUNS = { both: 'kinship terms and body parts', kin: 'kinship terms', body: 'body parts' };
const SAMPLE = { both: ['hand', 'dog'], kin: ['mother', 'dog'], body: ['hand', 'dog'] };
export const inalienableNouns = which => NOUNS[which] ?? null;
export function describeAlienability(which, spec, model) {
    if (which === 'none') return 'The possessor is expressed in the same way with every noun: “my hand” is built like “my dog”.';
    const first = spec.order.indexOf('O') < spec.order.indexOf('V');                // the possessor that is a noun comes first in head-final languages
    const [own, other] = SAMPLE[which], nouns = NOUNS[which], rest = which === 'both' ? '' : ` ${which === 'kin' ? 'Body parts' : 'Kinship terms'} count among the other nouns.`;
    if (spec.morphology === 'isolating') return `Possession is inalienable with ${nouns}: the possessor stands next to the noun and nothing joins them, “I ${own}”, “${first ? `man ${own}` : `${own} man`}”. The other nouns take the words “my” and “of”: “my ${other}”, “${first ? `man of ${other}` : `${other} of man`}”.${rest}`;
    const genitive = model.cases.includes('genitive') ? 'a possessor in the genitive' : 'the word “of”';
    return `Possession is inalienable with ${nouns}: they take the possessor suffixes, “${own}-my”, also when the possessor is a noun, which then has no ending of its own: “${first ? `man ${own}-his` : `${own}-his man`}”. The other nouns take separate words, “my ${other}”, or ${genitive}.${rest}`;
}
