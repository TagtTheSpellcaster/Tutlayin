// Sentence realiser. Templates are data (data/sentence-templates.json); this module applies the
// language's word order, adposition vs case marking, articles, adjective position and agreement.
import { apart, pauseBefore, pauseAfter, noPauseAfter, quoted } from '../speech/pauses.js';
import { norm } from '../core/text.js';
import { label } from '../lexicon/schema.js';
import { inflect, sharesEnding, genderOf, pronounGender, vowelsOf } from '../morphology/inflect.js';
import { cellOf } from '../morphology/affixes.js';
import { agreementOf } from '../morphology/determiners.js';
import { chooseValency } from './valency.js';
import { chooseSubordination, SUFFIX_KEY } from './subordination.js';
import { chooseLocal, evidentialsOf, EVIDENTIAL_ENTRY } from './local.js';
import { choosePossession, availablePossession, possessiveClause, saysHave, HAVE } from './possession.js';
import { chooseCopula, availableCopula, copulaGroups, copulaShown, saysBe, EXIST_REF } from './copula.js';
import { chooseAlienability, isInalienable, pronounFor } from './alienability.js';
import { chooseQuestions, availableQuestions, usesParticle, QUESTION_PARTICLE } from './questions.js';
import { chooseAuxiliaries, availableAuxiliaries } from './auxiliaries.js';
import { tenseIn } from '../morphology/pasts.js';
import { chooseComparison, availableComparison, comparisonClause, EXCEED } from './comparison.js';
import { NO_SERIAL, serialClause } from './serial.js';
import { correlate, WHICH } from './relative.js';
import { DIFFERENT } from './chaining.js';
import { LOGOPHOR } from './logophor.js';
import { placeAdjuncts } from './adjuncts.js';
import { ALL, QUANTIFIERS, quantifiedNumber, quantifierSide } from './quantifiers.js';
import { PLURAL_MARKER, hasPlural, showsPlural } from './plural.js';
import { VERY, AGAIN, NO_REDUPLICATION, copyOf } from '../morphology/reduplication.js';
import { EACH_OTHER } from '../morphology/verb-person.js';
import { PRONOUN_IDS } from '../morphology/pronouns.js';
import { THIS, THAT, THERE, extraTerms, isDemonstrative, aloneFeatures, aloneGender } from '../morphology/demonstratives.js';
import { reflexiveRef, REFLEXIVE_REFS } from '../discourse/info.js';
import { numeralForm, numeralAsEntry, isDefined, classifierFor } from '../numerals/system.js';

const TIER_RANK = { core: 0, common: 1, domain: 2 };

// The index of a lexicon is made once (a language realises hundreds of sentences with it; a lexicon is never changed in place).
const indexes = new WeakMap();
export function buildIndex(lexicon) {
    if (!indexes.has(lexicon)) indexes.set(lexicon, makeIndex(lexicon));
    return indexes.get(lexicon);
}
function makeIndex(lexicon) {
    const byId = new Map(lexicon.map(e => [e.id, e]));
    const byLemma = new Map();
    for (const e of lexicon) {
        const key = `${norm(e.lemma)}:${e.pos}`;
        const cur = byLemma.get(key);
        // a word made on request never takes the place of one the language had
        const better = !cur || (!(e.onRequest && !cur.onRequest) && ((!e.gloss && cur.gloss) || (!e.gloss === !cur.gloss && TIER_RANK[e.tier] < TIER_RANK[cur.tier])));
        if (better) byLemma.set(key, e);
    }
    return { byId, resolve: ref => ref.includes('.') ? byId.get(ref) : byLemma.get(norm(ref)) };
}

class Skip extends Error {}
class Unavailable extends Skip {}   // the language has no such construction (a voice it does not mark)
const asList = x => x === undefined ? [] : Array.isArray(x) ? x : [x];

const CORE_ADPOSITION_CASES = new Set(['nominative', 'accusative', 'absolutive', 'ergative', 'genitive']);

export function adpositionPosition(order) {
    return order.indexOf('V') < order.indexOf('O') ? 'before' : 'after';
}

function makeContext(lang) {
    const { spec, model, affixes, lexicon, numerals } = lang;
    const index = buildIndex(lexicon);
    const morph = { spec, model, affixes };
    const partial = [];

    const word = (entry, features = {}) => {
        const r = inflect(entry, features, morph);
        const meanings = r.parts.filter(p => p.meaning).map(p => p.meaning);
        return { kind: 'word', id: entry.id, gloss: meanings.length ? `${label(entry)} (${meanings.join(', ')})` : label(entry), form: r.form, parts: r.parts };
    };
    const need = (ref, optional = false) => {
        const e = index.resolve(ref);
        if (!e && !optional) throw new Skip(ref);
        return e;
    };
    // all alternatives of a slot; missing ones are dropped and reported, none left = skip
    const alternatives = head => {
        const found = [];
        for (const ref of asList(head)) {
            const e = index.resolve(ref);
            if (e) found.push(e); else partial.push(ref);
        }
        if (!found.length) throw new Skip(asList(head).join('|'));
        return found;
    };
    const copula = lang.copula ?? availableCopula(chooseCopula(spec), index);
    return { spec, model, index, morph, partial, word, need, alternatives, numerals, info: lang.info ?? {}, valency: lang.valency ?? chooseValency(spec), sub: lang.subordination ?? chooseSubordination(spec), local: lang.local ?? chooseLocal(spec), possession: lang.possession ?? (index.byId.has(HAVE) ? 'have' : availablePossession(choosePossession(spec), index)), copula, alienability: lang.alienability ?? chooseAlienability(spec), plural: lang.plural ?? null, reduplication: lang.reduplication ?? NO_REDUPLICATION, questions: lang.questions ?? availableQuestions(chooseQuestions(spec, copula), index), comparison: lang.comparison ?? availableComparison(chooseComparison(spec), index), used: {}, auxiliaries: lang.auxiliaries ?? availableAuxiliaries(chooseAuxiliaries(spec, index, index.byId.has(HAVE) ? 'have' : null), index), serial: lang.serial ?? NO_SERIAL, relative: lang.relative ?? 'adnominal', logophor: lang.logophor ?? false, adjuncts: lang.adjuncts ?? 'after' };
}

// A demonstrative that stands alone. { head: THIS, terms: 'all' } lists the terms the language has besides this and that; with one term only,
// "that" is "this there".
function whichDemonstrative(np, ctx) {
    const d = ctx.info.demonstrative;
    if (np.head === THAT && d?.terms === 'one') return { ...np, head: THIS, there: true };
    if (np.terms !== 'all' || Array.isArray(np.head)) return np;
    const extra = extraTerms(d).filter(t => ctx.index.byId.has(t.id));
    if (!extra.length) return np;
    ctx.used.terms = extra.map(t => t.english);
    return { ...np, head: [np.head, ...extra.map(t => t.id)] };
}
const genderOfHead = (h, spec) => h.pos === 'noun' ? genderOf(h, spec) : pronounGender(h, spec);

// The determiner of the phrase: { entry, kind, place }, or null. It may agree with the noun. `dem`: proximal, distal or the id of a further term.
function chooseDeterminer(np, ctx) {
    if (np.dem) {
        const ref = np.dem.includes('.') ? np.dem : np.dem === 'distal' && ctx.info.demonstrative?.terms !== 'one' ? 'demonstrative.that' : 'demonstrative.this';
        return { entry: ctx.need(ref), kind: 'demonstrative', place: ctx.info.demonstrative?.position ?? 'before' };
    }
    if (!np.det) return null;
    const article = ctx.index.resolve(np.det === 'definite' ? 'the:determiner' : 'a:determiner');
    if (!article || ctx.spec.articles === 'none') return null;
    return { entry: article, kind: np.det, place: np.det === 'definite' ? ctx.morph.affixes.determiners?.article ?? 'before' : 'before' };
}

// Person and number of a possessor that is a noun phrase, for the suffix on the thing possessed.
function ownerCell(np, owner) {
    const { person, number } = owner.head?.features ?? {};
    return cellOf(np.and ? 3 : person, np.and ? 'plural' : person ? number : owner.number);
}

// The possessor, "my" or a noun phrase: { cell } where it is a suffix on the noun (agglutinative languages), { word } where it is a word,
// { owner } for a noun phrase that nothing joins to the noun. A noun phrase with a genitive or with "of" is left to withGenitive().
// The heads are all alienable or all inalienable (alienability.js): nounPhrase() has seen to it.
function choosePossessor(np, heads, ctx) {
    const distinct = ctx.alienability !== 'none', close = distinct && isInalienable(heads[0], ctx.alienability), suffixes = ctx.morph.affixes.possessive;
    if (!np.poss) {
        if (!np.gen || !close) return {};
        const owner = nounPhrase(np.gen, { case: ctx.model.baseCase }, ctx);
        return { owner: owner.tokens, ...(suffixes ? { cell: ownerCell(np.gen, owner) } : {}) };
    }
    const entry = ctx.need(np.ourInclusive && ctx.index.byId.has(PRONOUN_IDS.ourInclusive) ? PRONOUN_IDS.ourInclusive : np.poss);
    const { person, number } = entry.features;
    if (entry.lemma === 'our') ctx.used.we ??= number;
    if (suffixes && person && heads.every(h => h.pos === 'noun') && (close || !distinct)) return { cell: cellOf(person, number) };
    const pronoun = close && !suffixes ? ctx.index.byId.get(pronounFor(entry)) : null;         // "I hand"
    return { word: ctx.word(pronoun ?? entry) };
}

// The numerals of a counted noun that the language has; the others are reported.
function chooseNumerals(np, ctx) {
    const counts = asList(np.num);
    if (!counts.length) return null;
    if (!ctx.numerals) throw new Skip('numerals');
    const usable = counts.filter(n => isDefined(ctx.numerals, n));
    for (const n of counts) if (!usable.includes(n)) ctx.partial.push(`numeral ${n}`);
    if (!usable.length) throw new Skip(`numeral ${counts.join('|')}`);
    return usable;
}

// A number the endings of the language do not have is not looked for: a dual is then a plural, a plural the plain noun.
// (Isolating languages have no endings: the plural stays, for pluralWord().)
function shownNumber(number, { numbers, morphology }) {
    if (numbers.includes(number) || morphology === 'isolating') return number;
    return number === 'dual' && numbers.includes('plural') ? 'plural' : 'singular';
}

