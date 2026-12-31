// The words of a language the composer offers, and how what the user types is found among them. Pure, no DOM.
import { label } from '../lexicon/schema.js';
import { BE } from '../syntax/copula.js';
import { HAVE } from '../syntax/possession.js';
import { QUANTIFIERS } from '../syntax/quantifiers.js';
import { THIS, THAT } from '../morphology/demonstratives.js';
import { LOGOPHOR } from '../syntax/logophor.js';
import { EACH_OTHER } from '../morphology/verb-person.js';

export const SELF = 'self';                      // "myself, himself…": the word follows the subject
export { BE, HAVE, THIS, THAT, EACH_OTHER };
// "Be" and "have" are always offered: a language without the verb has another way to say it (copula.js, possession.js).
const STAND_IN = [[BE, 'be'], [HAVE, 'have']].map(([id, lemma]) => Object.freeze({ id, lemma, pos: 'verb', features: {}, tags: [] }));
const OFTEN = ['number.always', 'number.never', 'number.often', 'number.sometimes'], TIMES = ['time.today', 'time.tomorrow', 'time.yesterday', 'time.tonight', 'time.soon', 'time.later'];
export const BEFORE_VERB = new Set(OFTEN);       // in English they stand before the verb
const NOT_ADVERBS = new Set(['grammar.more', 'time.tonight_adv']), POSSESSIVES = ['my', 'your', 'his', 'her', 'its', 'our', 'our_inclusive', 'their'].map(x => `function.${x}`);
// Adpositions that make no phrase of their own here: possession, comparison, clauses.
const NOT_PLACES = new Set(['of', 'per', 'like', 'than']);
const CONJUNCTIONS = ['logic.because', 'logic.if', 'function.when', 'function.while', 'function.although'];

// The kind of word a field for typing, or the list of adverbs, takes this entry of the dictionary as; null for the others. It decides what can be made
// on request too (../lexicon/on-request.js): not "be" and "have", which a language without them says in another way, nor the words of the grammar.
export function kindOf(e) {
    if (e.id === BE || e.id === HAVE) return null;
    if (e.pos === 'noun' || e.pos === 'adjective') return e.pos;
    if (e.pos === 'verb') return e.auxiliary || e.id.startsWith('grammar.') ? null : 'verb';
    if (OFTEN.includes(e.id) || TIMES.includes(e.id)) return 'adverb';
    return e.pos === 'adverb' && !e.id.startsWith('interrogative.') && !NOT_ADVERBS.has(e.id) ? 'adverb' : null;
}

const cache = new WeakMap();
export function wordsOf(lang) {
    if (!cache.has(lang.lexicon)) cache.set(lang.lexicon, collect(lang.lexicon));
    return cache.get(lang.lexicon);
}
function collect(lexicon) {
    const byId = new Map(lexicon.map(e => [e.id, e])), at = ids => ids.map(id => byId.get(id)).filter(Boolean), of = (pos, test = () => true) => lexicon.filter(e => e.pos === pos && test(e));
    const missing = STAND_IN.filter(e => !byId.has(e.id));
    for (const e of missing) byId.set(e.id, e);
    const lists = {
        noun: of('noun'), verb: [...missing, ...of('verb', e => !e.auxiliary && !e.id.startsWith('grammar.'))], adjective: of('adjective'),
        adverb: [...of('adverb', e => !e.id.startsWith('interrogative.') && !NOT_ADVERBS.has(e.id)), ...at(OFTEN), ...at(TIMES)],
        adposition: of('adposition', e => !NOT_PLACES.has(e.lemma)), conjunction: at(CONJUNCTIONS), quantifier: at(QUANTIFIERS), possessive: at(POSSESSIVES),
        pronoun: of('pronoun', e => e.features?.person && e.features.role !== 'object' && e.id !== LOGOPHOR),
        demonstrative: lexicon.filter(e => e.id.startsWith('demonstrative.') && e.id !== THIS && e.id !== THAT)
    };
    return { byId, lists, names: Object.fromEntries(['noun', 'verb', 'adjective', 'adverb'].map(k => [k, namesOf(lists[k])])) };
}
// One name for each word: its English, with the field added where two words share it.
function namesOf(list) {
    const count = new Map(), plain = e => label(e).replace(/^to (?=\S)/, m => e.pos === 'verb' ? '' : m);
    for (const e of list) count.set(plain(e), (count.get(plain(e)) ?? 0) + 1);
    const nameOf = new Map(), idOf = new Map();
    for (const e of list) {
        let name = count.get(plain(e)) > 1 ? `${plain(e)} [${e.domain}]` : plain(e);
        while (idOf.has(name.toLowerCase())) name = `${name} (${e.form})`;
        nameOf.set(e.id, name); idOf.set(name.toLowerCase(), e.id);
    }
    return { nameOf, idOf };
}
// The id of the word typed: its English name, the lemma without its sense, or the word of the language; null if there is none.
export function findWord(words, kind, text) {
    const t = String(text ?? '').trim().toLowerCase().replace(/^to (?=\S)/, m => kind === 'verb' ? '' : m);
    if (!t || !words.names[kind]) return null;
    return words.names[kind].idOf.get(t) ?? (words.lists[kind].find(e => e.lemma.toLowerCase() === t) ?? words.lists[kind].find(e => e.form?.toLowerCase() === t))?.id ?? null;
}
export const nameOfWord = (words, kind, id) => words.names[kind]?.nameOf.get(id) ?? '';
// What to call a word this language does not have: the end of its id.
export const plainName = id => String(id).split('.').at(-1).replace(/_(v|n|adj|adv)$/, '').replace(/_/g, ' ');
