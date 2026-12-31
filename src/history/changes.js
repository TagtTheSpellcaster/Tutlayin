// Historical sound change (prototype). The generated language is treated as the proto-language; one daughter
// language is derived by applying 8–12 ordered, dated sound changes to every word (forward direction only).
// Derived words are changed as whole words, so alternations between related words appear by themselves.
import { rng, shuffle } from '../core/rng.js';
import { resolvePhonotactics, observePhonotactics, createWordFactory } from '../phonology/words.js';
import { CONSONANT_CLASSES, EXTRA_CONSONANT_CLASSES } from '../phonology/models.js';
import { attach, withPhonotactics } from '../morphology/inflect.js';
import { numeralValue, numeralEntryForm } from '../numerals/system.js';
import { clashes, replacements } from './homonyms.js';

const VOICED = { p: 'b', t: 'd', k: 'g' };
const SPIRANT = { p: 'f', t: 's', k: 'h' };
const UMLAUT = { a: 'e', o: 'e', u: 'i' };
const DEVOICE = { b: 'p', d: 't', g: 'k', v: 'f', z: 's' };

// Applies f to each space-separated token (isolating compounds are written with spaces).
const tokens = (w, f) => w.split(' ').map(f).join(' ');
// Sonority: glides 4, liquids 3, nasals 2, fricatives 1, stops 0. A final cluster must fall in sonority (-rt, -nd; not -tr, -gl).
const sonority = ch => { const k = CONSONANT_CLASSES[ch] ?? EXTRA_CONSONANT_CLASSES[ch] ?? []; return k.includes('glide') ? 4 : k.includes('liquid') ? 3 : k.includes('nasal') ? 2 : k.includes('fricative') ? 1 : 0; };
const letters = (set, list) => list.filter(x => set.has(x));

