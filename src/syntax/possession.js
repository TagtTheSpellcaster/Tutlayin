// Predicative possession: how a language says "I have a dog". One strategy for each language, drawn from the seed.
//   have         a transitive verb: the possessor is the subject, the thing possessed the object
//   dative       "to me exists a dog"
//   locative     "at me exists a dog"
//   genitive     "my dog exists": one noun phrase, the subject
//   comitative   "I exist with a dog"
//   topic        "I, a dog exists": the possessor comes first, without a mark of its role (with the topic marker, if the language has one)
// All but the first use the verb "exist", which does not depend on what the language does with the copula; the verb "have" is then not in the
// lexicon. Templates and stories always say "have" and the realiser asks this module for the clause of the language. Pure, no DOM.
import { rng } from '../core/rng.js';

// Shares by morphological type, in per cent: estimates. The mean over the genres was compared with chapter 117 of WALS.
export const POSSESSION_SHARES = Object.freeze({
    isolating: Object.freeze({ have: 30, dative: 5, locative: 5, genitive: 0, comitative: 25, topic: 35 }),
    agglutinative: Object.freeze({ have: 20, dative: 15, locative: 15, genitive: 20, comitative: 20, topic: 10 }),
    fusional: Object.freeze({ have: 40, dative: 25, locative: 15, genitive: 5, comitative: 15, topic: 0 })
});
export const HAVE = 'verb.have';
const HAVE_REFS = new Set([HAVE, 'have:verb']), EXIST = 'verb.exist';
const ROLE = Object.freeze({
    dative: { adp: 'to:adposition', case: 'dative' }, locative: { adp: 'at:adposition', case: 'locative' },
    genitive: { adp: 'of:adposition', case: 'genitive' }, comitative: { adp: 'with:adposition', case: 'instrumental' }
});

export function choosePossession(spec) {
    let x = rng(`${spec.seed}|possession`)() * 100;
    for (const [strategy, share] of Object.entries(POSSESSION_SHARES[spec.morphology])) if ((x -= share) < 0) return strategy;
    return 'have';
}
// What can be done with this dictionary: the strategy needs "exist" and its adposition (cases too: "me" and "you" always take the adposition).
export function availablePossession(strategy, index) {
    return strategy === 'have' || (index.resolve(EXIST) && (!ROLE[strategy] || index.resolve(ROLE[strategy].adp))) ? strategy : 'have';
}

const only = np => np && !np.and && typeof np.head === 'string' ? np.head : null;
const OBJECT_FORM = { 'pronoun.first_person_singular': 'pronoun.first_person_singular_object', 'pronoun.second_person_singular': 'pronoun.second_person_singular_object' };
const phrase = (strategy, np) => ({ ...ROLE[strategy], np: OBJECT_FORM[only(np)] ? { ...np, head: OBJECT_FORM[only(np)] } : np });
const OWN = {
    'pronoun.first_person_singular': 'my:determiner', 'pronoun.second_person_singular': 'your:determiner', 'pronoun.second_person_plural': 'your:determiner',
    'pronoun.third_person_singular_male': 'his:determiner', 'pronoun.third_person_singular_female': 'her:determiner', 'pronoun.third_person_singular_neutral': 'its:determiner',
    'pronoun.first_person_plural': 'our:determiner', 'pronoun.third_person_plural': 'their:determiner'
};

export const saysHave = template => HAVE_REFS.has(template.V?.head);

// The clause of the language for a template with "have": { template, gap, strategy }. In the template of a dative, locative or topic clause
// S is the thing possessed (the verb agrees with it) and P the possessor; the realiser puts them where "have" has its object and its subject.
// gap: the argument a relative clause or an infinitive leaves out (S or O of "have"), translated to the new template.
export function possessiveClause(template, strategy, gap = null) {
    const { S: possessor, O: possessed, ...rest } = template;
    if (template.mood === 'imperative') strategy = 'comitative';                       // "have courage!": only there is the hearer the subject
    // nothing to attach the possessor or the "with" to ("what do you have?"), or a thing that has another possessor already
    if (!possessed && ['genitive', 'comitative'].includes(strategy)) strategy = 'locative';
    if (strategy === 'genitive' && possessor && (possessed.poss || possessed.gen || possessed.and || possessed.dem || possessed.quant)) strategy = 'locative';
    const base = { ...rest, V: { ...template.V, head: EXIST } };
    if (strategy === 'comitative') return { strategy, gap, template: { ...base, ...(possessor ? { S: possessor } : {}), O: { ...ROLE.comitative, np: possessed } } };
    if (strategy === 'genitive') {
        const own = OWN[only(possessor)], { det, ...bare } = possessed;                // "my dog", never "a my dog"
        const S = !possessor ? possessed : own ? { ...bare, poss: own, ...(possessor.we === 'inclusive' ? { ourInclusive: true } : {}) } : { ...possessed, gen: possessor };
        return { strategy, gap: null, template: { ...base, S } };
    }
    const P = possessor && (strategy === 'topic' ? possessor : phrase(strategy, possessor));
    return { strategy, gap: gap === 'O' ? 'S' : null, template: { ...base, ...(possessed ? { S: possessed } : {}), ...(P ? { P } : {}) } };
}

export function describePossession(strategy, spec, model, topicMarker = false) {
    const has = c => model.cases.includes(c) && (spec.relations !== 'mixed' || c === 'genitive');
    const marked = s => has(ROLE[s].case) ? `the ${ROLE[s].case}` : `the word “${ROLE[s].adp.split(':')[0]}”`;
    const persons = s => has(ROLE[s].case) ? ` (“me” and “you” take the word “${ROLE[s].adp.split(':')[0]}” instead)` : '';
    const agree = spec.morphology === 'isolating' ? '' : ' The verb agrees with the thing possessed.';
    return {
        have: 'Possession is expressed with the verb “have”: the possessor is the subject and the thing possessed is the object.',
        dative: `There is no verb “have”: one says “to me exists a dog”. The possessor is marked with ${marked('dative')}${persons('dative')} and stands in the place of a subject.${agree}`,
        locative: `There is no verb “have”: one says “at me exists a dog”. The possessor is marked with ${marked('locative')}${persons('locative')} and stands in the place of a subject.${agree}`,
        genitive: `There is no verb “have”: one says “my dog exists”. The possessor belongs to the noun phrase of the thing possessed, which is the subject.${agree}`,
        comitative: `There is no verb “have”: one says “I exist with a dog”. The possessor is the subject; the thing possessed is marked with ${marked('comitative')}, like a companion or an instrument.`,
        topic: `There is no verb “have”: one says “I, a dog exists”. The possessor comes first, ${topicMarker ? 'followed by the topic marker' : 'without any mark of its role'}; the thing possessed is the subject.${agree}`
    }[strategy];
}
