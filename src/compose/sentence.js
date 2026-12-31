// A composed sentence: plain data that says what is meant, with the ids of the words, never how a language says it. The realiser (../syntax/realize.js)
// says it in the language, english.js in English, so a sentence can be saved and read again in another language. Pure, no DOM.
//
//   sentence  { v: 1, type, ...clause, sub }     type: statement yesno who-subject what-subject who-object what-object where when why how command wish
//   clause    { S, verb, O, P, A: { adp, np }, adv, tense, neg, must, can, aspect, again, pred }
//               S, O subject and object; P the phrase the verb asks for (government.js); A place, means and the like; adv an adverb
//               pred what "be" says of the subject: { kind: quality (ref, degree very|more, than) | noun (np) | place (adp, np) | adverb (ref) }
//   phrase    { ref } a pronoun, a demonstrative, "self" (object only), or a noun with { number, det, gen, adj, very, quant, num }
//               det: definite, indefinite, dem:<id>, poss:<id>, or gen: the possessor is the phrase in `gen`
//   sub       one subordinate clause: { kind: that want rel adv same, clause, ... }
//               that: same = its subject is the subject of the main clause; adv: conj; rel: on S|O the noun it is about, role S|O what the noun is in it
import { BE, HAVE, SELF, THIS, THAT, EACH_OTHER, BEFORE_VERB, wordsOf, findWord, plainName } from './words.js';
import { governmentOf, isSpeech, caseOfPreposition } from '../syntax/government.js';
import { ALL, QUANTIFIERS, EVERY, quantifiedNumber } from '../syntax/quantifiers.js';
import { realize, realizerParts, tokenText } from '../syntax/realize.js';
import { PRONOUN_IDS } from '../morphology/pronouns.js';
import { sexOf, isPerson } from '../morphology/gender.js';
import { isDefined } from '../numerals/system.js';
import { glossSentence } from '../grammar/guide.js';
import { verbGroup, pluralNoun, isPluralNoun, comparative, numberWord, withArticle, sentenceCase } from './english.js';

export const TYPES = Object.freeze({
    statement: 'Statement', yesno: 'Yes/no question', 'who-subject': 'Question: who does it?', 'what-subject': 'Question: what does it?', 'who-object': 'Question: whom?', 'what-object': 'Question: what?',
    where: 'Question: where?', when: 'Question: when?', why: 'Question: why?', how: 'Question: how?', command: 'Command', wish: 'Wish'
});
export const TENSES = Object.freeze(['present', 'past', 'remote', 'future']);
export const SUB_KINDS = Object.freeze({ that: 'What is said, known, thought (“that …”)', want: 'A verb with the same subject (“to …”)', rel: 'Relative clause (“who …”, “that …”)', adv: 'Because, if, when, while, although', same: 'Something the subject does meanwhile (“singing, …”)' });
const NUMBERS = ['singular', 'plural', 'dual'], ASPECTS = ['progressive', 'perfect'], PRED_KINDS = ['quality', 'noun', 'place', 'adverb'];
const P = 'pronoun.', I = `${P}first_person_singular`, WE = `${P}first_person_plural`, YOU = `${P}second_person_singular`, YOU_ALL = `${P}second_person_plural`, THEY = `${P}third_person_plural`;
const HE = `${P}third_person_singular_male`, SHE = `${P}third_person_singular_female`, IT = `${P}third_person_singular_neutral`;
const NO_SUBJECT = new Set(['verb.rain', 'verb.snow']);                       // "it rains"
const WITH_LISTENER = new Set(['action.warn', 'society.inform']);             // "warn the man that …": the object is not what is said
const WH = { where: 'interrogative.where', why: 'interrogative.why', how: 'interrogative.how', when: 'function.when' };

const isPronoun = id => id === SELF || id === EACH_OTHER || /^(pronoun|demonstrative)\./.test(id);
const isObject = x => !!x && typeof x === 'object' && !Array.isArray(x), text = x => typeof x === 'string' ? x : '';
const compact = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== false && v !== ''));

