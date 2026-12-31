// inflect(entry, features, morphology) -> { stem, parts: [{text, kind, meaning?}], form }
// Used by the tables in the UI and by the sentence realiser, so both always agree.
//   nouns:      stem - NUMBER - POSSESSOR - CASE          (agglutinative; fusional: one portmanteau ending)
//   adjectives: stem - GENDER - NUMBER - CASE
//   an additive clitic (features.additive) closes the word of a noun, pronoun or adjective: stem - ... - CASE - ADD
//   determiners (features.agree): the endings of an adjective; in fusional languages the unmarked cell has endings of its own (determiners.js)
//   a demonstrative that stands alone (features.alone) and does not agree takes the case ending only, as a pronoun does
//   a definite article that is a suffix (features.definite) follows the endings of the noun and has its own agreement: stem - ... - CASE - ART - ADD
//   repeated stems (features.redup: { kind: full|partial, meaning }): the copy stands right before the stem, the endings are said once (reduplication.js)
//   verbs:      stem - VOICE - POTENTIAL - NEGATION - ASPECT - TENSE - AGREEMENT   (fusional: tense+person+number portmanteau)
//               the subject may be a prefix, and the object a prefix or a suffix; reflexive and reciprocal stand with the voice, or last in fusional
//               languages (verb-person.js)
import { hash, hashIndex } from '../core/rng.js';
import { FUSED_NO_GENDER, cellOf, cellIn } from './affixes.js';
import { sameEnding } from './syncretism.js';
import { harmonize } from './harmony.js';
import { agreementOf } from './determiners.js';
import { copyOf } from './reduplication.js';
import { personsAt } from './verb-person.js';
import { isPast } from './pasts.js';
import { DIFFERENT } from '../syntax/chaining.js';
import { resolvePhonotactics, medialRunOk } from '../phonology/words.js';

// Grammatical gender of a noun: given to the entries of a generated lexicon by gender.js, never stored in the dictionary.
// An entry that did not go through it (a bare dictionary entry) gets an arbitrary but fixed gender.
export function genderOf(entry, spec) {
    if (!spec.genders.length) return null;
    if (spec.genders.includes(entry.gender)) return entry.gender;
    return spec.genders[hashIndex(`${spec.seed}|gender|${entry.id}`, spec.genders.length)];
}

// Gender of a pronoun: the natural one of he, she, it and their reflexives; null for the others (I, you, they, who...), which take the first
// gender wherever a form has to be chosen.
const REFLEXIVE_GENDER = { himself: 'masculine', herself: 'feminine', itself: 'neuter' };
export function pronounGender(entry, spec) {
    const has = tag => entry.tags?.includes(tag);
    const g = has('female') ? 'feminine' : has('male') ? 'masculine' : has('neutral') ? 'neuter' : REFLEXIVE_GENDER[entry.lemma];
    return spec.genders.includes(g) ? g : null;
}

const INFLECTS = new Set(['noun', 'adjective', 'pronoun', 'verb']);

const phonCache = new WeakMap();
// A copy of the options whose words obey other phonotactics: the daughter language (observePhonotactics) next to its mother.
export function withPhonotactics(spec, ph) { const copy = Object.freeze({ ...spec }); phonCache.set(copy, ph); return copy; }
const phonFor = spec => { if (!phonCache.has(spec)) phonCache.set(spec, resolvePhonotactics(spec)); return phonCache.get(spec); };
export const vowelsOf = spec => phonFor(spec).vowels;

const isVowel = (ch, vowels) => vowels.includes(ch);
const trailingConsonants = (w, vowels) => { let i = w.length; while (i > 0 && !isVowel(w[i - 1], vowels)) i--; return w.slice(i); };
const leadingConsonants = (w, vowels) => { let i = 0; while (i < w.length && !isVowel(w[i], vowels)) i++; return w.slice(0, i); };
const lastVowel = (w, vowels) => { for (let i = w.length - 1; i >= 0; i--) if (isVowel(w[i], vowels)) return w[i]; return ''; };

// Attaches an affix to what has been built so far. If the junction would create a consonant run the
// phonotactics do not allow, the last vowel of the stem is inserted as a linking vowel (it becomes part of the affix).
export function attach(built, affix, spec) {
    if (!affix) return affix;
    const ph = phonFor(spec);
    const tail = trailingConsonants(built, ph.vowels), head = leadingConsonants(affix, ph.vowels);
    if (tail && head && !medialRunOk(tail + head, ph)) {
        const v = lastVowel(built, ph.vowels);
        if (v) return v + affix;
    }
    return affix;
}