// Rule library. phase orders the rules in time (conditioned changes before the loss of their triggers).
// group: at most one rule per group. make(r, ctx) returns {label, apply} or null when not applicable to the inventory.
const LIBRARY = [
    { id: 'umlaut', phase: 1, group: 'umlaut', make: (r, c) => c.has('i') && c.v.length > 3 ? ({
        label: 'a o u → e e i before a following syllable with i (i-umlaut)',
        apply: w => tokens(w, t => [...t].map((ch, i, a) => UMLAUT[ch] && a.slice(i + 1).find(c.isV) === 'i' ? UMLAUT[ch] : ch).join(''))
    }) : null },
    { id: 'palatalization', phase: 1, group: 'pal', make: (r, c) => c.has('k') && (c.has('i') || c.has('e')) ? (() => { const to = c.has('ʃ') ? 'ʃ' : 's'; return {
        // sk goes the same way in one step (Latin sc- > Italian ʃ), not to an unpronounceable sʃ
        label: c.has('s') ? `k, sk → ${to} before i, e` : `k → ${to} before i, e`,
        apply: w => tokens(w, t => t.replace(/s?k(?=[ie])/g, to))
    }; })() : null },
    { id: 'sk-fusion', phase: 1, group: 'sk', make: (r, c) => c.has('s') && c.has('k') ? ({
        label: 'sk → ʃ',
        apply: w => tokens(w, t => t.replace(/sk/g, 'ʃ'))
    }) : null },
    { id: 'lenition', phase: 2, group: 'lenV', make: (r, c) => letters(c.set, ['p', 't', 'k']).length >= 2 ? (() => { const L = letters(c.set, ['p', 't', 'k']); return {
        label: `${L.join(' ')} → ${L.map(x => VOICED[x]).join(' ')} between vowels`,
        apply: w => tokens(w, t => [...t].map((ch, i, a) => VOICED[ch] && L.includes(ch) && c.isV(a[i - 1] ?? '') && c.isV(a[i + 1] ?? '') ? VOICED[ch] : ch).join(''))
    }; })() : null },
    { id: 'spirantization', phase: 2, group: 'lenV', make: (r, c) => letters(c.set, ['p', 't', 'k']).length >= 2 ? (() => { const L = letters(c.set, ['p', 't', 'k']); return {
        label: `${L.join(' ')} → ${L.map(x => SPIRANT[x]).join(' ')} between vowels`,
        apply: w => tokens(w, t => [...t].map((ch, i, a) => L.includes(ch) && c.isV(a[i - 1] ?? '') && c.isV(a[i + 1] ?? '') ? SPIRANT[ch] : ch).join(''))
    }; })() : null },
    { id: 'rhotacism', phase: 2, group: 'rho', make: (r, c) => c.has('s') && c.has('r') ? ({
        label: 's → r between vowels',
        apply: (re => w => tokens(w, t => t.replace(re, 'r')))(new RegExp(`(?<=[${c.vc}])s(?=[${c.vc}])`, 'g'))
    }) : null },
    { id: 'h-loss', phase: 2, group: 'h', make: (r, c) => letters(c.set, ['h', 'ħ', 'ʕ']).length ? (() => { const L = letters(c.set, ['h', 'ħ', 'ʕ']); return {
        label: `${L.join(' ')} → ∅`,
        apply: w => tokens(w, t => [...t].filter(ch => !L.includes(ch)).join(''))
    }; })() : null },
    { id: 'glide', phase: 2, group: 'glide', make: (r, c) => c.has('w') ? ({
        label: 'w → v',
        apply: w => tokens(w, t => t.replace(/w/g, 'v'))
    }) : null },
    { id: 'nasal', phase: 2, group: 'nasal', make: (r, c) => c.has('n') && (c.has('p') || c.has('b') || c.has('k') || c.has('g')) ? ({
        label: 'n → m before p b; n → ŋ before k g',
        apply: w => tokens(w, t => t.replace(/n(?=[pb])/g, 'm').replace(/n(?=[kg])/g, 'ŋ'))
    }) : null },
    { id: 'syncope', phase: 3, group: 'syncope', make: (r, c) => c.v.length > 2 ? ({
        label: 'the vowel of the second syllable is lost between single consonants',
        apply: w => tokens(w, t => { let n = -1; return [...t].filter((ch, i, a) => { if (!c.isV(ch)) return true; n++; return !(n === 1 && i > 0 && i < a.length - 1 && !c.isV(a[i - 1]) && c.isV(a[i - 2] ?? '') && !c.isV(a[i + 1]) && c.isV(a[i + 2] ?? '')); }).join(''); })
    }) : null },
    { id: 'merger', phase: 3, group: 'merge', make: (r, c) => { const pairs = [['e', 'i'], ['o', 'u'], ['æ', 'e'], ['ø', 'e'], ['y', 'i']].filter(([a, b]) => c.has(a) && c.has(b)); if (!pairs.length) return null; const [a, b] = pairs[Math.floor(r() * pairs.length)]; return {
        label: `${a} → ${b}`,
        apply: w => w.replaceAll(a, b)
    }; } },
    { id: 'apocope', phase: 4, group: 'final', make: (r, c) => ({
        label: 'the final vowel is lost',
        // not where the word would end in a cluster that rises in sonority, or in a consonant a language of open syllables does not close with
        apply: w => tokens(w, t => { const a = [...t], k = a.at(-2), j = a.at(-3) ?? ''; return a.length > 2 && c.isV(a.at(-1)) && a.filter(x => c.isV(x)).length > 1 && !c.isV(k) && c.closes(k) && (c.isV(j) || sonority(j) > sonority(k)) ? a.slice(0, -1).join('') : t; })
    }) },
    { id: 'final-raising', phase: 4, group: 'final', make: (r, c) => c.has('o') && c.has('u') || c.has('e') && c.has('i') ? ({
        label: 'final e, o → i, u',
        apply: w => tokens(w, t => t.replace(/e$/, 'i').replace(/o$/, 'u'))
    }) : null },
    { id: 'devoicing', phase: 4, group: 'devoice', make: (r, c) => letters(c.set, Object.keys(DEVOICE)).length ? ({
        label: 'b d g v z → p t k f s at the end of a word',
        apply: w => tokens(w, t => t.replace(/[bdgvz]$/, m => DEVOICE[m]))
    }) : null },
    { id: 's-loss', phase: 4, group: 's', make: (r, c) => c.has('s') ? ({
        label: 'final s → ∅',
        apply: w => tokens(w, t => t.length > 2 ? t.replace(/s$/, '') : t)
    }) : null },
    { id: 'simplification', phase: 5, group: 'cluster', make: (r, c) => ({
        label: 'of three consonants inside a word one is lost: the first before a stop + r or l, otherwise the middle one',
        apply: (re => w => tokens(w, t => t.replace(re, (m, x, y, z) => sonority(y) === 0 && sonority(z) === 3 ? y + z : x + z)))(new RegExp(`(?<=[${c.vc}])([^${c.vc}])([^${c.vc}])([^${c.vc}])(?=[${c.vc}])`, 'g'))
    }) },
    { id: 'depalatalization', phase: 5, group: 'pal', make: (r, c) => c.has('ʃ') ? ({
        label: 'ʃ → s',
        apply: w => w.replaceAll('ʃ', 's')
    }) : null }
];

