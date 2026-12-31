// Root-and-pattern morphology (Arabic, Hebrew, Ge'ez): the lexical meaning lies in three consonants, the root, and the vowels around them form a
// pattern that says what kind of word it is: k-t-b with CaCaC "write", CaCiC "writer", maCCaC "office". Used by the Semitic consonant model.
//   words     verbs and adjectives have a root and one of a few patterns; so do most nouns (the rest are old words without a pattern)
//   derived   agent, action, result, place and diminutive are patterns of the same root (derive.js); the other types keep their affix
//   plurals   part of the nouns with a root have a broken plural: another pattern instead of, or together with, the plural ending (inflect.js)
// Verbs are conjugated with suffixes, like in the other models. In a pattern 1 2 3 stand for the consonants of the root. Pure and deterministic.
import { rng, hashIndex, pick } from '../core/rng.js';
import { resolvePhonotactics, validWord, modelFor } from '../phonology/words.js';
import { CONSONANT_CLASSES, EXTRA_CONSONANT_CLASSES } from '../phonology/models.js';

export const hasRoots = spec => modelFor(spec.consonants) === 'semitic';
export const applyPattern = (root, pattern) => pattern.replace(/[123]/g, d => root[d - 1]);
export const patternText = pattern => pattern.replace(/[123]/g, 'C');
export const rootText = root => root.join('-');
export const NOUN_SHARE = 0.85, BROKEN_SHARE = 0.6;
export const PATTERN_TYPES = Object.freeze(['agent', 'act', 'result', 'place', 'diminutive']);

const caches = new WeakMap();
// The patterns of a language. Own random stream.
export function rootPatterns(spec) {
    if (!hasRoots(spec)) return null;
    if (caches.has(spec)) return caches.get(spec);
    const r = rng(`${spec.seed}|patterns`), ph = resolvePhonotactics(spec);
    const vowel = () => ph.pickVowel ? ph.pickVowel(r) : pick(ph.vowels, r);
    const used = new Set();
    // V in a shape is a vowel drawn for this language; a pattern is never used for two purposes while another one is free
    const draw = (...shapes) => {
        for (let i = 0; i < 60; i++) { const p = shapes[Math.min(shapes.length - 1, Math.floor(i / 20))].replace(/V/g, vowel); if (!used.has(p)) { used.add(p); return p; } }
        // every vowel melody of these shapes is taken (few vowels): go through the melodies in order, then accept a repetition
        const fill = s => !s.includes('V') ? [s] : ph.vowels.flatMap(v => fill(s.replace('V', v)));
        const p = shapes.flatMap(fill).find(x => !used.has(x)) ?? shapes[0].replace(/V/g, vowel);
        used.add(p); return p;
    };
    const few = ph.vowels.length < 5;
    const verb = [draw('1V2V3'), ...(few ? [] : [draw('1V2V3')])];
    const adjective = [draw('1V2V3', '1V23V'), ...(r() < 0.5 ? [draw('1V23V')] : [])];
    const noun = [draw('1V2V3', '1V23V'), draw('1V23V'), ...(few ? [] : [draw('1V2V3'), draw('1V2V3V')])];
    const place = `m${draw('V12V3')}`, m = place;
    const derived = {
        agent: draw('1V2V3', '1V23V3'), place: m, result: (() => { for (let i = 0; i < 40; i++) { const p = `m${vowel()}12${vowel()}3`; if (p !== m) return p; } return `m${ph.vowels[0]}12${ph.vowels[1]}3`; })(),
        act: r() < 0.5 ? `t${draw('V12V3')}` : draw('1V2V3V'), diminutive: draw('1V2V32V3')
    };
    const plural = [draw('1V2V3', '1V2V3V'), draw('V12V3'), ...(few ? [] : [draw('1V2V3V')])];
    const all = Object.freeze({ verb, adjective, noun, derived: Object.freeze(derived), plural, pluralLong: draw('mV1V2V3') });
    caches.set(spec, all);
    return all;
}

const classesOf = c => CONSONANT_CLASSES[c] ?? EXTRA_CONSONANT_CLASSES[c] ?? [];
const place = c => ['labial', 'dental', 'velar', 'guttural'].find(k => classesOf(c).includes(k)) ?? null;

