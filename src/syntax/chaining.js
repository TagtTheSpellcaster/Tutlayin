// Clause chains: several clauses in a row of which only the last has a finite verb, "forest-to going, wolf seeing, he ran". The others have the
// converb (subordination.js), so only agglutinative languages with a converb have chains. One system for each language, drawn from the seed:
//   null     no chains: a converb joins one reduced clause to the main one
//   same     the clauses of a chain have the same subject
//   switch   the subject may change, and the verb says so ("switch reference"): the converb if the next clause has the same subject, a suffix of its
//            own, after the person of the subject, if it has another
// The reduced clauses come first in every word order. Chains are seen in the stories, where neighbouring lines are joined (../discourse/texts.js):
// a template carries them in `chain`. Pure, no DOM.
import { rng } from '../core/rng.js';
import { createAffixFactory } from '../phonology/words.js';

// Shares of the languages with a converb, in per cent: estimates. The means over the genres were compared with GB150 and GB151 of Grambank.
export const CHAIN_SHARES = Object.freeze({ OV: 75, VO: 20 });
export const SWITCH_SHARE = 60;
export const LONGEST = 3;                       // clauses in a chain, the finite one included
export const DIFFERENT = 'different subject';   // key of the suffix in affixes.subordinators

export function chooseChaining(spec, subordination) {
    const r = rng(`${spec.seed}|chaining`), a = r() * 100, b = r() * 100, objectFirst = spec.order.indexOf('O') < spec.order.indexOf('V');
    if (!subordination.converb || a >= CHAIN_SHARES[objectFirst ? 'OV' : 'VO']) return null;
    return b < SWITCH_SHARE ? 'switch' : 'same';
}

// The suffix in the mother's sounds, { [DIFFERENT]: form }, or null
export const chainEnding = (spec, chaining, reserved) => chaining === 'switch' ? { [DIFFERENT]: createAffixFactory({ ...spec, seed: `${spec.seed}|chaining` }, reserved)() } : null;
export const withChainEnding = (affixes, ending) => ending ? { ...affixes, subordinators: { ...affixes.subordinators, ...ending } } : affixes;

// ---- what the pages and the exports say ----
export function describeChaining(chaining, spec) {
    if (spec.morphology !== 'agglutinative') return null;
    if (!chaining) return 'There are no chains of clauses: a sentence that tells several events has a finite verb for each.';
    return `Events that follow one another are told in a chain of clauses: only the last verb has tense, the others have a suffix instead. ${chaining === 'switch' ? 'The suffix says whether the next clause has the same subject (the converb) or a different one; before the second there is the person of the subject.' : 'All the clauses of a chain have the same subject, and their verbs are converbs.'}`;
}
