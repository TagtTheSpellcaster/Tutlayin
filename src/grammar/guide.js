// The grammar guide: for every topic a short explanation (texts.js), what the language does, glossed examples built with the real
// engine (inflect and the sentence realiser) and a "How it works" box with a word-for-word calque. Pure: language -> data.
//   topic = { id, title, text, local: [strings], examples: [{ words: [{form, seg, gloss}], translation }], box: { lines, calque, note }? }
import { punctuated } from '../speech/pauses.js';
import { GUIDE_TEXTS } from './texts.js';
import { ABBREVIATIONS, glossWord, glossOf, codesIn, joinParts, pronounGloss } from './gloss.js';
import { inflect, genderOf } from '../morphology/inflect.js';
import { agreementOf } from '../morphology/determiners.js';
import { describeGender } from '../morphology/gender.js';
import { affixForms } from '../morphology/harmony.js';
import { patternText, rootText } from '../morphology/rootpattern.js';
import { pronounTable } from '../morphology/pronouns.js';
import { demonstrativeTable, extraTerms } from '../morphology/demonstratives.js';
import { personCells } from '../morphology/affixes.js';
import { verbSlots } from '../morphology/verb-person.js';
import { REMOTE, TODAY, tensesOf } from '../morphology/pasts.js';
import { hasAuxiliaries } from '../syntax/auxiliaries.js';
import { isInalienable, suffixedNoun, inalienableNouns } from '../syntax/alienability.js';
import { hasDegree } from '../syntax/comparison.js';
import { hasSerial } from '../syntax/serial.js';
import { DIFFERENT } from '../syntax/chaining.js';
import { possessionExamples, copulaExamples, possessorExamples, pluralExamples, reduplicationExamples, questionExamples, comparisonExamples, verbPersonExamples, auxiliaryExamples, syncretismExamples, necessityExamples, adjunctExamples, quantifierExamples, serialExamples, relativeExamples, chainExamples, logophorExamples } from '../syntax/realize.js';

const NOTE = 'Illustration only: English does not work this way.';
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const morphOf = lang => ({ spec: lang.spec, model: lang.morphology.model, affixes: lang.morphology.affixes });
const entryOf = (lang, lemma, pos) => lang.lexicon.find(e => e.lemma === lemma && e.pos === pos && !e.gloss);

// ---- English side of the examples ----
const POSS = { '1.singular': 'my', '2.singular': 'your', '3.singular': 'his', '1.plural': 'our', '2.plural': 'your (pl.)', '3.plural': 'their', '1.dual': 'our (two)', '2.dual': 'your (two)', '3.dual': 'their (two)', '1.exclusive': 'our (not your)', '1.inclusive': 'our (and your)', '1.exclusive-dual': 'our (two, not your)', '1.inclusive-dual': 'our (yours and mine)' };
const SUBJ = { '1.singular': 'I', '2.singular': 'you', '3.singular': 'he', '1.plural': 'we', '2.plural': 'you (pl.)', '3.plural': 'they', '1.dual': 'we two', '2.dual': 'you two', '3.dual': 'the two of them', '1.exclusive': 'we (not you)', '1.inclusive': 'we (and you)', '1.exclusive-dual': 'we two (not you)', '1.inclusive-dual': 'you and I' };
const CASE_PREP = { genitive: 'of', dative: 'to', locative: 'in', ablative: 'from', instrumental: 'with' };
const CASE_CALQUE = { nominative: '', absolutive: '', accusative: '(object)', ergative: '(agent)', genitive: 'of', dative: 'to', locative: 'in', ablative: 'from', instrumental: 'with' };
const NOUNS = ['book', 'house', 'tree', 'stone', 'dog'];
const VERBS = { see: ['sees', 'saw', 'seen', 'seeing'], eat: ['eats', 'ate', 'eaten', 'eating'], help: ['helps', 'helped', 'helped', 'helping'], hear: ['hears', 'heard', 'heard', 'hearing'], love: ['loves', 'loved', 'loved', 'loving'], work: ['works', 'worked', 'worked', 'working'], sleep: ['sleeps', 'slept', 'slept', 'sleeping'] };
const BE = { '1.singular': ['am', 'was'], '2.singular': ['are', 'were'], '3.singular': ['is', 'was'], '1.plural': ['are', 'were'], '2.plural': ['are', 'were'], '3.plural': ['are', 'were'], '1.dual': ['are', 'were'], '2.dual': ['are', 'were'], '3.dual': ['are', 'were'], '1.exclusive': ['are', 'were'], '1.inclusive': ['are', 'were'], '1.exclusive-dual': ['are', 'were'], '1.inclusive-dual': ['are', 'were'] };
// objects and reflexives of the English side
const OBJ = c => { const [p, n] = c.split('.'); return p === '1' ? (n === 'singular' ? 'me' : n.includes('dual') ? `us two${n === 'inclusive-dual' ? ' (and you)' : n === 'exclusive-dual' ? ' (not you)' : ''}` : `us${n === 'inclusive' ? ' (and you)' : n === 'exclusive' ? ' (not you)' : ''}`) : p === '2' ? { singular: 'you', dual: 'you two' }[n] ?? 'you (pl.)' : { singular: 'him, her or it', dual: 'the two of them' }[n] ?? 'them'; };
const REFL = { '1.singular': 'myself', '3.singular': 'himself', '3.plural': 'themselves' };
const HAVE = { '3.singular': 'has' };

const PLURALS = { child: 'children', man: 'men', woman: 'women', person: 'people', foot: 'feet', tooth: 'teeth', mouse: 'mice', goose: 'geese', ox: 'oxen', fish: 'fish', sheep: 'sheep', deer: 'deer', leaf: 'leaves', wolf: 'wolves', knife: 'knives', life: 'lives', wife: 'wives', thief: 'thieves', loaf: 'loaves', half: 'halves', shelf: 'shelves', calf: 'calves' };
const pluralOf = lemma => PLURALS[lemma] ?? (/(s|x|z|ch|sh)$/.test(lemma) ? `${lemma}es` : /[^aeiou]y$/.test(lemma) ? `${lemma.slice(0, -1)}ies` : `${lemma}s`);
function nounEnglish(lemma, f) {
    const det = f.possessor ? POSS[f.possessor] : 'the';
    const head = f.number === 'dual' ? `${det} two ${pluralOf(lemma)}` : `${det} ${f.number === 'plural' ? pluralOf(lemma) : lemma}`;
    const prep = CASE_PREP[f.case];
    let t = prep ? `${prep} ${head}` : head;
    if (f.case === 'accusative') t += ' (as object)';
    if (f.case === 'ergative') t += ' (as agent)';
    if (f.additive) t += ', too';
    return t;
}