// ---- a valid structure from anything: choices that exclude each other are settled here, so the form and the saved sentences need not care ----
function cleanPhrase(np, { object = false, owner = false } = {}) {
    if (!isObject(np)) return null;
    const ref = text(np.ref);
    if (isPronoun(ref)) return (ref === SELF || ref === EACH_OTHER) && !object ? null : { ref };
    const quant = QUANTIFIERS.includes(np.quant) && !owner ? np.quant : null, num = !quant && !owner && Number.isInteger(np.num) && np.num > 0 ? np.num : null;
    const det = quant && quant !== ALL ? '' : /^(definite|indefinite|gen|dem:demonstrative\.\w+|poss:function\.\w+)$/.test(text(np.det)) ? np.det : '';
    const kept = (det === 'indefinite' && (quant || num)) || (det === 'gen' && owner) ? '' : det;
    return { ref, ...compact({ number: !quant && !num && NUMBERS.includes(np.number) && np.number !== 'singular' ? np.number : null, det: kept, gen: kept === 'gen' ? cleanPhrase(np.gen, { owner: true }) ?? { ref: '' } : null, adj: owner ? '' : text(np.adj), very: !owner && !!np.adj && np.very === true, quant, num }) };
}
function cleanPredicate(p) {
    const kind = PRED_KINDS.includes(p?.kind) ? p.kind : 'quality', q = isObject(p) ? p : {};
    if (kind === 'noun') return { kind, np: cleanPhrase(q.np) ?? { ref: '' } };
    if (kind === 'place') return { kind, adp: text(q.adp) || 'function.in', np: cleanPhrase(q.np) ?? { ref: '' } };
    if (kind === 'adverb') return { kind, ref: text(q.ref) || 'space.here' };
    return { kind, ref: text(q.ref), ...(q.degree === 'very' ? { degree: 'very' } : q.degree === 'more' ? { degree: 'more', than: cleanPhrase(q.than) ?? { ref: '' } } : {}) };
}
// bare: a clause without tense, aspect, "must" and "can" of its own ("to eat", "singing")
function cleanClause(c, { type = 'statement', bare = false, without = [], sub = null } = {}) {
    const verb = text(c.verb), frame = governmentOf(verb), asksO = type.endsWith('-object'), ordered = type === 'command' || type === 'wish', out = { verb };
    const S = without.includes('S') || type === 'command' || type.endsWith('-subject') ? null : cleanPhrase(c.S), saysO = ['that', 'want'].includes(sub?.kind) && !(sub.kind === 'that' && WITH_LISTENER.has(verb));
    if (S) out.S = S;
    if (frame.predicate) { if (!asksO && type !== 'where') out.pred = cleanPredicate(c.pred); }
    else {
        const O = frame.object === 'none' || without.includes('O') || asksO || saysO ? null : cleanPhrase(c.O, { object: true });
        if (O) out.O = O;
        const about = frame.preposition && isObject(c.P) ? cleanPhrase(c.P) : null;
        if (about) out.P = about;
    }
    if (isObject(c.A) && text(c.A.adp)) out.A = { adp: c.A.adp, np: cleanPhrase(c.A.np) ?? { ref: '' } };
    const free = !bare && !ordered, aspect = free && ASPECTS.includes(c.aspect) && !(frame.predicate && c.aspect === 'progressive') ? c.aspect : null;
    return { ...out, ...compact({ adv: text(c.adv), tense: free && TENSES.includes(c.tense) && c.tense !== 'present' ? c.tense : null, neg: c.neg === true, must: free && c.must === true, can: free && c.can === true, aspect, again: c.again === true && !aspect && !frame.predicate }) };
}
// The subordinate clauses this main clause can have.
export function possibleSubs(s) {
    const frame = governmentOf(s.verb), noun = np => !!np && !isPronoun(np.ref), asksO = s.type.endsWith('-object');
    return Object.keys(SUB_KINDS).filter(k => ({ that: frame.that && !asksO, want: frame.want && !asksO, rel: noun(s.S) || noun(s.O), adv: true, same: !!s.S && s.type !== 'wish' })[k]);
}
export function cleanSentence(raw) {
    const s = isObject(raw) ? raw : {}, type = Object.hasOwn(TYPES, s.type) ? s.type : 'statement', sub = isObject(s.sub) && Object.hasOwn(SUB_KINDS, s.sub.kind) ? s.sub : null;
    const main = { v: 1, type, ...cleanClause(s, { type, sub }) };
    if (!sub || !possibleSubs(main).includes(sub.kind)) return { v: 1, type, ...cleanClause(s, { type }) };
    const c = isObject(sub.clause) ? sub.clause : {}, kind = sub.kind;
    if (kind === 'that') { const same = sub.same === true && !!main.S; return { ...main, sub: { kind, ...(same ? { same } : {}), clause: cleanClause(c, { without: same ? ['S'] : [] }) } }; }
    if (kind === 'want' || kind === 'same') return { ...main, sub: { kind, clause: cleanClause(c, { bare: true, without: ['S'] }) } };
    if (kind === 'adv') return { ...main, sub: { kind, conj: text(sub.conj) || 'logic.because', clause: cleanClause(c) } };
    const has = k => !!main[k] && !isPronoun(main[k].ref), on = has(sub.on) ? sub.on : has('S') ? 'S' : 'O', role = sub.role === 'O' ? 'O' : 'S';
    return { ...main, sub: { kind, on, role, clause: cleanClause(c, { without: [role] }) } };
}

