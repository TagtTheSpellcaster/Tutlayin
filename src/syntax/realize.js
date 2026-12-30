// Sentence realiser. Templates are data (data/sentence-templates.json); this module applies the
// language's word order, adposition vs case marking, articles, adjective position and agreement.
import { norm } from '../core/text.js';
import { label } from '../lexicon/schema.js';
import { inflect, genderOf, pronounGender } from '../morphology/inflect.js';
import { cellOf } from '../morphology/affixes.js';
import { agreementOf } from '../morphology/determiners.js';
import { chooseValency } from './valency.js';
import { chooseSubordination, SUFFIX_KEY } from './subordination.js';
import { chooseLocal, evidentialsOf, EVIDENTIAL_ENTRY } from './local.js';
import { choosePossession, availablePossession, possessiveClause, saysHave, HAVE } from './possession.js';
import { chooseCopula, availableCopula, copulaGroups, copulaShown, saysBe, EXIST_REF } from './copula.js';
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
        const better = !cur || (!e.gloss && cur.gloss) || (!e.gloss === !cur.gloss && TIER_RANK[e.tier] < TIER_RANK[cur.tier]);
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
    return { spec, model, index, morph, partial, word, need, alternatives, numerals, info: lang.info ?? {}, valency: lang.valency ?? chooseValency(spec), sub: lang.subordination ?? chooseSubordination(spec), local: lang.local ?? chooseLocal(spec), possession: lang.possession ?? (index.byId.has(HAVE) ? 'have' : availablePossession(choosePossession(spec), index)), copula: lang.copula ?? availableCopula(chooseCopula(spec), index), used: {} };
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

