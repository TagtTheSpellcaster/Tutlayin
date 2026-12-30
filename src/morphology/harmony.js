// Vowel harmony: the vowel of a suffix adapts to the vowel before it. Only suffixes change, never roots or compounds, and only in some
// agglutinative languages (drawn from the seed). Kinds:
//   palatal  front and back vowels do not mix: a suffix has a back form and a front form. With front rounded vowels in the language a, o, u
//            alternate with æ, ø, y (Finnish) and i, e are neutral; without them only a and e alternate, as in Turkish -lar / -ler
//   height   i and u of a suffix are lowered to e and o after a mid vowel (Bantu languages)
// A suffix whose two forms would be confused with another suffix does not alternate (languages have such suffixes too: Turkish -ken).
// Pure and deterministic, no DOM.
import { rng } from '../core/rng.js';
import { VOWEL_CLASSES, EXTRA_VOWEL_CLASSES } from '../phonology/models.js';

export const HARMONY_SHARE = 0.4;          // of the agglutinative languages whose vowels allow it
const classesOf = v => VOWEL_CLASSES[v] ?? EXTRA_VOWEL_CLASSES[v] ?? null;
const SKIP = new Set(['mode', 'order']);
const strings = node => typeof node === 'string' ? [node] : Array.isArray(node) ? node.flatMap(strings) : node && typeof node === 'object' ? Object.entries(node).flatMap(([k, v]) => SKIP.has(k) ? [] : strings(v)) : [];

const swap = (text, pairs) => [...text].map(ch => pairs[ch] ?? ch).join('');
// The class of a word at its end, as the next suffix sees it: 0 or 1. Neutral vowels are looked through.
function classAtEnd(text, h) {
    for (const ch of [...text].reverse()) { const k = h.classes[ch]; if (k !== undefined) return k; }
    return h.fallback;
}
// The form a suffix takes after what has been built so far.
export const harmonize = (built, affix, h) => h.fixed.has(affix) ? affix : swap(affix, h.to[classAtEnd(built, h)]);
// Both forms of a suffix (one if it does not alternate), the form after class 0 first.
export const affixForms = (affix, h) => !h || h.fixed.has(affix) ? [affix] : [...new Set(h.to.map(pairs => swap(affix, pairs)))];

const invert = pairs => Object.fromEntries(Object.entries(pairs).map(([a, b]) => [b, a]));

