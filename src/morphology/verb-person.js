// Persons on the verb besides the subject suffix every inflecting language has, reflexive and reciprocal. Drawn from the seed:
//   object     none | pronouns (the affix takes the place of an object pronoun: "help-I-you") | always (also with a noun: "see-I-it the dog")
//   subject    suffix | prefix (agglutinative only): the same forms, moved before the stem; the tense stays a suffix
//   place      of the object affix; on the side of the subject or on the other one. first: which of the two comes first on the same side
//   reflexive  none | same (one suffix for "myself" and "each other") | distinct (two suffixes) | only (a suffix for "myself", a word for "each other")
// In fusional languages the object follows the portmanteau ending, and the reflexive closes the verb (Russian -sja); in agglutinative ones
// the reflexive stands with the voice suffixes. A verb with the reflexive has no object: it is intransitive.
// The endings are made after every other word and ending. Pure, no DOM.
import { rng } from '../core/rng.js';
import { createAffixFactory } from '../phonology/words.js';
import { personCells } from './affixes.js';
import { affixForms } from './harmony.js';

// Shares in per cent: estimates. The means over the genres were compared with chapters 102, 104 and 106 of WALS.
export const OBJECT_SHARES = Object.freeze({ isolating: 0, agglutinative: 60, fusional: 20 });
export const REFLEXIVE_SHARES = Object.freeze({ isolating: 0, agglutinative: 60, fusional: 25 });
export const PREFIX_SHARES = Object.freeze({ verbFirst: 40, objectFirst: 25 });      // the subject; the verb before or after the object
export const PRONOUNS_ONLY = 60, SAME_SIDE = 70, SUBJECT_FIRST = 60;
export const REFLEXIVE_KINDS = Object.freeze({ same: 50, distinct: 35, only: 15 });
export const EACH_OTHER = 'function.each_other';

export const SUBJECT_ONLY = Object.freeze({ object: 'none', subject: 'suffix', place: null, first: null, reflexive: 'none' });

export function chooseVerbPerson(spec) {
    if (spec.morphology === 'isolating') return SUBJECT_ONLY;
    const r = rng(`${spec.seed}|verb person`), [a, b, c, d, e, f, g] = Array.from({ length: 7 }, () => r() * 100);       // always the same draws
    const fusional = spec.morphology === 'fusional', verbFirst = spec.order.indexOf('V') < spec.order.indexOf('O');
    const object = a >= OBJECT_SHARES[spec.morphology] ? 'none' : b < PRONOUNS_ONLY ? 'pronouns' : 'always';
    const subject = !fusional && c < PREFIX_SHARES[verbFirst ? 'verbFirst' : 'objectFirst'] ? 'prefix' : 'suffix';
    const place = object === 'none' ? null : fusional || d < SAME_SIDE ? subject : subject === 'prefix' ? 'suffix' : 'prefix';
    const first = place !== subject ? null : fusional || e < SUBJECT_FIRST ? 'subject' : 'object';
    const { same, distinct } = REFLEXIVE_KINDS;
    const reflexive = f >= REFLEXIVE_SHARES[spec.morphology] ? 'none' : g < same ? 'same' : g < same + distinct ? 'distinct' : 'only';
    return Object.freeze({ object, subject, place, first, reflexive });
}

// What stands on one side of the verb, in the order in which it is said: ['subject', 'object'].
export function personsAt(choice, side) {
    const { subject, place, first } = choice ?? SUBJECT_ONLY, here = [...(subject === side ? ['subject'] : []), ...(place === side ? ['object'] : [])];
    return first === 'object' ? here.reverse() : here;
}

// The endings in the mother's sounds, or null: { object: { cell: form }, reflexive, reciprocal }.
export function personEndings(spec, choice, pronouns, reserved) {
    if (choice.object === 'none' && choice.reflexive === 'none') return null;
    const make = createAffixFactory({ ...spec, seed: `${spec.seed}|verb person` }, reserved), out = {};
    if (choice.object !== 'none') out.object = Object.fromEntries(personCells(spec, { pronouns }).map(cell => [cell, make()]));
    if (choice.reflexive !== 'none') out.reflexive = make();
    if (choice.reflexive === 'distinct') out.reciprocal = make();
    return out;
}

// ---- what the pages and the exports say ----
const SLOT = { subject: 'subject agreement', object: 'object agreement' };
export const personSlots = (choice, side) => personsAt(choice, side).map(k => SLOT[k]);
// "stem – voice – ... – subject agreement – ...", for agglutinative verbs, without the suffixes an auxiliary replaces (../syntax/auxiliaries.js)
export const verbSlots = (choice, verb) => [...personSlots(choice, 'prefix'), 'stem', 'voice', ...(verb.potential ? ['ability'] : []), ...(verb.negation ? ['negation'] : []), ...(Object.values(verb.aspect).some(Boolean) ? ['aspect'] : []), 'tense', ...personSlots(choice, 'suffix')];
export const verbSuffixes = verb => [['ability', verb.potential], ['negation', verb.negation], ['imperative', verb.imperative], ['optative', verb.optative], ...Object.entries(verb.aspect)].filter(([, form]) => form);

// Affixes as they are written in a text: "a-" or "-a", with both forms where vowel harmony changes the suffix.
export const written = (form, side, harmony) => side === 'prefix' ? `${form}-` : affixForms(form, harmony).map(x => `-${x}`).join(' / ');

export function describeVerbPerson(choice, spec) {
    if (spec.morphology === 'isolating') return null;
    const { object, subject, place, first } = choice;
    const out = [subject === 'prefix' ? 'The person of the subject is a prefix of the verb; the tense is a suffix.' : spec.morphology === 'fusional' ? 'The person of the subject is part of the ending of the verb.' : 'The person of the subject is a suffix of the verb.'];
    if (object === 'none') return `${out[0]} The object is not marked on the verb.`;
    const where = first === 'subject' ? `${place}, after the subject` : first === 'object' ? `${place}, before the subject` : place;
    out.push(object === 'pronouns' ? `The person of the object is a ${where}: it takes the place of an object pronoun and is not used with a noun.` : `The person of the object is a ${where}: it takes the place of an object pronoun and is also there when the object is a noun.`);
    return out.join(' ');
}
// null where reflexives are words only
export function describeReflexive(choice, affixes) {
    const { reflexive, reciprocal, harmony } = affixes, w = x => written(x, 'suffix', harmony);
    return {
        none: null,
        same: () => `the verb suffix ${w(reflexive)}, for both “myself” and “each other”`,
        distinct: () => `the verb suffix ${w(reflexive)}; “each other” is the suffix ${w(reciprocal)}`,
        only: () => `the verb suffix ${w(reflexive)}; “each other” is a separate word`
    }[choice.reflexive]?.() ?? null;
}