// ---- inflection classes ---------------------------------------------------------------------------------------------
const merge = (base, over) => {
    if (over === undefined) return base;
    if (typeof over !== 'object' || over === null || Array.isArray(over)) return over;
    const out = { ...base };
    for (const [k, v] of Object.entries(over)) out[k] = merge(base?.[k], v);
    return out;
};
const classCache = new WeakMap();
// The paradigm of a word: the base tables with the overrides of its class.
export function classOf(entry, affixes, spec) {
    const group = entry.pos === 'verb' ? 'verb' : (entry.pos === 'noun' || entry.pos === 'adjective') ? 'noun' : null;
    const count = group ? affixes.classOverlays?.[group]?.length ?? 1 : 1;
    if (count < 2) return 0;
    const map = affixes.classMap?.[group];
    const exceptions = affixes.classMap?.exceptions ?? 0;
    const any = () => hashIndex(`${spec.seed}|class|${entry.id}`, count);
    if (!map || hashIndex(`${spec.seed}|class exception|${entry.id}`, 100) < exceptions * 100) return any();
    const last = (entry.protoForm ?? entry.form).slice(-1);
    return map[last] ?? any();
}
function paradigm(affixes, k, group) {
    const ov = affixes.classOverlays?.[group]?.[k];
    if (!ov) return affixes;
    if (!classCache.has(affixes)) classCache.set(affixes, new Map());
    const c = classCache.get(affixes);
    const key = `${group}${k}`;
    if (!c.has(key)) c.set(key, { ...affixes, ...(group === 'verb' ? { verb: merge(affixes.verb, ov) } : merge(affixes, ov)) });
    return c.get(key);
}

// Whether the ending of this verb is also that of another person: features: { tense, person, number }
export function sharesEnding(entry, f, morph) {
    const v = paradigm(morph.affixes, classOf(entry, morph.affixes, morph.spec), 'verb').verb;
    return !!v && sameEnding(v, f.tense ?? 'present', cellIn(v.agreement ?? v.fused?.present, cellOf(f.person, f.number))).length > 0;
}

// Full inflection: the regular form (daughter stem + daughter endings) unless the history of the language says otherwise.
// The mother's stem and mother's endings were joined first and the whole word went through the sound changes, so a change can
// reach across the boundary (umlaut, lenition, palatalisation…): that is where irregular and alternating forms come from.
export function inflect(entry, features = {}, morph) {
    const D = morph.affixes.determiners, h = morph.affixes.harmony;
    const r = features.definite && D?.article === 'suffix' && D.entry && !features.possessor ? withArticle(entry, features, morph, D) : historical(entry, features, morph);
    const whole = h && r.parts.length > 1 ? harmonized(r, h) : r;
    return features.redup ? repeated(whole, entry, features.redup, morph.spec) : whole;
}

// The stem as it is in this form of the word, irregular or not, is repeated before itself; a linking vowel belongs to the copy.
const STEMS = new Set(['stem', 'stem-alt', 'suppletive']);
function repeated(r, entry, { kind, meaning }, spec) {
    const at = r.parts.findIndex(p => STEMS.has(p.kind));
    if (at < 0) return r;
    const copy = stem => { const text = copyOf(stem, kind, phonFor(spec).vowels), joined = attach(text, stem, spec); return text + joined.slice(0, joined.length - stem.length); };
    const parts = [...r.parts];
    parts.splice(at, 0, { text: copy(r.parts[at].text), kind: 'reduplicant', meaning });
    return { ...r, parts, form: parts.map(p => p.text).join(''), ...(r.irregular ? { irregular: { ...r.irregular, regular: copy(entry.form) + r.irregular.regular } } : {}) };
}

