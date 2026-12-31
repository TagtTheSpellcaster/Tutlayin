// Words made on request: a word of the dictionary the lexicon of a language does not have is made for it afterwards, as if it had always been there.
//   form        a root of the mother language that goes through the sound changes, or, where the dictionary derives the word from others, a derived
//               word or a compound made with the language's own affixes. Bases the language lacks are made too. Never a loan.
//   grammar     gender, inflection class, root and broken plural by the rules the other words follow
//   no order    a form depends on the language and the word only, never on the other words made: each has a random stream of its own and keeps clear of
//               the words the language was generated with. Two words made on request may therefore, rarely, be homonyms.
// The language itself is not touched: withWords() returns another one with a longer lexicon. Names, script, grammar and description are made from the
// original, since they take the lexicon as a sample. Pure and deterministic, no DOM.
import { createWordFactory } from '../phonology/words.js';
import { isShort, conflictsWithFilters, genreExcludes, reservedElsewhere } from './select.js';
import { applyDerivation } from '../derivation/derive.js';
import { hasRoots, createRootFactory, breakPlurals } from '../morphology/rootpattern.js';
import { genderOfNew } from '../morphology/gender.js';
import { kindOf } from '../compose/words.js';
import { label } from './schema.js';
import { norm } from '../core/text.js';

export const canBeMade = e => !!kindOf(e);
// Of these ids, those the language has no word for and that can be made.
export function makeable(lang, vocabulary, ids) {
    const own = new Set(lang.lexicon.map(e => e.id)), wanted = new Set(ids.filter(id => !own.has(id)));
    return wanted.size ? vocabulary.filter(e => wanted.has(e.id) && canBeMade(e)) : [];
}

const texts = node => typeof node === 'string' ? [node] : node && typeof node === 'object' ? Object.values(node).flatMap(texts) : [];

// lang: a language as generated. -> (id) => the entry, or null if the word cannot be made. `made` collects the entries by id, bases included.
function createMaker(lang, vocabulary, derivations) {
    const { affixes, gender } = lang.morphology, { spec, convert, proto } = affixes.history, numerals = lang.numerals;
    const own = new Map(lang.lexicon.map(e => [e.id, e])), senses = new Map(vocabulary.map(e => [e.id, e])), rules = new Map(derivations.map(d => [d.id, d]));
    const numeralForms = [numerals.roots, numerals.words, (numerals.classifiers ?? []).map(c => c.form)].flatMap(texts), particles = Object.values(lang.derivation.affixes);
    const motherOf = e => e.protoForm ?? e.form;
    const mother = new Set([...lang.lexicon.map(motherOf), ...particles.map(a => a.protoForm), ...texts(proto)]);
    const today = new Set([...lang.lexicon.flatMap(e => [e.form, ...(e.plural ? [e.plural.form] : [])]), ...numeralForms, ...particles.map(a => a.form), ...texts(affixes)]);
    const particlesOf = lang.derivation.affixes, motherAffixes = Object.fromEntries(Object.entries(lang.derivation.affixes).map(([type, a]) => [type, { ...a, form: a.protoForm }]));
    const made = new Map(), busy = new Set();
    const letters = new Set([...lang.phonology.used.vowels, ...lang.phonology.used.consonants]), free = form => !today.has(form) && [...form.replace(/ /g, '')].every(x => letters.has(x));     // no other word, and no sound the language does not have today
    const known = id => own.get(id) ?? made.get(id), asMother = e => ({ ...e, form: motherOf(e) });

    // a root nobody else has, in the mother and today
    function newRoot(entry) {
        const stream = `on-request|${entry.id}`, plain = createWordFactory({ ...spec, seed: `${spec.seed}|${stream}` });
        const patterned = hasRoots(spec) && !isShort(entry) ? createRootFactory(spec, new Set(mother), stream) : null;
        const next = () => patterned?.(entry) ?? { form: plain({ short: isShort(entry) }) };
        let word = next();
        for (let i = 0; i < 200 && (mother.has(word.form) || !free(convert(word.form))); i++) word = next();
        return { ...entry, ...word };
    }
    // -> [the mother's word, its form today]: built from its bases where the dictionary says so, otherwise a root. A built word the sound changes would make
    // equal to another one, or to its own base ("apprentice", "apprenticeship"), is made again from its bases and affix of today, like the other words of the language.
    function wordFor(entry) {
        const root = newRoot(entry), asRoot = [root, convert(root.form)], rule = rules.get(entry.id), bases = rule?.bases.map(make);
        if (!bases?.every(Boolean)) return asRoot;
        const built = applyDerivation([...new Map(bases.map(b => [b.id, asMother(b)])).values(), root], [rule], spec, motherAffixes, mother, lang.derivation.phonology).lexicon.at(-1);
        const again = () => applyDerivation([...new Map(bases.map(b => [b.id, b])).values(), { ...root, form: convert(root.form) }], [rule], lang.spec, particlesOf, new Set(), lang.derivation.phonology).lexicon.at(-1);
        const fits = f => free(f) && !bases.some(b => b.form === f), regular = convert(built.form), form = built.derivation && (fits(regular) ? regular : (x => x.derivation && fits(x.form) ? x.form : null)(again()));
        return form ? [built, form] : asRoot;
    }
    function make(id) {
        if (known(id)) return known(id);
        const entry = senses.get(id);
        if (!entry || !canBeMade(entry) || busy.has(id)) return null;
        busy.add(id);
        const [word, form] = wordFor(entry), grown = { ...word, protoForm: word.form, form, onRequest: true };
        busy.delete(id);
        const [whole] = breakPlurals([grown], spec, convert, today).lexicon;
        const finished = Object.freeze(gender && entry.pos === 'noun' ? { ...whole, ...genderOfNew(word, gender, spec, x => known(x) && asMother(known(x))) } : whole);
        made.set(id, finished);
        return finished;
    }
    return { make, made };
}

