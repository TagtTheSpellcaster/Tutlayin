// Degrees of the past. One system for each language, drawn from the seed; isolating languages do not mark tense:
//   one     one past, as in English
//   two     a recent past (up to yesterday) and a remote one
//   three   a past of today, a recent one and a remote one (agglutinative only)
// "past" is always the recent one: its endings are those the language had before, and the new ones are made after every other word and ending.
// A template says { tense: 'past', distance: 'remote' }; a language with one past takes no notice of the distance. The past of today is only in
// the tables: no sentence is about today. In fusional languages the remote past has one series of endings for all the classes. Pure, no DOM.
import { rng } from '../core/rng.js';
import { createAffixFactory } from '../phonology/words.js';
import { personCells } from './affixes.js';

// Shares by morphological type, in per cent: estimates.
export const PAST_SHARES = Object.freeze({
    agglutinative: Object.freeze({ one: 70, two: 22, three: 8 }),
    fusional: Object.freeze({ one: 85, two: 15, three: 0 })
});
export const REMOTE = 'remote past', TODAY = 'past of today';
const ORDER = ['present', TODAY, 'past', REMOTE, 'future'];
const NEW = { one: [], two: [REMOTE], three: [REMOTE, TODAY] };

// null in isolating languages
export function choosePasts(spec) {
    const shares = PAST_SHARES[spec.morphology];
    if (!shares) return null;
    let x = rng(`${spec.seed}|pasts`)() * 100;
    for (const [system, share] of Object.entries(shares)) if ((x -= share) < 0) return system;
    return 'one';
}

// The endings in the mother's sounds, { tense: form } or { tense: { cell: form } } in fusional languages; null with one past.
export function pastEndings(spec, system, pronouns, reserved) {
    const tenses = NEW[system] ?? [];
    if (!tenses.length) return null;
    const make = createAffixFactory({ ...spec, seed: `${spec.seed}|pasts` }, reserved);
    return Object.fromEntries(tenses.map(t => [t, spec.morphology === 'fusional' ? Object.fromEntries(personCells(spec, { pronouns }).map(cell => [cell, make()])) : make()]));
}
export function withPasts(affixes, endings) {
    if (!endings) return affixes;
    const key = affixes.verb.mode === 'fusional' ? 'fused' : 'tense';
    return { ...affixes, verb: { ...affixes.verb, [key]: { ...affixes.verb[key], ...endings } } };
}

export const isPast = tense => tense === 'past' || tense === REMOTE || tense === TODAY;
// The tenses that have endings, in order of time.
export const tensesOf = verb => { const table = verb?.tense ?? verb?.fused ?? {}; return ORDER.filter(t => t in table); };
// The tense of a clause in this language.
export const tenseIn = (verb, tense, distance) => tense === 'past' && distance === 'remote' && REMOTE in (verb?.tense ?? verb?.fused ?? {}) ? REMOTE : tense;

// ---- what the pages and the exports say ----
export const tenseLabel = (tense, system) => tense === 'past' && system !== 'one' ? 'recent past' : tense;
export function describePasts(system) {
    return {
        one: 'There is one past tense, whatever the distance in time.',
        two: 'There are two past tenses: the recent past, up to yesterday, and the remote past, for what happened before; stories are told in the remote past.',
        three: 'There are three past tenses: the past of today, the recent past, up to yesterday, and the remote past, for what happened before; stories are told in the remote past.'
    }[system] ?? null;
}
