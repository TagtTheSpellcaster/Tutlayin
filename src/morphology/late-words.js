// Words made after the lexicon is finished (pronouns.js, demonstratives.js, ../syntax/plural.js): own random stream, so that no other form depends on them.
import { createWordFactory } from '../phonology/words.js';
import { attach } from './inflect.js';

// spec: the mother's; stream: name of the random stream; motherForms: words of the mother; taken: every form in use today; convert: mother -> today
export function lateWords({ spec, stream, motherForms, taken: used, convert }) {
    const make = createWordFactory({ ...spec, seed: `${spec.seed}|${stream}` });
    const mother = new Set(motherForms), taken = new Set(used);
    // a new root of the mother
    const root = () => { let form = make({ short: true }); for (let i = 0; mother.has(form) && i < 50; i++) form = make({ short: true }); mother.add(form); return form; };
    const joined = (...parts) => parts.reduce((built, x) => built + attach(built, x, spec));
    // the form of today; where it would coincide with another word the older shape stays, or a syllable is added
    const today = proto => { let form = convert(proto); if (taken.has(form)) form = proto; for (let i = 0; taken.has(form) && i < 20; i++) form = joined(form, make({ short: true })); taken.add(form); return form; };
    return { root, joined, today };
}

// What a new word inherits from the entry it is modelled on: everything but the history of its form.
export function plainEntry({ colex, colexHeads, loan, root, pattern, plural, derivation, ...plain }) { return plain; }