// ---- what is still missing ----
const need = (np, what, out) => { if (np && !np.ref) out.push(`Choose a noun for ${what}.`); if (np?.gen && !np.gen.ref) out.push(`Choose the possessor in ${what}.`); };
function checkClause(c, { type = 'statement', without = [], sub = null } = {}, name, out) {
    const frame = governmentOf(c.verb), own = `the ${name}`;
    if (!c.verb) { out.push(`Choose a verb for ${own}.`); return; }
    const verb = `“${plainName(c.verb)}”`, silent = without.includes('S') || type === 'command' || type.endsWith('-subject') || (NO_SUBJECT.has(c.verb) && !c.S);
    if (!silent && !c.S) out.push(`Choose a subject for ${own}.`);
    need(c.S, `the subject of ${own}`, out); need(c.O, `the object of ${own}`, out); need(c.P, `the phrase with “${frame.preposition}”`, out); need(c.A?.np, 'the phrase of place or means', out);
    if (frame.predicate) {
        if (c.pred?.kind === 'quality' && !c.pred.ref) out.push('Choose an adjective.');
        need(c.pred?.np, `what the subject of ${own} is`, out); need(c.pred?.than, 'the comparison', out);
        if (without.includes('O')) out.push('“Be” has no object: in the relative clause the noun must be the subject.');
    } else if (frame.object === 'needed' && !c.O && !without.includes('O') && !type.endsWith('-object') && !['that', 'want'].includes(sub?.kind)) out.push(`${verb} needs an object.`);
    else if (frame.object === 'none' && (without.includes('O') || type.endsWith('-object'))) out.push(`${verb} takes no object.`);
}
// What the language lacks for a sentence: the ids of the words and the numbers it cannot count to.
function lacksOf(s, lang) {
    const w = wordsOf(lang), absent = new Set(), numbers = new Set();
    const look = x => { if (!isObject(x)) return; for (const [k, v] of Object.entries(x)) if (isObject(v)) look(v); else if (k === 'num') { if (!isDefined(lang.numerals, v)) numbers.add(v); } else if (['ref', 'verb', 'adj', 'adv', 'adp', 'conj', 'quant'].includes(k) && v && v !== SELF && !w.byId.has(inLanguage(v, w))) absent.add(v); };
    look(s);
    return { absent: [...absent], numbers: [...numbers] };
}
export function problemsOf(s, lang, { absent, numbers } = lacksOf(s, lang)) {
    const out = [], sub = s.sub;
    checkClause(s, { type: s.type, sub }, sub ? 'main clause' : 'sentence', out);
    if (sub) checkClause(sub.clause, { without: sub.kind === 'rel' ? [sub.role] : ['want', 'same'].includes(sub.kind) || sub.same ? ['S'] : [] }, 'subordinate clause', out);
    for (const id of absent) out.push(`This language has no word for “${plainName(id)}”.`);
    for (const n of numbers) out.push(`This language cannot count to ${n}.`);
    return out;
}
// Words only some languages have, in a sentence made with another one: the nearest every language has.
const NEAREST = { [PRONOUN_IDS.inclusive]: WE, [PRONOUN_IDS.dual]: WE, [PRONOUN_IDS['inclusive-dual']]: WE, [`${P}second_person_dual`]: YOU_ALL, [`${P}third_person_dual`]: THEY, [`${YOU}_female`]: YOU, [PRONOUN_IDS.ourInclusive]: 'function.our' };
function inLanguage(id, w) {
    if (id === SELF || w.byId.has(id)) return id;
    if (id === THAT) return THIS;                        // one demonstrative: the realiser says "this there"
    return NEAREST[id] ?? (id.startsWith('demonstrative.') ? inLanguage(THAT, w) : id);
}

