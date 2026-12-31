// Auxiliary verbs: verbs that carry tense and person for another one, which is then a bare stem ("I have-1SG eat"). Drawn from the seed, a draw
// for each function; isolating languages have none, since their words do not inflect. Where there is no auxiliary the function has a suffix
// (agglutinative languages) or a word that does not inflect.
//   perfect       "have" where the language has that verb, otherwise "be"
//   progressive   "be" or "stay"; never "be" if the perfect has it, or the two would be the same
//   future        "go" or a verb of its own. Not "want": "I will eat" would be "I want to eat"
//   ability       the word "can", which becomes a verb
//   negation      a negative verb, as in Finnish
//   necessity     the word "must", which becomes a verb
// Several of them stand in this order, from the outside: negation, future, ability, aspect; only the outermost is finite. With "must" the order is
// future, necessity, negation, ability, aspect: "must not" forbids (that something is not necessary is said with the verb "need"). They precede the main
// verb where the verb precedes the object and follow it otherwise. The object, voice and the reflexive stay on the main verb. Pure, no DOM.
import { rng } from '../core/rng.js';
import { lateWords, plainEntry } from '../morphology/late-words.js';

// Shares by morphological type, in per cent: estimates.
export const AUXILIARY_SHARES = Object.freeze({
    agglutinative: Object.freeze({ perfect: 20, progressive: 25, future: 10, ability: 15, negation: 8, necessity: 15 }),
    fusional: Object.freeze({ perfect: 60, progressive: 50, future: 25, ability: 50, negation: 3, necessity: 50 })
});
export const PROGRESSIVE_BE = 60, FUTURE_GO = 60;
export const NEGATIVE_VERB = 'grammar.negative_verb', FUTURE_VERB = 'grammar.future_auxiliary';
export const MUST = 'function.must';
const CAN = 'function.can', BE = 'verb.be', HAVE = 'verb.have', STAY = 'verb.stay', GO = 'verb.go';
export const NO_AUXILIARIES = Object.freeze({ perfect: null, progressive: null, future: null, ability: null, negation: null, necessity: null });
export const FUNCTIONS = Object.freeze(Object.keys(NO_AUXILIARIES));

// { function: id of the verb, or null }. index: the lexicon; possession: how the language says "have" (possession.js)
export function chooseAuxiliaries(spec, index, possession) {
    const shares = AUXILIARY_SHARES[spec.morphology];
    if (!shares) return NO_AUXILIARIES;
    const r = rng(`${spec.seed}|auxiliaries`), drawn = f => r() * 100 < shares[f];
    // always the same draws; necessity came later (2.2.0) and is the last, so that the others stay as they were
    const draw = Object.fromEntries(FUNCTIONS.filter(f => f !== 'necessity').map(f => [f, drawn(f)])), a = r() * 100, b = r() * 100, must = drawn('necessity');
    const has = id => index.byId.has(id), first = ids => ids.find(id => id && has(id)) ?? null;
    const perfect = draw.perfect ? first([possession === 'have' && HAVE, BE]) : null;
    const progressive = draw.progressive ? first([perfect !== BE && a < PROGRESSIVE_BE && BE, STAY, perfect !== BE && BE]) : null;
    return Object.freeze({
        perfect, progressive,
        future: draw.future ? (b < FUTURE_GO && has(GO) ? GO : FUTURE_VERB) : null,
        ability: draw.ability && has(CAN) ? CAN : null,
        negation: draw.negation ? NEGATIVE_VERB : null,
        necessity: must && has(MUST) ? MUST : null
    });
}
// A function whose verb is not in the lexicon (a language put together by hand) has no auxiliary.
export const availableAuxiliaries = (aux, index) => Object.freeze(Object.fromEntries(FUNCTIONS.map(f => [f, aux[f] && index.byId.has(aux[f]) ? aux[f] : null])));
export const hasAuxiliaries = aux => FUNCTIONS.some(f => aux[f]);

// The particles nothing uses any more.
const PARTICLES = { perfect: 'grammar.perfect_marker', progressive: 'grammar.progressive_marker', negation: 'logic.not' };
export const replacedByAuxiliary = (id, aux) => Object.entries(PARTICLES).some(([f, particle]) => particle === id && aux[f]);