// features: { case, number, agree: {gender, number} }
function nounPhrase(np, role, ctx) {
    const { spec, word, need, alternatives } = ctx;
    np = whichDemonstrative(np, ctx);
    const heads = alternatives(np.head);
    const pre = [];
    const D = ctx.morph.affixes.determiners;
    let demonstrative = null, determiner = null;         // determiner: { entry, kind, place } of the word that may agree with the noun
    if (np.dem) {
        const ref = np.dem === 'distal' && ctx.info.demonstrative?.terms !== 'one' ? 'demonstrative.that' : 'demonstrative.this';
        determiner = { entry: need(ref), kind: 'demonstrative', place: ctx.info.demonstrative?.position ?? 'before' };
    } else if (np.det) {
        const art = ctx.index.resolve(np.det === 'definite' ? 'the:determiner' : 'a:determiner');
        if (art && spec.articles !== 'none') determiner = { entry: art, kind: np.det, place: np.det === 'definite' ? D?.article ?? 'before' : 'before' };
    }
    const number = np.number ?? role.agree?.number ?? 'singular';
    // Agglutinative languages mark the possessor with a suffix on the noun instead of a separate word.
    let possessor = null;
    if (np.poss) {
        const possEntry = need(np.ourInclusive && ctx.index.byId.has(PRONOUN_IDS.ourInclusive) ? PRONOUN_IDS.ourInclusive : np.poss);
        if (possEntry.lemma === 'our') ctx.used.we ??= possEntry.features.number;
        if (ctx.morph.affixes.possessive && possEntry.features.person && heads.every(h => h.pos === 'noun')) possessor = cellOf(possEntry.features.person, possEntry.features.number);
        else pre.push(word(possEntry));
    }

    // counted nouns: numeral (+ classifier) on the side of the noun the language prefers; no plural marking with classifiers
    const counts = asList(np.num);
    let numerals = null;
    if (counts.length) {
        const sys = ctx.numerals;
        if (!sys) throw new Skip('numerals');
        const usable = counts.filter(n => isDefined(sys, n));
        for (const n of counts) if (!usable.includes(n)) ctx.partial.push(`numeral ${n}`);
        if (!usable.length) throw new Skip(`numeral ${counts.join('|')}`);
        numerals = { sys, values: usable };
    }
    const wordOf = (text, id, gloss) => ({ kind: 'word', id, gloss, form: text, parts: [{ text, kind: 'stem' }] });

    // an article that is a suffix goes on the noun itself; the possessor suffix leaves no room for it
    const suffixed = determiner?.place === 'suffix';
    const determinerFor = (h, numberHere) => word(determiner.entry, agreementOf(determiner.kind, D, { gender: genderOfHead(h, spec), number: numberHere, case: role.case }));
    const determiners = [];
    let numberShown = null;                // the number of the phrase as the language shows it: "two dogs" is a plural or a dual without saying so in the template
    const phrases = heads.map(h => {
        let numberHere = number;
        let counted = null;
        if (numerals && h.pos === 'noun') {
            const clf = classifierFor(numerals.sys, h);
            const values = numerals.values;
            if (!clf && values.every(n => n === 2) && spec.numbers.includes('dual')) numberHere = 'dual';
            else if (!clf && values.some(n => n > 1) && spec.numbers.includes('plural')) numberHere = 'plural';
            else if (clf) numberHere = 'singular';
            const numeralWord = n => {
                const form = numeralForm(numerals.sys, n, spec).form, f = clf ? {} : agreementOf(n, D, { gender: genderOfHead(h, spec), number: numberHere, case: role.case });
                const e = f.agree ? numeralAsEntry(numerals.sys, n, spec, id => ctx.index.byId.get(id)) : null;
                if (!e) return wordOf(form, `numeral.${n}`, String(n));
                const w = word(e, f), extra = w.parts.filter(p => p.meaning).map(p => p.meaning);
                return { ...w, id: `numeral.${n}`, lemma: String(n), gloss: extra.length ? `${n} (${extra.join(', ')})` : String(n) };
            };
            const toks = values.map(numeralWord);
            const clfTok = clf ? wordOf(clf.form, `classifier.${clf.id}`, `classifier (${clf.label})`) : null;
            const group = toks.length === 1 ? [toks[0], ...(clfTok ? [clfTok] : [])] : [{ kind: 'alts', options: toks.map(t => [t, ...(clfTok ? [clfTok] : [])]) }];
            counted = group;
        }
        numberShown ??= numberHere;
        const features = { case: role.case, number: numberHere, possessor, ...(suffixed ? { definite: true } : {}) };
        if (determiner && !suffixed) determiners.push(determinerFor(h, numberHere));
        // subjects given as alternatives of different genders: one form of the predicate for each, in the same order
        const perSubject = h.pos === 'adjective' && !np.degree && !np.adj ? role.agree?.genders : null;
        if (perSubject?.length > 1) {
            const forms = perSubject.map(gender => word(h, { ...features, gender }));
            return heads.length > 1 && forms.every(w => w.form === forms[0].form) ? [forms[0]] : [{ kind: 'alts', options: forms.map(w => [w]) }];
        }
        if (h.pos === 'adjective') features.gender = role.agree?.gender ?? spec.genders[0] ?? null;
        // comparative: a suffix in agglutinative languages, otherwise the word "more" before the adjective
        const comparative = np.degree === 'comparative' && h.pos === 'adjective';
        if (comparative) features.degree = 'comparative';
        const headTok = isDemonstrative(h) ? word(h, aloneFeatures(D, spec, role.case)) : word(h, features);
        if (np.there) return [headTok, word(need(THERE))];
        const around = phrase => (counted ? (ctx.numerals.config.position === 'after' ? [...phrase, ...counted] : [...counted, ...phrase]) : phrase);
        if (comparative && !ctx.morph.affixes.comparative) return [word(need('more:adverb')), headTok];
        if (!np.adj) return around([headTok]);
        const adjEntries = alternatives(np.adj);
        const adjFeatures = { case: role.case, number: numberHere, gender: genderOf(h, spec) ?? spec.genders[0] };
        const adjToks = adjEntries.map(a => word(a, adjFeatures));
        const adjGroup = adjToks.length === 1 ? adjToks[0] : { kind: 'alts', options: adjToks.map(t => [t]) };
        return around(spec.adjPosition === 'before' ? [adjGroup, headTok] : [headTok, adjGroup]);
    });
    // one determiner for all the alternatives of the head if it has the same form with each of them, otherwise one for each
    const shared = determiners.length > 0 && determiners.every(d => d.form === determiners[0].form), after = determiner?.place === 'after';
    if (determiners.length && !shared) phrases.forEach((p, i) => { phrases[i] = after ? [...p, determiners[i]] : [determiners[i], ...p]; });
    if (shared && !after) pre.unshift(determiners[0]);
    let core = phrases.length === 1 ? phrases[0] : [{ kind: 'alts', options: phrases }];
    if (shared && after) { if (determiner.kind === 'demonstrative') demonstrative = determiners[0]; else core = [...core, determiners[0]]; }
    const adpPos = adpositionPosition(spec.order);
    const headFinal = adpPos === 'after';
    let tokens = [...pre, ...core];
    // genitive: "the dog of the man" / "the man's dog": the possessor before the head in head-final languages, after it otherwise;
    // a case ending where the language has a genitive, otherwise the adposition "of"
    if (np.gen) {
        const g = prepositionalPhrase({ adp: 'of:adposition', case: 'genitive', np: np.gen }, ctx, adpPos).tokens;
        tokens = headFinal ? [...pre, ...g, ...core] : [...pre, ...core, ...g];
    }
    // relative clause: before the noun in head-final languages (closed by the relativiser), after it otherwise (opened by it)
    if (np.rel) {
        const inner = clauseTokens(np.rel.clause, ctx, false, { gap: np.rel.role, headNumber: number });
        const rel = word(need('that:pronoun'));
        tokens = headFinal ? [...pre, ...inner, rel, ...tokens.slice(pre.length)] : [...tokens, rel, ...inner];
    }
    // a demonstrative placed after the noun phrase
    if (demonstrative) tokens = [...tokens, demonstrative];
    // coordination: "A and B"
    if (np.and) {
        const second = nounPhrase(np.and, role, ctx);
        tokens = [...tokens, word(need('and:conjunction')), ...second.tokens];
    }
    return { tokens, head: heads.length === 1 && !np.and ? heads[0] : null, heads: np.and ? [] : heads, number: numberShown };
}