// What the parts of a noun phrase need to know of each other. `determiners` gets the form of the determiner for each head, in headPhrase().
function analysePhrase(np, role, ctx) {
    const heads = ctx.alternatives(np.head), determiner = chooseDeterminer(np, ctx);
    const possessor = choosePossessor(np, heads, ctx), numerals = chooseNumerals(np, ctx);
    return { np, role, heads, determiner, possessor, numerals, number: shownNumber(np.number ?? role.agree?.number ?? 'singular', ctx.spec), determiners: [] };
}

// The number of a counted noun: no plural marking with classifiers.
function countedNumber(p, classifier, { numbers }) {
    if (classifier) return 'singular';
    if (p.numerals.every(n => n === 2) && numbers.includes('dual')) return 'dual';
    return p.numerals.some(n => n > 1) && numbers.includes('plural') ? 'plural' : p.number;
}
const agreementWith = (h, kind, number, p, ctx) => agreementOf(kind, ctx.morph.affixes.determiners, { gender: genderOfHead(h, ctx.spec), number, case: p.role.case });
const plainWord = (text, id, gloss) => ({ kind: 'word', id, gloss, form: text, parts: [{ text, kind: 'stem' }] });

function numeralWord(n, h, number, classifier, p, ctx) {
    const { numerals: sys, spec } = ctx;
    const form = numeralForm(sys, n, spec).form, f = classifier ? {} : agreementWith(h, n, number, p, ctx);
    const e = f.agree ? numeralAsEntry(sys, n, spec, id => ctx.index.byId.get(id)) : null;
    if (!e) return plainWord(form, `numeral.${n}`, String(n));
    const w = ctx.word(e, f), extra = w.parts.filter(part => part.meaning).map(part => part.meaning);
    return { ...w, id: `numeral.${n}`, lemma: String(n), gloss: extra.length ? `${n} (${extra.join(', ')})` : String(n) };
}

// The number of a head and its numeral (+ classifier): { number, tokens }.
function countHead(h, p, ctx) {
    if (!p.numerals || h.pos !== 'noun') return { number: p.number, tokens: [] };
    const classifier = classifierFor(ctx.numerals, h), number = countedNumber(p, classifier, ctx.spec);
    const words = p.numerals.map(n => numeralWord(n, h, number, classifier, p, ctx));
    const tail = classifier ? [plainWord(classifier.form, `classifier.${classifier.id}`, `classifier (${classifier.label})`)] : [];
    return { number, tokens: words.length === 1 ? [words[0], ...tail] : [{ kind: 'alts', options: words.map(w => [w, ...tail]) }] };
}

// A word that may be repeated (reduplication.js), as a list of tokens: one word with its copy, or two words in isolating languages.
// kind: full, partial or null (not repeated); meaning: "very" for adjectives, "again" for verbs.
function repeatable(entry, features, kind, meaning, ctx) {
    if (!kind) return [ctx.word(entry, features)];
    if (ctx.spec.morphology !== 'isolating') return [ctx.word(entry, { ...features, redup: { kind, meaning } })];
    const w = ctx.word(entry, features), text = copyOf(w.form, kind, vowelsOf(ctx.spec));
    return [{ ...w, form: text, gloss: `${w.gloss} (${meaning}: said twice)`, parts: [{ text, kind: 'repeated', meaning }] }, w];
}
// The forms of an adjective, and the word "very" for all of them where the language does not repeat: { lead, options }.
function adjectiveForms(np, entries, ctx) {
    const kind = np.very ? ctx.reduplication.adjective : null;
    return { lead: np.very && !kind ? [ctx.word(ctx.need(VERY))] : [], options: entries.map(([e, features]) => repeatable(e, features, kind, 'very', ctx)) };
}
const oneOf = options => options.length === 1 ? options[0] : [{ kind: 'alts', options }];

// An adjective as head: a predicate ("is good", "is better").
function adjectiveHead(h, features, p, ctx) {
    const { np, role, heads } = p, { spec, word } = ctx;
    // subjects given as alternatives of different genders: one form of the predicate for each, in the same order
    const perSubject = !np.degree && !np.adj ? role.agree?.genders : null;
    if (perSubject?.length > 1) {
        const { lead, options } = adjectiveForms(np, perSubject.map(gender => [h, { ...features, gender }]), ctx), text = tokenText(options[0]);
        return [...lead, ...(heads.length > 1 && options.every(o => tokenText(o) === text) ? options[0] : [{ kind: 'alts', options }])];
    }
    const agreed = { ...features, gender: role.agree?.gender ?? spec.genders[0] ?? null };
    if (np.degree !== 'comparative') { const { lead, options } = adjectiveForms(np, [[h, agreed]], ctx); return [...lead, ...options[0]]; }
    // comparative: a stem of its own ("better"), a suffix in agglutinative languages, otherwise the word "more" before the adjective
    const compared = word(h, { ...agreed, degree: 'comparative' });
    return ctx.morph.affixes.comparative || compared.parts[0].kind === 'suppletive' ? [compared] : [word(ctx.need('more:adverb')), compared];
}

function withAdjective(h, headToken, number, p, ctx) {
    const { np, role } = p, { spec } = ctx;
    if (!np.adj) return [headToken];
    const features = { case: role.case, number, gender: genderOf(h, spec) ?? spec.genders[0] };
    const { lead, options } = adjectiveForms(np, ctx.alternatives(np.adj).map(a => [a, features]), ctx), adjective = [...lead, ...oneOf(options)];
    return spec.adjPosition === 'before' ? [...adjective, headToken] : [headToken, ...adjective];
}

// The plural of isolating languages (plural.js): the noun said twice, or a word before or after noun and adjective. Never with a numeral.
const isPlural = (h, p, ctx) => p.np.number === 'plural' && !p.numerals && showsPlural(h, ctx.plural);
const repeated = token => ({ ...token, gloss: `${token.gloss} (plural: the noun said twice)`, parts: [{ text: token.form, kind: 'repeated', meaning: 'plural' }] });
// One plural word for all the alternatives if they all take it, otherwise one for each that does. Returns the phrases.
function withPluralWord(phrases, p, ctx) {
    if (ctx.plural?.system !== 'word') return phrases;
    const marked = p.heads.map(h => isPlural(h, p, ctx));
    if (!marked.includes(true)) return phrases;
    const join = phrase => place(phrase, ctx.word(ctx.need(PLURAL_MARKER)), ctx.plural.place);
    if (phrases.length > 1 && marked.every(Boolean)) return [join([{ kind: 'alts', options: phrases }])];
    return phrases.map((x, i) => marked[i] ? join(x) : x);
}

// What a demonstrative that stands for a noun agrees with (`like`: the "that" of a correlative, relative.js), or the reference of a pronoun without
// gender (logophor.js): { gender }, or null.
function likeness(np, ctx) {
    const like = np?.like && ctx.index.resolve(asList(np.like)[0]);
    return like ? { gender: genderOfHead(like, ctx.spec) } : null;
}
function standingAlone(np, role, ctx) {
    const like = likeness(np, ctx), agreeing = like ? agreementOf('demonstrative', ctx.morph.affixes.determiners, { ...like, case: role.case }) : {};
    return agreeing.agree ? agreeing : aloneFeatures(ctx.morph.affixes.determiners, ctx.spec, role.case);
}

// One of the alternatives of the head with its numeral and its adjective.
function headPhrase(h, p, ctx) {
    const { np, role, determiner } = p, { number, tokens: counted } = countHead(h, p, ctx);
    p.numberShown ??= number;
    // an article that is a suffix goes on the noun itself; the possessor suffix leaves no room for it
    const suffixed = determiner?.place === 'suffix';
    if (determiner && !suffixed) p.determiners.push(ctx.word(determiner.entry, agreementWith(h, determiner.kind, number, p, ctx)));
    const features = { case: role.case, number, possessor: p.possessor.cell ?? null, ...(suffixed ? { definite: true } : {}) };
    if (h.pos === 'adjective') return adjectiveHead(h, features, p, ctx);
    const headToken = ctx.word(h, isDemonstrative(h) ? standingAlone(np, role, ctx) : features);
    if (np.there) return [headToken, ctx.word(ctx.need(THERE))];
    const phrase = withAdjective(h, headToken, number, p, ctx);
    if (isPlural(h, p, ctx) && ctx.plural.system === 'repeat') phrase.splice(phrase.indexOf(headToken) + 1, 0, repeated(headToken));
    return ctx.numerals?.config.position === 'after' ? [...phrase, ...counted] : [...counted, ...phrase];
}

// Joins the alternatives of the head and places the determiner: one for all of them if it has the same form with each, otherwise one for each.
// Returns { before, core, after }: `before` opens the phrase, `after` (a demonstrative) closes it, after genitive and relative clause.
function placeDeterminer(phrases, { determiner, determiners }) {
    const join = list => list.length === 1 ? list[0] : [{ kind: 'alts', options: list }], follows = determiner?.place === 'after';
    if (!determiners.length) return { before: [], core: join(phrases), after: [] };
    const [first] = determiners;
    if (determiners.some(d => d.form !== first.form)) return { before: [], core: join(phrases.map((x, i) => follows ? [...x, determiners[i]] : [determiners[i], ...x])), after: [] };
    if (!follows) return { before: [first], core: join(phrases), after: [] };
    return determiner.kind === 'demonstrative' ? { before: [], core: join(phrases), after: [first] } : { before: [], core: [...join(phrases), first], after: [] };
}

// genitive: "the dog of the man" / "the man's dog": the possessor before the head in head-final languages, after it otherwise;
// a case ending where the language has a genitive, otherwise the adposition "of"
// (nothing with an inalienable noun: `owner` is then the possessor)
function withGenitive(tokens, gen, owner, ctx, adpPos) {
    const g = owner ?? prepositionalPhrase({ adp: 'of:adposition', case: 'genitive', np: gen }, ctx, adpPos).tokens;
    return adpPos === 'after' ? [...g, ...tokens] : [...tokens, ...g];
}