function safe(before, after, isV) {
    if (after === before) return true;
    if (!after) return false;
    for (const t of after.split(' ')) {
        if (!t || ![...t].some(isV) || [...t].length < 2) return false;
        let cr = 0, vr = 0;
        for (const ch of t) { if (isV(ch)) { vr++; cr = 0; } else { cr++; vr = 0; } if (cr > 3 || vr > 2) return false; }
    }
    return true;
}

// One rule applied to one word: the word itself when the result would be impossible. A rule is a pure function, and the search for a good set
// of rules applies the same rules to the same words thousands of times, so the results are kept (`memo`: rule -> word -> result).
function applyRule(rule, w, isV) {
    let o = rule.memo.get(w);
    if (o === undefined) { const x = rule.apply(w); o = safe(w, x, isV) ? x : w; rule.memo.set(w, o); }
    return o;
}

// One rule applied to the whole list of forms. A sound change has no exceptions: words may become the same (homonyms.js).
function step(rule, stage, isV) {
    const next = stage.map(f => applyRule(rule, f, isV)), changed = [];
    next.forEach((f, i) => { if (f !== stage[i]) changed.push(i); });
    return { rule, before: stage, after: next, changed };
}

// Runs the rules, oldest first. `previous`: the steps of an earlier run; those of the common beginning are used again.
function run(rules, forms, isV, previous = []) {
    const steps = [];
    let same = true;
    for (const [k, rule] of rules.entries()) {
        same &&= previous[k]?.rule === rule;
        steps.push(same ? previous[k] : step(rule, k ? steps[k - 1].after : forms, isV));
    }
    return steps;
}
const finalStage = (steps, forms) => steps.length ? steps.at(-1).after : forms.slice();

function editDistance(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
}

// How many words of a list share their form with another one.
const merged = list => { const n = new Map(); for (const f of list) n.set(f, (n.get(f) ?? 0) + 1); return list.filter(f => n.get(f) > 1).length; };
const MOST_MERGED = 0.08, MOST_REPLACED = 0.015;          // shares of the words: homonyms, and words that would have to give way

