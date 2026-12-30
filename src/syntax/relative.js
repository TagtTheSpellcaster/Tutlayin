// Relative clauses. One strategy for each language, drawn from the seed:
//   adnominal     next to the noun, which is missing inside it: "the man that sees the dog is here"; before the noun where the verb follows the object
//   correlative   in front of the sentence, with the noun inside it and "which" before the noun; "that" takes it up in the main clause:
//                 "which man sees the dog, that is here"
// Templates say { head, rel: { role, clause } }; correlate() makes a correlative of it. Pure, no DOM.
import { rng } from '../core/rng.js';
import { THIS, THAT } from '../morphology/demonstratives.js';

// Shares of the correlative, in per cent: estimates. The mean over the genres was compared with GB330 of Grambank.
export const CORRELATIVE_SHARES = Object.freeze({ OV: 20, VO: 5 });
export const WHICH = 'function.which', RELATIVISER = 'function.that_relative';
const objectFirst = spec => spec.order.indexOf('O') < spec.order.indexOf('V');

export const chooseRelative = spec => rng(`${spec.seed}|relative`)() * 100 < CORRELATIVE_SHARES[objectFirst(spec) ? 'OV' : 'VO'] ? 'correlative' : 'adnominal';
export const availableRelative = (system, index) => system === 'correlative' && !(index.byId.has(WHICH) && (index.byId.has(THAT) || index.byId.has(THIS))) ? 'adnominal' : system;

// The template with its relative clauses in `fronted` and a demonstrative in their place, or null if it has none. The demonstrative has the gender
// of the noun (`like`). oneTerm: the language has "this" only.
export function correlate(template, oneTerm) {
    const fronted = [], out = { ...template };
    const take = np => {
        if (!np?.rel) return np;
        const { rel, det, dem, ...noun } = np;
        fronted.push({ ...rel.clause, [rel.role]: { ...noun, which: true } });
        return { head: oneTerm ? THIS : THAT, like: np.head, ...(np.number ? { number: np.number } : {}) };
    };
    for (const k of ['S', 'O', 'A', 'B']) if (template[k]) out[k] = template[k].adp ? { ...template[k], np: take(template[k].np) } : take(template[k]);
    return fronted.length ? { ...out, fronted } : null;
}

// ---- what the pages and the exports say ----
export function describeRelative(system, spec, oneTerm) {
    if (system === 'correlative') return `A relative clause opens the sentence and keeps the noun inside it, after the word “which”; “${oneTerm ? 'this' : 'that'}” takes the noun up in the main clause: “which man ${objectFirst(spec) ? 'the dog sees' : 'sees the dog'}, ${oneTerm ? 'this' : 'that'} is here”.`;
    return objectFirst(spec) ? 'A relative clause stands before the noun and is closed by the word “that”: “the dog sees that man”.' : 'A relative clause follows the noun and is opened by the word “that”: “the man that sees the dog”.';
}