// The word "which" of a correlative does not inflect, like the possessives.
const whichWord = ctx => ctx.word({ ...ctx.need(WHICH), pos: 'determiner' });

// relative clause: before the noun in head-final languages (closed by the relativiser), after it otherwise (opened by it)
function withRelative(tokens, rel, number, ctx, adpPos) {
    const inner = clauseTokens(rel.clause, ctx, false, { gap: rel.role, headNumber: number }), relativiser = ctx.word(ctx.need('that:pronoun'));
    return adpPos === 'after' ? [...inner, relativiser, ...tokens] : [...tokens, relativiser, ...inner];
}

// "My [friend|mother]" where the two nouns do not have the same construction: a whole phrase for each alternative.
function mixedPossession(np, role, ctx) {
    if (ctx.alienability === 'none' || !(np.poss || np.gen) || asList(np.head).length < 2) return null;
    const known = asList(np.head).map(ref => ctx.index.resolve(ref)).filter(Boolean), close = known.filter(h => isInalienable(h, ctx.alienability)).length;
    if (!close || close === known.length) return null;
    const heads = ctx.alternatives(np.head), phrases = heads.map(h => nounPhrase({ ...np, head: h.id }, role, ctx));
    return { tokens: [{ kind: 'alts', options: phrases.map(p => p.tokens) }], head: null, heads, number: phrases[0].number };
}

// Realises a noun phrase, or an adjective as predicate. role: { case, agree: { gender, genders, number } }
// The order of the steps matters: the first word that is missing is the one reported.
function nounPhrase(np, role, ctx) {
    np = whichDemonstrative(np, ctx);
    const mixed = np.and ? null : mixedPossession(np, role, ctx);
    if (mixed) return mixed;
    const p = analysePhrase(np, role, ctx), { heads } = p, adpPos = adpositionPosition(ctx.spec.order);
    const quantifier = np.quant ? ctx.word({ ...ctx.need(np.quant), pos: 'determiner' }) : null, side = quantifierSide(ctx.numerals);
    let phrases = withPluralWord(heads.map(h => headPhrase(h, p, ctx)), p, ctx);
    if (quantifier && np.quant !== ALL) phrases = phrases.map(x => place(x, quantifier, side));
    const { before, core, after } = placeDeterminer(phrases, p);
    let tokens = core;
    if (np.gen) tokens = withGenitive(tokens, np.gen, p.possessor.owner, ctx, adpPos);
    if (np.rel) tokens = withRelative(tokens, np.rel, p.number, ctx, adpPos);
    tokens = [...(np.which ? [whichWord(ctx)] : []), ...before, ...(p.possessor.word ? [p.possessor.word] : []), ...tokens, ...after];
    if (np.quant === ALL) tokens = place(tokens, quantifier, side);
    // coordination: "A and B"
    if (np.and) {
        const second = nounPhrase(np.and, role, ctx);
        tokens = [...tokens, ctx.word(ctx.need('and:conjunction')), ...second.tokens];
    }
    // number: as the language shows it: "two dogs" is a plural or a dual without saying so in the template
    return { tokens, head: heads.length === 1 && !np.and ? heads[0] : null, heads: np.and ? [] : heads, number: p.numberShown };
}

// The locative says "in", "on" and "at" by itself. Any other place keeps its adposition, or "under the house" would be "in the house".
const PLAIN_PLACES = new Set(['in', 'on', 'at']);
const saidByCase = (pp, ctx) => pp.case !== 'locative' || PLAIN_PLACES.has(ctx.index.resolve(pp.adp)?.lemma ?? pp.adp.split(':')[0]);

function prepositionalPhrase(pp, ctx, adpPos) {
    const { model, spec, word, need } = ctx;
    pp = { ...pp, np: whichDemonstrative(pp.np, ctx) };
    const heads = ctx.alternatives(pp.np.head);
    const objectPronoun = heads.some(h => h.pos === 'pronoun' && h.features.role === 'object');
    const caseMarked = ['cases', 'ergative'].includes(spec.relations) || (spec.relations === 'mixed' && CORE_ADPOSITION_CASES.has(pp.case));
    const marked = caseMarked && model.cases.includes(pp.case) && !objectPronoun;
    if (marked && saidByCase(pp, ctx)) return nounPhrase(pp.np, { case: pp.case }, ctx);
    const inner = nounPhrase(pp.np, { case: marked ? pp.case : model.baseCase }, ctx);
    const adp = word(need(pp.adp));
    return { tokens: adpPos === 'before' ? [adp, ...inner.tokens] : [...inner.tokens, adp], head: inner.head };
}

const SECOND_PERSON = new Set(['pronoun.second_person_singular', 'pronoun.second_person_singular_object']);
// polite address with the plural of the second person
const politeForm = t => {
    const swap = np => np && !np.adp && asList(np.head).length === 1 && SECOND_PERSON.has(asList(np.head)[0]) ? { ...np, head: 'pronoun.second_person_plural' } : np;
    return { ...t, S: swap(t.S), O: swap(t.O) };
};
// "We" in a template: { head: WE, we: 'inclusive', pair: true }. Unmarked it is exclusive; "pair" is two persons where the pronouns have a dual.
const WE = 'pronoun.first_person_plural';
function whichWe(np, ctx) {
    if (np?.adp && np.np) { const inner = whichWe(np.np, ctx); return inner === np.np ? np : { ...np, np: inner }; }
    if (np?.head !== WE) return np;
    const has = id => ctx.index.byId.has(id), inclusive = np.we === 'inclusive' && has(PRONOUN_IDS.inclusive);
    const pair = !!np.pair && has(PRONOUN_IDS.dual), id = PRONOUN_IDS[`${inclusive ? 'inclusive' : ''}${inclusive && pair ? '-' : ''}${pair ? 'dual' : ''}`] ?? WE;
    ctx.used.we = ctx.index.byId.get(id)?.features.number;
    return id === WE ? np : { ...np, head: id };
}
const WE_NOTE = { inclusive: 'you included', exclusive: 'you not included', dual: 'the two of us', 'inclusive-dual': 'the two of us, you included', 'exclusive-dual': 'the two of us, you not included' };
const isWh = t => !!t.initial?.length && t.initial.every(np => asList(np.head).every(h => String(h).startsWith('interrogative.')));

const asks = t => t.q === 'yesno';

// The template with the verb the language uses for "have" and "be", and the pronouns it uses for "we" and polite "you".
// { template, opts, owning, missing }: owning = the strategy that replaces "have" (possession.js), missing = "be" may be left out (copula.js).
// { alternatives, opts } instead when the alternatives of the predicate do not take the same verb: a template for each.
function chooseConstruction(template, ctx, opts) {
    const { register } = ctx.local;
    if (template.polite) {
        if (!register.pronoun && register.particle === 'none') throw new Unavailable('register');
        if (register.pronoun) template = politeForm(template);
    }
    // "have": the clause the language uses instead; P is a possessor that is not the subject
    let owning = null;
    if (ctx.possession !== 'have' && saysHave(template)) {
        const p = possessiveClause(template, ctx.possession, opts.gap);
        owning = p.strategy; template = p.template; opts = { ...opts, gap: p.gap };
    }
    // "be": the verb the language uses instead, or none
    let missing = false;
    if (saysBe(template)) {
        const groups = copulaGroups(template, ctx.copula, ctx.index);
        // "she is [here|good]": alternatives that do not take the same verb are whole clauses
        if (groups.length > 1) return { alternatives: groups.map(g => ({ ...template, O: { ...template.O, head: g.heads } })), opts };
        if (groups[0].verb === 'exist') template = { ...template, V: { ...template.V, head: EXIST_REF } };
        missing = groups[0].verb === 'none';
    }
    template = { ...template };
    for (const k of ['S', 'O', 'P', 'A', 'B', 'C']) if (template[k]) template[k] = whichWe(template[k], ctx);
    return { template, opts, owning, missing };
}

// "Myself" and "each other" as a suffix of the verb (verb-person.js): the suffix, or null where they are words. In focus or as a topic they are words.
const inFocus = template => template.info?.topic === 'O' || template.info?.focus === 'O';
function reflexiveSuffix(template, verb, ctx) {
    const np = template.O, system = ctx.morph.affixes.person?.reflexive ?? 'none';
    if (!np || !verb || system === 'none' || np.adp || np.and || inFocus(template)) return null;
    const heads = asList(np.head ?? []), id = heads.length === 1 ? ctx.index.resolve(heads[0])?.id : null;
    if (np.refl || REFLEXIVE_REFS.includes(id)) return 'reflexive';
    return id !== EACH_OTHER || system === 'only' ? null : system === 'same' ? 'reflexive' : 'reciprocal';
}

// A noun or a pronoun next to the verb is its object, whatever the dictionary says of the verb (it says nothing of "strike", and "intransitive" of
// "sing"); an adverb or an adjective is not ("come here"). "Be" and "exist" have no object.
const REFERS = new Set(['noun', 'pronoun', 'determiner']);
const takesObject = (verb, ctx) => !!verb && verb.features.transitivity !== 'copula' && verb.id !== ctx.index.resolve(EXIST_REF)?.id;
function directObject(np, ctx) {
    if (!np || np.adp) return false;
    const heads = asList(np.head ?? []).map(ref => ctx.index.resolve(ref)).filter(Boolean);
    return !!np.refl || (heads.length > 0 && heads.every(h => REFERS.has(h.pos)));
}

// The argument a question asks for, S or O, or null: "who sees you?", "what do you see?". Not with "be" and "exist", nor for places, times, reasons.
const ARGUMENT_WORDS = new Set(['interrogative.who', 'interrogative.what']);
function askedFor(t, verb, opts, ctx) {
    if (!isWh(t) || !takesObject(verb, ctx) || !t.initial.every(np => asList(np.head).every(h => ARGUMENT_WORDS.has(h)))) return null;
    return !t.S ? 'S' : !t.O && !opts.gap ? 'O' : null;
}