function verbEnglish(lemma, f) {
    const [third, past, part, ing] = VERBS[lemma];
    const cell = `${f.person ?? 3}.${f.number ?? 'singular'}`, subj = SUBJ[cell], distance = { [REMOTE]: ' (long ago)', [TODAY]: ' (today)' }[f.tense] ?? '', tense = distance ? 'past' : f.tense ?? 'present';
    const isThird = cell === '3.singular';
    let v;
    const neg = f.negative ? ' not' : '', can = f.potential;
    if (f.imperative) return f.negative ? `Do not ${lemma}!` : `${cap(lemma)}!`;
    if (f.optative) return `May ${subj} ${lemma}`;
    if (f.voice === 'passive') v = `${(BE[cell] ?? BE['3.singular'])[tense === 'past' ? 1 : 0]}${neg} ${part}`.replace(/^is not/, 'is not');
    else if (f.voice === 'causative') v = `${tense === 'past' ? 'made' : 'makes'} someone ${lemma}`;
    else if (f.voice === 'applicative') v = `${tense === 'past' ? past : isThird ? third : lemma} for someone`;
    else if (f.voice === 'antipassive') v = `${tense === 'past' ? past : isThird ? third : lemma} (something)`;
    else {
        const aux = tense === 'future' ? 'will' : null;
        if (can) v = tense === 'past' ? `could${neg} ${lemma}` : tense === 'future' ? `will${neg} be able to ${lemma}` : `can${f.negative ? 'not' : ''} ${lemma}`;
        else if (f.aspect === 'progressive') v = tense === 'future' ? `will${neg} be ${ing}` : `${BE[cell][tense === 'past' ? 1 : 0]}${neg} ${ing}`;
        else if (f.aspect === 'perfect') v = tense === 'future' ? `will${neg} have ${part}` : tense === 'past' ? `had${neg} ${part}` : `${isThird ? 'has' : 'have'}${neg} ${part}`;
        else if (f.negative) v = tense === 'future' ? `will not ${lemma}` : tense === 'past' ? `did not ${lemma}` : `${isThird ? 'does' : 'do'} not ${lemma}`;
        else v = aux ? `will ${lemma}` : tense === 'past' ? past : isThird ? third : lemma;
    }
    let out = `${subj} ${v}${f.object ? ` ${OBJ(f.object)}` : ''}${f.reflexive === 'reciprocal' ? ' each other' : f.reflexive ? ` ${REFL[cell]}${f.both ? ' / each other' : ''}` : ''}`;
    if (f.evidential) out += { direct: ' [I saw it myself]', reported: ' [I was told]', inferred: ' [I infer it]' }[f.evidential];
    return cap(out) + distance;
}

// ---- calque: the parts in the order the language builds them, with the English words for their meanings ----
const CALQUE_VERB = { past: 'did', [REMOTE]: 'did-long-ago', [TODAY]: 'did-today', future: 'will', present: '', progressive: 'ing', perfect: 'have', imperative: 'do!', optative: 'may', passive: 'be-done', causative: 'make', applicative: 'for', antipassive: 'someone', direct: 'seen', reported: 'told', inferred: 'infer', reflexive: 'self', reciprocal: 'each-other' };
function calqueOf(parts, entry) {
    const bits = parts.map(p => {
        const m = p.meaning;
        switch (p.kind) {
            case 'stem': case 'stem-alt': return entry.lemma.replace(/\s+/g, '_');
            case 'broken': return `${entry.lemma.replace(/\s+/g, '_')}[many]`;
            case 'suppletive': return `${entry.lemma}[${glossOf(p, entry).split('.').pop()}]`;
            case 'repeated': case 'reduplicant': return m === 'plural' ? 'many' : m;
            case 'number': return m === 'dual' ? 'two' : 'many';
            case 'gender': return `(${m[0]})`;
            case 'case': return CASE_CALQUE[m];
            case 'possessor': return POSS[m.replace(/^poss\./, '')];
            case 'additive': return 'also';
            case 'article': return 'the';
            case 'fused': return `[${glossOf(p, entry)}]`;
            case 'degree': return 'more';
            case 'tense': return CALQUE_VERB[m];
            case 'agreement': return (SUBJ[m] ?? m).replace(/ \(.*/, '');
            case 'object': return OBJ(m).replace(/ \(.*|,.*/, '');
            case 'aspect': return CALQUE_VERB[m];
            case 'negation': return 'not';
            case 'potential': return 'can';
            case 'prohibitive': return 'do-not';
            case 'mood': return CALQUE_VERB[m];
            case 'voice': return CALQUE_VERB[m];
            case 'evidential': return CALQUE_VERB[m];
            case 'question': return '?';
            case 'converb': case 'subordinator': return { reason: 'because', condition: 'if', time: 'when', concession: 'although', simultaneous: 'while', converb: 'and-then', [DIFFERENT]: 'and-then-another' }[m] ?? 'then';
            default: return '?';
        }
    }).filter(Boolean);
    return bits.join('-');
}

// ---- building blocks ----
function word(lang, entry, f) {
    const g = glossWord(entry, f, morphOf(lang));
    return { w: { form: g.form, seg: g.seg, gloss: g.gloss }, g, calque: calqueOf(g.parts, entry) };
}
const single = (w, translation) => ({ words: [w.w], translation });

function pickNoun(lang) {
    const m = morphOf(lang), cases = m.model.cases.length ? m.model.cases : [null];
    for (const lemma of NOUNS) {
        const e = entryOf(lang, lemma, 'noun');
        if (!e) continue;
        const regular = ['singular', 'plural', 'dual'].filter(n => lang.spec.numbers.includes(n)).every(number => cases.every(c => !glossWord(e, { number, case: c ?? undefined, possessor: m.affixes.possessive ? '1.singular' : undefined }, m).irregular));
        if (regular) return e;
    }
    return NOUNS.map(l => entryOf(lang, l, 'noun')).find(Boolean) ?? null;
}
// The noun for an example with these features: one that takes possessor suffixes, where not every noun does (syntax/alienability.js).
const nounFor = (lang, noun, f) => f.possessor ? suffixedNoun(noun, lang.lexicon, lang.syntax.alienability) ?? noun : noun;
function pickVerb(lang) {
    const m = morphOf(lang);
    for (const lemma of Object.keys(VERBS)) {
        const e = entryOf(lang, lemma, 'verb');
        if (!e) continue;
        const cells = personCells(lang.spec, m.affixes).map(c => { const [p, n] = c.split('.'); return { person: Number(p), number: n }; });
        const ok = tensesOf(m.affixes.verb).every(tense => cells.every(c => !glossWord(e, { tense, ...c }, m).irregular));
        if (ok) return e;
    }
    return Object.keys(VERBS).map(l => entryOf(lang, l, 'verb')).find(Boolean) ?? null;
}
function pickAdjective(lang) {
    const e = entryOf(lang, 'good', 'adjective') ?? entryOf(lang, 'big', 'adjective') ?? lang.lexicon.find(x => x.pos === 'adjective' && !x.gloss);
    return e ?? null;
}

const FUNCTION_CODES = { 'function.the': 'DEF', 'function.a': 'INDF', 'grammar.prohibitive_marker': 'PROH', 'grammar.question_particle': 'Q', 'grammar.that': 'COMP', 'function.that_relative': 'REL', 'grammar.progressive_marker': 'PROG', 'grammar.perfect_marker': 'PRF', 'grammar.passive_marker': 'PASS', 'grammar.applicative_marker': 'APPL', 'grammar.causative_marker': 'CAUS', 'grammar.antipassive_marker': 'ANTIP', 'grammar.witnessed_marker': 'DIR', 'grammar.reported_marker': 'REP', 'grammar.polite_marker': 'HON', 'grammar.more': 'CMPR', 'grammar.topic_marker': 'TOP', 'grammar.plural_marker': 'PL', 'grammar.negative_verb': 'NEG', 'grammar.future_auxiliary': 'FUT', 'grammar.logophor': 'LOG' };
const CODE_CALQUE = { DEF: 'the', INDF: 'a', PROH: 'do-not', Q: '?', COMP: 'that', REL: 'that', PROG: 'ing', PRF: 'have', PASS: 'be-done', APPL: 'for', CAUS: 'make', ANTIP: 'someone', DIR: 'seen', REP: 'told', HON: 'sir', CMPR: 'more', TOP: 'as-for', PL: 'many', NEG: 'not', FUT: 'will', LOG: 'he-himself' };
// a realised universal sentence, first alternative of every group, glossed word by word
function sentenceExample(lang, re) {
    const s = lang.samples?.find(x => re.test(x.english));
    return s ? glossSentence(lang, s) : null;
}
// a realised sentence { english, tokens } with its glosses; native: the sentence with its punctuation
export function glossSentence(lang, s) {
    const flat = t => t.kind === 'alts' ? t.options[0].flatMap(flat) : [t];
    const byId = new Map(lang.lexicon.map(e => [e.id, e]));
    const words = flat({ kind: 'alts', options: [s.tokens] }).map(t => {
        const e = byId.get(t.id);
        const parts = t.parts ?? [{ text: t.form, kind: 'stem' }];
        let gloss, calque;
        const code = FUNCTION_CODES[t.id];
        // a function word or a numeral that agrees: its own gloss for the stem, then those of the endings
        const stem = p => ['stem', 'stem-alt'].includes(p.kind);
        if (code) { gloss = parts.map(p => stem(p) ? code : glossOf(p, e)).join('-'); calque = parts.map(p => stem(p) ? CODE_CALQUE[code] : calqueOf([p], e)).join('-'); }
        else if (!e && parts.length > 1) { gloss = parts.map(p => stem(p) ? t.lemma : glossOf(p, { pos: 'numeral' })).join('-'); calque = parts.map(p => stem(p) ? t.lemma : calqueOf([p], { lemma: t.lemma })).join('-'); }
        else if (e?.pos === 'pronoun' && e.features?.person) { gloss = parts.map(p => stem(p) ? pronounGloss(e) : glossOf(p, e)).join('-'); calque = parts.map(p => stem(p) ? e.lemma : calqueOf([p], e)).filter(Boolean).join('-'); }
        else if (e) { gloss = joinParts(parts, parts.map(p => glossOf(p, e))); calque = calqueOf(parts, e); }
        else { gloss = t.gloss ?? t.id; calque = gloss; }
        return { form: t.form, seg: joinParts(parts, parts.map(p => p.text)), gloss, calque };
    });
    return { words: words.map(({ calque, ...w }) => w), calque: words.map(w => w.calque).join(' '), translation: s.english.replace(/\[([^\]|]+)(?:\|[^\]]*)*\]/g, '$1'), native: punctuated(s.tokens, s.english, undefined, true) };
}