// Gives a finished lexicon the verbs that are not in the dictionary, makes verbs of "can" and "must" and takes out the particles.
// ctx: { choice, spec (mother), motherForms, taken, convert }
export function addAuxiliaries(lexicon, ctx) {
    const { choice } = ctx, wanted = [choice.negation && [NEGATIVE_VERB, 'not'], choice.future === FUTURE_VERB && [FUTURE_VERB, 'will']].filter(Boolean);
    if (!hasAuxiliaries(choice)) return { lexicon, roots: [] };
    const model = plainEntry(lexicon.find(e => e.pos === 'verb') ?? lexicon[0]), { root, today } = lateWords({ ...ctx, stream: 'auxiliaries' });
    const roots = wanted.map(([id, lemma]) => {
        const protoForm = root();
        return { ...model, id, lemma, gloss: undefined, pos: 'verb', domain: 'grammar', group: 'auxiliary', tier: 'core', region: [], culture: [], biome: [], era: [], tags: [], features: {}, relations: {}, auxiliary: true, protoForm, form: today(protoForm) };
    });
    const kept = lexicon.filter(e => !replacedByAuxiliary(e.id, choice)).map(e => [choice.ability, choice.necessity].includes(e.id) ? { ...e, pos: 'verb', auxiliary: true } : e);
    return { lexicon: [...kept, ...roots], roots };
}

// The affix table without the endings an auxiliary replaces.
const SUFFIXES = { ability: 'potential', negation: 'negation' };
export function withoutReplaced(affixes, aux) {
    const { verb, classOverlays: ov } = affixes;
    if (!verb || !hasAuxiliaries(aux)) return affixes;
    const past = v => { if (!v || !aux.future) return v; const out = { ...v }; for (const k of ['tense', 'fused']) if (out[k]) { const { future, ...rest } = out[k]; out[k] = rest; } return out; };
    const own = { ...past(verb) };
    for (const [f, key] of Object.entries(SUFFIXES)) if (aux[f]) own[key] = '';
    if (own.aspect) own.aspect = Object.fromEntries(Object.entries(own.aspect).map(([k, x]) => [k, aux[k] ? '' : x]));
    return { ...affixes, verb: own, ...(ov?.verb ? { classOverlays: { ...ov, verb: ov.verb.map(past) } } : {}) };
}
export const withoutFutureStems = suppletion => Object.fromEntries(Object.entries(suppletion).map(([id, { future, ...rest }]) => [id, rest]).filter(([, o]) => Object.keys(o).length));

// ---- what the pages and the exports say ----
// Fusional verbs have endings for tense and person only: what is said with words that do not inflect.
export function describeFusionalVerb(aux) {
    const words = [!aux.negation && 'negation', !aux.ability && 'ability', !aux.necessity && 'necessity', !aux.progressive && 'the progressive', !aux.perfect && 'the perfect', 'the optative'].filter(Boolean), last = words.pop();
    const text = words.length ? `${words.join(', ')} and ${last} are separate words` : `${last} is a separate word`;
    return `Fusional verbs: one portmanteau ending per tense, person and number. ${text[0].toUpperCase()}${text.slice(1)} that ${words.length ? 'do' : 'does'} not inflect; the imperative is the bare stem.`;
}
const NAMES = { [BE]: 'the verb “be”', [HAVE]: 'the verb “have”', [STAY]: 'the verb “stay”', [GO]: 'the verb “go”', [CAN]: 'the verb “can”', [MUST]: 'the verb “must”', [NEGATIVE_VERB]: 'a negative verb', [FUTURE_VERB]: 'a verb of its own' };
export function describeAuxiliaries(aux, spec, questions) {
    if (spec.morphology === 'isolating') return null;
    if (!hasAuxiliaries(aux)) return 'There are no auxiliary verbs.';
    const list = FUNCTIONS.filter(f => aux[f]).map(f => `${f} with ${NAMES[aux[f]]}`), objectFirst = spec.order.indexOf('O') < spec.order.indexOf('V');
    return [`Auxiliary verbs: ${list.join(', ')}. The auxiliary takes the endings of tense and person and stands ${objectFirst ? 'after' : 'before'} the main verb, which is a bare stem.`,
        list.length > 1 ? 'Where there are several, only the outermost takes the endings.' : '',
        questions?.system === 'inversion' ? 'In yes/no questions the auxiliary alone comes before the subject.' : ''].filter(Boolean).join(' ');
}
export function describeNecessity(aux, spec) {
    const objectFirst = spec.order.indexOf('O') < spec.order.indexOf('V');
    const form = aux.necessity ? `“Must” is an auxiliary verb: it takes the endings of tense and person and stands ${objectFirst ? 'after' : 'before'} the main verb, which is a bare stem.` : '“Must” is a word that does not inflect and stands before the verb.';
    return `${form} With “not” it forbids: in “you must not eat” the obligation is not to eat. That something is not necessary is said with the verb “need”: “you do not need to eat”.`;
}