// The person of the object on the verb (verb-person.js): { cell, dropped }, or null. An object pronoun is dropped, unless it is topic or focus.
function objectPerson(np, r, c, ctx) {
    const system = ctx.morph.affixes.person?.object ?? 'none';
    if (system === 'none' || !takesObject(c.verbEntry, ctx)) return null;
    if (np.and) {          // "you and the dog": the words stay, the verb has the lowest person
        const persons = [np, np.and].flatMap(x => asList(x.head)).map(ref => ctx.index.resolve(ref)?.features?.person ?? 3);
        return system === 'always' ? { cell: cellOf(Math.min(...persons), 'plural') } : null;
    }
    if (np.refl || r.heads.some(h => REFLEXIVE_REFS.includes(h.id))) return null;         // "myself" as a word
    const { person, number } = r.heads.length === 1 && r.heads[0].pos === 'pronoun' ? r.heads[0].features : {};
    if (person) return { cell: cellOf(person, number), dropped: !inFocus(c.template) };
    return system === 'always' && r.heads.every(h => REFERS.has(h.pos)) ? { cell: cellOf(3, np.num ? r.number : np.number) } : null;
}

// What the parts of a clause need to know of each other: tense, verb, voice, cases of subject and object, person and number.
// The functions below fill `parts` (slot -> tokens); addSubject() completes the number and adds the agreement of the predicate.
function analyseClause({ template, opts, owning, missing }, ctx) {
    const { spec, model } = ctx;
    // tense sequence: a clause reported under a past verb keeps the speaker's tense in languages without backshift
    const shiftedBack = !!(template.shifted && opts.underPast && ctx.local.tenseSequence === 'absolute');
    if (shiftedBack) ctx.used.noShift = true;
    const tense = shiftedBack ? 'present' : tenseIn(ctx.morph.affixes.verb, template.tense ?? 'present', template.distance);
    if (missing) {
        const v = template.V, own = ctx.morph.affixes.verb;
        const host = !!(v.aspect || v.aux || v.must || v.voice || opts.infinitive || opts.converb || opts.subordinator || template.evid || (v.neg && own?.negation) || (asks(template) && ctx.morph.affixes.question));
        missing = !copulaShown(template, ctx.copula, tense, host);
    }
    const verbEntry = template.V && !missing ? ctx.alternatives(template.V.head)[0] : null;
    const reflexive = reflexiveSuffix(template, verbEntry, ctx);
    if (reflexive) template = { ...template, O: undefined };         // the verb is then intransitive
    const copula = missing || verbEntry?.features.transitivity === 'copula';
    const asked = askedFor(template, verbEntry, opts, ctx);
    const hasObject = (template.O && !template.O.adp) || opts.gap === 'O' || asked === 'O';
    const voice = template.V?.voice ?? null, voiceHow = voice ? ctx.valency[voice] : null;
    if (voice && !voiceHow) throw new Unavailable(`voice:${voice}`);
    // causative and applicative add an argument: an object is then a core argument whatever the verb says
    const transitive = !!verbEntry && hasObject && (['transitive', 'ditransitive'].includes(verbEntry.features.transitivity) || (takesObject(verbEntry, ctx) && (opts.gap === 'O' || asked === 'O' || directObject(template.O, ctx))) || voice === 'causative' || voice === 'applicative');
    const ergative = model.alignment === 'ergative-absolutive';
    const caseS = ergative ? (transitive ? 'ergative' : 'absolutive') : 'nominative';
    const caseO = copula ? caseS : ergative ? 'absolutive' : (transitive ? 'accusative' : 'nominative');

    // Person and number of the subject drive verb agreement. A personal pronoun is dropped when the verb carries it.
    const sHeads = template.S ? asList(template.S.head).map(ref => ctx.index.resolve(ref)).filter(Boolean) : [];
    const sPronoun = sHeads.length === 1 && sHeads[0].pos === 'pronoun' && sHeads[0].features.person ? sHeads[0] : null;
    const person = template.mood === 'imperative' ? 2 : opts.gap === 'S' && opts.person ? opts.person : (sPronoun?.features.person ?? 3);
    const personNumber = opts.gap === 'S' ? (opts.headNumber ?? 'singular') : template.S?.and ? 'plural' : (sPronoun?.features.number ?? template.S?.number ?? 'singular');
    // with the verb in front, "understand-2SG?" would be the statement: the pronoun stays
    const inverted = asks(template) && ctx.questions.system === 'inversion';
    const prodrop = !!(ctx.morph.affixes.verb && verbEntry && sPronoun && !inverted && sPronoun.id !== LOGOPHOR);
    return { template, opts, owning, missing, copula, tense, verbEntry, reflexive, object: null, voice, voiceHow, asked, caseS, caseO, sPronoun, person, personNumber, prodrop, inverted, adpPos: adpositionPosition(spec.order), agree: undefined, parts: {} };
}

function addSubject(c, ctx) {
    const { spec } = ctx, { S } = c.template;
    if (!S) return;
    const r = nounPhrase(S, { case: c.caseS }, ctx);
    c.parts.S = c.prodrop ? [] : r.tokens;
    c.pronoun = c.prodrop ? r.tokens : null;
    if (S.num && !S.and) c.personNumber = r.number;
    // gender of the subject: the noun's own; for he, she and it the natural one; for a demonstrative that agrees neuter; null (I, you, they, A and B) = the first gender
    const subjectGender = h => !spec.genders.length ? null : isDemonstrative(h) ? aloneGender(ctx.morph.affixes.determiners, spec) : h.pos === 'noun' ? genderOf(h, spec) : pronounGender(h, spec);
    const like = likeness(S, ctx), genders = like ? [like.gender] : r.heads.map(subjectGender), mixed = new Set(genders).size > 1;
    if (r.heads.length || S.and) c.agree = { gender: mixed ? null : genders[0] ?? null, genders: mixed ? genders.map(g => g ?? spec.genders[0]) : null, number: S.and ? 'plural' : S.num ? c.personNumber : (S.number ?? 'singular') };
}

function addObject(c, ctx) {
    let np = c.template.O;
    // "the dog that the man sees": the object is the head of the relative clause; "what do you see?": it is the question word
    if ((c.opts.gap === 'O' || c.asked === 'O') && ctx.morph.affixes.person?.object === 'always') c.object = cellOf(3, c.opts.headNumber);
    if (!np) return;
    if (np.refl) {
        const { sPronoun, person, personNumber } = c;
        const cls = typeof np.refl === 'string' ? np.refl : sPronoun?.tags?.includes('male') ? 'male' : sPronoun?.tags?.includes('female') ? 'female' : 'neutral';
        np = { head: reflexiveRef(ctx.info, person, personNumber, personNumber === 'plural' && person === 3 ? 'plural' : cls) };
    }
    // only what is said of the subject agrees with it: "the workers carry the nectar" has one nectar
    if (np.adp) { c.parts.O = prepositionalPhrase(np, ctx, c.adpPos).tokens; return; }
    const r = nounPhrase(np, { case: c.caseO, agree: c.copula ? c.agree : undefined }, ctx), marked = objectPerson(np, r, c, ctx);
    c.object = marked?.cell ?? c.object;
    c.parts.O = marked?.dropped ? [] : r.tokens;
}

// The second verb of a series (serial.js) and its object: { entry, first, object } and the slot 'O+'. The goal of "go" keeps the case of a goal.
function addSecondVerb(c, ctx) {
    const { serial } = c.template;
    if (!serial) return;
    const { spec, model } = ctx, entry = ctx.need(serial.head), goal = serial.use === 'direction';
    const given = ['cases', 'ergative'].includes(spec.relations) && model.cases.includes('dative') ? 'dative' : model.baseCase;
    const r = nounPhrase(serial.np, { case: goal ? given : model.alignment === 'ergative-absolutive' ? 'absolutive' : 'accusative' }, ctx);
    const marked = goal ? null : objectPerson(serial.np, r, { ...c, verbEntry: entry, template: {} }, ctx);
    c.parts['O+'] = marked?.dropped ? [] : r.tokens;
    c.serial = { entry, first: serial.first, object: marked?.cell ?? null };
}
// What only one verb of a series says.
const SAID_ONCE = ['negative', 'prohibitive', 'potential', 'question', 'evidential', 'subordinator'];
const withoutSaidOnce = features => Object.fromEntries(Object.entries(features).filter(([k]) => !SAID_ONCE.includes(k)));

// The parts of the verb phrase from the outside in: negation, future, ability, aspect; with "must" future, necessity, negation, ability, aspect,
// since "must not" forbids. Each is an auxiliary verb (auxiliaries.js), a suffix of the
// next verb further in, or a word that does not inflect. Returns { words, verbs, main }: words and auxiliaries in that order, the auxiliaries
// again, and the features of the main verb.
function verbChain(c, ctx, negated) {
    const { auxiliaries: aux } = ctx, own = ctx.morph.affixes.verb, v = c.template.V, words = [], verbs = [];
    const negation = negated && { verb: aux.negation, suffix: own?.negation && { negative: true }, word: 'not:particle' }, future = c.tense === 'future' && aux.future && { verb: aux.future };
    const functions = [
        ...(v.must ? [future, { verb: aux.necessity, word: 'must:particle' }, negation] : [negation, future]),
        v.aux && { verb: v.aux === 'can:particle' ? aux.ability : null, suffix: v.aux === 'can:particle' && own?.potential && { potential: true }, word: v.aux },
        v.aspect && { verb: aux[v.aspect], suffix: own?.aspect?.[v.aspect] && { aspect: v.aspect }, word: `${v.aspect} marker:particle` }
    ].filter(Boolean);
    let pending = {};
    for (const { verb, suffix, word } of functions) {
        if (verb) { const x = { entry: ctx.need(verb), features: pending }; words.push(x); verbs.push(x); pending = {}; }
        else if (suffix) pending = { ...pending, ...suffix };
        else words.push(ctx.word(ctx.need(word)));
    }
    return { words, verbs, main: pending };
}