// ---- topics ----
const topic = (id, title, textKey, extra = {}) => ({ id, title, text: GUIDE_TEXTS[textKey], local: [], examples: [], ...extra });

function morphTypeTopic(lang, noun) {
    const { spec, model } = morphOf(lang);
    const aff = lang.morphology.affixes;
    const t = topic('morph-type', 'Morphological type', `morph-type.${spec.morphology}`);
    if (spec.morphology === 'isolating') {
        t.local.push(`${cap(lang.name)} is isolating: its words do not inflect.`);
        for (const re of [/^My /, /^I eat/]) { const ex = sentenceExample(lang, re); if (ex) { t.examples.push(ex); break; } }
        t.box = { lines: ['Every word is one unit; meanings that other languages put into endings are separate words here.'], calque: t.examples[0]?.calque ?? '', note: NOTE };
        return t;
    }
    if (!noun) return t;
    const cases = model.cases, c = cases.at(-1) ?? undefined, c2 = cases.find(x => x === 'locative') ?? cases[1];
    const fus = spec.morphology === 'fusional';
    const plan = fus ? [{ number: 'singular' }, { number: 'plural' }, c2 ? { number: 'singular', case: c2 } : null, c2 ? { number: 'plural', case: c2 } : null, c2 ? { number: 'plural', case: c2, additive: true } : { number: 'plural', additive: true }].filter(Boolean) : [{ number: 'singular' }, spec.numbers.includes('plural') ? { number: 'plural' } : null, c2 ? { number: 'singular', case: c2 } : null, c2 && aff.possessive ? { number: 'singular', case: c2, possessor: '1.singular' } : null, c2 && aff.possessive ? { number: 'singular', case: c2, possessor: '1.singular', additive: true } : { number: 'singular', additive: true }].filter(Boolean);
    let last = null;
    for (const f of plan) {
        const n = nounFor(lang, noun, f), r = word(lang, n, f);
        t.examples.push(single(r, nounEnglish(n.lemma, f)));
        last = r;
    }
    t.local.push(spec.morphology === 'agglutinative' ? `${cap(lang.name)} is agglutinative: the endings of ${nounFor(lang, noun, plan.at(-1)) === noun ? noun.lemma : 'a noun'} are added one after the other.` : `${cap(lang.name)} is fusional: one ending carries gender, number and case together.`);
    const parts = last.g.parts.filter(p => p.kind !== 'stem').map(p => p.kind === 'fused' ? 'gender + number + case in one ending' : p.kind).join(' + ');
    t.box = { lines: [`The longest form is built as stem${parts ? ` + ${parts}` : ''}.`], calque: last.calque, note: NOTE };
    return t;
}

function numberTopic(lang, noun) {
    const { spec } = morphOf(lang), { plural } = lang.syntax;
    if (plural) {
        const t = topic('number', 'Number', `number.${plural.system}`);
        t.local.push(lang.syntax.pluralText);
        t.examples.push(...pluralExamples(lang).map(s => glossSentence(lang, s)));
        if (t.examples.length) t.box = { lines: ['Word for word, in the order the language puts them.'], calque: (t.examples[1] ?? t.examples[0]).calque, note: NOTE };
        return t;
    }
    if (spec.morphology === 'isolating' || !noun || !spec.numbers.includes('plural')) return null;
    const t = topic('number', 'Number', spec.numbers.includes('dual') ? 'number.dual' : 'number.plural');
    let last;
    for (const n of spec.numbers) { const f = { number: n }; const r = word(lang, noun, f); t.examples.push(single(r, nounEnglish(noun.lemma, f))); last = r; }
    const fusional = spec.morphology === 'fusional';
    t.local.push(fusional ? 'Number is part of the portmanteau ending, together with gender and case.' : `Plural marker: ${lang.morphology.affixes.numberMarkers.mode === 'prefix' ? 'prefix' : 'suffix'}.`);
    t.box = { lines: [fusional ? 'The ending carries number together with gender and case; it cannot be divided.' : 'The number marker is a separate unit of the word.'], calque: last.calque, note: NOTE };
    return t;
}

// Root and pattern: words of one root, then singular and broken plural.
function rootTopic(lang) {
    const info = lang.morphology.roots;
    if (!info) return null;
    const t = topic('root-pattern', 'Root and pattern', 'root-pattern');
    const byId = new Map(lang.lexicon.map(e => [e.id, e])), family = new Map();
    for (const e of lang.lexicon) if (e.derivation?.position === 'pattern') { const k = rootText(e.root); (family.get(k) ?? family.set(k, []).get(k)).push(e); }
    const best = [...family.values()].filter(f => byId.get(f[0].derivation.bases[0])?.root).sort((a, b) => b.length - a.length).slice(0, 2);
    const show = e => ({ words: [{ form: e.form, seg: `*${rootText(e.root)} + ${patternText(e.pattern)}`, gloss: e.lemma }], translation: `${e.pos === 'verb' ? 'to ' : ''}${e.lemma}` });
    for (const f of best) for (const e of [byId.get(f[0].derivation.bases[0]), ...f].slice(0, 4)) t.examples.push(show(e));
    const broken = lang.lexicon.filter(e => e.plural && !e.gloss && !e.colex && e.tier !== 'domain' && e.domain !== 'taboo' && !/ /.test(e.lemma)).sort((a, b) => NOUNS.includes(b.lemma) - NOUNS.includes(a.lemma)).slice(0, 3);
    for (const e of broken) for (const number of ['singular', 'plural']) t.examples.push(single(word(lang, e, { number }), nounEnglish(e.lemma, { number })));
    t.local.push(...lang.morphology.rootsText, 'The structure is given in the forms of the mother language; sound changes may have blurred it since.');
    return t;
}

