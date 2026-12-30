// The plural in isolating languages, where nouns have no endings. One system for each language, drawn from the seed.
//   word     a plural word in the noun phrase: "PL dog" or "dog PL"
//   repeat   the noun is said twice: "dog dog"
//   none     no plural: "dog" is one or many
// With obligatory classifiers the plural word goes only with people ("PL man", but "dog"). A counted noun is never marked: "two dog".
// The plural word is a root of its own, the word for "they" or the word for "all". It is made after every other word (late-words.js).
// spec.plural stays "none": it speaks of affixes, and classifiers and language codes depend on it. Pure, no DOM.
import { rng } from '../core/rng.js';
import { lateWords, plainEntry } from '../morphology/late-words.js';
import { isPerson } from '../morphology/gender.js';

// Shares in per cent: estimates.
export const PLURAL_SHARES = Object.freeze({
    plain: Object.freeze({ word: 60, repeat: 15, none: 25 }),
    classifiers: Object.freeze({ word: 30, repeat: 0, none: 70 })
});
export const SOURCE_SHARES = Object.freeze({ root: 50, they: 35, all: 15 });
export const USUAL_PLACE_SHARE = 80;       // the plural word before the noun where the verb precedes the object, after it otherwise

export const PLURAL_MARKER = 'grammar.plural_marker';
const SOURCE_IDS = Object.freeze({ they: 'pronoun.third_person_plural', all: 'logic.all' });
const MODEL = 'logic.not';                 // the particle the entry of a new root is modelled on

const drawn = (shares, x) => { for (const [name, share] of Object.entries(shares)) if ((x -= share) < 0) return name; return Object.keys(shares)[0]; };

// null where nouns inflect: number is then a matter of affixes. copula: the system of copula.js.
export function choosePlural(spec, copula) {
    if (spec.morphology !== 'isolating') return null;
    const r = rng(`${spec.seed}|plural`), a = r() * 100, b = r() * 100, c = r() * 100;          // always the same draws, whatever they are used for
    const classifiers = !!spec.numeralSystem?.classifiers, system = drawn(PLURAL_SHARES[classifiers ? 'classifiers' : 'plain'], a);
    if (system !== 'word') return Object.freeze({ system });
    // without a copula "they dog" would be both "the dogs" and "they are dogs"
    const source = drawn(SOURCE_SHARES, b), usual = spec.order.indexOf('V') < spec.order.indexOf('O') ? 'before' : 'after';
    return Object.freeze({
        system, people: classifiers, source: source === 'they' && copula?.system === 'never' ? 'root' : source,
        place: c < USUAL_PLACE_SHARE ? usual : usual === 'before' ? 'after' : 'before'
    });
}

// Gives a finished lexicon the plural word. ctx: { choice, spec (mother), motherForms, taken, convert }
// Returns { lexicon, choice (what could be done with this dictionary), roots (the new word, if it is a root) }.
export function addPluralWord(lexicon, ctx) {
    const { choice } = ctx;
    if (choice?.system !== 'word') return { lexicon, choice, roots: [] };
    const byId = new Map(lexicon.map(e => [e.id, e])), from = byId.get(SOURCE_IDS[choice.source]);
    const plain = { ...plainEntry(byId.get(MODEL) ?? lexicon[0]), id: PLURAL_MARKER, lemma: 'plural marker', pos: 'particle', domain: 'grammar', group: 'number', tier: 'core', tags: [], features: {}, relations: {} };
    if (from) {
        const entry = { ...plain, form: from.form, protoForm: from.protoForm, ...(from.loan ? { loan: from.loan } : {}), colex: { with: from.id, lemma: from.lemma, kind: 'generalisation', note: 'grammaticalised as a plural word', group: 'plural' } };
        return { lexicon: [...lexicon, entry], choice, roots: [] };
    }
    const { root, today } = lateWords({ ...ctx, stream: 'plural' }), protoForm = root(), entry = { ...plain, protoForm, form: today(protoForm) };
    return { lexicon: [...lexicon, entry], choice: choice.source === 'root' ? choice : Object.freeze({ ...choice, source: 'root' }), roots: [entry] };
}

// People, and the gods and spirits one speaks of as people.
const DIVINE = new Set(['god', 'goddess', 'spirit']);
const isPersonLike = e => isPerson(e) || (e.pos === 'noun' && DIVINE.has(e.lemma));
// Whether this noun shows the plural, and whether the language has a plural at all.
export const showsPlural = (entry, plural) => entry.pos === 'noun' && hasPlural(plural) && (!plural.people || isPersonLike(entry));
export const hasPlural = plural => !!plural && plural.system !== 'none';

// ---- what the pages and the exports say ----
export function describePlural(plural) {
    if (!plural) return null;
    if (plural.system === 'none') return 'Nouns have no plural: the same word stands for one thing or for many, and the context or a numeral tells them apart.';
    if (plural.system === 'repeat') return 'The plural is made by saying the noun twice: “dog dog” for “dogs”. After a numeral the noun is said once: “two dog”.';
    const origin = { root: 'a word used only for this', they: 'the same word as “they”', all: 'the same word as “all”' }[plural.source];
    const [people, thing] = plural.place === 'before' ? ['PL man', 'PL dog'] : ['man PL', 'dog PL'];
    return `The plural is marked by a separate word ${plural.place} the noun, ${origin}: ${plural.people ? `“${people}” for “men”. Only nouns for people take it; “dog” is one or many` : `“${thing}” for “dogs”`}. After a numeral it is left out: “two ${plural.people ? 'man' : 'dog'}”.`;
}