function build(spec, entries, salt, opts = {}) {
    const r = rng(`${spec.seed}|${opts.key ?? 'history'}|${salt}`);
    const ph = resolvePhonotactics(spec);
    const vowels = [...ph.vowels];
    const inV = new Set(vowels);
    const isV = ch => inV.has(ch);
    const all = new Set(entries.flatMap(e => [...e.form.replace(/ /g, '')]));
    // models of open syllables, unless the user chose clusters: no change may pile consonants up
    const openSyllables = ph.strictSingle || (['isolated', 'japanese'].includes(ph.modelKey) && !ph.onset.length && !ph.coda.length);
    const ctx = { vc: vowels.join(''), set: all, has: x => all.has(x), v: vowels.filter(x => all.has(x)), isV, closes: openSyllables ? k => ph.model.coda.includes(k) : () => true };
    const oneConsonant = openSyllables;
    const candidates = LIBRARY.filter(l => !(oneConsonant && ['syncope', 'simplification'].includes(l.id)) && !(opts.avoid?.has(l.id))).map(l => ({ l, i: r() })).sort((a, b) => a.i - b.i).map(({ l }) => {
        const m = l.make(r, ctx);
        if (!m) return null;
        // the label says everything about what the rule does in this language, so rules with the same label share their results
        const key = `${l.id}|${m.label}`, memos = opts.memos ?? new Map();
        if (!memos.has(key)) memos.set(key, new Map());
        return { id: l.id, phase: l.phase, group: l.group, ...m, memo: memos.get(key) };
    }).filter(Boolean);
    const target = 8 + Math.floor(r() * 5);
    const forms = entries.map(e => e.form);
    let chosen = [], steps = [];
    const vf = ws => ws.filter(w => isV(w[w.length - 1])).length / ws.length, len = ws => ws.reduce((n, w) => n + w.length, 0) / ws.length;
    const vf0 = vf(forms), len0 = len(forms);
    const groups = new Set();
    for (const cand of candidates) {
        if (chosen.length >= target) break;
        if (groups.has(cand.group)) continue;
        const trial = [...chosen, cand].sort((a, b) => a.phase - b.phase);
        const res = run(trial, forms, isV, steps), stage = finalStage(res, forms);
        const share = res[trial.indexOf(cand)].changed.length / forms.length;
        if (share < 0.015 || share > 0.85 || merged(stage) / forms.length > MOST_MERGED) continue;
        // the daughter keeps the character of the mother: about as many open-ended words, about as long
        if (vf(stage) < vf0 - 0.1 || len(stage) < len0 * 0.87) continue;
        steps = res;
        chosen = trial; groups.add(cand.group);
    }
    // for every word, the rules that changed it
    const trace = forms.map(() => []);
    for (const x of steps) for (const i of x.changed) trace[i].push(x.rule.id);
    const stage = finalStage(steps, forms);
    const span = 500 + Math.floor(r() * 1200);
    const years = chosen.map((rule, i) => Math.round((span * (1 - (i + r() * 0.8) / chosen.length) + 80) / 10) * 10);
    for (let i = 1; i < years.length; i++) if (years[i] >= years[i - 1]) years[i] = years[i - 1] - 10;
    const rules = chosen.map((rule, i) => {
        const { changed: ch, before, after } = steps[i];
        const j = ch[0];
        return { id: rule.id, label: rule.label, years: years[i], words: ch.length, example: j === undefined ? null : `*${before[j]} → ${after[j]}` };
    });
    const convert = w => chosen.reduce((acc, ru) => applyRule(ru, acc, isV), w);
    const traceOf = w => { const ids = []; let acc = w; for (const ru of chosen) { const o = applyRule(ru, acc, isV); if (o !== acc) { ids.push(ru.id); acc = o; } } return ids; };
    return { chosen, years, rules, stage, trace, convert, traceOf, clashing: clashes(entries, stage).size, span, isV };
}

// Several rule sets are tried; the one that leaves the fewest words to be replaced wins (sounds that tell many words apart seldom merge: Wedel et al. 2013).
function bestBuild(spec, entries, opts) {
    let best = null;
    for (let salt = 0; salt < 12; salt++) {
        const h = build(spec, entries, salt, opts);
        h.attempts = salt + 1;
        const ok = h.rules.length >= 8 && h.clashing / entries.length <= MOST_REPLACED;
        if (ok) return h;
        if (!best || (h.rules.length >= best.rules.length && h.clashing < best.clashing)) best = h;
    }
    return best;
}

// The rules of the two languages that descend from one mother. The sister needs both, and so does the first language (for the comparison), so
// the pair is kept as long as the mother's lexicon is in use.
const pairs = new WeakMap();
function bothBuilds(spec, lexicon, words) {
    if (pairs.has(lexicon)) return pairs.get(lexicon);
    const memos = new Map();
    const h0 = bestBuild(spec, words, { memos });
    // The sister: the same mother, other changes (two of the daughter's rules may recur: sisters often share innovations)
    const rs = rng(`${spec.seed}|sister|share`);
    const order = shuffle(h0.rules.map(x => x.id), rs);
    // she avoids about half of the others
    const avoid = new Set(order.slice(2).filter((id, i) => i % 2 === 0));
    const sh0 = bestBuild(spec, words, { key: 'sister', avoid, memos });
    pairs.set(lexicon, { h0, sh0 });
    return pairs.get(lexicon);
}