const makers = new WeakMap();
const makerOf = (lang, vocabulary, derivations) => { if (!makers.has(lang)) makers.set(lang, createMaker(lang, vocabulary, derivations)); return makers.get(lang); };

// The language with the words asked for, and the bases they need. ids that cannot be made, or that the language has, are passed over; with nothing to add
// the answer is the language itself. The order of the ids does not matter.
export function withWords(lang, ids, vocabulary, derivations = []) {
    const { make } = makerOf(lang, vocabulary, derivations), own = new Set(lang.lexicon.map(e => e.id)), added = new Map();
    const add = id => { if (own.has(id) || added.has(id)) return; const e = make(id); if (!e) return; added.set(id, e); e.derivation?.bases.forEach(add); };
    ids.forEach(add);
    if (!added.size) return lang;
    return Object.freeze({ ...lang, lexicon: [...lang.lexicon, ...[...added.values()].sort((a, b) => (a.id < b.id ? -1 : 1))] });
}

// Why the language would not have had the word by itself: 'setting' (era or biome), 'reserved' (to another genre), 'genre', or null.
export const whyLeftOut = (e, spec) => conflictsWithFilters(e, spec) ? 'setting' : reservedElsewhere(e, spec) ? 'reserved' : genreExcludes(e, spec) ? 'genre' : null;

// The senses of the dictionary a text can mean, among those the language does not have: the whole name first, then (more: true) names that begin with it,
// then those that contain it. kind: noun, verb, adjective, adverb, or null for all of them.
export function findSenses(lang, vocabulary, text, { kind = null, more = false, limit = 12 } = {}) {
    const plain = x => norm(x).replace(/^to (?=\S)/, ''), t = plain(String(text ?? ''));
    if (!t) return [];
    const own = new Set(lang.lexicon.map(e => e.id)), rank = e => { const l = plain(e.lemma); return l === t || plain(label(e)) === t ? 0 : !more ? 9 : l.startsWith(t) ? 1 : l.split(/[\s-]/).some(w => w.startsWith(t)) ? 2 : 9; };
    return vocabulary.filter(e => !own.has(e.id) && canBeMade(e) && (!kind || kindOf(e) === kind)).map(e => [rank(e), e]).filter(([k]) => k < 9)
        .sort(([a, x], [b, y]) => a - b || x.lemma.length - y.lemma.length || x.lemma.localeCompare(y.lemma, 'en') || (x.id < y.id ? -1 : 1)).slice(0, limit).map(([, e]) => e);
}