function prepositionalPhrase(pp, ctx, adpPos) {
    const { model, spec, word, need } = ctx;
    pp = { ...pp, np: whichDemonstrative(pp.np, ctx) };
    const heads = ctx.alternatives(pp.np.head);
    const objectPronoun = heads.some(h => h.pos === 'pronoun' && h.features.role === 'object');
    const caseMarked = ['cases', 'ergative'].includes(spec.relations) || (spec.relations === 'mixed' && CORE_ADPOSITION_CASES.has(pp.case));
    if (caseMarked && model.cases.includes(pp.case) && !objectPronoun) return nounPhrase(pp.np, { case: pp.case }, ctx);
    const inner = nounPhrase(pp.np, { case: model.baseCase }, ctx);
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
    for (const k of ['S', 'O', 'P', 'A', 'B']) if (template[k]) template[k] = whichWe(template[k], ctx);
    return { template, opts, owning, missing };
}

// What the parts of a clause need to know of each other: tense, verb, voice, cases of subject and object, person and number.
// The functions below fill `parts` (slot -> tokens); addSubject() completes the number and adds the agreement of the predicate.
function analyseClause({ template, opts, owning, missing }, ctx) {
    const { spec, model } = ctx;
    // tense sequence: a clause reported under a past verb keeps the speaker's tense in languages without backshift
    const shiftedBack = !!(template.shifted && opts.underPast && ctx.local.tenseSequence === 'absolute');
    if (shiftedBack) ctx.used.noShift = true;
    const tense = shiftedBack ? 'present' : (template.tense ?? 'present');
    if (missing) {
        const v = template.V, own = ctx.morph.affixes.verb;
        const host = !!(v.aspect || v.aux || v.voice || opts.infinitive || opts.converb || opts.subordinator || template.evid || (v.neg && own?.negation));
        missing = !copulaShown(template, ctx.copula, tense, host);
    }
    const verbEntry = template.V && !missing ? ctx.alternatives(template.V.head)[0] : null;
    const copula = missing || verbEntry?.features.transitivity === 'copula';
    const hasObject = (template.O && !template.O.adp) || opts.gap === 'O';
    const voice = template.V?.voice ?? null, voiceHow = voice ? ctx.valency[voice] : null;
    if (voice && !voiceHow) throw new Unavailable(`voice:${voice}`);
    // causative and applicative add an argument: an object is then a core argument whatever the verb says
    const transitive = !!verbEntry && hasObject && (['transitive', 'ditransitive'].includes(verbEntry.features.transitivity) || voice === 'causative' || voice === 'applicative');
    const ergative = model.alignment === 'ergative-absolutive';
    const caseS = ergative ? (transitive ? 'ergative' : 'absolutive') : 'nominative';
    const caseO = copula ? caseS : ergative ? 'absolutive' : (transitive ? 'accusative' : 'nominative');

    // Person and number of the subject drive verb agreement. A personal pronoun is dropped when the verb carries it.
    const sHeads = template.S ? asList(template.S.head).map(ref => ctx.index.resolve(ref)).filter(Boolean) : [];
    const sPronoun = sHeads.length === 1 && sHeads[0].pos === 'pronoun' && sHeads[0].features.person ? sHeads[0] : null;
    const person = template.mood === 'imperative' ? 2 : opts.gap === 'S' && opts.person ? opts.person : (sPronoun?.features.person ?? 3);
    const personNumber = opts.gap === 'S' ? (opts.headNumber ?? 'singular') : template.S?.and ? 'plural' : (sPronoun?.features.number ?? template.S?.number ?? 'singular');
    const prodrop = !!(ctx.morph.affixes.verb && verbEntry && sPronoun);
    return { template, opts, owning, missing, tense, verbEntry, voice, voiceHow, caseS, caseO, sPronoun, person, personNumber, prodrop, adpPos: adpositionPosition(spec.order), agree: undefined, parts: {} };
}