// Vowel harmony: the same endings on a noun of each class.
function harmonyTopic(lang) {
    const h = lang.morphology.harmony;
    if (!h) return null;
    const t = topic('harmony', 'Vowel harmony', `harmony.${h.kind}`);
    const { spec, model } = morphOf(lang), endings = [spec.numbers.includes('plural') ? { number: 'plural' } : null, ...model.cases.slice(1).map(c => ({ number: 'singular', case: c })), ...['1.singular', '2.singular', '3.singular'].map(p => ({ number: 'singular', possessor: p }))].filter(Boolean);
    const nouns = lang.lexicon.filter(e => e.pos === 'noun' && !e.gloss && !e.loan && e.tier !== 'domain' && !/ /.test(e.lemma)).sort((a, b) => NOUNS.includes(b.lemma) - NOUNS.includes(a.lemma));
    const last = (e, f) => word(lang, e, f).g.parts.at(-1).text;
    // the first ending that shows the alternation on two nouns whose other endings are regular
    for (const f of endings) {
        const able = f.possessor && lang.syntax.alienability !== 'none' ? nouns.filter(e => isInalienable(e, lang.syntax.alienability)) : nouns;
        const plain = able.slice(0, 40).filter(e => word(lang, e, f).g.parts.length === 2 && !word(lang, e, f).g.irregular);
        const pair = plain.slice(0, 8).map(a => [a, plain.find(e => affixForms(last(a, f), h).length > 1 && last(e, f) !== last(a, f) && affixForms(last(a, f), h).includes(last(e, f)))]).find(x => x[1]);
        if (!pair) continue;
        for (const e of pair) t.examples.push(single(word(lang, e, f), nounEnglish(e.lemma, f)));
        if (t.examples.length >= 6) break;
    }
    t.local.push(...lang.morphology.harmonyText);
    return t;
}

function genderTopic(lang) {
    const { spec } = morphOf(lang), m = morphOf(lang);
    if (spec.morphology === 'isolating' || !spec.genders.length) return null;
    const adj = pickAdjective(lang);
    if (!adj) return null;
    const t = topic('gender', 'Gender', `gender.${lang.morphology.gender?.system ?? 'formal'}`);
    const nouns = lang.lexicon.filter(e => e.pos === 'noun' && !e.gloss && NOUNS.concat(['man', 'woman', 'child', 'friend', 'river', 'road', 'bird', 'fish']).includes(e.lemma));
    // a man, a woman and a thing of each gender
    const beings = ['man', 'woman'].map(l => nouns.find(e => e.lemma === l)).filter(Boolean);
    const things = spec.genders.map(g => nouns.find(e => !['sex', 'person'].includes(e.genderBy) && genderOf(e, spec) === g) ?? lang.lexicon.find(e => e.pos === 'noun' && e.features?.animacy && !['abstract', 'quality', 'time', 'material', 'food'].includes(e.domain) && !e.gloss && e.tier !== 'domain' && e.domain !== 'taboo' && !e.lemma.includes(' ') && !['sex', 'person'].includes(e.genderBy) && genderOf(e, spec) === g)).filter(Boolean);
    for (const n of [...beings, ...things]) {
        const g = genderOf(n, spec);
        const pl = spec.morphology === 'fusional' && spec.numbers.includes('plural');   // the singular of the base case is unmarked in a fusional paradigm
        const a = glossWord(adj, { gender: g, number: pl ? 'plural' : 'singular' }, m), b = glossWord(n, pl ? { number: 'plural' } : {}, m);
        t.examples.push({ words: [{ form: b.form, seg: b.seg, gloss: b.gloss }, { form: a.form, seg: a.seg, gloss: a.gloss }], translation: `${adj.lemma} ${pl ? pluralOf(n.lemma) : n.lemma} (${g} noun)`, calque: `${calqueOf(b.parts, n)} ${calqueOf(a.parts, adj)}` });
    }
    t.local.push(...describeGender(lang.morphology.gender));
    t.local.push(`In sentences the adjective stands ${lang.syntax.adjectivePosition} the noun; the examples list the noun first.`);
    const first = t.examples[0];
    t.box = first ? { lines: [spec.morphology === 'fusional' ? 'The ending of the adjective changes with the gender of the noun. The noun has the endings of its own gender, but its gender never changes.' : 'The ending of the adjective changes with the gender of the noun; the noun itself does not change.'], calque: first.calque, note: NOTE } : null;
    return t.examples.length ? t : null;
}

function caseTopic(lang, noun) {
    const { spec, model } = morphOf(lang);
    if (spec.morphology === 'isolating') return null;
    if (!model.cases.length) {
        const t = topic('case', 'Case', 'case.none');
        t.local.push(`Relations are expressed by ${lang.syntax.adpositionPosition === 'before' ? 'prepositions' : 'postpositions'}.`);
        const ex = sentenceExample(lang, /^I give you/) ?? sentenceExample(lang, /^I eat/);
        if (ex) t.examples.push(ex);
        return t;
    }
    if (!noun) return null;
    const t = topic('case', 'Case', `case.${model.alignment === 'ergative-absolutive' ? 'ergative' : 'accusative'}`);
    let last;
    for (const c of model.cases) { const f = { number: 'singular', case: c }; const r = word(lang, noun, f); t.examples.push(single(r, nounEnglish(noun.lemma, f))); last = r; }
    t.local.push(`Cases: ${model.cases.join(', ')} (${model.baseCase} is unmarked).`);
    t.box = { lines: ['A case ending does the work of a preposition. The calque puts the English word where the ending stands.'], calque: last.calque, note: NOTE };
    return t;
}

function possessionTopic(lang, noun) {
    const { spec, model } = morphOf(lang), aff = lang.morphology.affixes, which = lang.syntax.alienability;
    const t = topic('possession', 'Possession', which !== 'none' ? `possession.${aff.possessive ? 'split' : 'juxtaposed'}` : `possession.${aff.possessive ? 'suffix' : 'word'}`);
    t.local.push(lang.syntax.alienabilityText);
    const phrases = possessorExamples(lang).map(s => glossSentence(lang, s));
    noun = noun && aff.possessive ? suffixedNoun(noun, lang.lexicon, which) : null;
    if (!noun) {
        t.examples.push(...phrases);
        if (phrases.length) t.box = { lines: ['Word for word, in the order the language puts them.'], calque: phrases[0].calque, note: NOTE };
        return t;
    }
    const c = model.cases.find(x => x === 'locative') ?? model.cases[1];
    const cells = personCells(spec, aff).filter(c => !c.includes('dual'));
    for (const cell of cells) { const f = { number: 'singular', possessor: cell }; const r = word(lang, noun, f); t.examples.push(single(r, nounEnglish(noun.lemma, f))); }
    let last;
    if (c) { const f = { number: 'singular', possessor: '1.singular', case: c }; last = word(lang, noun, f); t.examples.push(single(last, nounEnglish(noun.lemma, f))); }
    t.examples.push(...phrases);
    t.local.push(`Order of the endings: stem, number, possessor, case.${which === 'none' ? '' : ` The possessor suffixes are only on ${inalienableNouns(which)}.`}`);
    if (last) t.box = { lines: ['The possessor suffix stands inside the case ending.'], calque: last.calque, note: NOTE };
    return t;
}