// spec and the finished affix table of the language, the forms of its words, suffixes made later, which have no part in the choice,
// and those the language turned out not to have (absent): they had a part in it, but are not counted or shown.
// Returns null or the harmony.
export function chooseHarmony(spec, affixes, forms, later = [], absent = []) {
    if (spec.morphology !== 'agglutinative') return null;
    const r = rng(`${spec.seed}|vowel harmony`);
    if (r() >= HARMONY_SHARE) return null;
    const kindDraw = r();
    const count = {};
    let total = 0;
    for (const f of forms) for (const ch of f) if (classesOf(ch)) { count[ch] = (count[ch] ?? 0) + 1; total++; }
    const has = v => (count[v] ?? 0) / total >= 0.02;
    const first = list => list.find(has);
    const vowels = Object.keys(count);
    const palatal = () => {
        if (!has('a')) return null;
        const pairs = { a: first(['æ', 'ä']), o: first(['ø', 'ö']), u: first(['y', 'ü']) };
        const full = !!((pairs.o && has('o')) || (pairs.u && has('u')));
        if (!pairs.a) pairs.a = has('e') ? 'e' : undefined;
        for (const k of Object.keys(pairs)) if (!pairs[k]) delete pairs[k];
        if (!pairs.a) return null;
        const neutral = new Set(full ? ['i', ...(pairs.a === 'e' ? [] : ['e'])] : []);
        const classes = {};
        for (const v of vowels) if (!neutral.has(v)) classes[v] = classesOf(v).includes('front') ? 1 : 0;
        return { kind: 'palatal', full, classes, neutral: [...neutral].filter(has), fallback: 1, to: [invert(pairs), pairs], names: ['back', 'front'] };
    };
    const height = () => {
        if (!['i', 'e', 'u', 'o'].every(has)) return null;
        return { kind: 'height', full: false, classes: Object.fromEntries(vowels.map(v => [v, classesOf(v).includes('mid') ? 1 : 0])), neutral: [], fallback: 0, to: [{}, { i: 'e', u: 'o' }], names: ['high or low', 'mid'] };
    };
    const P = palatal(), h = P?.full ? P : kindDraw < 0.5 ? height() ?? P : P ?? height();
    if (!h) return null;
    h.fixed = new Set();
    // a harmony that nearly every word resolves in the same way would not be noticed
    const ones = forms.filter(f => classAtEnd(f, h) === 1).length / forms.length;
    if (ones < 0.12 || ones > 0.88) return null;
    // two suffixes must stay apart in every environment
    const { numberMarkers, ...rest } = affixes, all = [...new Set([...strings(rest), ...(numberMarkers.mode === 'prefix' ? [] : strings(numberMarkers))].filter(Boolean))];
    // number prefixes stand before the stem and never alternate
    const taken = new Map(all.map(a => [a, a]));
    if (numberMarkers.mode === 'prefix') for (const a of strings(numberMarkers)) if (a) taken.set(a, '#');
    let alternating = 0;
    for (const a of all) {
        const variants = affixForms(a, h);
        if (variants.some(v => v !== a && taken.has(v))) { h.fixed.add(a); continue; }
        for (const v of variants) taken.set(v, a);
        if (variants.length > 1) alternating++;
    }
    if (alternating < Math.max(3, all.length * 0.2)) return null;
    for (const a of later) {
        const variants = affixForms(a, h);
        all.push(a);
        if (variants.some(v => v !== a && taken.has(v))) { h.fixed.add(a); continue; }
        for (const v of variants) taken.set(v, a);
        if (variants.length > 1) alternating++;
    }
    const present = all.filter(a => !absent.includes(a));
    h.suffixes = present.length; h.alternating = alternating - absent.filter(a => affixForms(a, h).length > 1).length;
    h.example = present.filter(a => affixForms(a, h).length > 1).slice(0, 3).map(a => affixForms(a, h));
    return Object.freeze(h);
}

// What the pages and the exports say about it.
export function describeHarmony(h) {
    if (!h) return [];
    const list = k => Object.keys(h.classes).filter(v => h.classes[v] === k).sort((a, b) => a.localeCompare(b, 'en')).join(' ');
    const pairs = Object.entries(h.to[1]).map(([a, b]) => `${a} / ${b}`).join(', ');
    return [
        h.kind === 'palatal' ? 'The language has front/back vowel harmony in its suffixes.' : 'The language has height harmony in its suffixes.',
        h.kind === 'palatal' ? `After a back vowel (${list(0)}) a suffix has its back form, after a front vowel (${list(1)}) its front form; the vowels that alternate are ${pairs}.` : `The i and u of a suffix become e and o when the vowel before them is mid (${list(1)}).`,
        ...(h.neutral.length ? [`The vowels ${h.neutral.join(', ')} are neutral: they are looked through, and a word that has no others takes the front forms.`] : []),
        `${h.alternating} of ${h.suffixes} suffixes alternate${h.example.length ? `, such as ${h.example.map(v => v.map(x => `-${x}`).join(' / ')).join(', ')}` : ''}; the others have one form, some because the second would be confused with another suffix. Roots and compounds do not change.`
    ];
}
export const harmonyJson = h => h && { kind: h.kind, classes: Object.fromEntries([0, 1].map(k => [h.names[k], Object.keys(h.classes).filter(v => h.classes[v] === k)])), neutral: h.neutral, alternation: h.to[1], invariable: [...h.fixed] };
