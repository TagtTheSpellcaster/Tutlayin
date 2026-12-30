// Determiners: which of them agree with the noun, and where the definite article stands.
//   agreement  a hierarchy: definite article -> demonstrative -> adjective. If one agrees, so does everything to its right (adjectives always
//              do). Low numerals (1, or 1 and 2) follow the demonstrative in fusional languages. Isolating languages have no agreement.
//   article    before the noun, or after it as a suffix on the noun or as a separate word. Only the definite article can follow the noun.
// In fusional languages a determiner takes the endings of the adjectives, except in the unmarked cell (singular of the base case), where
// the adjectives have no ending in any gender: there every gender but the first has an ending that only determiners have.
// Pure and deterministic, own random streams, no DOM.
import { rng } from '../core/rng.js';
import { createAffixFactory } from '../phonology/words.js';

export const ARTICLE_AGREES = { fusional: 0.85, agglutinative: 0.15, isolating: 0 };
export const DEMONSTRATIVE_AGREES = { fusional: 0.6, agglutinative: 0.4, isolating: 0 };   // when no article agrees
export const POSTPOSED = { before: 0.25, after: 0.4 };        // by the position of the adjective
export const POSTPOSED_SUFFIX = 0.7;

const hasDefinite = spec => ['both', 'definite'].includes(spec.articles), hasIndefinite = spec => ['both', 'indefinite'].includes(spec.articles);

export function chooseDeterminers(spec, model) {
    const r = rng(`${spec.seed}|determiners`);
    const article = r(), demonstrative = r(), two = r(), after = r(), suffix = r();       // always the same draws, whatever they are used for
    const fusional = spec.morphology === 'fusional';
    const something = spec.genders.length > 0 || spec.numbers.length > 1 || model.cases.length > 0;
    const drawn = something && article < ARTICLE_AGREES[spec.morphology];
    const definite = drawn && hasDefinite(spec), indefinite = drawn && fusional && hasIndefinite(spec);
    const dem = definite || indefinite || (something && demonstrative < DEMONSTRATIVE_AGREES[spec.morphology]);
    const postposed = hasDefinite(spec) && after < POSTPOSED[spec.adjPosition];
    return Object.freeze({
        agree: Object.freeze({ definite, indefinite, demonstrative: dem, numerals: dem && fusional && (spec.genders.length || model.cases.length) ? (two < 0.5 ? 1 : 2) : 0 }),
        article: !hasDefinite(spec) ? null : !postposed ? 'before' : spec.morphology !== 'isolating' && suffix < POSTPOSED_SUFFIX ? 'suffix' : 'after'
    });
}

// The endings only determiners have, in the mother language: { feminine: 'a', neuter: 'od' }. Empty where nothing needs them.
export function determinerEndings(spec, choice, reserved) {
    if (spec.morphology !== 'fusional' || !choice.agree.demonstrative) return {};
    const make = createAffixFactory({ ...spec, seed: `${spec.seed}|determiners` }, reserved);
    return Object.fromEntries(spec.genders.slice(1).map(g => [g, make()]));
}

// The features inflect() needs for a determiner of this kind next to a noun, or {} if it does not agree.
// kind: definite | indefinite | demonstrative | a number (the numeral)
export function agreementOf(kind, determiners, { gender = null, number = 'singular', case: c = null } = {}) {
    const a = determiners?.agree;
    if (!a || !(typeof kind === 'number' ? kind >= 1 && kind <= a.numerals : a[kind])) return {};
    return { agree: true, gender, number, case: c };
}

const listText = list => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
export const agreeingKinds = d => [d.agree.definite && d.agree.indefinite ? 'the articles' : d.agree.definite ? 'the definite article' : d.agree.indefinite ? 'the indefinite article' : null,
    d.agree.demonstrative ? 'the demonstratives' : null, d.agree.numerals === 2 ? 'the numerals one and two' : d.agree.numerals ? 'the numeral one' : null].filter(Boolean);

// The facts in plain sentences: guide, description, tables and exports.
export function describeDeterminers(d, spec, model) {
    if (!d) return { agreement: '', article: '' };
    const cats = [spec.genders.length ? 'gender' : null, spec.numbers.length > 1 ? 'number' : null, model.cases.length ? 'case' : null].filter(Boolean);
    const who = agreeingKinds(d), text = listText(who), one = who.length === 1 && !/s$/.test(who[0]);
    return {
        agreement: who.length ? `${text[0].toUpperCase()}${text.slice(1)} ${one ? 'agrees' : 'agree'} with the noun in ${listText(cats)}.` : `${spec.articles === 'none' ? 'Demonstratives' : 'Articles, demonstratives'} and numerals do not agree with the noun.`,
        article: d.article === 'suffix' ? `The definite article is a suffix on the noun, -${d.form}, after the endings for number and case.` : d.article === 'after' ? `The definite article is a separate word, ${d.form}, after the noun and its adjective.` : d.article === 'before' ? 'The definite article stands before the noun.' : ''
    };
}