function addVerb(c, ctx) {
    const { template, opts, voice, voiceHow } = c, v = template.V;
    if (!v) return;
    const { local, auxiliaries, morph: { affixes } } = ctx, verbAffixes = affixes.verb;
    const lead = [], particle = ref => ctx.word(ctx.need(ref));
    const imperative = template.mood === 'imperative', optative = template.mood === 'optative';
    const voiceWord = voiceHow === 'particle' ? [particle(`${voice} marker:particle`)] : [];
    // languages without the matching verb suffix use a separate word before the verb
    if (optative && !verbAffixes?.optative) lead.push(particle('may:particle'));
    // prohibitive: the language may use a word or a suffix of its own instead of the ordinary negation
    const prohibitive = imperative && v.neg, ownSuffix = !!(prohibitive && local.prohibitive === 'suffix' && affixes.local?.prohibitive && (verbAffixes?.negation || auxiliaries.negation));
    const ownWord = prohibitive && local.prohibitive === 'particle';
    if (ownWord) lead.push(particle('prohibitive marker:particle'));
    const { words, verbs, main } = verbChain(c, ctx, v.neg && !ownSuffix && !ownWord);
    // what the outermost verb carries: tense, person, mood and the endings that close the word
    const finite = {
        tense: c.tense === 'future' && auxiliaries.future ? 'present' : c.tense, person: c.person, number: c.personNumber, imperative, optative: optative && !!verbAffixes?.optative,
        converb: opts.converb ?? false, nonfinite: !!opts.infinitive, subordinator: opts.subordinator ?? null, question: asks(template) && !!affixes.question,
        ...(ownSuffix ? { negative: true, prohibitive: true } : {})
    };
    // evidentiality: a suffix on the verb or a particle after it
    let evidence = null;
    if (template.evid) {
        if (!evidentialsOf(local).includes(template.evid)) throw new Unavailable(`evidential:${template.evid}`);
        if (local.evidentiality.mode === 'suffix' && affixes.local?.evidential?.[template.evid]) finite.evidential = template.evid;
        else evidence = ctx.word(ctx.need(EVIDENTIAL_ENTRY[template.evid]));
    }
    // the ending is that of another person too: the pronoun is said after all ("che tu sia")
    const conjugated = verbs[0] ? [verbs[0].entry] : c.verbEntry ? ctx.alternatives(v.head) : [];
    if (c.pronoun && !imperative && !finite.nonfinite && conjugated.some(e => sharesEnding(e, finite, ctx.morph))) c.parts.S = c.pronoun;
    const helpers = words.map(x => x.entry ? ctx.word(x.entry, { ...x.features, ...(x === verbs[0] ? finite : { nonfinite: true }) }) : x);
    let said = [], second = [];
    if (!c.missing) {
        // "again and again": the verb repeated, or the word "again" at the end of the clause (addAdjuncts)
        const heads = ctx.alternatives(v.head), kind = v.iterative ? ctx.reduplication.verb : null;
        const vf = { ...main, voice: voiceHow === 'affix' ? voice : null, object: c.object, reflexive: c.reflexive, ...(verbs.length ? { nonfinite: true } : finite) };
        // in a series the first verb says what is said once where the verb precedes the object, the last one otherwise
        const { serial } = c, hosts = !serial || serial.first === (c.adpPos === 'after');
        said = oneOf((heads.length > 1 ? heads : [c.verbEntry]).map(e => repeatable(e, hosts ? vf : withoutSaidOnce(vf), kind, 'again', ctx)));
        if (serial) { const other = { ...vf, voice: null, reflexive: null, object: serial.object }; second = [ctx.word(serial.entry, hosts ? withoutSaidOnce(other) : other)]; }
    }
    const closing = evidence ? [evidence] : [];
    // what stands before the verb, or the first verb of a series, and what stands after it, or after the last one
    const put = (before, after) => {
        if (!c.serial) c.parts.V = [...before, ...said, ...after];
        else if (c.serial.first) { c.parts['V+'] = [...before, ...second]; c.parts.V = [...said, ...after]; }
        else { c.parts.V = [...before, ...said]; c.parts['V+'] = [...second, ...after]; }
    };
    if (!verbs.length) { put([...voiceWord, ...lead, ...helpers], closing); return; }
    // auxiliaries follow the main verb where the verb follows the object, the outermost last; words that do not inflect stay before it
    if (c.adpPos === 'after') { put([...lead, ...helpers.filter((_, i) => !words[i].entry), ...voiceWord], [...helpers.filter((_, i) => words[i].entry).reverse(), ...closing]); return; }
    const cut = c.inverted ? words.indexOf(verbs[0]) + 1 : 0;
    if (cut) c.parts.AUX = [...lead, ...helpers.slice(0, cut)];
    put([...(cut ? [] : lead), ...helpers.slice(cut), ...voiceWord], closing);
}

// words that stand apart from the clause after them: "hello, friend", "yes, I am hungry"
const GREETING = /^(hello|goodbye|welcome|thanks|yes|no):particle$/;

// The possessor that is not the subject (P), the phrases that open the clause, and the adjuncts (A, B, C): a prepositional phrase (adp + np) or a
// bare noun phrase, e.g. "to me", "now".
function addAdjuncts(c, ctx) {
    const { template, parts } = c, inCase = name => np => nounPhrase(np, { case: name }, ctx).tokens, bare = inCase(ctx.model.baseCase);
    const phrase = np => np.adp ? prepositionalPhrase(np, ctx, c.adpPos).tokens : bare(np);
    if (template.P) parts.P = phrase(template.P);
    if (template.initial) parts.initial = template.initial.flatMap(np => { const said = (c.asked ? inCase(c.asked === 'S' ? c.caseS : c.caseO) : bare)(np); return np.apart || GREETING.test(np.head) ? pauseAfter(said) : said; });
    for (const key of ['A', 'B', 'C']) if (template[key]) parts[key] = phrase(template[key]);
    if (template.V?.iterative && !ctx.reduplication.verb) parts.AGAIN = [ctx.word(ctx.need(AGAIN))];
}

// Subordinate clauses. The subordinator follows its clause in head-final languages and precedes it otherwise.
const place = (inner, word, position) => position === 'after' ? [...inner, word] : [word, ...inner];
const sameSubject = c => ({ gap: 'S', headNumber: c.personNumber, person: c.person });           // a clause whose subject is the subject of this one

function complementClause(comp, c, ctx) {
    const { complement } = ctx.sub;
    // "he said that he came", of himself
    if (ctx.logophor && comp.clause.S?.coref) comp = { ...comp, clause: { ...comp.clause, S: { head: LOGOPHOR, like: comp.clause.S.head } } };
    if (comp.control) return clauseTokens(comp.clause, ctx, false, { ...sameSubject(c), infinitive: true });   // "I want [to] eat": no subject, no complementizer
    const inner = clauseTokens(comp.clause, ctx, false, { underPast: c.template.tense === 'past' });
    if (comp.conj === 'that:conjunction') return complement.mode === 'none' ? inner : place(inner, ctx.word(ctx.need(comp.conj)), complement.position);
    return place(inner, ctx.word(ctx.need(comp.conj)), c.adpPos);
}

function adverbialClause(adv, ctx) {
    const { adverbial } = ctx.sub, key = SUFFIX_KEY[adv.conj];
    if (key && adverbial.mode === 'suffix' && ctx.morph.affixes.subordinators?.[key]) return clauseTokens(adv.clause, ctx, false, { subordinator: key });
    return place(clauseTokens(adv.clause, ctx, false), ctx.word(ctx.need(adv.conj)), adverbial.position);
}

// reported speech: a quotation or a complement clause, as the language does it
function reportedSpeech(quote, c, ctx) {
    const { reported, quotative } = ctx.sub, mode = reported === 'both' ? (quote.prefer ?? 'indirect') : reported;
    ctx.used.quote = mode;
    if (mode === 'indirect') return complementClause({ conj: 'that:conjunction', clause: quote.indirect }, c, ctx);
    const inner = quoted(clauseTokens(quote.direct, ctx, true));
    return quotative === 'particle' ? place(inner, ctx.word(ctx.need('quotative marker:particle')), c.adpPos) : inner;
}

// A complement clause ("that ...") takes the place of the object; an adverbial clause goes first in head-final languages and last in
// head-initial ones (clauseOrder). Returns the clause that is joined with "and" for want of a converb, or null.
function addSubordinates(c, ctx) {
    const { template, parts } = c;
    if (template.fronted) parts.REL = template.fronted.flatMap(clause => apart(clauseTokens(clause, ctx, false)));
    if (template.comp) parts.O = [...(parts.O ?? []), ...complementClause(template.comp, c, ctx)];
    if (template.adv) parts.SUB = apart(adverbialClause(template.adv, ctx));
    if (template.quote) parts.O = [...(parts.O ?? []), ...(said => ctx.used.quote === 'direct' ? apart(said) : said)(reportedSpeech(template.quote, c, ctx))];
    // a converb clause ("singing, he walked") comes first; without a converb the two clauses are joined with "and"
    if (!template.conv) return null;
    if (!ctx.sub.converb || !ctx.morph.affixes.subordinators?.converb) return clauseTokens(template.conv.clause, ctx, false, sameSubject(c));
    parts.CONV = apart(clauseTokens(template.conv.clause, ctx, false, { ...sameSubject(c), converb: true }));
    return null;
}

// question words: left in place, in the slot of the missing argument, unless the language fronts them
function placeQuestionWords({ template, parts }, ctx) {
    if (!isWh(template) || !parts.initial || ctx.local.wh.position !== 'in-situ') return;
    const slot = !template.S ? 'S' : !template.O ? 'O' : 'B';
    parts[slot] = [...(parts[slot] ?? []), ...parts.initial]; delete parts.initial;
}