// ---- the template of the realiser ----
const OBJECT_FORM = { [I]: `${I}_object`, [YOU]: `${YOU}_object`, [`${YOU}_female`]: `${YOU}_object_female` };
const WE_FORMS = { [PRONOUN_IDS.inclusive]: { we: 'inclusive' }, [PRONOUN_IDS.dual]: { pair: true }, [PRONOUN_IDS['inclusive-dual']]: { we: 'inclusive', pair: true } };
function phraseTemplate(np, w, { object = false, subject = null } = {}) {
    if (np.ref === SELF) return { refl: genderWord(subject, w) ?? true };
    if (WE_FORMS[np.ref]) return { head: WE, ...WE_FORMS[np.ref] };
    if (np.ref === THAT) return { head: THAT };
    const head = inLanguage(np.ref, w);
    if (isPronoun(np.ref)) return { head: object && w.byId.has(OBJECT_FORM[head]) ? OBJECT_FORM[head] : head };
    const [kind, id] = (np.det ?? '').split(':'), number = np.quant ? quantifiedNumber(np.quant) : np.number;
    return { head, ...compact({
        number: number === 'singular' ? null : number, det: kind === 'gen' ? 'definite' : ['definite', 'indefinite'].includes(kind) ? kind : null, dem: kind === 'dem' ? demonstrativeOf(id, w) : null, poss: kind === 'poss' ? inLanguage(id, w) : null,
        gen: kind === 'gen' ? phraseTemplate(np.gen, w, { object: true }) : null, adj: np.adj, very: np.very, num: np.num, quant: np.quant
    }) };
}
const demonstrativeOf = (id, w) => id === THIS ? 'proximal' : id === THAT || !w.byId.has(id) ? 'distal' : id;
const MARKED = new Set(['to', 'with', 'from', 'of']);                          // the realiser knows these by this name: serial verbs, cases
const adpositionPhrase = (adp, np, w) => { const lemma = w.byId.get(adp)?.lemma ?? adp.split(':')[0]; return { adp: MARKED.has(lemma) ? `${lemma}:adposition` : adp, case: caseOfPreposition(lemma), np: phraseTemplate(np, w, { object: true }) }; };
const tenseTemplate = tense => tense === 'remote' ? { tense: 'past', distance: 'remote' } : tense ? { tense } : {};