function alignmentTopic(lang) {
    const { spec, model } = morphOf(lang);
    if (spec.morphology === 'isolating') return null;
    const man = entryOf(lang, 'man', 'noun'), woman = entryOf(lang, 'woman', 'noun'), sleep = entryOf(lang, 'sleep', 'verb'), see = entryOf(lang, 'see', 'verb');
    if (!man || !woman || !sleep || !see) return null;
    const erg = model.alignment === 'ergative-absolutive';
    const t = topic('alignment', 'Alignment', `alignment.${erg ? 'ergative' : 'accusative'}`);
    const m = morphOf(lang);
    const hasCase = model.cases.length > 0;
    const cS = erg ? 'absolutive' : 'nominative', cA = erg ? 'ergative' : 'nominative', cP = erg ? 'absolutive' : 'accusative';
    const W = (e, c) => { const g = glossWord(e, hasCase ? { case: c } : {}, m); return { form: g.form, seg: g.seg, gloss: g.gloss }; };
    const V = e => { const g = glossWord(e, { tense: 'present', person: 3, number: 'singular' }, m); return { form: g.form, seg: g.seg, gloss: g.gloss }; };
    const order = (slots, ord) => ord.split('').map(ch => slots[ch]).filter(Boolean);
    const S = { S: W(man, cS), V: V(sleep) };
    const A = { S: W(man, cA), V: V(see), O: W(woman, cP) };
    const sOrder = lang.spec.order.replace('O', ''), aOrder = lang.spec.order;
    t.examples.push({ words: order(S, sOrder), translation: 'The man sleeps. (S)' }, { words: order(A, aOrder), translation: 'The man sees the woman. (A = man, P = woman)' });
    t.local.push(hasCase ? `Articles are left out of these examples. Basic order: ${lang.spec.order}.` : `Without case endings the roles are shown by word order alone (${lang.spec.order}); articles are left out.`);
    const sl = hasCase ? `man-${cS === 'nominative' ? 'NOM' : 'ABS'}` : 'man', al = hasCase ? `man-${erg ? 'ERG' : 'NOM'}` : 'man', pl = hasCase ? `woman-${erg ? 'ABS' : 'ACC'}` : 'woman';
    t.box = { lines: [`S: ${sl}; A: ${al}; P: ${pl}.`, erg ? 'S and P share one form (absolutive); A has its own (ergative).' : 'S and A share one form (nominative); P has its own (accusative).'], calque: `${sl} sleeps · ${al} sees ${pl}`, note: NOTE };
    return t;
}

function additiveTopic(lang, noun) {
    const { spec, model } = morphOf(lang), aff = lang.morphology.affixes;
    if (!aff.additive || !noun) return null;
    if (spec.morphology === 'isolating') {
        const t = topic('additive', 'Additive “also”', 'additive.particle');
        const r = glossWord(noun, {}, morphOf(lang));
        t.examples.push({ words: [{ form: r.form, seg: r.seg, gloss: r.gloss }, { form: aff.additive, seg: aff.additive, gloss: 'ADD' }], translation: `${noun.lemma}, too` });
        t.box = { lines: ['The particle follows the word it adds.'], calque: `${noun.lemma} also`, note: NOTE };
        return t;
    }
    const t = topic('additive', 'Additive clitic “also”', 'additive.suffix');
    const c = model.cases.find(x => x === 'locative') ?? model.cases[1];
    let last;
    for (const f of [{ number: 'singular', additive: true }, c ? { number: 'singular', case: c, additive: true } : null, c && aff.possessive ? { number: 'singular', case: c, possessor: '1.singular', additive: true } : null].filter(Boolean)) {
        const n = nounFor(lang, noun, f);
        last = word(lang, n, f); t.examples.push(single(last, nounEnglish(n.lemma, f)));
    }
    t.local.push('The additive clitic follows every other ending of the word.');
    t.box = { lines: ['The clitic closes the word; nothing follows it.'], calque: last.calque, note: NOTE };
    return t;
}

function adjectiveTopic(lang) {
    const { spec } = morphOf(lang), m = morphOf(lang);
    if (spec.morphology === 'isolating') return null;
    const adj = pickAdjective(lang);
    if (!adj) return null;
    const compares = hasDegree(lang.syntax.comparison);
    const t = compares ? topic('adjectives', 'Adjectives and comparison', 'adjectives') : topic('adjectives', 'Adjectives', 'adjectives.plain');
    let last;
    const plan = [];
    for (const g of (spec.genders.length ? spec.genders : [undefined])) for (const n of spec.numbers.filter(x => x !== 'dual')) plan.push({ gender: g, number: n });
    if (compares) plan.push({ gender: spec.genders[0], number: 'singular', degree: 'comparative' });
    for (const f of plan) {
        const g = glossWord(adj, f, m);
        t.examples.push({ words: [{ form: g.form, seg: g.seg, gloss: g.gloss }], translation: `${f.degree ? (adj.lemma === 'good' ? 'better' : `more ${adj.lemma}`) : adj.lemma}${f.gender ? ` (${f.gender}${f.number === 'plural' ? ', plural' : ''})` : f.number === 'plural' ? ' (plural)' : ''}` });
        last = g;
    }
    t.local.push(spec.genders.length ? `The adjective takes the gender of the noun (${spec.genders.join(', ')}).` : 'The adjective does not agree in gender.');
    t.box = { lines: ['The agreement ending repeats information carried by the noun.'], calque: calqueOf(last.parts, adj), note: NOTE };
    return t;
}