const SKIP_KEYS = new Set(['mode', 'order']);

// A deep copy of an affix table with every form passed through f (injectively: a form that would merge with another is kept).
function mapAffixes(node, f) {
    if (typeof node === 'string') return f(node);
    if (Array.isArray(node)) return node.map(x => mapAffixes(x, f));
    if (node && typeof node === 'object') return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, SKIP_KEYS.has(k) ? v : mapAffixes(v, f)]));
    return node;
}

// Injective version of a conversion over a known set of affixes: when two distinct forms would become one, or a form
// would become another existing form or a word of the lexicon, the later one keeps its old shape (the speakers keep the endings apart).
// rows: lists of forms that may become the same, the endings of the persons in one tense.
function injective(convert, inputs, taken = new Set(), rows = []) {
    const memo = new Map(), used = new Map();
    for (const t of taken) used.set(t, null);
    for (const x of inputs) if (x) used.set(x, x);
    for (const x of inputs) {
        if (!x || memo.has(x)) continue;
        let o = convert(x);
        if (o !== x && used.has(o)) { if (!rows.some(row => row.includes(x) && row.includes(used.get(o)))) o = x; }
        else if (o !== x) used.set(o, x);
        memo.set(x, o);
    }
    return w => memo.get(w) ?? w;
}

const leaves = node => typeof node === 'string' ? [node] : Array.isArray(node) ? node.flatMap(leaves) : node && typeof node === 'object' ? Object.entries(node).flatMap(([k, v]) => SKIP_KEYS.has(k) ? [] : leaves(v)) : [];

