// Where the phrases of place, source, means and the like, the recipient and the adverbs stand in a clause: slots A and B of a template.
//   after    after verb and object: every language where the verb precedes the object, and some of the others: "sleeps house in"
//   before   before the object, or before the verb if there is none: "house in sleeps", "house in bread eats"
// One order for each language, drawn from the seed. Until 1.57.0 they stood last in every language. Pure, no DOM.
import { rng } from '../core/rng.js';

// Languages where the object precedes the verb and these phrases do too, in per cent. After WALS 84: 298 of 342 (87).
export const BEFORE_SHARE = 85;
const objectFirst = spec => spec.order.indexOf('O') < spec.order.indexOf('V');

export function chooseAdjuncts(spec) {
    const x = rng(`${spec.seed}|adjuncts`)() * 100;
    return objectFirst(spec) && x < BEFORE_SHARE ? 'before' : 'after';
}

// places: the slots of subject, verb and object (O+ and V+ with serial verbs) in the order of the language; moved: the slots of these phrases.
export function placeAdjuncts(places, moved, system) {
    if (system !== 'before') return [...places, ...moved];
    const at = places.findIndex(k => k.startsWith('O') || k.startsWith('V'));
    return [...places.slice(0, at), ...moved, ...places.slice(at)];
}

// ---- what the pages and the exports say ----
export function describeAdjuncts(system, spec) {
    if (system === 'before') return 'Phrases of place, source and means, the recipient and adverbs stand before the object, or before the verb where there is no object: “the house in sleeps”, “the house in bread eats”.';
    return objectFirst(spec) ? 'Phrases of place, source and means, the recipient and adverbs follow the verb, although the object precedes it: “bread eats the house in”.'
        : 'Phrases of place, source and means, the recipient and adverbs follow the verb and its object: “eats bread in the house”.';
}