function clauseTemplate(c, w, { S = c.S } = {}) {
    const frame = governmentOf(c.verb), t = { ...tenseTemplate(c.tense) }, phrases = [];
    if (S) t.S = S.head || S.refl ? S : phraseTemplate(S, w);
    t.V = { head: c.verb, ...compact({ neg: c.neg, must: c.must, aux: c.can ? 'can:particle' : null, aspect: c.aspect, iterative: c.again }) };
    if (c.O) t.O = phraseTemplate(c.O, w, { object: true, subject: c.S });
    const p = c.pred;
    if (p?.kind === 'quality') t.O = { head: p.ref, ...(p.degree === 'very' ? { very: true } : p.degree === 'more' ? { degree: 'comparative' } : {}) };
    else if (p?.kind === 'noun') t.O = phraseTemplate(p.np, w);
    else if (p?.kind === 'place') t.O = adpositionPhrase(p.adp, p.np, w);
    else if (p?.kind === 'adverb') t.O = { head: p.ref };
    if (p?.than) phrases.push({ adp: 'than:conjunction', case: 'ablative', np: phraseTemplate(p.than, w, { object: true }) });
    if (c.P) phrases.push(adpositionPhrase(`${frame.preposition}:adposition`, c.P, w));
    if (c.A) phrases.push(adpositionPhrase(c.A.adp, c.A.np, w));
    phrases.forEach((x, i) => { t['AB'[i]] = x; });
    if (c.adv) t.C = { head: c.adv };
    return t;
}
// The person a clause without a subject of its own refers back to: "he said that HE came".
function samePerson(S, w) {
    if (isPronoun(S.ref) && !S.ref.startsWith('demonstrative.')) return S;
    return { ref: isPlural(S) ? THEY : { male: HE, female: SHE }[genderWord(S, w)] ?? IT };
}
function genderWord(np, w) {
    const e = np && w.byId.get(np.ref);
    if (!e || isPlural(np)) return null;
    if (np.ref === HE) return 'male'; if (np.ref === SHE) return 'female';
    return e.pos === 'noun' ? sexOf(e) ?? (isPerson(e) ? 'male' : null) : null;
}
const isPlural = np => { if (np.quant) return np.quant !== EVERY; if (np.num) return np.num > 1; return ['plural', 'dual'].includes(np.number) || [WE, YOU_ALL, THEY].includes(NEAREST[np.ref] ?? np.ref); };
const inPast = c => c.tense === 'past' || c.tense === 'remote';

function mainTemplate(s, w) {
    const { type, sub } = s, t = clauseTemplate(s, w);
    if (type === 'command' || type === 'wish') t.mood = type === 'wish' ? 'optative' : 'imperative';
    if (type === 'yesno') t.q = 'yesno';
    if (WH[type]) t.initial = [{ head: WH[type] }];
    else if (/^(who|what)-/.test(type)) t.initial = [{ head: `interrogative.${type.split('-')[0]}` }];
    if (!sub) return t;
    const clause = sub.clause;
    if (sub.kind === 'rel') t[sub.on] = { ...t[sub.on], rel: { role: sub.role, clause: clauseTemplate(clause, w) } };
    else if (sub.kind === 'adv') t.adv = { conj: sub.conj, clause: clauseTemplate(clause, w) };
    else if (sub.kind === 'same') t.conv = { clause: clauseTemplate(clause, w) };
    else if (sub.kind === 'want') t.comp = { control: true, clause: clauseTemplate(clause, w) };
    else {
        const back = sub.same ? samePerson(s.S, w) : clause.S, S = back && phraseTemplate(back, w), third = sub.same && [HE, SHE, IT].includes(back.ref);
        // after a past verb the present is shifted back where the language does it, as in English: "he said that he was hungry"
        const indirect = { ...clauseTemplate(clause, w, { S: third ? { ...S, coref: true } : S }), ...(inPast(s) && !clause.tense ? { tense: 'past', shifted: true } : {}) };
        if (isSpeech(s.verb)) t.quote = { prefer: 'indirect', indirect, direct: clauseTemplate(clause, w, { S: sub.same ? speaker(s.S) : S }) };
        else t.comp = { conj: 'that:conjunction', clause: indirect };
    }
    return t;
}
const speaker = S => ({ head: isPlural(S) ? WE : I });

// ---- English ----
const PRONOUNS = { [I]: ['I', 'me'], [WE]: ['we', 'us'], [YOU]: ['you', 'you'], [`${YOU}_female`]: ['you', 'you'], [YOU_ALL]: ['you all', 'you all'], [THEY]: ['they', 'them'], [HE]: ['he', 'him'], [SHE]: ['she', 'her'], [IT]: ['it', 'it'],
    [PRONOUN_IDS.inclusive]: ['we', 'us'], [PRONOUN_IDS.dual]: ['we', 'us'], [PRONOUN_IDS['inclusive-dual']]: ['we', 'us'],       // which "we": the realiser adds it in brackets
    [`${P}second_person_dual`]: ['you two', 'you two'], [`${P}third_person_dual`]: ['they two', 'them two'] };