// The slots of the clause in the order of the language. Always that order: a template cannot impose one (until 1.45.0 commands, questions and
// some statements had the English order). Moves the possessor to its slot and adds the markers of topic and focus.
function clauseOrder(c, ctx) {
    const order = slotOrder(c, ctx), at = order[0] === 'initial' ? 1 : 0;
    return c.parts.REL ? [...order.slice(0, at), 'REL', ...order.slice(at)] : order;          // a correlative clause opens the sentence
}
// The verbs of a series, each with its object: "man knife take bread cut". The subject comes first or, where it closes the clause, last.
function seriesOrder(places, { first }) {
    const last = places.at(-1) === 'S', second = k => k === 'S' ? k : `${k}+`, main = k => k, [one, two] = first ? [second, main] : [main, second];
    return [...places.filter(k => k !== 'S' || !last).map(one), ...places.filter(k => k !== 'S').map(two), ...(last ? ['S'] : [])];
}
function slotOrder({ template, parts, owning, inverted, adpPos, serial }, ctx) {
    const st = ctx.info, mark = (k, ref) => { parts[k] = [...parts[k], ctx.word(ctx.need(ref))]; };
    // possessor and thing possessed stand where "have" has its subject and its object; a possessor that is a topic comes first
    let places = ctx.spec.order.split('');
    if (['dative', 'locative', 'topic'].includes(owning)) { parts.O = parts.S; parts.S = parts.P ?? []; delete parts.P; }
    const owner = owning === 'topic' && parts.S.length > 0;
    if (owner) {
        places = ['S', ...places.filter(k => k !== 'O').map(k => k === 'S' ? 'O' : k)];
        if (st.topic === 'particle' && ctx.index.resolve('topic marker:particle')) mark('S', 'topic marker:particle');
    }
    if (serial) places = seriesOrder(places, serial);
    // the auxiliary alone comes before the subject: "can you help me?"
    const finite = serial?.first ? 'V+' : 'V';
    if (inverted) places = parts.AUX ? ['AUX', ...places] : [finite, ...places.filter(k => k !== finite)];
    // "exceed the river" is a verb with its object, not an adjunct: it closes the clause
    const exceeds = template.A?.adp === EXCEED, phrases = placeAdjuncts(places, exceeds ? ['B', 'C'] : ['A', 'B', 'C'], ctx.adjuncts);
    const base = [...(parts.initial ? ['initial'] : []), ...phrases, ...(exceeds ? ['A'] : []), 'AGAIN'];
    const sequence = parts.SUB ? (adpPos === 'after' ? ['SUB', ...base] : [...base, 'SUB']) : base;
    const order = parts.CONV ? [...sequence.filter(k => k === 'initial'), 'CONV', ...sequence.filter(k => k !== 'initial')] : sequence;
    // information structure: the topic is fronted (and marked, if the language has a topic marker); focus is marked or fronted
    if (!template.info) return order;
    const { topic, focus } = template.info, front = [];
    if (topic && st.topic && st.topic !== 'none' && parts[topic]?.length) {
        front.push(topic);
        if (st.topic === 'particle' && !(owner && topic === 'S')) mark(topic, 'topic marker:particle');
    }
    if (focus && focus !== topic && st.focus && st.focus !== 'none' && parts[focus]?.length) {
        if (st.focus === 'front') front.push(focus);
        else mark(focus, 'focus marker:particle');
    }
    if (!front.length) return order;
    const rest = order.filter(k => !front.includes(k)), lead = rest[0] === 'initial' ? ['initial'] : [];
    return [...lead, ...front, ...rest.filter(k => !lead.includes(k))];
}

// The question particle: in yes/no questions, and with question words where the language has it there. Null in all other sentences.
const questionParticle = (template, ctx) => usesParticle(ctx.questions) && (asks(template) || (isWh(template) && ctx.local.wh.particle)) ? ctx.word(ctx.need(QUESTION_PARTICLE)) : null;
// Phrases: the tokens of each slot, in order. The particle opens the clause or follows its first phrase; "hello" is not part of the clause.
function insertParticle(phrases, particle, position, greeting) {
    const at = Math.min((greeting ? 1 : 0) + (position === 'second' ? 1 : 0), phrases.length);
    return [...phrases.slice(0, at), [particle], ...phrases.slice(at)];
}

// The particles that stand at the edge of a whole sentence: a final question particle and politeness.
function sentenceParticles(tokens, template, ctx, particle) {
    const { register } = ctx.local;
    if (particle && ctx.questions.position === 'final') tokens = [...noPauseAfter(tokens), particle];
    if (template.polite && register.particle !== 'none') tokens = place(noPauseAfter(tokens), ctx.word(ctx.need('polite marker:particle')), register.particle);
    return tokens;
}

// The template with its relative clauses made correlative, or null without any. "The [man|woman] who loves me": where the nouns differ in gender the
// demonstrative does too, and there is a template for each.
function correlatives(template, ctx) {
    const oneTerm = ctx.info.demonstrative?.terms === 'one', key = ['S', 'O'].find(k => template[k]?.rel && asList(template[k].head).length > 1);
    const whole = correlate(template, oneTerm);
    if (!whole || !key) return whole && [whole];
    const heads = ctx.alternatives(template[key].head);
    if (new Set(heads.map(h => genderOfHead(h, ctx.spec))).size < 2) return [whole];
    return heads.map(h => correlate({ ...template, [key]: { ...template[key], head: h.id } }, oneTerm));
}

// Realises one clause (a main sentence, `top`, or a subordinate clause) and returns its token sequence.
// The order of the steps matters: the first word that is missing is the one reported.
function clauseTokens(template, ctx, top, opts = {}) {
    const compared = comparisonClause(template, ctx.comparison, ctx.alternatives, ctx.index);
    if (compared.pairs) return oneOf(compared.pairs.map(t => clauseTokens(t, ctx, top, opts)));
    template = compared.template;
    if (ctx.relative === 'correlative') {
        const variants = correlatives(template, ctx);
        if (variants?.length > 1) return [{ kind: 'alts', options: variants.map(t => clauseTokens(t, ctx, top, opts)) }];
        if (variants) template = variants[0];
    }
    if (opts.gap !== 'O') template = serialClause(template, ctx.serial, ctx.index, !!ctx.valency.applicative);
    if (template.omit) opts = { ...opts, gap: 'S', person: 3, headNumber: template.omit };          // the subject of the clause before, in a chain
    const chosen = chooseConstruction(template, ctx, opts);
    if (chosen.alternatives) return [{ kind: 'alts', options: chosen.alternatives.map(t => clauseTokens(t, ctx, top, chosen.opts)) }];
    const c = analyseClause(chosen, ctx), { parts } = c, { coord, beside } = c.template;
    addSubject(c, ctx);
    addObject(c, ctx);
    addSecondVerb(c, ctx);
    addVerb(c, ctx);
    addAdjuncts(c, ctx);
    const conjoined = addSubordinates(c, ctx);
    placeQuestionWords(c, ctx);
    const particle = top ? questionParticle(c.template, ctx) : null, order = clauseOrder(c, ctx).filter(k => parts[k]?.length);
    let phrases = order.map(k => parts[k]);
    if (particle && ctx.questions.position !== 'final') phrases = insertParticle(phrases, particle, ctx.questions.position, order[0] === 'initial' && !isWh(c.template));
    let tokens = phrases.flat();
    if (c.template.chain) tokens = [...c.template.chain.flatMap(({ same, clause }) => pauseAfter(clauseTokens(clause, ctx, false, { converb: same || DIFFERENT }))), ...tokens];
    if (conjoined) tokens = [...conjoined, ...pauseBefore([ctx.word(ctx.need('and:conjunction'))]), ...tokens];
    // coordinated clause: "A, and B" / "A, but B"
    if (coord) tokens = [...tokens, ...pauseBefore([ctx.word(ctx.need(coord.conj)), ...clauseTokens(coord.clause, ctx, false)])];
    if (beside) tokens = [...tokens, ...pauseBefore(clauseTokens(beside, ctx, false))];          // "the road is long, the river is short"
    return top ? sentenceParticles(tokens, c.template, ctx, particle) : tokens;
}

export function realize(template, lang) {
    const { spec } = lang;
    if (template.requires?.number && !spec.numbers.includes(template.requires.number) && !(template.requires.number === 'plural' && hasPlural(lang.plural))) return { id: template.id, english: template.en, skipped: 'unavailable' };
    if (template.requires?.gender && !spec.genders.length) return { id: template.id, english: template.en, skipped: 'unavailable' };
    const ctx = makeContext(lang);
    try {
        const tokens = clauseTokens(template, ctx, true);
        // a direct quotation changes the English of the sentence
        const english = ctx.used.quote === 'direct' && template.enDirect ? template.enDirect : ctx.used.noShift && template.enNoShift ? template.enNoShift : ctx.used.terms ? template.en.replace(/\bthis\b/, `[this|${ctx.used.terms.join('|')}]`) : template.en;
        const note = WE_NOTE[ctx.used.we];          // who "we" are, where the language says it
        return { id: template.id, english: note ? `${english} (${note})` : english, quote: ctx.used.quote, noShift: ctx.used.noShift, tokens, partial: ctx.partial.length ? [...ctx.partial] : undefined };
    } catch (e) {
        if (e instanceof Unavailable) return { id: template.id, english: template.en, skipped: 'unavailable' };
        if (e instanceof Skip) return { id: template.id, english: template.en, skipped: 'missing', missing: e.message };
        throw e;
    }
}

// What realize() needs of a finished language.
export const realizerParts = lang => parts(lang);
function parts({ spec, morphology: { model, affixes }, syntax: s, lexicon, numerals }) {
    return { spec, model, affixes, lexicon, numerals, info: s.information, valency: s.valency, subordination: s.subordination, local: s.local, possession: s.possession, copula: s.copula, alienability: s.alienability, plural: s.plural, reduplication: s.reduplication, questions: s.questions, comparison: s.comparison, auxiliaries: s.auxiliaries, serial: s.serial, relative: s.relative, logophor: s.logophor, adjuncts: s.adjuncts };
}

