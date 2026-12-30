// Demonstratives: how many terms a language has and what sets them apart.
//   one         "this" only; a contrast is made with the adverb: "this" and "this there"
//   two         this, that
//   three       a third term: near the hearer (this, that near you, that) or very far (this, that, that over there)
//   height      two terms, and "that" joined with "up" or "down" for what is higher or lower; plain "that" is for the same level
//   visibility  two terms, and a word of its own for what cannot be seen
// Never more than one dimension besides distance from the speaker. The new words are made after everything else (late-words.js).
// Pure and deterministic, no DOM.
import { rng } from '../core/rng.js';
import { lateWords, plainEntry } from './late-words.js';
import { agreementOf } from './determiners.js';
import { inflect } from './inflect.js';

export const SYSTEMS = Object.freeze([['one', 0.05], ['two', 0.5], ['three', 0.3], ['height', 0.07], ['visibility', 0.08]]);
export const HEARER = 0.5;        // three terms: share of the languages whose third term is near the hearer

export const THIS = 'demonstrative.this', THAT = 'demonstrative.that', THERE = 'space.there';
const UP = 'function.up', DOWN = 'function.down';
// id, gloss in the lexicon, English in the sentences, the adverb it is made with (none = a root of its own)
const TERMS = Object.freeze({
    hearer: [{ id: 'demonstrative.near_hearer', gloss: 'near you', english: 'that near you' }],
    distant: [{ id: 'demonstrative.distant', gloss: 'far away', english: 'that over there' }],
    height: [{ id: 'demonstrative.higher', gloss: 'up there', english: 'that up there', adverb: UP }, { id: 'demonstrative.lower', gloss: 'down there', english: 'that down there', adverb: DOWN }],
    visibility: [{ id: 'demonstrative.unseen', gloss: 'out of sight', english: 'that out of sight' }]
});

export function chooseDemonstratives(spec) {
    const r = rng(`${spec.seed}|demonstratives`), system = r(), third = r();          // always the same draws, whatever they are used for
    let sum = 0;
    const terms = SYSTEMS.find(([, w]) => system < (sum += w))?.[0] ?? 'two';
    return Object.freeze({ terms, third: terms !== 'three' ? null : third < HEARER ? 'hearer' : 'distant' });
}

// The terms besides this and that.
export const extraTerms = d => TERMS[d?.terms === 'three' ? d.third : d?.terms] ?? [];
export const isDemonstrative = e => e.pos === 'determiner' && e.id.startsWith('demonstrative.');

// Gives a finished lexicon the terms of the language. ctx: { choice, spec (mother), motherForms, taken, convert }
// Returns { lexicon, choice (what could be done with this dictionary), roots (the new words), dropped (ids that are no longer there) }.
export function addDemonstratives(lexicon, ctx) {
    const byId = new Map(lexicon.map(e => [e.id, e])), has = (...ids) => ids.every(id => byId.has(id));
    const plain = Object.freeze({ ...ctx.choice, terms: 'two', third: null });
    if (ctx.choice.terms === 'one') return has(THIS, THERE) ? { lexicon: lexicon.filter(e => e.id !== THAT), choice: ctx.choice, roots: [], dropped: new Set([THAT]) } : { lexicon, choice: plain, roots: [], dropped: new Set() };
    const extra = extraTerms(ctx.choice);
    if (!has(THAT, ...extra.map(t => t.adverb).filter(Boolean))) return { lexicon, choice: plain, roots: [], dropped: new Set() };
    const { root, joined, today } = lateWords({ ...ctx, stream: 'demonstratives' });
    const that = byId.get(THAT);
    const roots = extra.map(({ id, gloss, adverb }) => {
        const protoForm = adverb ? joined(that.protoForm, byId.get(adverb).protoForm) : root();
        return { ...plainEntry(that), id, gloss, protoForm, form: today(protoForm), ...(adverb ? { composed: `that + ${byId.get(adverb).lemma}` } : {}) };
    });
    return { lexicon: roots.length ? lexicon.flatMap(e => e.id === THAT ? [e, ...roots] : [e]) : lexicon, choice: ctx.choice, roots, dropped: new Set() };
}

// ---- a demonstrative that stands alone ("this is good") ----
// Its gender where demonstratives agree: neuter, or masculine without a neuter; the adjective of the predicate agrees with it.
export const aloneGender = (determiners, spec) => !determiners?.agree?.demonstrative || !spec.genders.length ? null : spec.genders.includes('neuter') ? 'neuter' : 'masculine';
// The features inflect() needs: always the case; gender only where demonstratives agree.
export function aloneFeatures(determiners, spec, c = null) {
    const agreeing = agreementOf('demonstrative', determiners, { gender: aloneGender(determiners, spec), number: 'singular', case: c });
    return agreeing.agree ? agreeing : { alone: true, case: c };
}

// ---- what the pages and the exports say ----
export function describeDemonstratives(d, spec, model, determiners) {
    const out = [{
        one: 'There is one demonstrative, whatever the distance. Where two things are contrasted, the second is “this there”. “Here” and “there” are two words.',
        two: 'There are two demonstratives: “this” for what is near the speaker, “that” for what is not.',
        three: d.third === 'hearer' ? 'There are three demonstratives: one for what is near the speaker, one for what is near the hearer, one for what is away from both.' : 'There are three demonstratives, by distance from the speaker: near, far and very far.',
        height: 'There are two demonstratives, “this” and “that”; “that” is joined with “up” or “down” for things higher or lower than the speaker, and is used alone for things at the same level.',
        visibility: 'There are two demonstratives for what can be seen, “this” and “that”, and another word for what is out of sight.'
    }[d.terms]];
    if (spec.morphology === 'isolating') return out;
    const gender = aloneGender(determiners, spec), cased = model.cases.length > 0;
    if (cased || gender) out.push(`A demonstrative that stands alone ${[cased ? 'takes the case endings' : null, gender ? `is ${gender}, and so is an adjective said of it` : null].filter(Boolean).join('; it ')}.`);
    return out;
}

// The forms of a demonstrative that stands alone: { cases, rows: [{ label, id, cells: [{ parts, tail }] }] }; tail is the word "there" of a contrast.
export function demonstrativeTable(lang) {
    const { spec, morphology: { model, affixes } } = lang, d = lang.syntax.information.demonstrative, at = id => lang.lexicon.find(e => e.id === id);
    const cases = spec.morphology !== 'isolating' && model.cases.length ? model.cases : [null];
    const row = (id, label, tail = null) => at(id) && { id, label, cells: cases.map(c => ({ parts: inflect(at(id), aloneFeatures(affixes.determiners, spec, c), { spec, model, affixes }).parts, tail })) };
    const that = d.terms === 'three' ? (d.third === 'hearer' ? 'that (away from both)' : 'that (far)') : d.terms === 'height' ? 'that (same level)' : d.terms === 'visibility' ? 'that (in sight)' : 'that';
    const extra = extraTerms(d).map(t => row(t.id, `that (${t.gloss})`)), near = d.third === 'hearer';
    const rows = [row(THIS, 'this'), ...(near ? extra : []), d.terms === 'one' ? row(THIS, 'that, in a contrast (this + there)', at(THERE)?.form ?? null) : row(THAT, that), ...(near ? [] : extra)];
    return { cases, rows: rows.filter(Boolean) };
}
