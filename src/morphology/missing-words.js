// Words every language should have but the choice of the lexicon may leave out: the reflexives its system needs ("himself", "itself"…), "quickly",
// "silently", "always", "never", "need" and "must". They are made after every other word and ending, so that nothing else depends on them, each with a random stream
// of its own (late-words.js). All are roots: a language that lacks "quickly" lacks "quick" too. Pure, no DOM.
import { lateWords, plainEntry } from './late-words.js';
import { REFLEXIVE_REFS, reflexiveRef } from '../discourse/info.js';

// new ones go at the end: a word avoids the forms of those before it
export const EVERYDAY_WORDS = Object.freeze(['function.quickly', 'society.silently', 'number.always', 'number.never', 'action.need', 'function.must']);
export const neededWords = info => [...(info.reflexive === 'invariant' ? [reflexiveRef(info, 3, 'singular')] : REFLEXIVE_REFS), ...EVERYDAY_WORDS];

// ctx: { info, vocabulary, spec (mother), motherForms, taken, convert }. Returns { lexicon, roots }.
export function addMissingWords(lexicon, ctx) {
    const present = new Set(lexicon.map(e => e.id)), model = plainEntry(lexicon.find(e => e.id === 'grammar.more') ?? lexicon[0]);
    const motherForms = [...ctx.motherForms], taken = [...ctx.taken], roots = [];
    for (const id of neededWords(ctx.info)) {
        const word = present.has(id) ? null : ctx.vocabulary.find(e => e.id === id);          // the user may have deleted it
        if (!word) continue;
        const { root, today } = lateWords({ ...ctx, motherForms, taken, stream: `missing-words|${id}` }), protoForm = root(), form = today(protoForm);
        roots.push({ ...model, ...word, protoForm, form });
        motherForms.push(protoForm); taken.push(form);
    }
    return { lexicon: roots.length ? [...lexicon, ...roots] : lexicon, roots };
}