// The examples of the guide and the tables for what is new in complex sentences: serial verbs, relative clauses, chains, the logophoric pronoun.
const NP = (lemma, more = { det: 'definite' }) => ({ head: `${lemma}:noun`, ...more }), VB = lemma => ({ head: `${lemma}:verb` });
const shown = (lang, name, list) => list.filter(Boolean).map((t, i) => realize({ id: `${name}${i + 1}`, ...t }, parts(lang))).filter(r => !r.skipped);
export function serialExamples(lang) {
    const { serial } = lang.syntax, to = np => ({ adp: 'to:adposition', case: 'dative', np }), walk = { S: NP('man'), V: VB('walk'), A: to(NP('river')) };
    return shown(lang, 'serial', [serial.direction && { en: 'The man walks to the river.', ...walk }, serial.direction && { en: 'The man does not walk to the river.', ...walk, V: { ...VB('walk'), neg: true } },
        serial.recipient && { en: 'The man brings the bread to the child.', S: NP('man'), V: VB('bring'), O: NP('bread'), A: to(NP('child')) },
        serial.instrument && { en: 'The man cuts the bread with a knife.', S: NP('man'), V: VB('cut'), O: NP('bread'), A: { adp: 'with:adposition', case: 'instrumental', np: NP('knife', { det: 'indefinite' }) } }]);
}
export function relativeExamples(lang) {
    const rel = (role, clause) => ({ det: 'definite', rel: { role, clause } }), here = { V: VB('be'), O: { head: 'here:adverb' } };
    return shown(lang, 'relative', [{ en: 'The man who sees the dog is here.', S: NP('man', rel('S', { V: VB('see'), O: NP('dog') })), ...here },
        { en: 'The dog that the man sees is here.', S: NP('dog', rel('O', { S: NP('man'), V: VB('see') })), ...here },
        { en: 'I see the dog that eats.', S: { head: 'pronoun.first_person_singular' }, V: VB('see'), O: NP('dog', rel('S', { V: VB('eat') })) }]);
}
export function chainExamples(lang) {
    const { chaining } = lang.syntax, see = { S: NP('man'), V: VB('see'), O: NP('dog') };
    return shown(lang, 'chain', [chaining && { en: 'The man saw the dog and ate.', tense: 'past', chain: [{ same: true, clause: see }], omit: 'singular', V: VB('eat') },
        chaining && { en: 'The man came, saw the dog and ate.', tense: 'past', chain: [{ same: true, clause: { S: NP('man'), V: VB('come') } }, { same: true, clause: { omit: 'singular', V: VB('see'), O: NP('dog') } }], omit: 'singular', V: VB('eat') },
        chaining === 'switch' && { en: 'The man saw the dog, and the dog ate.', tense: 'past', chain: [{ same: false, clause: see }], S: NP('dog'), V: VB('eat') }]);
}
export function logophorExamples(lang) {
    const he = { head: 'pronoun.third_person_singular_male' }, said = (en, S) => ({ en, tense: 'past', S: he, V: VB('say'), comp: { conj: 'that:conjunction', clause: { tense: 'past', S, V: VB('come') } } });
    return lang.syntax.logophor ? shown(lang, 'logophor', [said('He said that he (himself) came.', { ...he, coref: true }), said('He said that he (somebody else) came.', he)]) : [];
}

// "My mother", "my hand", "my dog", "the hand of the man" and the like, for the guide and the tables.
export function possessorExamples(lang) {
    const own = parts(lang), man = { head: 'man:noun', det: 'definite' };
    return ['mother', 'hand', 'dog'].flatMap(n => [
        { en: `my ${n}`, initial: [{ head: `${n}:noun`, poss: 'my:determiner' }] },
        { en: `the ${n} of the man`, initial: [{ head: `${n}:noun`, det: 'definite', gen: man }] }
    ]).map((t, i) => realize({ id: `possessor${i + 1}`, ...t }, own)).filter(r => !r.skipped);
}

// "The dog", "the dogs" and the like in an isolating language, for the guide and the tables.
export function pluralExamples(lang) {
    if (!lang.syntax.plural) return [];
    const own = parts(lang), the = (head, more = {}) => ({ head: `${head}:noun`, det: 'definite', ...more }), many = { number: 'plural' };
    return [['the dog', the('dog')], ['the dogs', the('dog', many)], ['the men', the('man', many)], ['the good men', the('man', { ...many, adj: 'good:adjective' })], ['two dogs', { head: 'dog:noun', num: 2 }]]
        .map(([en, np], i) => realize({ id: `plural${i + 1}`, en, initial: [np] }, own)).filter(r => !r.skipped);
}

// "In the house", "under the tree", "from the river", for the guide and the tables.
export function adjunctExamples(lang) {
    const at = (adp, kase, noun) => ({ adp: `${adp}:adposition`, case: kase, np: NP(noun) }), under = at('under', 'locative', 'tree');
    return shown(lang, 'adjunct', [{ en: 'The man sleeps in the house.', S: NP('man'), V: VB('sleep'), A: at('in', 'locative', 'house') }, { en: 'The man eats the bread in the house.', S: NP('man'), V: VB('eat'), O: NP('bread'), A: at('in', 'locative', 'house') },
        { en: 'The dog sleeps under the tree.', S: NP('dog'), V: VB('sleep'), A: under }, { en: 'The woman comes from the river.', S: NP('woman'), V: VB('come'), A: at('from', 'ablative', 'river') }]);
}

// "Many dogs", "all my dogs" and the like, for the guide and the tables.
export function quantifierExamples(lang) {
    const dog = (en, quant, more = {}) => ({ en, initial: [{ head: 'dog:noun', quant, number: quantifiedNumber(quant), ...more }] }), [all, many, few, some, every] = QUANTIFIERS;
    return shown(lang, 'quantifier', [dog('many dogs', many), dog('few dogs', few), dog('some dogs', some), dog('every dog', every), dog('all the dogs', all, { det: 'definite' }), dog('all my dogs', all, { poss: 'my:determiner' }),
        { en: 'Many good dogs sleep.', S: { head: 'dog:noun', quant: many, number: 'plural', adj: 'good:adjective' }, V: VB('sleep') }]);
}

// "Very" and "again and again", for the guide and the tables; the past where the language marks it.
export function reduplicationExamples(lang) {
    const own = parts(lang), dog = { head: 'dog:noun', det: 'definite' }, man = { head: 'man:noun', det: 'definite' }, me = { head: 'pronoun.first_person_singular_object' };
    const I = { head: 'pronoun.first_person_singular' }, be = { head: 'be:verb' }, iterative = head => ({ head: `${head}:verb`, iterative: true });
    return [{ en: 'the good dog', initial: [{ ...dog, adj: 'good:adjective' }] }, { en: 'the very good dog', initial: [{ ...dog, adj: 'good:adjective', very: true }] },
        { en: 'I am very hungry.', S: I, V: be, O: { head: 'hungry:adjective', very: true } },
        { en: 'The man helps me.', S: man, V: { head: 'help:verb' }, O: me }, { en: 'The man helps me again and again.', S: man, V: iterative('help'), O: me },
        ...(own.affixes.verb ? [{ en: 'The dog ate again and again.', S: dog, V: iterative('eat'), tense: 'past' }] : [{ en: 'The dog eats again and again.', S: dog, V: iterative('eat') }])]
        .map((t, i) => realize({ id: `reduplication${i + 1}`, ...t }, own)).filter(r => !r.skipped);
}

// "I help you", "I help myself" and the like, for the guide and the tables. Both lists are empty where the verb shows its subject only.
// Two persons with one ending (../morphology/syncretism.js): "you sleep", "they sleep", with the pronoun that tells them apart.
export function syncretismExamples(lang) {
    const own = parts(lang), index = buildIndex(lang.lexicon), { syncretism } = lang.syntax, morph = { spec: lang.spec, model: lang.morphology.model, affixes: lang.morphology.affixes }, P = 'pronoun.';
    const WHO = { '1.singular': ['I', `${P}first_person_singular`], '2.singular': ['You', `${P}second_person_singular`], '3.singular': ['He', `${P}third_person_singular_male`], '1.plural': ['We', `${P}first_person_plural`], '1.exclusive': ['We', `${P}first_person_plural`], '2.plural': ['You', `${P}second_person_plural`], '3.plural': ['They', `${P}third_person_plural`] };
    const VERBS = [['sleep', 'sleeps', 'slept'], ['eat', 'eats', 'ate'], ['come', 'comes', 'came'], ['see', 'sees', 'saw'], ['go', 'goes', 'went'], ['know', 'knows', 'knew']], TIMES = { present: {}, future: { tense: 'future' }, past: { tense: 'past' }, 'remote past': { tense: 'past', distance: 'remote' } };
    return syncretism.filter(x => x.cells.every(c => WHO[c])).flatMap(({ cells, tenses }) => {
        const tense = (tenses ?? ['present']).find(t => TIMES[t]), of = c => ({ tense, person: Number(c[0]), number: c.endsWith('singular') ? 'singular' : c.split('.')[1] });
        const verb = tense && VERBS.find(([v]) => { const e = index.resolve(`${v}:verb`); return e && sharesEnding(e, of(cells[0]), morph); });
        if (!verb || (tense === 'future' && lang.syntax.auxiliaries.future)) return [];
        return cells.map(c => ({ en: `${WHO[c][0]} ${tense === 'future' ? `will ${verb[0]}` : tense === 'present' ? verb[c === '3.singular' ? 1 : 0] : verb[2]}.`, S: { head: WHO[c][1] }, V: { head: `${verb[0]}:verb` }, ...TIMES[tense] }));
    }).map((t, i) => realize({ id: `syncretism${i + 1}`, ...t }, own)).filter(r => !r.skipped);
}
export function verbPersonExamples(lang) {
    const own = parts(lang), { object, subject, reflexive } = lang.syntax.verbPerson, V = { head: 'help:verb' }, P = 'pronoun.', man = { head: 'man:noun', det: 'definite' }, dog = { head: 'dog:noun', det: 'definite' };
    const I = { head: `${P}first_person_singular` }, you = { head: `${P}second_person_singular` }, me = { head: `${P}first_person_singular_object` }, thee = { head: `${P}second_person_singular_object` }, they = { head: `${P}third_person_plural` };
    const show = (list, name) => list.map((t, i) => realize({ id: `${name}${i + 1}`, V, ...t }, own)).filter(r => !r.skipped);
    return {
        object: object === 'none' && subject === 'suffix' ? [] : show([{ en: 'I help you.', S: I, O: thee }, { en: 'You help me.', S: you, O: me }, { en: 'I do not help them.', S: I, V: { ...V, neg: true }, O: they }, { en: 'The man helped me.', S: man, O: me, tense: 'past' },
            { en: 'I help the dog.', S: I, O: dog }, { en: 'Help me!', mood: 'imperative', O: me }], 'object'),
        reflexive: reflexive === 'none' ? [] : show([{ en: 'I help myself.', S: I, O: { refl: true } }, { en: 'The man helps himself.', S: man, O: { refl: 'male' } }, { en: 'They help themselves.', S: they, O: { refl: true } }, { en: 'They help each other.', S: they, O: { head: 'each other:particle' } }], 'reflexive')
    };
}

