// Comparison: how a language says "the road is longer than the river". One system for each language, drawn from the seed.
//   locational   the standard is a point of departure: "longer from the river" (the ablative where there is one, otherwise the word "from")
//   than         a word that has no other use: "longer than the river"
//   exceed       a second verb: "the road long exceed the river" (isolating only, where verbs follow one another freely)
//   conjoined    two clauses side by side: "the road is long, the river is short"
// In the last two the adjective is plain: the language has no comparative suffix and no comparative from another root ("better").
// Templates always say an adjective in the comparative with "than"; the realiser asks this module for the clause of the language. Pure, no DOM.
import { rng } from '../core/rng.js';
import { lateWords, plainEntry } from '../morphology/late-words.js';

// Shares by morphological type, in per cent: estimates. The means over the genres were compared with chapter 121 of WALS.
export const COMPARISON_SHARES = Object.freeze({
    isolating: Object.freeze({ locational: 20, than: 5, exceed: 55, conjoined: 20 }),
    agglutinative: Object.freeze({ locational: 60, than: 15, exceed: 0, conjoined: 25 }),
    fusional: Object.freeze({ locational: 45, than: 45, exceed: 0, conjoined: 10 })
});
export const THAN = 'function.than', EXCEED = 'grammar.exceed';
const THAN_REFS = new Set([THAN, 'than:conjunction']), FROM = 'from:adposition';

export function chooseComparison(spec) {
    let x = rng(`${spec.seed}|comparison`)() * 100;
    for (const [system, share] of Object.entries(COMPARISON_SHARES[spec.morphology])) if ((x -= share) < 0) return system;
    return 'than';
}
const hasAblative = (spec, model) => ['cases', 'ergative'].includes(spec.relations) && model.cases.includes('ablative');
// "From" is needed even with an ablative: "me" and "you" always take the adposition.
export const availableComparison = (system, index) => system === 'locational' && !index.resolve(FROM) ? 'than' : system;
export const hasDegree = system => system === 'locational' || system === 'than';
// The irregular stems without the comparatives.
export const withoutComparatives = suppletion => Object.fromEntries(Object.entries(suppletion).map(([id, { comparative, ...rest }]) => [id, rest]).filter(([, o]) => Object.keys(o).length));

// Gives a finished lexicon the verb "exceed" where the language compares with it. ctx: { choice, spec (mother), motherForms, taken, convert }
export function addExceed(lexicon, ctx) {
    if (ctx.choice !== 'exceed') return { lexicon, roots: [] };
    const model = plainEntry(lexicon.find(e => e.pos === 'verb') ?? lexicon[0]), { root, today } = lateWords({ ...ctx, stream: 'comparison' }), protoForm = root();
    const entry = { ...model, id: EXCEED, lemma: 'exceed', pos: 'verb', domain: 'grammar', group: 'degree', tier: 'core', region: [], culture: [], biome: [], era: [], tags: [], features: { transitivity: 'transitive' }, relations: {}, protoForm, form: today(protoForm) };
    return { lexicon: [...lexicon, entry], roots: [entry] };
}

// The opposites that make sense in "the road is long, the river is short"; without one the second clause is a negation: "the river is not wooden".
const PAIRS = [['large', 'small'], ['big', 'small'], ['long', 'short'], ['tall', 'short'], ['good', 'bad'], ['high', 'low'], ['strong', 'weak'], ['fast', 'slow'], ['old', 'new'], ['old', 'young'],
    ['heavy', 'light'], ['hot', 'cold'], ['wide', 'narrow'], ['deep', 'shallow'], ['rich', 'poor'], ['hard', 'soft'], ['thick', 'thin'], ['bright', 'dark'], ['wise', 'foolish'],
    ['brave', 'cowardly'], ['clean', 'dirty'], ['dry', 'wet'], ['full', 'empty'], ['beautiful', 'ugly'], ['sharp', 'blunt'], ['loud', 'quiet']];
export function oppositeOf(entry, index) {
    for (const pair of PAIRS) { const i = pair.indexOf(entry.lemma), other = i < 0 ? null : index.resolve(`${pair[1 - i]}:adjective`); if (other) return other; }
    return null;
}

const SUBJECT_FORM = { 'pronoun.first_person_singular_object': 'pronoun.first_person_singular', 'pronoun.second_person_singular_object': 'pronoun.second_person_singular' };
const isComparative = t => t.O?.degree === 'comparative' && THAN_REFS.has(t.A?.adp);

// The clause of the language for a template with "than": { template }, or { pairs } where two clauses are compared: a template for each adjective,
// with the second clause in `beside`. alternatives: the entries of the adjectives.
export function comparisonClause(template, system, alternatives, index) {
    if (!isComparative(template)) return { template };
    const { A, ...rest } = template, { degree, ...plain } = template.O;
    if (system === 'locational') return { template: { ...template, A: { adp: FROM, case: 'ablative', np: A.np } } };
    if (system === 'than') return { template: { ...template, A: { adp: THAN, np: A.np } } };
    if (system === 'exceed') return { template: { ...template, O: plain, A: { adp: EXCEED, np: A.np } } };
    const S = { ...A.np, head: SUBJECT_FORM[A.np.head] ?? A.np.head }, V = template.V;
    return { pairs: alternatives(template.O.head).map(e => {
        const other = oppositeOf(e, index), { q, coord, initial, ...clause } = rest;
        return { ...rest, O: { ...plain, head: e.id }, beside: { ...clause, S, V: other ? V : { ...V, neg: !V?.neg }, O: { ...plain, head: (other ?? e).id } } };
    }) };
}

// ---- what the pages and the exports say ----
export function describeComparison(system, spec, model, affixes) {
    const own = Object.values(affixes.suppletion ?? {}).some(o => o.comparative);
    const degree = `The adjective takes ${affixes.comparative ? `the suffix -${affixes.comparative}` : 'the word “more” before it'}${own ? '; a few adjectives have a comparative from another root, as in “good, better”' : ''}.`;
    const objectFirst = spec.order.indexOf('O') < spec.order.indexOf('V');
    return {
        locational: `What a thing is compared with is marked by ${hasAblative(spec, model) ? 'the ablative case' : 'the word “from”'}: “longer from the river” is “longer than the river”. ${degree}`,
        than: `What a thing is compared with is marked by the word “than”, which has no other use: “longer than the river”. ${degree}`,
        exceed: `One thing exceeds another: “the road long, ${objectFirst ? 'the river exceed' : 'exceed the river'}” is “the road is longer than the river”. The adjective has no comparative.`,
        conjoined: 'Two clauses stand side by side: “the road is long, the river is short” is “the road is longer than the river”. The adjective has no comparative.'
    }[system];
}