const FURTHER = { 'demonstrative.near_hearer': 'near you', 'demonstrative.distant': 'over there', 'demonstrative.higher': 'up there', 'demonstrative.lower': 'down there', 'demonstrative.unseen': 'out of sight' };
const PERSON = np => !np ? 3 : [I, WE].includes(NEAREST[np.ref] ?? np.ref) ? 1 : [YOU, YOU_ALL].includes(NEAREST[np.ref] ?? np.ref) ? 2 : 3;
const lemma = (id, w) => w.byId.get(inLanguage(id, w))?.lemma ?? plainName(id);
function reflexive(S) {
    const person = PERSON(S), many = S && isPlural(S);
    return person === 1 ? (many ? 'ourselves' : 'myself') : person === 2 ? (many ? 'yourselves' : 'yourself') : null;
}
function phraseEnglish(np, w, { object = false, subject = null, rel = '' } = {}) {
    if (np.ref === SELF) return reflexive(subject) ?? (subject && isPlural(subject) ? 'themselves' : { male: 'himself', female: 'herself' }[genderWord(subject, w)] ?? 'itself');
    if (np.ref === EACH_OTHER) return 'each other';
    if (PRONOUNS[np.ref]) return PRONOUNS[np.ref][object ? 1 : 0];
    if (np.ref.startsWith('demonstrative.')) return np.ref === THIS ? 'this' : ['that', FURTHER[np.ref]].filter(Boolean).join(' ');
    const noun = lemma(np.ref, w), many = isPlural(np) || (isPluralNoun(noun) && np.quant !== EVERY), [kind, id] = (np.det ?? '').split(':'), further = kind === 'dem' && FURTHER[id];
    const core = [np.very && 'very', np.adj && lemma(np.adj, w), many ? pluralNoun(noun) : noun].filter(Boolean).join(' ');
    const count = np.num ? numberWord(np.num) : np.number === 'dual' ? 'two' : null, counted = [count, core].filter(Boolean).join(' ');
    const determined = kind === 'indefinite' && !many ? withArticle(counted) : [kind === 'definite' || kind === 'gen' ? 'the' : kind === 'dem' ? (id === THIS ? (many ? 'these' : 'this') : many ? 'those' : 'that') : kind === 'poss' ? lemma(id, w) : null, counted].filter(Boolean).join(' ');
    return [np.quant && lemma(np.quant, w), determined, further, kind === 'gen' && `of ${phraseEnglish(np.gen, w, { object: true })}`, rel].filter(Boolean).join(' ');
}
const OBJECT_WORD = { 'family.wait': 'for', 'verb.wait': 'for' };              // "wait" has a direct object in the languages, not in English
// shift: the tenses of a clause reported under a past verb
const SHIFT = { present: 'past', past: 'pluperfect', remote: 'pluperfect', future: 'would' };
const plainTense = tense => tense === 'remote' ? 'past' : tense ?? 'present';
// form: statement, question, bare ("the king live"), infinitive, gerund. gap: the subject or the object is not said. Returns { subject, finite, rest, tail }.
function clauseParts(c, w, { form = 'statement', shift = false, gap = null, S = c.S, rel = null, host = null } = {}) {
    const adverb = BEFORE_VERB.has(c.adv) ? lemma(c.adv, w) : null, verb = lemma(c.verb, w), who = S ?? (gap === 'S' ? host : null);
    const person = PERSON(who), plural = !!who && (isPlural(who) || (!isPronoun(who.ref) && isPluralNoun(lemma(who.ref, w)) && who.quant !== EVERY)), tense = shift ? SHIFT[c.tense ?? 'present'] : plainTense(c.tense), relOn = k => rel?.on === k ? rel.text : '';
    const v = { verb, tense, person, plural, neg: c.neg, must: c.must, can: c.can, aspect: c.aspect, adverb };
    const group = form === 'gerund' ? verbGroup(v, { participleOf: true }) : form === 'bare' ? { finite: null, rest: [c.neg && 'not', adverb, verb].filter(Boolean).join(' ') } : form === 'infinitive' ? { finite: null, rest: [c.neg && 'not', 'to', adverb, verb].filter(Boolean).join(' ') } : verbGroup(v, { support: form === 'question' });
    const p = c.pred, obj = np => phraseEnglish(np, w, { object: true }), prep = (adp, np) => `${lemma(adp, w)} ${obj(np)}`;
    const predicate = !p ? null : p.kind === 'quality' ? [p.degree === 'very' && 'very', p.degree === 'more' ? comparative(lemma(p.ref, w)) : lemma(p.ref, w), p.than && `than ${obj(p.than)}`].filter(Boolean).join(' ') : p.kind === 'noun' ? phraseEnglish(p.np, w) : p.kind === 'place' ? prep(p.adp, p.np) : lemma(p.ref, w);
    const tail = [predicate, c.O && [OBJECT_WORD[c.verb], phraseEnglish(c.O, w, { object: true, subject: who, rel: relOn('O') })].filter(Boolean).join(' '), !c.O && gap === 'O' && OBJECT_WORD[c.verb], c.P && `${governmentOf(c.verb).preposition} ${obj(c.P)}`, c.A && prep(c.A.adp, c.A.np), c.again && 'again and again', !adverb && c.adv && lemma(c.adv, w)];
    return { subject: S ? phraseEnglish(S, w, { rel: relOn('S') }) : NO_SUBJECT.has(c.verb) && gap !== 'S' ? 'it' : '', ...group, tail: tail.filter(Boolean).join(' ') };
}
const statement = ({ subject, finite, rest, tail }) => [subject, finite, rest, tail].filter(Boolean).join(' ');
const inverted = ({ subject, finite, rest, tail }) => [finite, subject, rest, tail].filter(Boolean).join(' ');

