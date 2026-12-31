// Sound changes have no exceptions, so words that were different may come to be the same. Most pairs stay ("not" and "wolf"); where the two could
// not be told apart in use one of them is replaced, as Gascon gave up its word for the cock when it became the one for the cat (Gilliéron):
//   analogy     a derived word is made again from its base and its affix as they are today
//   diminutive  a noun is taken up with the diminutive affix (Latin auris, but French oreille from auricula)
//   root        any other word gives way to another root
// Pure and deterministic, no DOM.
import { createWordFactory } from '../phonology/words.js';
import { joinMorphs, derivationPhonology } from '../derivation/derive.js';

const CONTENT = new Set(['noun', 'verb', 'adjective']), CLOSED = new Set(['grammar', 'space', 'time']);
export const isGrammatical = e => !CONTENT.has(e.pos) && e.domain !== 'taboo' && (e.pos !== 'adverb' || CLOSED.has(e.domain));
export const MOST = 3;          // words that may share a form

const basesOf = e => e.derivation?.bases ?? [];
const related = (a, b) => basesOf(a).includes(b.id) || basesOf(b).includes(a.id) || basesOf(a).some(x => basesOf(b).includes(x));
// Whether two words can share a form: not two words of the grammar, nor a word and its derivative, nor two words of one kind and one field.
export const mayCoincide = (a, b) => !(isGrammatical(a) && isGrammatical(b)) && !related(a, b) && !(a.pos === b.pos && a.domain === b.domain);

// Which word stays: the pronouns, the other words of the grammar, then the common ones, then the words others are made of.
const rank = e => (e.pos === 'pronoun' && e.features?.person ? -3 : isGrammatical(e) ? 0 : 3) + (e.tier === 'core' ? 0 : e.tier === 'common' ? 1 : 2) + (e.derivation ? 6 : 0);
const orders = new WeakMap();
function orderOf(words) {
    if (!orders.has(words)) orders.set(words, words.map((e, i) => [rank(e), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, i]) => i));
    return orders.get(words);
}

// The words that have to give way: Map(index -> index of the word that stays, or null for a numeral). fixed: forms no word may have; own: ids left alone.
export function clashes(words, forms, fixed = new Set(), own = new Set()) {
    const count = new Map(), kept = new Map(), out = new Map();
    for (const f of forms) count.set(f, (count.get(f) ?? 0) + 1);
    for (const i of orderOf(words)) {
        const f = forms[i];
        if (own.has(words[i].id)) continue;
        if (fixed.has(f)) { out.set(i, null); continue; }
        if (count.get(f) === 1) continue;
        const same = kept.get(f) ?? [], other = same.length >= MOST ? same[0] : same.find(k => !mayCoincide(words[k], words[i]));
        if (other !== undefined) out.set(i, other); else kept.set(f, [...same, i]);
    }
    return out;
}

// New forms for them. ctx: { spec (mother), today (daughter's spec), convert, motherAffixes, affixes, fixed, own, stream }
// Returns Map(index -> { kind, form, protoForm, old, with: lemma or null }).
export function replacements(words, forms, ctx) {
    const found = clashes(words, forms, ctx.fixed, ctx.own), out = new Map();
    if (!found.size) return out;
    const { spec, today, convert } = ctx, make = createWordFactory({ ...spec, seed: `${spec.seed}|${ctx.stream}` }), phon = derivationPhonology(spec);
    const at = new Map(words.map((e, i) => [e.id, i])), mother = new Set(words.map(e => e.form));
    const taken = new Set([...forms, ...ctx.fixed, ...Object.values(ctx.affixes).map(a => a.form)]);
    const free = f => !!f && [...f].length > 1 && !taken.has(f);
    const joined = (stem, a, where) => joinMorphs(a.position === 'prefix' ? [a.form, stem] : [stem, a.form], where, phon, false);
    for (const [i, other] of found) {
        const e = words[i], d = e.derivation, affix = d && d.position !== 'pattern' && d.bases.length === 1 ? ctx.affixes[d.type] : null;
        let made = null;
        if (affix) {
            const base = at.get(d.bases[0]), form = base === undefined ? null : joined(out.get(base)?.form ?? forms[base], affix, today);
            if (free(form)) made = { kind: 'analogy', form, protoForm: e.form };
        }
        if (!made && e.pos === 'noun' && !d) {
            const protoForm = joined(e.form, ctx.motherAffixes.diminutive, spec), form = convert(protoForm);
            if (free(form)) made = { kind: 'diminutive', form, protoForm };
        }
        for (let k = 0; !made && k < 400; k++) {
            const protoForm = make({ short: isGrammatical(e) && k < 100 }), form = convert(protoForm);
            if (!mother.has(protoForm) && free(form)) made = { kind: 'root', form, protoForm };
        }
        if (!made) continue;          // a language with hardly any sounds: the two words stay the same
        taken.add(made.form); mother.add(made.protoForm);
        out.set(i, { ...made, old: forms[i], with: other === null ? null : words[other].lemma });
    }
    return out;
}

// ---- what the pages, the exports and the audit say ----
// The words of the finished lexicon that share a form without being one word: [{ form, words: [entry] }]
export function homonymsOf(lexicon) {
    const groups = new Map();
    for (const e of lexicon) if (!e.colex) groups.set(e.form, [...(groups.get(e.form) ?? []), e]);
    return [...groups].filter(([, words]) => words.length > 1).map(([form, words]) => ({ form, words }));
}
// Map(id -> 'same form as “wolf”'), for the lexicon and the dictionary
export function homonymNotes(lexicon) {
    const name = w => `“${w.lemma}${w.gloss ? ` (${w.gloss})` : ''}”`;
    return new Map(homonymsOf(lexicon).flatMap(({ words }) => words.map(e => [e.id, `same form as ${words.filter(x => x !== e).map(name).join(' and ')}`])));
}
const KINDS = { analogy: 'made again from its base', diminutive: 'taken up with the diminutive affix', root: 'replaced by another word' };
export const replacementText = r => `${KINDS[r.kind]}: it had become ${r.old}, like ${r.with ? `“${r.with}”` : 'a numeral'}`;