function addSubject(c, ctx) {
    const { spec } = ctx, { S } = c.template;
    if (!S) return;
    const r = nounPhrase(S, { case: c.caseS }, ctx);
    c.parts.S = c.prodrop ? [] : r.tokens;
    if (S.num && !S.and) c.personNumber = r.number;
    // gender of the subject: the noun's own; for he, she and it the natural one; for a demonstrative that agrees neuter; null (I, you, they, A and B) = the first gender
    const subjectGender = h => !spec.genders.length ? null : isDemonstrative(h) ? aloneGender(ctx.morph.affixes.determiners, spec) : h.pos === 'noun' ? genderOf(h, spec) : pronounGender(h, spec);
    const genders = r.heads.map(subjectGender), mixed = new Set(genders).size > 1;
    if (r.heads.length || S.and) c.agree = { gender: mixed ? null : genders[0] ?? null, genders: mixed ? genders.map(g => g ?? spec.genders[0]) : null, number: S.and ? 'plural' : S.num ? c.personNumber : (S.number ?? 'singular') };
}

function addObject(c, ctx) {
    let np = c.template.O;
    if (!np) return;
    if (np.refl) {
        const { sPronoun, person, personNumber } = c;
        const cls = typeof np.refl === 'string' ? np.refl : sPronoun?.tags?.includes('male') ? 'male' : sPronoun?.tags?.includes('female') ? 'female' : 'neutral';
        np = { head: reflexiveRef(ctx.info, person, personNumber, personNumber === 'plural' && person === 3 ? 'plural' : cls) };
    }
    c.parts.O = (np.adp ? prepositionalPhrase(np, ctx, c.adpPos) : nounPhrase(np, { case: c.caseO, agree: c.agree }, ctx)).tokens;
}