// The article joined the noun late: the noun keeps the form it has without it, and the article, with its own endings, follows.
function withArticle(entry, features, morph, D) {
    const { spec, affixes } = morph, { definite, additive, ...own } = features;
    const r = historical(entry, own, morph), parts = [...r.parts];
    const gender = entry.pos === 'noun' ? features.gender ?? genderOf(entry, spec) : features.gender ?? null;
    // a number prefix cannot stand inside the word
    const number = affixes.numberMarkers.mode === 'prefix' && !affixes.fused ? 'singular' : features.number ?? 'singular';
    const article = historical(D.entry, agreementOf('definite', D, { gender, number, case: features.case }), morph);
    const add = (text, kind, meaning) => {
        const part = { text: attach(parts.map(p => p.text).join(''), text, spec), kind, meaning };
        Object.defineProperty(part, 'raw', { value: text });
        parts.push(part);
    };
    const before = parts.length;
    add(article.parts[0].text, 'article', 'definite');
    parts.push(...article.parts.slice(1));
    if (additive) add(affixes.additive, 'additive', 'also');
    const tail = parts.slice(before).map(p => p.text).join('');
    return { ...r, parts, form: r.form + tail, ...(r.irregular ? { irregular: { ...r.irregular, regular: r.irregular.regular + tail } } : {}) };
}

const PERSON = new Set(['agreement', 'object']);
// Vowel harmony comes last: every suffix takes the form that suits the vowel before it. A linking vowel copies the stem and stays.
function harmonized(r, h) {
    // a person prefix stands outside: the suffixes look at the stem
    const at = Math.max(0, r.parts.findIndex(p => !PERSON.has(p.kind))), lead = r.parts.slice(0, at).map(p => p.text).join('');
    let form = '', regular = r.irregular ? r.parts[at].regular ?? '' : null;
    const parts = r.parts.map((p, i) => {
        if (i < at) return p;
        let q = p;
        if (p.raw && i) {
            const link = p.text.slice(0, p.text.length - p.raw.length), text = link + harmonize(form + link, p.raw, h);
            if (regular !== null) regular += link + harmonize(regular + link, p.raw, h);
            if (text !== p.text) q = { ...p, text };
        }
        form += q.text;
        return q;
    });
    return { ...r, parts, form: lead + form, ...(r.irregular ? { irregular: { ...r.irregular, regular: lead + regular } } : {}) };
}

function historical(entry, features, morph) {
    const r = inflectCore(entry, features, morph);
    const H = morph.affixes.history;
    if (!H || entry.loan || entry.protoForm === undefined || r.parts.length < 2) return r;
    // the persons before the stem of a verb (verb-person.js)
    const at = entry.pos === 'verb' ? r.parts.findIndex(x => !PERSON.has(x.kind)) : 0;
    if (r.parts[at]?.kind !== 'stem') return r;
    if (H.convert(entry.protoForm) !== entry.form) return r;                       // a word made again by analogy, or a numeral: keep the regular form
    const p = inflectCore({ ...entry, form: entry.protoForm }, features, { spec: H.spec ?? morph.spec, model: morph.model, affixes: H.proto });
    if (p.parts.length < 2) return r;
    const form = H.convert(p.form);
    if (form === r.form || !form) return r;
    // Only a changed stem counts (the endings of a class stay what the table says), and only for words the language has not
    // levelled by analogy (a fixed share of the words, decided by the word and the cell, so a paradigm keeps its irregularities).
    const text = list => list.map(x => x.text).join(''), lead = text(r.parts.slice(0, at)), ending = text(r.parts.slice(at + 1));
    if (!(form.startsWith(lead) && form.endsWith(ending) && form.length > lead.length + ending.length)) return r;
    const altStem = form.slice(lead.length, form.length - ending.length);
    if (altStem === entry.form) return r;
    if (hash(`${morph.spec.seed}|level|${entry.id}`) % 100 >= H.survive) return r;
    const parts = [...r.parts.slice(0, at), { text: altStem, kind: 'stem-alt', regular: entry.form }, ...r.parts.slice(at + 1)];
    return { stem: entry.form, parts, form, irregular: { regular: r.form, proto: p.form, rules: boundaryRules(H, entry.protoForm, p.form, at > 0) } };
}

// Rules that acted on the joined word but not on the bare stem: the ones the ending set off.
function boundaryRules(H, stem, word, prefixed) {
    const own = [...H.trace(stem)];
    const onWord = H.trace(word);
    const set = onWord.filter(id => { const i = own.indexOf(id); if (i >= 0) { own.splice(i, 1); return false; } return true; });
    if (set.length) return set;
    // nothing new acted: a change that hit the stem at the end of the word did not, now that an ending follows
    const rest = H.trace(stem).filter(id => !onWord.includes(id));
    return rest.map(id => `${id} (not applied: no longer ${prefixed ? 'at the edge of the word' : 'word-final'})`);
}