// -> (entry) => { form, root, pattern } or null when the entry has no root (function words, a few nouns). Forms are unique. stream: name of the random stream.
export function createRootFactory(spec, seen, stream = 'roots') {
    const P = rootPatterns(spec), ph = resolvePhonotactics(spec), r = rng(`${spec.seed}|${stream}`);
    const consonant = () => ph.pickOnset ? ph.pickOnset(r) : pick(ph.model.onset, r);
    const roots = new Set();
    const root = () => {
        for (let i = 0; i < 200; i++) {
            const R = [ph.onset.length && r() < 0.2 ? pick(ph.onset, r) : consonant(), consonant(), consonant()];
            // the consonants of a root differ, and the first two are seldom made in the same place (the Semitic co-occurrence restriction)
            if (R[1] === R[2] || R[0].includes(R[1]) || R[0].includes(R[2]) || (place(R[0].at(-1)) === place(R[1]) && r() < 0.8)) continue;
            if (!roots.has(R.join('-'))) return R;
        }
        return null;
    };
    return e => {
        const patterns = P[e.pos];
        const chance = r();
        if (!patterns || (e.pos === 'noun' && chance >= NOUN_SHARE)) return null;
        for (let i = 0; i < 12; i++) {
            const R = root();
            if (!R) return null;
            const pattern = pick(patterns, r), form = applyPattern(R, pattern);
            if (seen.has(form) || !validWord(form, ph.modelKey, ph.vowels, ph)) continue;
            roots.add(R.join('-')); seen.add(form);
            return { form, root: R, pattern };
        }
        return null;
    };
}

// The root of an entry, if its form still is the pattern applied to it (a collision with a numeral, for instance, gives a word a new form).
export const rootOf = (e, form = e?.protoForm ?? e?.form) => e?.root && applyPattern(e.root, e.pattern) === form ? e.root : null;

// A word derived by pattern: { form, root, pattern } or null (no root, no pattern for this type, or a form the language does not allow).
export function derivePattern(base, form, type, spec) {
    const P = rootPatterns(spec), root = P && rootOf(base, form), pattern = P?.derived[type];
    if (!root || !pattern) return null;
    const word = applyPattern(root, pattern), ph = resolvePhonotactics(spec);
    return word !== form && validWord(word, ph.modelKey, ph.vowels, ph) ? { form: word, root, pattern } : null;
}

// Broken plurals. lexicon: the finished words; convert: the sound changes; taken: forms a plural must not have. Each pattern of the singular has
// its usual plural pattern. Returns { lexicon, info } with entry.plural = { form, protoForm, pattern }.
export function breakPlurals(lexicon, spec, convert, taken) {
    const P = rootPatterns(spec);
    if (!P) return { lexicon, info: null };
    const ph = resolvePhonotactics(spec), used = new Set([...taken, ...lexicon.map(e => e.form)]);
    const plurals = !['isolating'].includes(spec.morphology) && spec.numbers.includes('plural');
    const singular = [...new Set([...P.noun, ...Object.values(P.derived)])];
    const usual = new Map(singular.map((p, i) => [p, p.startsWith('m') ? P.pluralLong : P.plural[(i + hashIndex(`${spec.seed}|plural pattern`, P.plural.length)) % P.plural.length]]));
    let broken = 0, rooted = 0;
    const byForm = new Map();                 // the senses of one word have one plural
    const out = lexicon.map(e => {
        if (e.loan || !rootOf(e)) return e.root ? (({ root, pattern, ...rest }) => rest)(e) : e;
        rooted++;
        if (!plurals || e.pos !== 'noun') return e;
        if (byForm.has(e.protoForm)) { const plural = byForm.get(e.protoForm); if (plural) broken++; return plural ? { ...e, plural } : e; }
        let plural = null;
        // the sound changes must have treated the singular regularly, otherwise the pair would not show its root
        if (convert(e.protoForm) === e.form && hashIndex(`${spec.seed}|broken plural|${e.protoForm}`, 100) < BROKEN_SHARE * 100) {
            for (const pattern of [usual.get(e.pattern), ...P.plural].filter(p => p && p !== e.pattern)) {
                const protoForm = applyPattern(e.root, pattern), form = convert(protoForm);
                if (!validWord(protoForm, ph.modelKey, ph.vowels, ph) || used.has(form)) continue;
                used.add(form); plural = Object.freeze({ form, protoForm, pattern }); break;
            }
        }
        byForm.set(e.protoForm, plural);
        if (!plural) return e;
        broken++;
        return { ...e, plural };
    });
    return { lexicon: out, info: Object.freeze({ patterns: P, rooted, words: lexicon.length, broken, nouns: out.filter(e => e.pos === 'noun' && rootOf(e) && !e.loan).length, withEnding: spec.morphology === 'fusional' }) };
}

export function describeRoots(info) {
    if (!info) return [];
    const list = ps => ps.map(patternText).join(', '), P = info.patterns;
    return [
        `${info.rooted} of ${info.words} words are built on a root of three consonants with a pattern of vowels; affixes, function words, numerals, compounds, loanwords and a few old nouns are not.`,
        `Patterns in the mother language: verbs ${list(P.verb)}; adjectives ${list(P.adjective)}; nouns ${list(P.noun)}; agent ${patternText(P.derived.agent)}, action ${patternText(P.derived.act)}, result ${patternText(P.derived.result)}, place ${patternText(P.derived.place)}, diminutive ${patternText(P.derived.diminutive)}.`,
        ...(info.broken ? [`${info.broken} of the ${info.nouns} nouns with a root have a broken plural, made with another pattern (${list([...P.plural, P.pluralLong])})${info.withEnding ? ' to which the plural endings are added' : ' instead of the plural ending'}; the others have the regular plural.`] : [])
    ];
}