// Articles, demonstratives and numerals: "the/this noun" for a noun of each gender, then a noun with a suffixed or postposed article.
function determinerTopic(lang, noun) {
    const D = lang.syntax.determiners, m = morphOf(lang), { spec, model } = m, T = lang.syntax.determinersText;
    const agrees = D.agree.demonstrative;
    if (!noun || (!agrees && !['suffix', 'after'].includes(D.article))) return null;
    const t = topic('determiners', 'Articles, demonstratives and numerals', agrees ? 'determiners.agreement' : 'determiners.plain');
    const at = id => lang.lexicon.find(e => e.id === id), the = at('function.the'), dem = at('demonstrative.this');
    const W = (e, f, code, calque) => { const g = glossWord(e, f, m), own = p => ['stem', 'stem-alt'].includes(p.kind) && code; return { w: { form: g.form, seg: g.seg, gloss: g.parts.map(p => own(p) ? code : glossOf(p, e)).join('-') }, c: g.parts.map(p => own(p) ? calque : calqueOf([p], e)).filter(Boolean).join('-') }; };
    const phrase = (list, translation) => { t.examples.push({ words: list.map(x => x.w), translation }); return list.map(x => x.c).join(' '); };
    const side = (word, place, n) => place === 'before' ? [word, n] : [n, word];
    const c2 = model.cases[1], calques = [];
    const theNoun = (n, f) => D.article === 'suffix' ? [W(n, { ...f, definite: true })] : side(W(the, agreementOf('definite', lang.morphology.affixes.determiners, { gender: genderOf(n, spec), ...f }), 'DEF', 'the'), D.article, W(n, f));
    if (the) for (const f of [{ number: 'singular' }, spec.numbers.includes('plural') ? { number: 'plural' } : null, c2 && spec.morphology !== 'isolating' ? { number: 'singular', case: c2 } : null].filter(Boolean)) calques.push(phrase(theNoun(noun, f), nounEnglish(noun.lemma, f)));
    if (agrees && dem) {
        const one = g => (genderOf(noun, spec) === g ? noun : null) ?? NOUNS.concat(['man', 'woman', 'child', 'river', 'road', 'bird', 'fish']).map(l => entryOf(lang, l, 'noun')).find(e => e && genderOf(e, spec) === g) ?? lang.lexicon.find(e => e.pos === 'noun' && !e.gloss && e.tier !== 'domain' && e.domain !== 'taboo' && !e.lemma.includes(' ') && genderOf(e, spec) === g);
        for (const n of spec.genders.length ? spec.genders.map(one).filter(Boolean) : [noun]) for (const f of [{ number: 'singular' }, spec.numbers.includes('plural') ? { number: 'plural' } : null].filter(Boolean))
            calques.push(phrase(side(W(dem, agreementOf('demonstrative', lang.morphology.affixes.determiners, { gender: genderOf(n, spec), ...f })), lang.syntax.information.demonstrative.position, W(n, f)), `${f.number === 'plural' ? `these ${pluralOf(n.lemma)}` : `this ${n.lemma}`}${genderOf(n, spec) ? ` (${genderOf(n, spec)})` : ''}`));
    }
    t.local.push(...[T.article, T.agreement].filter(Boolean));
    t.box = calques.length ? { lines: [agrees ? 'The ending of the determiner repeats what the ending and the gender of the noun already say.' : D.article === 'suffix' ? 'The article closes the noun, after its other endings.' : 'The article follows the noun as a word of its own.'], calque: calques.at(-1), note: NOTE } : null;
    return t.examples.length ? t : null;
}

// Personal pronouns: every word of the paradigm, then sentences that show "we".
const PRONOUN_ENGLISH = { inclusive: 'we (you included)', exclusive: 'we (you not included)', 'inclusive-dual': 'the two of us (you included)', 'exclusive-dual': 'the two of us (you not included)' };
function pronounTopic(lang) {
    const p = lang.syntax.pronouns, t = topic('pronouns', 'Personal pronouns', p.clusivity ? 'pronouns.clusivity' : 'pronouns.plain');
    t.local.push(...lang.syntax.pronounsText, syntaxProdrop(lang));
    for (const r of pronounTable(lang).rows) for (const e of r.cells.flat()) {
        const who = PRONOUN_ENGLISH[e.features.number] ?? { 'we two': 'the two of us', 'you two': 'the two of you', 'they two': 'the two of them' }[e.lemma] ?? [e.lemma, ...(e.colexLemmas ?? [])].join(', ');
        t.examples.push({ words: [{ form: e.form, seg: e.form, gloss: pronounGloss(e) }], translation: e.gloss && e.features.person === 2 ? `${who} (${e.gloss})` : who });
    }
    if (!t.examples.length) return null;
    const ex = [/^Tomorrow we/, /^We have/, /^We help each other/].map(re => sentenceExample(lang, re)).filter(Boolean);
    t.examples.push(...ex);
    if (ex.length) t.box = { lines: ['Word for word, in the order the language puts them.'], calque: ex[0].calque, note: NOTE };
    return t;
}