// Turns the language that was generated (the mother) into its daughter. Returns the daughter's lexicon, derivational
// affixes and numeral system, a function that converts any other form (inflectional affixes) and the account of the change.
export function deriveDaughter(spec, lexicon, derivationAffixes, numerals, branch = 'daughter') {
    const isNumeral = e => numeralValue(e) !== undefined;
    const words = lexicon.filter(e => !isNumeral(e));
    const { h0, sh0 } = bothBuilds(spec, lexicon, words);
    // branch 'sister': the language returned is the sister; the other branch then plays the part of the "sister" in the comparisons
    const [h, sh] = branch === 'sister' ? [sh0, h0] : [h0, sh0];
    // from here on the forms are joined by the daughter's own phonotactics, read off her words
    const phonotactics = observePhonotactics(h.stage, spec), today = withPhonotactics(spec, phonotactics);
    const wordForm = new Map(words.map((e, i) => [e.id, h.stage[i]]));
    const lexTaken = new Set(h.stage);
    const own = new Set(numerals.config.type === 'restricted' ? ['adjective.many'] : []);          // the numeral "many" is the word itself
    // The numerals stay different from each other, and a word that would be one of them gives way. The same for the sister.
    const settle = (x, spec2, stream) => {
        // a numeral that would be the same as another one gives way to a new root
        const inputs = [...new Set([...Object.values(numerals.roots), ...Object.values(numerals.words), ...(numerals.classifiers ?? []).map(c => c.form)])].filter(f => typeof f === 'string' && f);
        const make = createWordFactory({ ...spec, seed: `${spec.seed}|${stream}|numerals` }), later = new Set(inputs.map(x.convert)), said = new Map(), used = new Set();
        for (const w of inputs) {
            let o = x.convert(w);
            for (let i = 0; used.has(o) && i < 200; i++) { const n = x.convert(make({ short: true })); if (!later.has(n)) o = n; }
            used.add(o); said.set(w, o);
        }
        const conv = w => said.get(w) ?? w;
        const mapRoots = o => Object.freeze(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, conv(v)])));
        const system = Object.freeze({
            ...numerals, roots: mapRoots(numerals.roots), words: mapRoots(numerals.words),
            classifiers: numerals.classifiers && Object.freeze(numerals.classifiers.map(c => ({ ...c, form: conv(c.form) })))
        });
        const halfOrdinals = numerals.config.halves ? Object.freeze(Object.fromEntries([3, 4, 5].map(k => [k, system.roots[k] + attach(system.roots[k], system.words.ordinal, spec2)]))) : numerals.halfOrdinals;
        const dNumerals = Object.freeze({ ...system, halfOrdinals });
        const fixed = new Set([...Object.values(dNumerals.roots), ...Object.values(dNumerals.words), ...(dNumerals.classifiers ?? []).map(c => c.form), ...lexicon.filter(isNumeral).map(e => numeralEntryForm(dNumerals, e, spec2) ?? e.form)]);
        const affix = injective(x.convert, new Set(Object.values(derivationAffixes).map(a => a.form)), new Set([...x.stage, ...fixed]));
        const dAffixes = Object.fromEntries(Object.entries(derivationAffixes).map(([t, a]) => [t, { ...a, protoForm: a.form, form: affix(a.form) }]));
        return { dNumerals, dAffixes, replaced: replacements(words, x.stage, { spec, today: spec2, convert: x.convert, motherAffixes: derivationAffixes, affixes: dAffixes, fixed, own, stream }) };
    };
    const streams = branch === 'sister' ? ['replaced|sister', 'replaced'] : ['replaced', 'replaced|sister'];
    const { dNumerals, dAffixes, replaced } = settle(h, today, streams[0]), others = settle(sh, withPhonotactics(spec, observePhonotactics(sh.stage, spec)), streams[1]).replaced;
    const newForm = new Map([...replaced].map(([i, x]) => [words[i].id, x]));
    // lexicon: words by the rules, numeral entries recomposed from the daughter's numeral system
    let lex = lexicon.map(e => {
        const x = newForm.get(e.id);
        if (!isNumeral(e) && !x) return { ...e, protoForm: e.form, form: wordForm.get(e.id) };
        if (x) {          // another word: it has neither the structure nor the root of the old one
            const { derivation, root, pattern, ...plain } = e;
            return { ...(x.kind === 'analogy' ? e : plain), protoForm: x.protoForm, form: x.form, replacement: { kind: x.kind, old: x.old, with: x.with } };
        }
        const form = numeralEntryForm(dNumerals, e, today);
        return { ...e, protoForm: e.form, form: form ?? e.form };
    });
    lex = lex.map(e => e.id === 'adjective.many' && dNumerals.config.type === 'restricted' ? { ...e, form: dNumerals.words.many } : e);
    const trace = new Map(words.map((e, i) => [e.id, h.trace[i]])), motherForm = new Map(lexicon.map(e => [e.id, e.form]));
    const letters = ws => new Set(ws.flatMap(x => [...x.replace(/ /g, '')]));
    const before = letters(lexicon.map(e => e.form)), after = letters(lex.map(e => e.form));
    const inventory = { lost: [...before].filter(x => !after.has(x)).sort(), gained: [...after].filter(x => !before.has(x)).sort() };
    const entries = lex.map(e => {
        const t = trace.get(e.id), x = newForm.get(e.id);
        return {
            id: e.id, lemma: e.lemma, pos: e.pos, proto: motherForm.get(e.id), daughter: e.form,
            changes: x ? [] : t ?? (e.protoForm === e.form ? [] : ['numeral system']), replacement: x ? { kind: x.kind, old: x.old, with: x.with } : null,
            etymology: e.derivation ? `from *${e.derivation.parts.map(p => p.text).join(' + ')}` : null
        };
    });
    // roots that alternate: the derived word does not contain the daughter form of its base
    const byId = new Map(entries.map(x => [x.id, x]));
    const alternations = [];
    for (const e of lex) {
        const d = e.derivation;
        if (d?.position === 'pattern') continue;             // the vowels differ by pattern, not by sound change
        if (!d?.bases?.length || d.type === 'compound') continue;
        const base = byId.get(d.bases[0]);
        const mine = byId.get(e.id);
        if (!base || !mine) continue;
        const stem = base.daughter.slice(0, Math.max(2, base.daughter.length - 1));
        if (!mine.daughter.includes(stem) && base.proto !== base.daughter || (!mine.daughter.includes(stem) && mine.proto !== mine.daughter)) alternations.push({ base: base.daughter, derived: mine.daughter, baseProto: base.proto, derivedProto: mine.proto, lemmas: `${base.lemma} → ${mine.lemma}`, type: d.type });
    }
    const unchanged = entries.filter(x => x.proto === x.daughter).length;
    const history = {
        rules: h.rules, lexicon: entries, alternations: alternations.slice(0, 12), attempts: h.attempts, inventory,
        affixes: Object.entries(dAffixes).filter(([, a]) => !a.sharedWith).map(([type, a]) => ({ type, proto: a.protoForm, daughter: a.form, position: a.position })),
        stats: { words: entries.length, unchanged, replaced: replaced.size, rules: h.rules.length, span: h.span, alternations: alternations.length }
    };
    // inflectional affixes are generated afterwards (they avoid the daughter's words) and then converted
    const convertAffixes = (table, extraTaken = [], rows = []) => mapAffixes(table, injective(h.convert, new Set(leaves(table)), new Set([...extraTaken, ...lexTaken, ...lex.map(e => e.form), ...Object.values(dAffixes).map(a => a.form), ...Object.values(dNumerals.roots), ...Object.values(dNumerals.words)]), rows));
    // a word that enters the language at a given date only undergoes the changes that come after it
    const later = (w, year) => h.chosen.reduce((acc, ru, i) => { return h.years[i] >= year ? acc : applyRule(ru, acc, h.isV); }, w);
    history.sister = { rules: sh.rules, stats: { rules: sh.rules.length, same: words.filter((e, i) => sh.stage[i] === h.stage[i]).length, words: words.length, attempts: sh.attempts } };
    const sisterExamples = (count, excluded = new Set()) => {
        const steps = (build_, i) => { let w = words[i].form; const out = []; build_.chosen.forEach((ru, k) => { if (!build_.trace[i].includes(ru.id)) return; const o = applyRule(ru, w, build_.isV); if (o !== w) { w = o; out.push({ id: ru.id, years: build_.years[k], form: w }); } }); return out; };
        const rr = rng(`${spec.seed}|sister|examples`);
        const idx = words.map((e, i) => i).filter(i => !excluded.has(words[i].id) && !replaced.has(i) && !others.has(i) && words[i].form !== h.stage[i] && words[i].form !== sh.stage[i] && words[i].form.length >= 4);
        const dist = i => editDistance(h.stage[i], sh.stage[i]);
        const apart = idx.filter(i => h.stage[i] !== sh.stage[i]).sort((a, b) => dist(b) - dist(a));
        const together = idx.filter(i => h.stage[i] === sh.stage[i]);
        const derived = apart.filter(i => words[i].derivation);
        const chosenIdx = [...new Set([...apart.slice(0, Math.ceil(count * 0.4)), ...derived.slice(0, 3), ...shuffle(apart, rr).slice(0, count), ...shuffle(together, rr).slice(0, 2)])].slice(0, count);
        return chosenIdx.map(i => ({ id: words[i].id, lemma: words[i].lemma, etymology: words[i].derivation ? `*${words[i].derivation.parts.map(p => p.text).join(' + ')}` : null, mother: words[i].form, daughter: h.stage[i], sister: sh.stage[i], daughterSteps: steps(h, i), sisterSteps: steps(sh, i) }));
    };
    return { spec: today, phonotactics, lexicon: lex, derivationAffixes: dAffixes, numerals: dNumerals, history, convertAffixes, convertWord: h.convert, traceWord: h.traceOf, later, sisterExamples, sisterForms: new Map(words.map((e, i) => [e.id, sh.stage[i]]).filter((x, i) => !others.has(i))) };
}