// "I have eaten", "I can help you" and the like, for the guide and the tables: one sentence for each function that has an auxiliary, the past of the
// first aspect, and two auxiliaries together where the language has them.
export function auxiliaryExamples(lang) {
    const own = parts(lang), aux = lang.syntax.auxiliaries, I = { head: 'pronoun.first_person_singular' }, dog = { head: 'dog:noun', det: 'definite' }, you = { head: 'pronoun.second_person_singular_object' };
    const eat = { head: 'eat:verb' }, help = { head: 'help:verb' }, can = { aux: 'can:particle' }, perfect = { aspect: 'perfect' }, progressive = { aspect: 'progressive' };
    return [aux.perfect && { en: 'I have eaten.', S: I, V: { ...eat, ...perfect } }, aux.perfect && { en: 'The dog had eaten.', S: dog, V: { ...eat, ...perfect }, tense: 'past' },
        aux.progressive && { en: 'I am eating.', S: I, V: { ...eat, ...progressive } }, aux.progressive && { en: 'The dog was eating.', S: dog, V: { ...eat, ...progressive }, tense: 'past' },
        aux.future && { en: 'I will help you.', S: I, V: help, O: you, tense: 'future' }, aux.ability && { en: 'I can help you.', S: I, V: { ...help, ...can }, O: you },
        aux.negation && { en: 'I do not help you.', S: I, V: { ...help, neg: true }, O: you }, aux.ability && { en: 'I cannot help you.', S: I, V: { ...help, ...can, neg: true }, O: you },
        aux.future && aux.ability && { en: 'I will be able to help you.', S: I, V: { ...help, ...can }, O: you, tense: 'future' }, aux.future && aux.perfect && { en: 'I will have eaten.', S: I, V: { ...eat, ...perfect }, tense: 'future' },
        aux.necessity && { en: 'I must help you.', S: I, V: { ...help, must: true }, O: you }, aux.necessity && { en: 'I must not help you.', S: I, V: { ...help, must: true, neg: true }, O: you }]
        .filter(Boolean).map((t, i) => realize({ id: `auxiliary${i + 1}`, ...t }, own)).filter(r => !r.skipped);
}

// "I must eat" and the like, for the guide and the tables; with the past where the language marks it.
export function necessityExamples(lang) {
    const I = { head: 'pronoun.first_person_singular' }, you = { head: 'pronoun.second_person_singular' }, must = { must: true }, eat = VB('eat');
    return shown(lang, 'necessity', [{ en: 'I must eat.', S: I, V: { ...eat, ...must } }, { en: 'I must not eat.', S: I, V: { ...eat, ...must, neg: true } }, { en: 'I do not need to eat.', S: I, V: { ...VB('need'), neg: true }, comp: { control: true, clause: { V: eat } } },
        { en: 'You must help me.', S: you, V: { ...VB('help'), ...must }, O: { head: 'pronoun.first_person_singular_object' } }, lang.morphology.affixes.verb && { en: 'The man had to eat.', S: NP('man'), V: { ...eat, ...must }, tense: 'past' }]);
}

// "I have a dog" and the like, for the guide and the tables: simpler than the sentences of the list, where the things possessed are counted.
export function possessionExamples(lang) {
    const own = parts(lang);
    const I = { head: 'pronoun.first_person_singular' }, man = { head: 'man:noun', det: 'definite' }, dog = { head: 'dog:noun', det: 'indefinite' }, V = { head: 'have:verb' };
    return [{ en: 'I have a dog.', S: I, V, O: dog }, { en: 'The man has a dog.', S: man, V, O: dog }, { en: 'The man does not have a dog.', S: man, V: { ...V, neg: true }, O: dog }]
        .map((t, i) => realize({ id: `having${i + 1}`, ...t }, own)).filter(r => !r.skipped);
}

// "You are my friend" and the like, for the guide and the tables; with the past where the language marks it.
export function copulaExamples(lang) {
    const own = parts(lang);
    const I = { head: 'pronoun.first_person_singular' }, you = { head: 'pronoun.second_person_singular' }, V = { head: 'be:verb' };
    const friend = { head: 'friend:noun', poss: 'my:determiner' }, hungry = { head: 'hungry:adjective' }, dog = { head: 'dog:noun', det: 'definite' };
    return [{ en: 'You are my friend.', S: you, V, O: friend }, { en: 'You are not my friend.', S: you, V: { ...V, neg: true }, O: friend }, { en: 'I am hungry.', S: I, V, O: hungry },
        ...(own.affixes.verb ? [{ en: 'I was hungry.', S: I, V, O: hungry, tense: 'past' }] : []), { en: 'The dog is here.', S: dog, V, O: { head: 'here:adverb' } }]
        .map((t, i) => realize({ id: `copula${i + 1}`, ...t }, own)).filter(r => !r.skipped);
}

// Statements and the questions made from them, for the guide and the tables.
export function questionExamples(lang) {
    const own = parts(lang), dog = { head: 'dog:noun', det: 'definite' }, man = { head: 'man:noun', det: 'definite' }, you = { head: 'pronoun.second_person_singular' };
    const see = { S: dog, V: { head: 'see:verb' }, O: man }, help = { S: you, V: { head: 'help:verb' }, O: { head: 'pronoun.first_person_singular_object' } }, hungry = { S: you, V: { head: 'be:verb' }, O: { head: 'hungry:adjective' } };
    return [{ en: 'The dog sees the man.', ...see }, { en: 'Does the dog see the man?', q: 'yesno', ...see }, { en: 'You help me.', ...help }, { en: 'Do you help me?', q: 'yesno', ...help },
        { en: 'You are hungry.', ...hungry }, { en: 'Are you hungry?', q: 'yesno', ...hungry }]
        .map((t, i) => realize({ id: `question${i + 1}`, ...t }, own)).filter(r => !r.skipped);
}

// "The road is longer than the river" and the like, for the guide and the tables.
export function comparisonExamples(lang) {
    const own = parts(lang), road = { head: 'road:noun', det: 'definite' }, V = { head: 'be:verb' }, than = np => ({ adp: 'than:conjunction', case: 'ablative', np }), more = head => ({ head: `${head}:adjective`, degree: 'comparative' });
    return [{ en: 'The road is long.', S: road, V, O: { head: 'long:adjective' } }, { en: 'The road is longer than the river.', S: road, V, O: more('long'), A: than({ head: 'river:noun', det: 'definite' }) },
        { en: 'This is better than that.', S: { head: THIS }, V, O: more('good'), A: than({ head: THAT }) }]
        .map((t, i) => realize({ id: `comparison${i + 1}`, ...t }, own)).filter(r => !r.skipped);
}

// Sentence sets. The template file holds { universal: [...], genres: { id: [...] } }; a plain array is a universal list.
export function templateSets(templates, genre) {
    if (Array.isArray(templates)) return { universal: templates, specialised: [] };
    return { universal: templates?.universal ?? [], specialised: genre ? (templates?.genres?.[genre] ?? []) : [] };
}

// Every lexical reference of a template (lemma:pos or id), including the function words the realiser adds on its own.
// Not "very" and "again": a language that needs them gets them after every other word (reduplication.js).
export function templateRefs(t) {
    const refs = new Set(['the:determiner', 'a:determiner', 'not:particle', 'can:particle']);
    const walk = x => {
        if (!x || typeof x !== 'object') return;
        for (const [k, v] of Object.entries(x)) {
            if (['head', 'adj', 'poss', 'quant', 'adp', 'aux', 'conj'].includes(k)) asList(v).forEach(r => refs.add(r));
            else if (k === 'initial') { v.forEach(walk); if (isWh(t)) refs.add('question particle:particle'); }
            else if (['S', 'V', 'O', 'A', 'B', 'C', 'np', 'comp', 'adv', 'conv', 'quote', 'direct', 'indirect', 'clause', 'coord', 'gen', 'rel', 'and'].includes(k)) { walk(v); if (k === 'and' || k === 'conv') refs.add('and:conjunction'); if (k === 'quote') { refs.add('that:conjunction'); refs.add('quotative marker:particle'); } if (k === 'gen') refs.add('of:adposition'); if (k === 'rel') refs.add('that:pronoun'); }
            // function words the realiser adds for grammar the language may express with a separate word
            else if (k === 'q') refs.add('question particle:particle');
            else if (k === 'dem') { refs.add('demonstrative.this'); refs.add('demonstrative.that'); }
            else if (k === 'refl') REFLEXIVE_REFS.forEach(r => refs.add(r));
            else if (k === 'info') { if (v.topic) refs.add('topic marker:particle'); if (v.focus) refs.add('focus marker:particle'); }
            else if (k === 'aspect' || k === 'voice') refs.add(`${v} marker:particle`);
            else if (k === 'must') refs.add('must:particle');
            else if (k === 'degree') refs.add('more:adverb');
            else if (k === 'mood' && v === 'optative') refs.add('may:particle');
            else if (k === 'evid') refs.add(EVIDENTIAL_ENTRY[v]);
            else if (k === 'polite') refs.add('polite marker:particle');
        }
    };
    walk(t);
    if (t.mood === 'imperative' && t.V?.neg) refs.add('prohibitive marker:particle');
    return refs;
}

// The dictionary senses the sample sentences need, so a language always contains them (whatever the genre excludes).
export function requiredEntries(templateList, vocabulary) {
    const index = buildIndex(vocabulary);
    const found = new Map();
    for (const t of templateList) for (const ref of templateRefs(t)) { const e = index.resolve(ref); if (e) found.set(e.id, e); }
    return [...found.values()];
}

export function generateSamples(templates, lang, genre = lang.spec.genre) {
    const sets = templateSets(templates, genre);
    const samples = [];
    const skipped = [];
    for (const [scope, list] of [['universal', sets.universal], ['genre', sets.specialised]]) {
        let n = 0;
        for (const t of list) {
            const r = realize(t, lang);
            if (r.skipped) { if (r.skipped === 'missing') skipped.push({ id: r.id, scope, topic: t.topic, english: r.english, missing: r.missing }); continue; }
            samples.push({ number: ++n, scope, topic: t.topic ?? null, ...r });
        }
    }
    return { samples, skipped };
}

export function tokenText(tokens) {
    return tokens.map(t => t.kind === 'alts' ? `[${t.options.map(o => tokenText(o)).join('|')}]` : t.form).join(' ');
}