function addVerb(c, ctx) {
    const { template, opts, voice, voiceHow } = c, v = template.V;
    if (!v) return;
    const { local, morph: { affixes } } = ctx, verbAffixes = affixes.verb;
    const toks = [], particle = ref => toks.push(ctx.word(ctx.need(ref)));
    const imperative = template.mood === 'imperative', optative = template.mood === 'optative';
    const vf = {
        tense: c.tense, person: c.person, number: c.personNumber, imperative,
        negative: !!(v.neg && verbAffixes?.negation), potential: !!(v.aux === 'can:particle' && verbAffixes?.potential),
        optative: optative && !!verbAffixes?.optative, aspect: v.aspect && verbAffixes?.aspect ? v.aspect : null,
        voice: voiceHow === 'affix' ? voice : null, converb: !!opts.converb, subordinator: opts.subordinator ?? null
    };
    if (voiceHow === 'particle') particle(`${voice} marker:particle`);
    // languages without the matching verb suffix use a separate word before the verb
    if (optative && !verbAffixes?.optative) particle('may:particle');
    // prohibitive: the language may use a word or a suffix of its own instead of the ordinary negation
    const prohibitive = imperative && v.neg;
    vf.prohibitive = !!(prohibitive && local.prohibitive === 'suffix' && verbAffixes?.negation && affixes.local?.prohibitive);
    if (prohibitive && local.prohibitive === 'particle') { vf.negative = false; particle('prohibitive marker:particle'); }
    else if (v.neg && !verbAffixes?.negation) particle('not:particle');
    // evidentiality: a suffix on the verb or a particle after it
    let evidence = null;
    if (template.evid) {
        if (!evidentialsOf(local).includes(template.evid)) throw new Unavailable(`evidential:${template.evid}`);
        if (local.evidentiality.mode === 'suffix' && affixes.local?.evidential?.[template.evid]) vf.evidential = template.evid;
        else evidence = ctx.word(ctx.need(EVIDENTIAL_ENTRY[template.evid]));
    }
    if (v.aux && !vf.potential) particle(v.aux);
    if (v.aspect && !vf.aspect) particle(`${v.aspect} marker:particle`);
    if (!c.missing) {
        const verbs = ctx.alternatives(v.head);
        toks.push(verbs.length > 1 ? { kind: 'alts', options: verbs.map(e => [ctx.word(e, vf)]) } : ctx.word(c.verbEntry, vf));
    }
    c.parts.V = evidence ? [...toks, evidence] : toks;
}

// The possessor that is not the subject (P), the phrases that open the clause, and the adjuncts (A, B): a prepositional phrase (adp + np) or a
// bare noun phrase, e.g. "to me", "now".
function addAdjuncts(c, ctx) {
    const { template, parts } = c, bare = np => nounPhrase(np, { case: ctx.model.baseCase }, ctx).tokens;
    const phrase = np => np.adp ? prepositionalPhrase(np, ctx, c.adpPos).tokens : bare(np);
    if (template.P) parts.P = phrase(template.P);
    if (template.initial) parts.initial = template.initial.flatMap(bare);
    for (const key of ['A', 'B']) if (template[key]) parts[key] = phrase(template[key]);
}

// Subordinate clauses. The subordinator follows its clause in head-final languages and precedes it otherwise.
const place = (inner, word, position) => position === 'after' ? [...inner, word] : [word, ...inner];
const sameSubject = c => ({ gap: 'S', headNumber: c.personNumber, person: c.person });           // a clause whose subject is the subject of this one

function complementClause(comp, c, ctx) {
    const { complement } = ctx.sub;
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
    const inner = clauseTokens(quote.direct, ctx, true);
    return quotative === 'particle' ? place(inner, ctx.word(ctx.need('quotative marker:particle')), c.adpPos) : inner;
}