function inflectCore(entry, features = {}, morph) {
    const stem = entry.form;
    const { spec, model } = morph;
    const group = entry.pos === 'verb' ? 'verb' : (entry.pos === 'noun' || entry.pos === 'adjective') ? 'noun' : null;
    const affixes = group ? paradigm(morph.affixes, classOf(entry, morph.affixes, spec), group) : morph.affixes;
    const supp = morph.affixes.suppletion?.[entry.id];
    if (entry.pos === 'adjective' && features.degree === 'comparative' && supp?.comparative) return { stem, parts: [{ text: supp.comparative, kind: 'suppletive', meaning: 'more' }], form: supp.comparative };
    const parts = [{ text: stem, kind: 'stem' }];
    const built = () => parts.map(p => p.text).join('');
    // broken plural: another pattern of the same root; it replaces the plural marker, in fusional languages the endings are added to it
    const broken = entry.pos === 'noun' && features.number === 'plural' && spec.morphology !== 'isolating' ? entry.plural : null;
    if (broken) parts[0] = { text: broken.form, kind: 'broken', meaning: 'plural' };
    const add = (text, kind, meaning, at = parts.length) => {
        if (!text) return;
        if (at === 0) parts.unshift({ text, kind, meaning });
        else {
            const part = { text: attach(parts.slice(0, at).map(p => p.text).join(''), text, spec), kind, meaning };
            Object.defineProperty(part, 'raw', { value: text });          // the ending itself, without the linking vowel
            parts.splice(at, 0, part);
        }
    };
    const finish = () => ({ stem, parts, form: built() });
    const determiner = !!features.agree && ['determiner', 'numeral'].includes(entry.pos);
    const alone = !!features.alone && entry.pos === 'determiner';
    if (!(INFLECTS.has(entry.pos) || determiner || alone) || spec.morphology === 'isolating') return finish();       // (the isolating particle is a separate word, see the grammar guide)

    if (entry.pos === 'verb') return inflectVerb(entry, features, { ...morph, affixes, supp }, { parts, add, finish });

    const number = entry.pos === 'pronoun' ? 'singular' : (features.number ?? 'singular');
    // Object-form pronouns (me, you) already encode the case.
    const caseless = entry.pos === 'pronoun' && entry.features.role === 'object';
    const grammaticalCase = caseless ? null : (model.cases.includes(features.case) ? features.case : model.baseCase);
    let gender = null;
    if (spec.genders.length) {
        if (entry.pos === 'adjective' || determiner) gender = features.gender ?? spec.genders[0];
        else if (entry.pos === 'noun') gender = features.gender ?? genderOf(entry, spec);
        else gender = pronounGender(entry, spec);
    }

    if (affixes.fused) {
        const own = determiner ? affixes.determiners?.endings?.[gender] : '';
        const ending = affixes.fused[gender ?? spec.genders[0] ?? FUSED_NO_GENDER]?.[number]?.[grammaticalCase ?? '-'] || own || '';
        add(ending, 'fused', [gender, number, grammaticalCase].filter(Boolean).join('.'));
        if (features.additive) add(affixes.additive, 'additive', 'also');
        return finish();
    }

    const markers = affixes.numberMarkers;
    const marker = number === 'plural' ? markers.plural : number === 'dual' ? markers.dual : '';
    // Gender agreement is shown on adjectives; nouns carry it only as a class.
    if (entry.pos === 'adjective' && features.degree === 'comparative' && affixes.comparative) add(affixes.comparative, 'degree', 'more');
    if ((entry.pos === 'adjective' || determiner) && gender) add(affixes.genderEndings[gender], 'gender', gender);
    if (marker && entry.pos !== 'pronoun' && !broken) {
        if (markers.mode === 'prefix') add(marker, 'number', number, 0);
        else add(marker, 'number', number);
    }
    const possessor = entry.pos === 'noun' && features.possessor ? cellIn(affixes.possessive, features.possessor) : null;
    if (possessor && affixes.possessive?.[possessor]) add(affixes.possessive[possessor], 'possessor', `poss.${possessor}`);
    if (grammaticalCase) add(affixes.caseEndings[grammaticalCase], 'case', grammaticalCase);
    if (features.additive) add(affixes.additive, 'additive', 'also');
    return finish();
}