// ---- verbal topics ----
const V3 = { tense: 'present', person: 3, number: 'singular' };
function verbExamples(lang, verb, plans) {
    const m = morphOf(lang), out = [];
    let last;
    for (const f of plans) { const r = word(lang, verb, f); out.push(single(r, verbEnglish(verb.lemma, f))); last = r; }
    return { examples: out, last };
}
function verbalTopics(lang) {
    const { spec } = morphOf(lang), aff = lang.morphology.affixes, v = aff.verb, verb = pickVerb(lang), out = [];
    const mode = spec.morphology === 'isolating' ? 'isolating' : v?.mode ?? 'isolating';
    const P = lang.syntax.verbPerson, prefixed = P.subject === 'prefix' || P.place === 'prefix';
    const t0 = topic('verb-structure', 'Verb structure', `verb-structure.${mode === 'agglutinative' && prefixed ? 'prefixing' : mode}`);
    if (mode === 'isolating' || !verb || !v) {
        t0.local.push(`${cap(lang.name)} does not inflect its verbs.`);
        const ex = sentenceExample(lang, /^I eat/) ?? sentenceExample(lang, /^I see/);
        if (ex) t0.examples.push(ex);
        return [t0];
    }
    const agg = mode === 'agglutinative';
    const base = [{ ...V3 }, { tense: 'past', person: 1, number: 'singular' }, ...(agg ? [v.negation && { tense: 'past', person: 1, number: 'singular', negative: true }, v.potential && { tense: 'past', person: 1, number: 'singular', negative: !!v.negation, potential: true }].filter(Boolean) : [{ tense: tensesOf(v).at(-1), person: 2, number: 'plural' }])];
    const r0 = verbExamples(lang, verb, base);
    t0.examples = r0.examples;
    t0.local.push(agg ? `Order of the ${prefixed ? 'parts' : 'suffixes'}: ${verbSlots(P, v).join(', ')}, evidential, clause marker, question.` : 'One ending marks tense, person and number together.');
    t0.box = { lines: [agg ? `Each ${prefixed ? 'part' : 'suffix'} adds one meaning, from left to right.` : 'The ending is a single block: it cannot be split.'], calque: r0.last.calque, note: NOTE };
    out.push(t0);

    const tTense = topic('tense', 'Tense', lang.syntax.pasts === 'one' ? 'tense' : 'tense.distance');
    const rT = verbExamples(lang, verb, tensesOf(v).map(tense => ({ tense, person: 1, number: 'singular' })));
    tTense.examples = rT.examples; tTense.local.push(lang.syntax.pastsText, ...(lang.syntax.auxiliaries.future ? ['The future has no ending: it is said with an auxiliary verb.'] : []), 'Present tense: ' + (agg && !v.tense.present ? 'no ending.' : agg ? `ending ${v.tense.present}.` : 'part of the portmanteau ending.'));
    tTense.box = { lines: [agg ? (P.subject === 'prefix' ? 'The tense follows the stem, the person comes before it.' : 'The tense suffix comes before the person ending.') : 'Tense is part of the single ending.'], calque: rT.last.calque, note: NOTE };
    out.push(tTense);

    const tAgr = topic('agreement', 'Person and number agreement', P.subject === 'prefix' ? 'agreement.prefix' : 'agreement');
    const rA = verbExamples(lang, verb, personCells(spec, aff).map(c => { const [p, n] = c.split('.'); return { tense: 'present', person: Number(p), number: n }; }));
    tAgr.examples = rA.examples; tAgr.local.push(syntaxProdrop(lang));
    tAgr.box = { lines: [`The ${P.subject === 'prefix' ? 'prefix' : 'ending'} replaces the subject pronoun, which may be omitted${lang.syntax.syncretism.length ? ' where no other person has it' : ''}.`], calque: rA.examples.find(e => e.words[0].gloss.includes('1SG'))?.words[0] ? calqueOf(glossWord(verb, { tense: 'present', person: 1, number: 'singular' }, morphOf(lang)).parts, verb) : '', note: NOTE };
    out.push(tAgr);
    if (lang.syntax.syncretism.length) {
        const tSame = topic('syncretism', 'Persons with the same form', 'syncretism');
        tSame.examples = syncretismExamples(lang).map(s => glossSentence(lang, s)); tSame.local.push(lang.syntax.syncretismText);
        if (tSame.examples.length) tSame.box = { lines: ['The verb is the same: the pronoun tells the person.'], calque: tSame.examples[0].calque, note: NOTE };
        out.push(tSame);
    } else tAgr.local.push(lang.syntax.syncretismText);
    out.push(...personTopics(lang));
    if (hasAuxiliaries(lang.syntax.auxiliaries)) {
        const tAux = topic('auxiliaries', 'Auxiliary verbs', 'auxiliaries');
        tAux.examples = auxiliaryExamples(lang).map(s => glossSentence(lang, s)); tAux.local.push(lang.syntax.auxiliariesText);
        if (tAux.examples.length) tAux.box = { lines: ['Word for word, in the order the language puts them.'], calque: tAux.examples[0].calque, note: NOTE };
        out.push(tAux);
    }
    if (!agg) return out;

    // what an auxiliary says has no suffix here
    const aspects = ['progressive', 'perfect'].filter(a => v.aspect[a]), I = { tense: 'present', person: 1, number: 'singular' };
    const tAsp = topic('aspect', 'Aspect', aspects.length > 1 ? 'aspect' : 'aspect.one');
    const rAs = aspects.length ? verbExamples(lang, verb, [...aspects.map(aspect => ({ ...I, aspect })), { ...I, tense: 'past', aspect: aspects[0] }]) : null;
    if (rAs) {
        tAsp.examples = rAs.examples; tAsp.box = { lines: ['The aspect suffix comes before the tense suffix.'], calque: rAs.last.calque, note: NOTE };
        out.push(tAsp);
    }

    const both = v.negation && v.potential, own = v.negation ? { negative: true } : { potential: true };
    if (v.negation || v.potential) {
        const tNeg = topic('negation', both ? 'Negation and ability' : v.negation ? 'Negation' : 'Ability', both ? 'negation' : v.negation ? 'negation.only' : 'negation.ability');
        const rN = verbExamples(lang, verb, both ? [{ ...I, negative: true }, { ...I, potential: true }, { ...I, potential: true, negative: true }] : [{ ...I, ...own }, { ...I, tense: 'past', ...own }]);
        tNeg.examples = rN.examples; tNeg.box = { lines: [both ? 'Ability comes first, then negation, so “cannot” is can + not.' : 'The suffix comes before those of tense and person.'], calque: rN.last.calque, note: NOTE };
        out.push(tNeg);
    }

    const tMood = topic('mood', 'Mood and prohibition', 'mood');
    const plans = [{ imperative: true, person: 2, number: 'singular' }, { optative: true, person: 3, number: 'singular' }];
    if (lang.syntax.local.prohibitive === 'suffix' || (lang.syntax.local.prohibitive === 'negation' && v.negation)) plans.push({ imperative: true, negative: true, prohibitive: lang.syntax.local.prohibitive === 'suffix', person: 2, number: 'singular' });
    const rM = verbExamples(lang, verb, plans);
    tMood.examples = rM.examples; tMood.local.push(`Prohibition: ${lang.syntax.localText.prohibitive}.`);
    tMood.box = { lines: ['The imperative takes the place of tense and person.'], calque: rM.last.calque, note: NOTE };
    out.push(tMood);

    const tVoice = topic('voice', 'Voice and valency', 'voice');
    const voices = Object.keys(aff.voice ?? {});
    const rV = verbExamples(lang, verb, voices.flatMap(vc => [{ ...V3, voice: vc }]));
    tVoice.examples = rV.examples;
    for (const [k, val] of Object.entries(lang.syntax.valencyText)) tVoice.local.push(`${cap(k)}: ${val}.`);
    if (rV.last) tVoice.box = { lines: ['The voice suffix stands right after the stem.'], calque: rV.last.calque, note: NOTE };
    out.push(tVoice);

    const ev = Object.keys(aff.local?.evidential ?? {});
    if (ev.length) {
        const tEv = topic('evidentiality', 'Evidentiality', 'evidentiality');
        const rE = verbExamples(lang, verb, ev.map(e => ({ tense: 'past', person: 3, number: 'singular', evidential: e })));
        tEv.examples = rE.examples; tEv.box = { lines: ['The evidential suffix closes the verb.'], calque: rE.last.calque, note: NOTE };
        out.push(tEv);
    } else if (lang.syntax.localText.evidentiality !== 'not marked') {
        const tEv = topic('evidentiality', 'Evidentiality', 'evidentiality');
        tEv.local.push(`Evidentiality: ${lang.syntax.localText.evidentiality}.`);
        out.push(tEv);
    }
    return out;
}
// Objects on the verb, and reflexive and reciprocal suffixes (../morphology/verb-person.js).
function personTopics(lang) {
    const { spec } = morphOf(lang), { verbPerson: P, verbPersonText, informationText } = lang.syntax, out = [], sentences = verbPersonExamples(lang);
    const verb = ['help', 'see', 'love', 'hear'].map(l => entryOf(lang, l, 'verb')).find(Boolean);
    if (!verb) return out;
    if (P.object !== 'none') {
        const t = topic('object-agreement', 'The object on the verb', `object-agreement.${P.object}`);
        const r = verbExamples(lang, verb, personCells(spec, lang.morphology.affixes).map(object => ({ tense: 'present', person: object[0] === '1' ? 3 : 1, number: 'singular', object })));
        t.examples = [...r.examples, ...sentences.object.slice(-3).map(s => glossSentence(lang, s))]; t.local.push(verbPersonText);
        t.box = { lines: ['The verb alone says who does it and to whom.'], calque: r.examples.length ? word(lang, verb, { tense: 'present', person: 1, number: 'singular', object: '2.singular' }).calque : '', note: NOTE };
        out.push(t);
    }
    if (P.reflexive !== 'none') {
        const t = topic('reflexive', 'Reflexive and reciprocal', `reflexive.${P.reflexive}`), they = { tense: 'present', person: 3, number: 'plural' };
        const r = verbExamples(lang, verb, [{ tense: 'present', person: 1, number: 'singular', reflexive: 'reflexive' }, { ...they, reflexive: 'reflexive', both: P.reflexive === 'same' }, ...(P.reflexive === 'distinct' ? [{ ...they, reflexive: 'reciprocal' }] : [])]);
        t.examples = [...r.examples, ...sentences.reflexive.slice(-1).map(s => glossSentence(lang, s))]; t.local.push(`The reflexive is ${informationText.reflexive}.`);
        t.box = { lines: ['The suffix takes the place of the object.'], calque: r.last.calque, note: NOTE };
        out.push(t);
    }
    return out;
}
const syntaxProdrop = lang => lang.syntax.prodrop ? `Subject pronouns are dropped${lang.syntax.copula.system === 'present' ? ', except where the verb “be” is missing' : lang.syntax.questions.system === 'inversion' ? ', except in yes/no questions' : ''}${lang.syntax.syncretism.length ? '; they stay where two persons have the same ending' : ''}.` : 'Subject pronouns are always expressed.';

function demonstrativeWord(lang, row) {
    const e = lang.lexicon.find(x => x.id === row.id), parts = row.cells[0].parts;
    return { words: [{ form: parts.map(p => p.text).join(''), seg: parts.map(p => p.text).join('-'), gloss: parts.map(p => glossOf(p, e)).join('-') }], translation: row.label };
}