// A complement clause ("that ...") takes the place of the object; an adverbial clause goes first in head-final languages and last in
// head-initial ones (clauseOrder). Returns the clause that is joined with "and" for want of a converb, or null.
function addSubordinates(c, ctx) {
    const { template, parts } = c;
    if (template.comp) parts.O = [...(parts.O ?? []), ...complementClause(template.comp, c, ctx)];
    if (template.adv) parts.SUB = adverbialClause(template.adv, ctx);
    if (template.quote) parts.O = [...(parts.O ?? []), ...reportedSpeech(template.quote, c, ctx)];
    // a converb clause ("singing, he walked") comes first; without a converb the two clauses are joined with "and"
    if (!template.conv) return null;
    if (!ctx.sub.converb || !ctx.morph.affixes.subordinators?.converb) return clauseTokens(template.conv.clause, ctx, false, sameSubject(c));
    parts.CONV = clauseTokens(template.conv.clause, ctx, false, { ...sameSubject(c), converb: true });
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
function clauseOrder({ template, parts, owning, adpPos }, ctx) {
    const st = ctx.info, mark = (k, ref) => { parts[k] = [...parts[k], ctx.word(ctx.need(ref))]; };
    // possessor and thing possessed stand where "have" has its subject and its object; a possessor that is a topic comes first
    let places = ctx.spec.order.split('');
    if (['dative', 'locative', 'topic'].includes(owning)) { parts.O = parts.S; parts.S = parts.P ?? []; delete parts.P; }
    const owner = owning === 'topic' && parts.S.length > 0;
    if (owner) {
        places = ['S', ...places.filter(k => k !== 'O').map(k => k === 'S' ? 'O' : k)];
        if (st.topic === 'particle' && ctx.index.resolve('topic marker:particle')) mark('S', 'topic marker:particle');
    }
    const base = [...(parts.initial ? ['initial'] : []), ...places, 'A', 'B'];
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

// The particles of a whole sentence: question and politeness.
function sentenceParticles(tokens, template, ctx, adpPos) {
    const { wh, register } = ctx.local;
    // yes/no question: a final particle in head-final languages, an initial one otherwise
    if (template.q === 'yesno') tokens = place(tokens, ctx.word(ctx.need('question particle:particle')), adpPos);
    if (isWh(template) && wh.particle) tokens = place(tokens, ctx.word(ctx.need('question particle:particle')), adpPos);
    if (template.polite && register.particle !== 'none') tokens = place(tokens, ctx.word(ctx.need('polite marker:particle')), register.particle);
    return tokens;
}

// Realises one clause (a main sentence, `top`, or a subordinate clause) and returns its token sequence.
// The order of the steps matters: the first word that is missing is the one reported.
function clauseTokens(template, ctx, top, opts = {}) {
    const chosen = chooseConstruction(template, ctx, opts);
    if (chosen.alternatives) return [{ kind: 'alts', options: chosen.alternatives.map(t => clauseTokens(t, ctx, top, chosen.opts)) }];
    const c = analyseClause(chosen, ctx), { parts } = c, { coord } = c.template;
    addSubject(c, ctx);
    addObject(c, ctx);
    addVerb(c, ctx);
    addAdjuncts(c, ctx);
    const conjoined = addSubordinates(c, ctx);
    placeQuestionWords(c, ctx);
    let tokens = clauseOrder(c, ctx).flatMap(k => parts[k] ?? []);
    if (conjoined) tokens = [...conjoined, ctx.word(ctx.need('and:conjunction')), ...tokens];
    // coordinated clause: "A, and B" / "A, but B"
    if (coord) tokens = [...tokens, ctx.word(ctx.need(coord.conj)), ...clauseTokens(coord.clause, ctx, false)];
    return top ? sentenceParticles(tokens, c.template, ctx, c.adpPos) : tokens;
}

export function realize(template, lang) {
    const { spec } = lang;
    if (template.requires?.number && !spec.numbers.includes(template.requires.number)) return { id: template.id, english: template.en, skipped: 'unavailable' };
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

// "I have a dog" and the like, for the guide and the tables: simpler than the sentences of the list, where the things possessed are counted.
export function possessionExamples(lang) {
    const { spec, morphology: { model, affixes }, syntax: s, lexicon, numerals } = lang;
    const own = { spec, model, affixes, lexicon, numerals, info: s.information, valency: s.valency, subordination: s.subordination, local: s.local, possession: s.possession, copula: s.copula };
    const I = { head: 'pronoun.first_person_singular' }, man = { head: 'man:noun', det: 'definite' }, dog = { head: 'dog:noun', det: 'indefinite' }, V = { head: 'have:verb' };
    return [{ en: 'I have a dog.', S: I, V, O: dog }, { en: 'The man has a dog.', S: man, V, O: dog }, { en: 'The man does not have a dog.', S: man, V: { ...V, neg: true }, O: dog }]
        .map((t, i) => realize({ id: `having${i + 1}`, ...t }, own)).filter(r => !r.skipped);
}

// "You are my friend" and the like, for the guide and the tables; with the past where the language marks it.
export function copulaExamples(lang) {
    const { spec, morphology: { model, affixes }, syntax: s, lexicon, numerals } = lang;
    const own = { spec, model, affixes, lexicon, numerals, info: s.information, valency: s.valency, subordination: s.subordination, local: s.local, possession: s.possession, copula: s.copula };
    const I = { head: 'pronoun.first_person_singular' }, you = { head: 'pronoun.second_person_singular' }, V = { head: 'be:verb' };
    const friend = { head: 'friend:noun', poss: 'my:determiner' }, hungry = { head: 'hungry:adjective' }, dog = { head: 'dog:noun', det: 'definite' };
    return [{ en: 'You are my friend.', S: you, V, O: friend }, { en: 'You are not my friend.', S: you, V: { ...V, neg: true }, O: friend }, { en: 'I am hungry.', S: I, V, O: hungry },
        ...(affixes.verb ? [{ en: 'I was hungry.', S: I, V, O: hungry, tense: 'past' }] : []), { en: 'The dog is here.', S: dog, V, O: { head: 'here:adverb' } }]
        .map((t, i) => realize({ id: `copula${i + 1}`, ...t }, own)).filter(r => !r.skipped);
}

// Sentence sets. The template file holds { universal: [...], genres: { id: [...] } }; a plain array is a universal list.
export function templateSets(templates, genre) {
    if (Array.isArray(templates)) return { universal: templates, specialised: [] };
    return { universal: templates?.universal ?? [], specialised: genre ? (templates?.genres?.[genre] ?? []) : [] };
}

// Every lexical reference of a template (lemma:pos or id), including the function words the realiser adds on its own.
export function templateRefs(t) {
    const refs = new Set(['the:determiner', 'a:determiner', 'not:particle', 'can:particle']);
    const walk = x => {
        if (!x || typeof x !== 'object') return;
        for (const [k, v] of Object.entries(x)) {
            if (['head', 'adj', 'poss', 'adp', 'aux', 'conj'].includes(k)) asList(v).forEach(r => refs.add(r));
            else if (k === 'initial') { v.forEach(walk); if (isWh(t)) refs.add('question particle:particle'); }
            else if (['S', 'V', 'O', 'A', 'B', 'np', 'comp', 'adv', 'conv', 'quote', 'direct', 'indirect', 'clause', 'coord', 'gen', 'rel', 'and'].includes(k)) { walk(v); if (k === 'and' || k === 'conv') refs.add('and:conjunction'); if (k === 'quote') { refs.add('that:conjunction'); refs.add('quotative marker:particle'); } if (k === 'gen') refs.add('of:adposition'); if (k === 'rel') refs.add('that:pronoun'); }
            // function words the realiser adds for grammar the language may express with a separate word
            else if (k === 'q') refs.add('question particle:particle');
            else if (k === 'dem') { refs.add('demonstrative.this'); refs.add('demonstrative.that'); }
            else if (k === 'refl') REFLEXIVE_REFS.forEach(r => refs.add(r));
            else if (k === 'info') { if (v.topic) refs.add('topic marker:particle'); if (v.focus) refs.add('focus marker:particle'); }
            else if (k === 'aspect' || k === 'voice') refs.add(`${v} marker:particle`);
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