// nonfinite: a bare stem for a verb that depends on another one ("want to eat", or after an auxiliary): no tense, no person of the subject.
// features: { tense: present|past|future (or a further past: pasts.js), nonfinite, person: 1|2|3, number, negative, potential, imperative, optative, aspect: progressive|perfect, voice: passive|antipassive|causative|applicative, converb: true | DIFFERENT (../syntax/chaining.js), subordinator: reason|condition|time|concession|simultaneous,
//   object: a person cell ('2.singular'), reflexive: reflexive|reciprocal }
function inflectVerb(entry, f, morph, { parts, add, finish }) {
    const v = morph.affixes.verb;
    if (!v) return finish();
    const cell = cellIn(v.agreement ?? v.fused?.present, cellOf(f.person, f.number));
    // the persons of subject and object, on one side of the verb or on both
    const { person, object: objects } = morph.affixes, object = f.object ? cellIn(objects, f.object) : null;
    const affixOf = { subject: () => add(v.agreement?.[cell], 'agreement', cell), object: () => object && add(objects?.[object], 'object', object) };
    const persons = (side, subject = true) => personsAt(person, side).filter(k => subject || k === 'object');
    const suffixes = subject => persons('suffix', subject).forEach(k => affixOf[k]());
    const prefixed = (subject = true) => {
        for (const k of persons('prefix', subject).reverse()) {
            const text = k === 'subject' ? v.agreement[cell] : object && objects?.[object], next = parts.map(p => p.text).join('');
            if (!text) continue;
            const joined = attach(text, next, morph.spec);                       // a linking vowel belongs to the prefix
            parts.unshift({ text: text + joined.slice(0, joined.length - next.length), kind: k === 'subject' ? 'agreement' : 'object', meaning: k === 'subject' ? cell : object });
        }
        return finish();
    };
    const reflexive = () => f.reflexive && add(morph.affixes[f.reflexive], 'voice', f.reflexive);
    const tense = f.tense ?? 'present';
    // suppletion: another stem for a tense (went, was…)
    const stemOf = isPast(tense) ? 'past' : tense, stemFor = morph.supp?.[stemOf];
    if (stemFor && !f.imperative && !f.nonfinite && !f.converb) parts[0] = { text: stemFor, kind: 'suppletive', meaning: stemOf };
    if (v.mode === 'fusional') {
        if (!f.imperative && !f.nonfinite) add(v.fused[tense]?.[cell] ?? '', 'fused', `${tense}.${cell}`);
        affixOf.object();
        reflexive();
        return finish();
    }
    if (f.voice) add(morph.affixes.voice?.[f.voice], 'voice', f.voice);
    reflexive();
    if (f.potential) add(v.potential, 'potential', 'can');
    if (f.negative && f.imperative && f.prohibitive && morph.affixes.local?.prohibitive) add(morph.affixes.local.prohibitive, 'prohibitive', 'do not');
    else if (f.negative) add(v.negation, 'negation', 'not');
    if (f.imperative) { add(v.imperative, 'mood', 'imperative'); suffixes(false); return prefixed(false); }
    if (f.optative) { add(v.optative, 'mood', 'optative'); suffixes(); return prefixed(); }
    if (f.aspect) add(v.aspect?.[f.aspect], 'aspect', f.aspect);
    if (f.nonfinite) { suffixes(false); return prefixed(false); }
    // the converb is non-finite: no tense, no agreement; the form for "the next clause has another subject" has no tense but shows its own subject
    if (f.converb === DIFFERENT) { suffixes(); add(morph.affixes.subordinators?.[DIFFERENT], 'converb', DIFFERENT); return prefixed(); }
    if (f.converb) { add(morph.affixes.subordinators?.converb, 'converb', 'converb'); suffixes(false); return prefixed(false); }
    add(v.tense[tense], 'tense', tense);
    suffixes();
    if (f.evidential) add(morph.affixes.local?.evidential?.[f.evidential], 'evidential', f.evidential);
    if (f.subordinator) add(morph.affixes.subordinators?.[f.subordinator], 'subordinator', f.subordinator);
    if (f.question) add(morph.affixes.question, 'question', 'question');
    return prefixed();
}