const UNREAL = new Set(['logic.if', 'function.when', 'function.while']);          // English has the present here: "if you come", of the future
// The English of the sentence; direct: what is said is quoted.
export function englishOf(s, w, direct = false) {
    const { type, sub } = s, clause = sub?.clause, asks = !['statement', 'command', 'wish'].includes(type);
    let rel = null, before = '', after = '';
    if (sub?.kind === 'rel') {
        const host = s[sub.on], person = w.byId.get(host.ref) && isPerson(w.byId.get(host.ref));
        rel = { on: sub.on, text: `${person ? (sub.role === 'S' ? 'who' : 'whom') : 'that'} ${statement(clauseParts(clause, w, { gap: sub.role, host }))}` };
    } else if (sub?.kind === 'adv') after = `${lemma(sub.conj, w)} ${statement(clauseParts(UNREAL.has(sub.conj) && clause.tense === 'future' ? { ...clause, tense: 'present' } : clause, w))}`;
    else if (sub?.kind === 'same') { const x = statement(clauseParts(clause, w, { form: 'gerund', gap: 'S', host: s.S })); if (type === 'statement') before = `${x},`; else after = x; }
    else if (sub?.kind === 'want') after = statement(clauseParts(clause, w, { form: 'infinitive', gap: 'S', host: s.S }));
    else if (sub && direct) after = `: “${sentenceCase(statement(clauseParts(clause, w, { S: sub.same ? { ref: isPlural(s.S) ? WE : I } : clause.S })), asks ? '' : '.')}”`;
    else if (sub) after = `that ${statement(clauseParts(clause, w, { shift: inPast(s), S: sub.same ? samePerson(s.S, w) : clause.S }))}`;
    const subjectAsked = type.endsWith('-subject'), form = type === 'command' || type === 'wish' ? 'bare' : type === 'statement' || subjectAsked ? 'statement' : 'question';
    const parts = clauseParts(s, w, { form, rel, gap: type.endsWith('-object') ? 'O' : null }), said = direct && sub?.kind === 'that';
    const word = { 'who-subject': 'who', 'what-subject': 'what', 'who-object': s.verb === BE ? 'who' : 'whom', 'what-object': 'what' }[type] ?? (WH[type] ? type : '');
    const body = type === 'command' ? `${s.neg ? 'do ' : ''}${statement(parts)}` : type === 'wish' ? `may ${statement(parts)}` : form === 'question' ? `${word} ${inverted(parts)}` : `${word} ${statement(parts)}`;
    return sentenceCase([before, body, after].filter(Boolean).join(' ').replace(/\bcan not\b/g, 'cannot'), said && !asks ? '' : type === 'statement' ? '.' : type === 'command' || type === 'wish' ? '!' : '?');
}

