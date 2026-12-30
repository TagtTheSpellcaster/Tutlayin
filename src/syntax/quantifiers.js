// Quantifiers in a noun phrase: all, many, few, some, every. They never inflect and never take a classifier; they stand on the side of the numerals.
//   all                    outside the determiner or the possessor, the only one that can have one: "all my dogs", "dogs my all"
//   many few some every    where a numeral would stand; no determiner and no possessor
// The noun is plural (where the language shows it), with "every" singular. The same in every language. Pure, no DOM.
export const ALL = 'logic.all', EVERY = 'function.every';
export const QUANTIFIERS = Object.freeze([ALL, 'adjective.many', 'adjective.few', 'logic.some', EVERY]);
export const quantifiedNumber = id => id === EVERY ? 'singular' : 'plural';
export const quantifierSide = numerals => numerals?.config.position === 'after' ? 'after' : 'before';

// ---- what the pages and the exports say ----
export function describeQuantifiers(numerals, spec) {
    const side = quantifierSide(numerals), classifiers = spec.numeralSystem?.classifiers ? ' They take no classifier, unlike the numerals.' : '';
    return `“All”, “many”, “few”, “some” and “every” do not inflect and stand ${side} the noun, like the numerals${side === 'before' ? '' : ': “dogs many”'}. Only “all” goes together with an article, a demonstrative or a possessor, and stands outside it: ${side === 'before' ? '“all my dogs”' : '“my dogs all”'}.${classifiers}`;
}