// ---- syntactic topics: realised sentences ----
function syntaxTopics(lang) {
    const L = lang.syntax, out = [];
    const add = (id, title, key, res, local) => {
        const t = topic(id, title, key);
        for (const re of res) { const ex = sentenceExample(lang, re); if (ex) t.examples.push(ex); }
        t.local.push(...local);
        if (t.examples.length) t.box = { lines: ['Word for word, in the order the language puts them.'], calque: t.examples[0].calque, note: NOTE };
        out.push(t);
        return t;
    };
    add('word-order', 'Word order', 'word-order', [/^I eat/, /^I give you/], [`Basic order: ${L.order}. ${syntaxProdrop(lang)}`]);
    add('noun-phrase', 'Noun phrase', 'noun-phrase', [/^The \[?good|^The (good|small|old)/, /^I give you/], [`Adjectives stand ${L.adjectivePosition} the noun; the language has ${L.adpositionPosition === 'before' ? 'prepositions' : 'postpositions'}; articles: ${L.articles}. ${L.determinersText.article}`.trim()]);
    const be = add('copula', 'Saying “I am”', `copula.${L.copula.system}`, [], [L.copulaText]);
    be.examples.push(...copulaExamples(lang).map(s => glossSentence(lang, s)));
    if (be.examples.length) be.box = { lines: ['Word for word, in the order the language puts them.'], calque: be.examples[0].calque, note: NOTE };
    const twice = add('reduplication', 'Reduplication: “very” and “again and again”', `reduplication.${L.reduplication.system}`, [], [L.reduplicationText]);
    twice.examples.push(...reduplicationExamples(lang).map(s => glossSentence(lang, s)));
    if (twice.examples.length) twice.box = { lines: ['Word for word, in the order the language puts them.'], calque: (twice.examples[1] ?? twice.examples[0]).calque, note: NOTE };
    const own = add('having', 'Saying “I have”', `having.${L.possession}`, [], [L.possessionText]);
    own.examples.push(...possessionExamples(lang).map(s => glossSentence(lang, s)));
    if (own.examples.length) own.box = { lines: ['Word for word, in the order the language puts them.'], calque: own.examples[0].calque, note: NOTE };
    const asking = add('questions', 'Questions', `questions.${L.questions.system}`, [], [L.questionsText, `${cap(L.localText.wh)}.`]);
    asking.examples.push(...questionExamples(lang).map(s => glossSentence(lang, s)), ...[/^Who are you/, /^Where is/].map(re => sentenceExample(lang, re)).filter(Boolean));
    if (asking.examples.length) asking.box = { lines: ['Word for word, in the order the language puts them.'], calque: (asking.examples[1] ?? asking.examples[0]).calque, note: NOTE };
    add('prohibition', 'Prohibition', 'prohibition', [/^Do not/, /^I do not know/], [`Prohibition: ${L.localText.prohibitive}.`]);
    add('subordination', 'Subordinate clauses', 'subordination', [/^I want to eat/, /^I come because/, /^If you come/, /^I eat when|^I (eat|sleep) when|when I am very tired/], [`Complement: ${L.subordinationText.complement}. Adverbial: ${L.subordinationText.adverbial}. Converb: ${L.subordinationText.converb}.`, ...(lang.spec.morphology === 'isolating' ? [] : ['A verb that depends on “want” is a bare stem, without tense or person.'])]);
    const than = add('comparison', 'Comparison', `comparison.${L.comparison}`, [], [L.comparisonText]);
    than.examples.push(...comparisonExamples(lang).map(s => glossSentence(lang, s)));
    if (than.examples.length) than.box = { lines: ['Word for word, in the order the language puts them.'], calque: (than.examples[1] ?? than.examples[0]).calque, note: NOTE };
    const built = (id, title, key, text, sentences) => {
        const t = add(id, title, key, [], [text]);
        t.examples.push(...sentences.map(s => glossSentence(lang, s)));
        if (t.examples.length) t.box = { lines: ['Word for word, in the order the language puts them.'], calque: t.examples[0].calque, note: NOTE };
    };
    built('necessity', 'Saying “I must”', L.auxiliaries.necessity ? 'necessity.verb' : 'necessity.word', L.necessityText, necessityExamples(lang));
    built('quantifiers', 'Quantifiers', 'quantifiers', L.quantifiersText, quantifierExamples(lang));
    built('adjuncts', 'Phrases of place and means', `adjuncts.${L.adjuncts}`, L.adjunctsText, adjunctExamples(lang));
    built('relative-clauses', 'Relative clauses', L.relative === 'correlative' ? 'relative.correlative' : `relative.${L.adpositionPosition}`, L.relativeText, relativeExamples(lang));
    if (hasSerial(L.serial)) built('serial-verbs', 'Serial verbs', 'serial', L.serialText, serialExamples(lang));
    if (L.chaining) built('clause-chains', 'Chains of clauses', `chaining.${L.chaining}`, L.chainingText, chainExamples(lang));
    add('reported-speech', 'Reported speech', 'reported-speech', [/^He said that/, /^She said:/], [`Reported speech: ${L.subordinationText.reported}; quotation marker: ${L.subordinationText.quotative}. ${cap(L.localText.tenseSequence)}.`]);
    if (L.logophor) built('logophor', 'Logophoric pronoun', 'logophor', L.logophorText, logophorExamples(lang));
    add('information', 'Information structure', 'information', [], [`Topic: ${L.informationText.topic}. Focus: ${L.informationText.focus}.`]);
    const D = L.information.demonstrative;
    const t = add('demonstratives', 'Demonstratives and reflexives', `demonstratives.${D.third ?? D.terms}`, [/^This is \[?large|^Who is this|^What is this|^This is good/, /^This is .* than that/, ...(extraTerms(D).length ? [/^Do not \[touch/] : [])], [...L.demonstrativesText, `Position: ${D.position} the noun; a demonstrative replaces the article. Reflexives: ${L.informationText.reflexive}. Politeness: ${L.localText.register}.`]);
    // the words themselves come first, in their base form; the contrast of a language with one term is seen in the sentences
    t.examples.unshift(...demonstrativeTable(lang).rows.filter(r => r.cells[0].tail === null).map(r => demonstrativeWord(lang, r)));
    return out;
}

export function buildGuide(lang) {
    const noun = pickNoun(lang);
    const nominal = [morphTypeTopic(lang, noun), rootTopic(lang), harmonyTopic(lang), numberTopic(lang, noun), genderTopic(lang), caseTopic(lang, noun), possessionTopic(lang, noun), alignmentTopic(lang), additiveTopic(lang, noun), adjectiveTopic(lang), determinerTopic(lang, noun), pronounTopic(lang)].filter(Boolean);
    const verbal = verbalTopics(lang);
    const syntax = syntaxTopics(lang);
    const sections = [{ id: 'guide-nominal', title: 'Nouns and noun phrases', topics: nominal }, { id: 'guide-verbal', title: 'Verbs', topics: verbal }, { id: 'guide-syntax', title: 'Clauses and sentences', topics: syntax }];
    const used = new Set();
    for (const s of sections) for (const t of s.topics) for (const e of t.examples) for (const w of e.words) codesIn(w.gloss).forEach(c => used.add(c));
    const order = Object.keys(ABBREVIATIONS);
    const abbreviations = [...used].sort((a, b) => order.indexOf(a) - order.indexOf(b)).map(code => ({ code, label: ABBREVIATIONS[code][0], leipzig: ABBREVIATIONS[code][1] }));
    return { sections, abbreviations };
}