// ---- the sentence in the language ----
// -> { sentence (cleaned), problems: [text], absent: [ids of the words the language lacks], english, text, tokens, words: [{ form, seg, gloss }] }; with problems
// the last four are missing, without problems `absent` is
export function compose(raw, lang) {
    const sentence = cleanSentence(raw), lacks = lacksOf(sentence, lang), problems = problemsOf(sentence, lang, lacks);
    if (problems.length) return { sentence, problems, absent: lacks.absent };
    const w = wordsOf(lang), quoted = sentence.sub?.kind === 'that' && isSpeech(sentence.verb);
    const r = realize({ id: 'composed', en: englishOf(sentence, w), ...(quoted ? { enDirect: englishOf(sentence, w, true) } : {}), ...mainTemplate(sentence, w) }, realizerParts(lang));
    if (r.skipped) return { sentence, problems: [r.missing ? `This language has no word for “${plainName(r.missing.split(':')[0])}”.` : 'This language has no such construction.'] };
    return { sentence, problems: [], english: r.english, text: tokenText(r.tokens), tokens: r.tokens, words: glossSentence(lang, r).words };
}

// ---- changing it ----
const KEYS = new Set('type S O P A adp np verb adv tense neg must can aspect again pred kind ref degree than sub clause same conj on role number det gen adj very quant num'.split(' '));
// path: "sub.clause.S.ref"; word: the kind of word that was typed (noun, verb, adjective, adverb). -> { sentence, unknown: the text no word was found for }
export function changeSentence(raw, { path, value, word }, lang) {
    const keys = String(path).split('.'), next = structuredClone(cleanSentence(raw));
    if (!keys.every(k => KEYS.has(k))) return { sentence: next };
    let unknown = null;
    if (word) { const id = findWord(wordsOf(lang), word, value); if (!id && String(value ?? '').trim()) unknown = String(value).trim(); value = id ?? ''; }
    const last = keys.pop();
    let at = next;
    for (const k of keys) at = isObject(at[k]) ? at[k] : (at[k] = {});
    // a phrase is chosen as a whole: nothing, a noun still to be typed, or a pronoun
    if (['S', 'O', 'P', 'than', 'np', 'gen'].includes(last)) at[last] = !value ? null : value === 'noun' ? { ref: '' } : { ref: value };
    else if (last === 'num') at.num = Number(value) || null;
    else if (last === 'quant') { const n = value === 'num'; at.quant = n ? null : value; at.num = n ? at.num || 2 : null; }
    else if (last === 'sub') at.sub = value ? { kind: value, clause: {} } : null;
    else if (last === 'pred') at.pred = { kind: value };
    else if (last === 'A') at.A = value ? { np: { ref: '' }, ...at.A, adp: value } : null;
    else at[last] = value;
    return { sentence: cleanSentence(next), unknown };
}

// The sentence the form starts with: "the man sees the dog", or the first words the language has.
export function firstSentence(lang) {
    const { lists } = wordsOf(lang), find = (kind, lemmas) => (lemmas.map(l => lists[kind].find(e => e.lemma === l && !e.gloss)).find(Boolean) ?? lists[kind][0])?.id ?? '';
    return cleanSentence({ type: 'statement', S: { ref: find('noun', ['man', 'woman', 'child']), det: 'definite' }, verb: find('verb', ['see', 'hear']), O: { ref: find('noun', ['dog', 'bird', 'water']), det: 'definite' } });
}
export { BE, HAVE, SELF, EACH_OTHER, isPronoun };
