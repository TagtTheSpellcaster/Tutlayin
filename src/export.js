import { encodeLanguageCode } from './code.js';
// Exports of a generated language. Pure: language -> text or data. languageDocument() is the whole language as a book to study: the grammar with its explanations and
// every example, the sentences and texts, the glossary by topic and the dictionary both ways. It is built once, as sections of blocks (export/blocks.js), and
// export/render.js writes it as HTML (printed: PDF), EPUB and Markdown. languageJson() is the file a language is opened from again (save.js).
import { ipaWord, ipaOfLetter, stressOf, STRESS_SYSTEMS } from './ipa.js';
import { buildWriting } from './writing/system.js';
import { writingHtml, historyHtml, semanticsHtml, derivationHtml, classesHtml, calendarHtml, numeralsHtml, genderHtml, structureOf, withIpa, setStress, LEXICON_TOPICS, POS_ORDER, TABOO_KINDS } from './ui/render.js';
import { blocksOf, withoutPage } from './export/blocks.js';
import { toMarkdown, toHtml } from './export/render.js';
import { buildGuide, glossSentence } from './grammar/guide.js';
import { ABBREVIATIONS, codesIn } from './grammar/gloss.js';
import { EXAMPLES, examplesOf } from './compose/examples.js';
import { TYPES } from './compose/sentence.js';
import { saveBlock, SAVE_FORMAT } from './save.js';
import { buildNumberSigns } from './writing/numerals.js';
import { label } from './lexicon/schema.js';
import { inflect, genderOf } from './morphology/inflect.js';
import { posText } from './morphology/gender.js';
import { harmonyJson } from './morphology/harmony.js';
import { patternText, rootText } from './morphology/rootpattern.js';
import { pronounTable } from './morphology/pronouns.js';
import { demonstrativeTable } from './morphology/demonstratives.js';
import { personCells } from './morphology/affixes.js';
import { homonymNotes, homonymsOf } from './history/homonyms.js';
import { determinerTables, exampleNoun, exampleVerb, exampleAdjective } from './morphology/examples.js';
import { inalienableNouns } from './syntax/alienability.js';
import { verbSlots, verbSuffixes, written } from './morphology/verb-person.js';
import { tensesOf, tenseLabel } from './morphology/pasts.js';
import { describeFusionalVerb } from './syntax/auxiliaries.js';
import { punctuated } from './speech/pauses.js';
import { tokenText, possessionExamples, copulaExamples, possessorExamples, pluralExamples, reduplicationExamples, questionExamples, comparisonExamples, verbPersonExamples, auxiliaryExamples, syncretismExamples, necessityExamples, adjunctExamples, quantifierExamples, serialExamples, relativeExamples, chainExamples, logophorExamples } from './syntax/realize.js';
import { generateNames, NAME_KINDS } from './names.js';
import { DERIVATION_TYPES } from './derivation/derive.js';
import { numeralForm, ordinalForm, numeralMeaning, sampleNumbers } from './numerals/system.js';
import { NUMERAL_LABELS } from './numerals/choose.js';
import { compose } from './compose/sentence.js';
import { describeLanguage, plainText } from './description/describe.js';

const plain = parts => parts.map(p => p.text).join('-') || '∅';
const list = a => a.length ? a.join(' ') : 'none';
const CELL = { singular: 'sg', plural: 'pl', dual: 'du', inclusive: 'pl incl', exclusive: 'pl excl', 'inclusive-dual': 'du incl', 'exclusive-dual': 'du excl' };
const cellLabel = cell => { const [p, n] = cell.split('.'); return `${p}${CELL[n]}`; };
const FRAME = {
    nominative: n => n, accusative: n => n, absolutive: n => n, genitive: n => `of the ${n}`, dative: n => `to the ${n}`,
    locative: n => `in the ${n}`, ablative: n => `from the ${n}`, instrumental: n => `with the ${n}`, ergative: n => `by the ${n}`
};

function paradigmSections(lang) {
    const { spec, morphology } = lang;
    const { model, affixes } = morphology;
    const morph = { spec, model, affixes };
    const out = [];
    const noun = exampleNoun(lang.lexicon);
    if (noun) {
        const cases = model.cases.length ? model.cases : [null];
        const gender = genderOf(noun, spec);
        const blocks = [{ type: 'para', text: `Example noun: ${label(noun)} — ${noun.form}${gender ? ` (gender: ${gender})` : ''}. A hyphen separates the stem from its endings; ∅ is an empty ending.` }];
        for (const number of spec.numbers) {
            blocks.push({ type: 'heading', text: number[0].toUpperCase() + number.slice(1) });
            blocks.push({ type: 'table', head: ['Case', 'Form', 'Meaning'], rows: cases.map(c => [c ?? '—', plain(inflect(noun, { number, case: c }, morph).parts), `${(FRAME[c ?? 'nominative'] ?? (n => n))(noun.lemma)}${number !== 'singular' ? ` (${number})` : ''}`]) });
        }
        const m = affixes.numberMarkers;
        if (spec.morphology === 'isolating') blocks.push({ type: 'para', text: 'Isolating morphology: nouns are not inflected; relations are expressed with adpositions.' });
        else if (affixes.fused) blocks.push({ type: 'para', text: 'Fusional morphology: one portmanteau ending per gender, number and case.' });
        else blocks.push({ type: 'para', text: `${m.plural ? `Plural marker: ${m.plural} (${m.mode})${m.dual ? `, dual marker: ${m.dual}` : ''}. ` : ''}Suffix order on nouns: stem – number – possessor – case.` });
        out.push({ title: 'Nouns', blocks });
    }
    const adj = spec.morphology === 'isolating' ? null : exampleAdjective(lang.lexicon);
    if (adj) {
        const rows = [];
        for (const g of spec.genders.length ? spec.genders : [null]) for (const number of spec.numbers) for (const c of model.cases.length ? model.cases : [null])
            rows.push([g ?? '—', number, c ?? '—', plain(inflect(adj, { number, case: c, gender: g }, morph).parts)]);
        out.push({ title: 'Adjectives', blocks: [{ type: 'para', text: `Example adjective: ${adj.lemma} — ${adj.form}. Adjectives agree with the noun.` }, { type: 'table', head: ['Gender', 'Number', 'Case', 'Form'], rows }] });
    }
    const { agreement, suffixed } = determinerTables(lang), T = lang.syntax.determinersText;
    if (agreement || suffixed || lang.syntax.determiners.article === 'after') out.push({ title: 'Determiners', blocks: [
        { type: 'para', text: [T.article, T.agreement].filter(Boolean).join(' ') },
        ...(agreement ? [{ type: 'table', head: ['Gender', 'Number', 'Case', ...agreement.head], rows: agreement.rows.map(x => [x.gender ?? '—', x.number, x.case ?? '—', ...x.cells.map(c => c ? plain(c) : '—')]) }] : []),
        ...(suffixed ? [{ type: 'heading', text: `Noun with the article: ${suffixed.noun.lemma}` }, { type: 'table', head: ['Number', 'Case', 'Without', 'With the article'], rows: suffixed.rows.map(x => [x.number, x.case ?? '—', plain(x.plain), plain(x.definite)]) }] : [])
    ] });
    const dem = demonstrativeTable(lang);
    if (dem.rows.length) out.push({ title: 'Demonstratives', blocks: [{ type: 'para', text: `${lang.syntax.demonstrativesText.join(' ')} The table gives the forms of a demonstrative that stands alone.` }, { type: 'table', head: ['Term', ...dem.cases.map(c => c ?? 'Form')], rows: dem.rows.map(r => [r.label, ...r.cells.map(c => `${plain(c.parts)}${c.tail ? ` ${c.tail}` : ''}`)]) }] });
    const pronouns = pronounTable(lang);
    const being = copulaExamples(lang);
    if (being.length) out.push({ title: 'Copula', blocks: [{ type: 'para', text: lang.syntax.copulaText }, { type: 'table', head: ['English', 'Sentence'], rows: being.map(r => [r.english, punctuated(r.tokens, r.english)]) }] });
    const plurals = pluralExamples(lang);
    if (plurals.length) out.push({ title: 'Plural', blocks: [{ type: 'para', text: lang.syntax.pluralText }, { type: 'table', head: ['English', 'Phrase'], rows: plurals.map(r => [r.english, punctuated(r.tokens, r.english)]) }] });
    const repeated = reduplicationExamples(lang);
    if (repeated.length) out.push({ title: 'Reduplication', blocks: [{ type: 'para', text: lang.syntax.reduplicationText }, { type: 'table', head: ['English', 'Phrase'], rows: repeated.map(r => [r.english, punctuated(r.tokens, r.english)]) }] });
    const possessors = possessorExamples(lang);
    if (possessors.length) out.push({ title: 'Possessors', blocks: [{ type: 'para', text: lang.syntax.alienabilityText }, { type: 'table', head: ['English', 'Phrase'], rows: possessors.map(r => [r.english, punctuated(r.tokens, r.english)]) }] });
    const having = possessionExamples(lang);
    if (having.length) out.push({ title: 'Predicative possession', blocks: [{ type: 'para', text: lang.syntax.possessionText }, { type: 'table', head: ['English', 'Sentence'], rows: having.map(r => [r.english, punctuated(r.tokens, r.english)]) }] });
    const asking = questionExamples(lang);
    if (asking.length) out.push({ title: 'Yes/no questions', blocks: [{ type: 'para', text: lang.syntax.questionsText }, { type: 'table', head: ['English', 'Sentence'], rows: asking.map(r => [r.english, punctuated(r.tokens, r.english)]) }] });
    const compared = comparisonExamples(lang);
    if (compared.length) out.push({ title: 'Comparison', blocks: [{ type: 'para', text: lang.syntax.comparisonText }, { type: 'table', head: ['English', 'Sentence'], rows: compared.map(r => [r.english, punctuated(r.tokens, r.english)]) }] });
    const S = lang.syntax;
    for (const [title, text, list] of [['Necessity', S.necessityText, necessityExamples(lang)], ['Quantifiers', S.quantifiersText, quantifierExamples(lang)], ['Phrases of place and means', S.adjunctsText, adjunctExamples(lang)], ['Relative clauses', S.relativeText, relativeExamples(lang)], ['Serial verbs', S.serialText, serialExamples(lang)], ['Chains of clauses', S.chainingText, chainExamples(lang)], ['Logophoric pronoun', S.logophorText, logophorExamples(lang)]])
        if (list.length) out.push({ title, blocks: [{ type: 'para', text }, { type: 'table', head: ['English', 'Sentence'], rows: list.map(r => [r.english, punctuated(r.tokens, r.english)]) }] });
    out.push({ title: 'Personal pronouns', blocks: [{ type: 'para', text: lang.syntax.pronounsText.join(' ') }, { type: 'table', head: pronouns.head, rows: pronouns.rows.map(r => [r.label, ...r.cells.map(c => c.map(e => e.features.role === 'object' ? `${e.form} (object)` : e.form).join(', ') || '—')]) }] });
    const verb = exampleVerb(lang.lexicon);
    const v = affixes.verb;
    if (verb && v) {
        const tenses = tensesOf(v);
        const rows = personCells(spec, affixes).map(cell => {
            const [person, number] = cell.split('.');
            return [cellLabel(cell), ...tenses.map(tense => plain(inflect(verb, { tense, person: Number(person), number }, morph).parts))];
        });
        const blocks = [{ type: 'para', text: `Example verb: ${label(verb)} — ${verb.form}.` }, { type: 'table', head: ['Subject', ...tenses.map(t => tenseLabel(t, lang.syntax.pasts))], rows }];
        if (v.mode === 'agglutinative') {
            blocks.push({ type: 'para', text: `Verb structure: ${[...verbSlots(affixes.person, v), 'evidential', 'subordinator'].join(' – ')}. Suffixes: ${verbSuffixes(v).map(([k, a]) => `${k} ${a}${k === 'optative' ? ' (replaces the tense)' : ''}`).join('; ')}.` });
            if (affixes.subordinators && Object.keys(affixes.subordinators).length) blocks.push({ type: 'para', text: `Subordinating suffixes (last on the verb): ${Object.entries(affixes.subordinators).map(([k, a]) => `${k} ${a}`).join(' · ')}.` });
            if (affixes.local?.prohibitive || Object.keys(affixes.local?.evidential ?? {}).length) blocks.push({ type: 'para', text: `${affixes.local.prohibitive ? `Prohibitive suffix (replaces the negation in the imperative): ${affixes.local.prohibitive}. ` : ''}${Object.keys(affixes.local.evidential).length ? `Evidential suffixes (after the agreement): ${Object.entries(affixes.local.evidential).map(([k, a]) => `${k} ${a}`).join(' · ')}.` : ''}` });
            if (affixes.voice && Object.keys(affixes.voice).length) blocks.push({ type: 'para', text: `Voice suffixes (right after the stem): ${Object.entries(affixes.voice).map(([k, a]) => `${k} ${a}`).join(', ')}.` });
            if (affixes.question) blocks.push({ type: 'para', text: `Question suffix (after all the others, in yes/no questions): ${affixes.question}.` });
            if (affixes.comparative) blocks.push({ type: 'para', text: `Comparative suffix on adjectives: ${affixes.comparative} (stem – comparative – gender – number – case).` });
            if (affixes.possessive) blocks.push({ type: 'para', text: `Possessor suffixes (between number and case${lang.syntax.alienability === 'none' ? '' : `; only on ${inalienableNouns(lang.syntax.alienability)}`}): ${Object.entries(affixes.possessive).map(([cell, a]) => `${cellLabel(cell)} ${a}`).join(', ')}.` });
        } else blocks.push({ type: 'para', text: describeFusionalVerb(lang.syntax.auxiliaries) });
        const helped = auxiliaryExamples(lang);
        blocks.push({ type: 'para', text: `${lang.syntax.pastsText} ${lang.syntax.auxiliariesText}` }, ...(helped.length ? [{ type: 'table', head: ['English', 'Sentence'], rows: helped.map(r => [r.english, punctuated(r.tokens, r.english)]) }] : []));
        if (affixes.object) blocks.push({ type: 'para', text: `Object ${affixes.person.place}es: ${Object.entries(affixes.object).map(([c, a]) => `${cellLabel(c)} ${written(a, affixes.person.place, affixes.harmony)}`).join(', ')}.` });
        const { object, reflexive } = verbPersonExamples(lang), alike = syncretismExamples(lang), rows2 = list => ({ type: 'table', head: ['English', 'Sentence'], rows: list.map(r => [r.english, punctuated(r.tokens, r.english)]) });
        blocks.push({ type: 'para', text: lang.syntax.verbPersonText }, ...(object.length ? [rows2(object)] : []), { type: 'para', text: lang.syntax.syncretismText }, ...(alike.length ? [rows2(alike)] : []));
        if (reflexive.length) blocks.push({ type: 'para', text: `The reflexive is ${lang.syntax.informationText.reflexive}.` }, rows2(reflexive));
        out.push({ title: 'Verbs', blocks });
    }
    const head = spec.order.indexOf('V') < spec.order.indexOf('O') ? 'before' : 'after';
    out.push({ title: 'Clause structure', blocks: [{ type: 'kv', rows: [
        ['Yes/no questions', lang.syntax.questionsText],
        ['Subordinators', `${head === 'after' ? 'follow' : 'precede'} their clause`],
        ['Adverbial clauses', head === 'after' ? 'precede the main clause' : 'follow the main clause'],
        ['Complement clauses', 'take the place of the object'],
        ['Comparison', lang.syntax.comparisonText],
        ['Optative', affixes.verb?.optative ? 'verb suffix' : 'separate word before the verb'],
        ...(lang.syntax.auxiliariesText ? [['Auxiliary verbs', lang.syntax.auxiliariesText]] : [['Aspect', 'separate words before the verb']])
    ] }] });
    return out;
}

const cap = name => name[0].toUpperCase() + name.slice(1);
// ---- examples with their glosses ----
const flat = tokens => tokens.flatMap(t => t.kind === 'alts' ? flat(t.options[0]) : t.kind === 'word' ? [t.parts.map(p => p.text).join('')] : []);
// s: a realised sentence { english, tokens }; the glosses follow the first of the alternatives
const example = (lang, s, more = {}) => ({ type: 'igt', native: punctuated(s.tokens, s.english), ipa: flat(s.tokens).map(w => ipaWord(w, stressOf(lang))).join(' '), words: glossSentence(lang, s).words, english: s.english, ...more });
// the examples of the guide: words in a row make a table, sentences stand alone
function guideExamples(lang, examples) {
    const out = [], IPA = w => ipaWord(w, stressOf(lang));
    for (const e of examples) {
        if (e.words.length > 1) { out.push({ type: 'igt', native: e.native ?? e.words.map(w => w.form).join(' '), ipa: e.words.map(w => IPA(w.form)).join(' '), words: e.words, english: e.translation }); continue; }
        const w = e.words[0];
        if (out.at(-1)?.type !== 'table') out.push({ type: 'table', head: ['Form', 'IPA', 'Parts', 'Gloss', 'Meaning'], rows: [] });
        out.at(-1).rows.push([w.form, IPA(w.form), w.seg, w.gloss, e.translation]);
    }
    return out;
}
const GUIDE_TITLES = { 'guide-nominal': 'Nouns and noun phrases', 'guide-verbal': 'The verb and its forms', 'guide-syntax': 'Clauses and sentences' };
const guideSections = (lang, guide) => guide.sections.map(sec => ({ title: GUIDE_TITLES[sec.id] ?? sec.title, blocks: sec.topics.flatMap(t => [
    { type: 'heading', text: t.title }, { type: 'para', text: withoutPage(t.text) }, ...t.local.map(text => ({ type: 'para', text: withoutPage(text) })), ...guideExamples(lang, t.examples), ...(t.box ? [{ type: 'box', title: 'How it works', lines: t.box.lines, calque: t.box.calque, note: t.box.note }] : [])
]) }));

function sentenceSection(lang, title, samples, intro) {
    const blocks = [{ type: 'para', text: intro }];
    let topic;
    for (const s of [...new Set(samples.map(x => x.topic))].flatMap(t => samples.filter(x => x.topic === t))) {
        if (s.topic !== topic) blocks.push({ type: 'heading', text: (topic = s.topic) ?? 'Other' });
        blocks.push(example(lang, s, { number: s.number }));
    }
    return { title, blocks };
}
// the examples of the composer, five for each kind of sentence
function composedSection(lang) {
    const kinds = Object.keys(EXAMPLES).map(type => [TYPES[type], examplesOf(type, lang)]).filter(([, list]) => list.length);
    return { title: 'Sentences by kind', blocks: [{ type: 'para', text: 'Up to five sentences of each kind, from the simplest to the most complex.' }, ...kinds.flatMap(([name, list]) => [{ type: 'heading', text: name }, ...list.map((x, i) => example(lang, x, { number: i + 1 }))])] };
}

// ---- the words ----
const byText = (a, b) => a.localeCompare(b, 'en');
const base = ch => ({ ø: 'o', æ: 'a', œ: 'o', ł: 'l', ı: 'i' })[ch] ?? ch.normalize('NFD')[0];
// entries under the first letter of their heads; a marked letter goes with its plain one
function byLetter(items) {
    const groups = new Map();
    for (const x of [...items].sort((a, b) => byText(a.head, b.head) || byText(a.text, b.text))) { const c = [...x.head.toLowerCase()].find(ch => /[\p{L}\p{N}]/u.test(ch)) ?? '#', k = base(c).toUpperCase(); groups.set(k, [...(groups.get(k) ?? []), x]); }
    return [...groups].sort(([a], [b]) => byText(a, b)).map(([letter, list]) => ({ type: 'entries', letter, items: list }));
}
// -> [{ title, groups: [{ title, words }] }]: the lexicon by topic, as in the Lexicon tab
function topicsOf(lexicon) {
    const rank = e => POS_ORDER.indexOf(e.pos) + 1 || 9;
    return LEXICON_TOPICS.map(([domain, title]) => {
        const words = lexicon.filter(e => e.domain === domain).sort((a, b) => rank(a) - rank(b) || byText(label(a), label(b)));
        const kind = e => TABOO_KINDS.find(([p]) => e.group.startsWith(p))?.[1] ?? 'Other';
        return { title, groups: domain === 'taboo' ? [...new Set([...TABOO_KINDS.map(k => k[1]), 'Other'])].map(t => ({ title: t, words: words.filter(e => kind(e) === t) })).filter(g => g.words.length) : [{ title: '', words }] };
    }).filter(t => t.groups.some(g => g.words.length));
}
function wordSections(lang, full) {
    const ipa = form => ipaWord(form, stressOf(lang)), name = cap(lang.name), twins = homonymNotes(full.lexicon);
    const mother = e => e.loan || !e.protoForm || e.protoForm === e.form ? '' : `mother *${e.protoForm}`;
    return [
        { title: 'Glossary by topic', blocks: [{ type: 'para', text: `The ${full.lexicon.length} words of the language by subject; in each, nouns first, then verbs, adjectives and the others.` },
            ...topicsOf(full.lexicon).flatMap(t => [{ type: 'heading', text: t.title }, ...t.groups.flatMap(g => [...(g.title ? [{ type: 'heading', text: g.title, level: 2 }] : []), { type: 'entries', items: g.words.map(e => ({ head: e.form, ipa: ipa(e.form), text: label(e), note: posText(e) })) }])])] },
        { title: `Dictionary: ${name} to English`, blocks: [{ type: 'para', text: 'After the meaning: the part of speech, how the word is built and, where it differs, its form in the mother language (marked *).' }, ...byLetter(full.lexicon.map(e => ({ head: e.form, ipa: ipa(e.form), text: label(e), note: [posText(e), structureOf(e, true, twins), mother(e)].filter(Boolean).join('; ') })))] },
        // a verb goes under its own letter, not under "to"
        { title: `Dictionary: English to ${name}`, blocks: byLetter(full.lexicon.map(e => ({ head: e.pos === 'verb' ? label(e).replace(/^to (.+?)( \(.*)?$/, '$1$2, to') : label(e), ipa: '', text: e.form, note: posText(e) }))) }
    ];
}

// The letters with their sounds and a word for each
function letterTable(lang) {
    const rank = { core: 0, common: 1, domain: 2 }, words = lang.lexicon.filter(e => ['noun', 'verb', 'adjective'].includes(e.pos) && !/ /.test(e.form) && e.domain !== 'taboo').sort((a, b) => rank[a.tier] - rank[b.tier] || (a.id < b.id ? -1 : 1));
    const row = l => { const e = words.find(x => x.form.startsWith(l)) ?? words.find(x => x.form.includes(l)) ?? lang.lexicon.find(x => x.form.includes(l)); return [l, `/${ipaOfLetter(l)}/`, ...(e ? [e.form, `/${ipaWord(e.form, stressOf(lang))}/`, label(e)] : ['—', '', ''])]; };
    const { vowels, consonants } = lang.phonology.used;
    return [['Vowels', vowels], ['Consonants', consonants]].flatMap(([text, letters]) => [{ type: 'heading', text }, { type: 'table', head: ['Letter', 'IPA', 'As in', 'Pronounced', 'Meaning'], rows: letters.map(row) }]);
}
// The name of the language in its own script, where the script has all its letters
function nameInScript(lang, W) {
    const known = new Set([...W.letters.vowels, ...W.letters.consonants]), svg = [...lang.name].every(ch => known.has(ch)) ? /<svg[\s\S]*?<\/svg>/.exec(W.wordSvg(lang.name, 90)) : null;
    return svg ? { svg: [svg[0]], dir: W.direction, joined: W.joined } : null;
}
const inPart = (part, list) => list.filter(Boolean).map(s => ({ part, ...s, blocks: s.blocks.filter(b => b.type !== 'para' || b.text) })).filter(s => s.blocks.length);

// The card of the history ends with the list of all the words, mother and daughter: here the dictionary gives the mother's form of each.
const withoutWordList = blocks => { const i = blocks.findIndex(b => b.type === 'heading' && b.text.startsWith('All words (')); return i < 0 ? blocks : blocks.slice(0, i); };
const beforeIdioms = blocks => { const i = blocks.findIndex(b => b.type === 'heading' && b.text === 'Figurative expressions'); return i < 0 ? blocks : blocks.slice(0, i); };

// opts.full: the language with the words made on request (lexicon/on-request.js); they are in the glossary, the dictionary and the user's sentences only.
// -> { title, kind, subtitle, id, cover, sections: [{ part, title, blocks }] }
export function languageDocument(lang, version = '', opts = {}) {
    const full = opts.full ?? lang, made = full.lexicon.slice(lang.lexicon.length);
    const s = lang.spec, m = lang.morphology.model, ph = lang.phonology;
    const W = buildWriting(lang, opts.writing ?? 'auto', opts.direction ?? 'auto'), guide = buildGuide(lang), code = encodeLanguageCode(lang.input, lang.family.branch, version || undefined, lang.vocabularyPrint);
    setStress(stressOf(lang));
    const overview = { title: 'Overview', blocks: [{ type: 'kv', rows: [
        ['Genre', lang.genre ? `${lang.genre.label} — ${lang.genre.summary}` : 'none'],
        ['Seed', s.seed], ['Lexicon', `${lang.lexicon.length} entries${made.length ? ` and ${made.length} made on request` : ''}`],
        ['Word order', s.order], ['Morphology', s.morphology], ['Articles', [s.articles, lang.syntax.determinersText.article].filter(Boolean).join('. ')], ['Agreement of determiners', lang.syntax.determinersText.agreement], ['Number', lang.syntax.pluralText ?? s.numbers.join(', ')],
        ['Gender', s.genders.length ? s.genders.join(', ') : 'none'], ['Relations', `${m.relationModel}${m.cases.length ? ` (${m.cases.join(', ')})` : ''}`],
        ['Adjective position', `${lang.syntax.adjectivePosition} the noun`], ['Adpositions', lang.syntax.adpositionPosition === 'before' ? 'prepositions' : 'postpositions'],
        ['Quantifiers', lang.syntax.quantifiersText],
        ['Phrases of place and means', lang.syntax.adjunctsText],
        ['Subject pronouns', lang.syntax.prodrop ? `dropped when the verb carries person and number${lang.syntax.syncretism.length ? ', except where two persons have the same ending' : ''}` : 'always expressed'], ['Personal pronouns', lang.syntax.pronounsText.join(' ')],
        ...(lang.syntax.verbPersonText ? [['Persons on the verb', `${lang.syntax.verbPersonText} ${lang.syntax.syncretismText}`]] : []),
        ...(lang.syntax.auxiliariesText ? [['Past tenses', lang.syntax.pastsText], ['Auxiliary verbs', lang.syntax.auxiliariesText]] : []),
        ['Necessity', lang.syntax.necessityText],
        ['Reduplication', lang.syntax.reduplicationText],
        ['Copula', lang.syntax.copulaText],
        ['Yes/no questions', lang.syntax.questionsText],
        ['Comparison', lang.syntax.comparisonText],
        ['Relative clauses', lang.syntax.relativeText],
        ['Serial verbs', lang.syntax.serialText],
        ...(lang.syntax.chainingText ? [['Chains of clauses', lang.syntax.chainingText]] : []),
        ['Logophoric pronoun', lang.syntax.logophorText],
        ['Possessors', lang.syntax.alienabilityText],
        ['Predicative possession', lang.syntax.possessionText],
        ...(lang.syntax.valencyText ? Object.entries(lang.syntax.valencyText).map(([k, v]) => [k[0].toUpperCase() + k.slice(1), v]) : []),
        ...(lang.syntax.subordinationText ? [['Complement', lang.syntax.subordinationText.complement], ['Adverbial', lang.syntax.subordinationText.adverbial], ['Converb', lang.syntax.subordinationText.converb], ['Reported speech', lang.syntax.subordinationText.reported], ['Quotative', lang.syntax.subordinationText.quotative]] : []),
        ...(lang.syntax.localText ? [['Prohibitive', lang.syntax.localText.prohibitive], ['Question words', lang.syntax.localText.wh], ['Evidentiality', lang.syntax.localText.evidentiality], ['Tense sequence', lang.syntax.localText.tenseSequence], ['Politeness', lang.syntax.localText.register]] : []),
        ...(lang.syntax.informationText ? [['Demonstratives', lang.syntax.informationText.demonstratives], ['Reflexive', lang.syntax.informationText.reflexive], ['Topic', lang.syntax.informationText.topic], ['Focus', lang.syntax.informationText.focus]] : []),
        ...[['Culture', s.culture], ['Biome', s.biome], ['Era', s.era]].filter(([, v]) => v?.length).map(([k, v]) => [k, v.join(', ')])
    ] }] };
    const phonology = { title: 'Phonology', blocks: [{ type: 'kv', rows: [
        ['Pattern', `${ph.name} · ${ph.lengthProfile} words (mean ${ph.meanSyllables} syllables)`], ['Vowels', list(ph.used.vowels)], ['Consonants', list(ph.used.consonants)], ['IPA', [...ph.used.vowels, ...ph.used.consonants].map(l => `${l} = /${ipaOfLetter(l)}/`).join(', ')],
        ['Initial clusters', list(ph.today.onsets)], ['Medial clusters', list(ph.today.medials)], ['Final consonants', list(ph.today.finals)], ['Final clusters', list(ph.today.codas)], ...(lang.morphology.harmony ? [['Vowel harmony', lang.morphology.harmonyText.join(' ')]] : []), ['Syllable patterns of the mother language', list(ph.patterns)]
    ] }, { type: 'para', text: `Stress: ${(STRESS_SYSTEMS.find(x => x.id === ph.stress) ?? STRESS_SYSTEMS[0]).text}. In the transcriptions ˈ stands before the main stress and ˌ before a secondary one; a word of one syllable is not marked.` }, ...letterTable(lang)] };
    let description;
    {
        const d = describeLanguage(lang, opts);
        description = { title: 'Description', blocks: [{ type: 'kv', rows: d.infobox.map(([k, v]) => [k, plainText(v)]) }, ...d.lead.map(t => ({ type: 'para', text: withoutPage(plainText(t)) })),
            ...d.sections.flatMap(x => [{ type: 'heading', text: x.title }, ...x.paragraphs.map(t => ({ type: 'para', text: withoutPage(plainText(t)) })), ...(x.subsections ?? []).flatMap(y => [{ type: 'heading', text: y.title }, ...y.paragraphs.map(t => ({ type: 'para', text: withoutPage(plainText(t)) }))]), ...(x.sample ? [{ type: 'table', head: ['', d.title, 'English'], rows: x.sample.rows.map(r => [r.speaker ?? '', r.native, r.english]) }] : [])])] };
    }
    const cardOf = html => blocksOf(html).slice(1), under = (title, html) => ({ title, blocks: html ? cardOf(html) : [] });     // the title of a card is that of its section
    const uni = lang.samples.filter(x => x.scope === 'universal'), gen = lang.samples.filter(x => x.scope === 'genre');
    const own = (opts.sentences ?? []).map(x => compose(x, full)).filter(x => !x.problems.length);
    const h = lang.history, idioms = lang.semantics?.idioms ?? [];
    const sentences = [
        sentenceSection(lang, 'Universal sentences', uni, 'Sentences every language needs. [a|b] shows alternatives; the pronunciation and the glosses follow the first one.'),
        ...(lang.genre ? [sentenceSection(lang, `Specialised sentences — ${lang.genre.label}`, gen, 'Sentences typical of the speakers of this language.')] : []),
        composedSection(lang),
        ...(own.length ? [{ title: 'My sentences', blocks: own.map((x, i) => example(full, x, { number: i + 1 })) }] : []),
        ...((lang.texts ?? []).length ? [{ title: 'Connected texts', blocks: [{ type: 'para', text: 'A character is introduced with an indefinite noun phrase, named again with a definite one, and referred to by a pronoun while it is the topic; where the verb carries person and number the pronoun is dropped, unless two persons have the same ending.' },
            ...lang.texts.flatMap(t => [{ type: 'heading', text: `${t.title} (${t.kind})` }, ...t.lines.map(l => example(lang, { english: l.en, tokens: l.tokens }, l.speaker ? { speaker: l.speaker } : {}))])] }] : []),
        ...(idioms.length ? [{ title: 'Figurative expressions', blocks: [{ type: 'para', text: 'Phrases whose meaning is not the sum of their words.' }, ...idioms.map(x => example(lang, { english: x.en, tokens: x.tokens }, { english: `${x.en.replace(/\.$/, '')}: ${x.meaning}` }))] }] : [])
    ];
    const history = h && { title: 'Mother language and sound changes', blocks: [{ type: 'para', text: `${cap(lang.name)} descends from ${lang.family.proto}, its mother language, through the sound changes below, applied in the same order to every word and every affix.` }, ...withoutWordList(blocksOf(historyHtml(lang))).filter(b => b.text !== 'Mother language and sound changes')].concat(h.sister?.examples?.length ? [{ type: 'heading', text: `Words of ${cap(lang.name)} and of ${cap(lang.family.sister)} compared` }, { type: 'table', head: ['English', 'Mother', cap(lang.name), cap(lang.family.sister)], rows: h.sister.examples.map(x => [x.lemma, `*${x.mother}`, x.daughter, x.sister]) }] : []) };
    const names = { title: 'Names', blocks: NAME_KINDS.flatMap(k => [{ type: 'heading', text: k.label }, { type: 'table', head: ['Name', 'Meaning'], rows: generateNames(lang, { kind: k.id, count: 20 }).map(n => [n.name, n.meaning ?? '']) }]) };
    const requested = made.length ? [{ title: 'Words made on request', blocks: [{ type: 'para', text: 'Words the generated lexicon did not have, made afterwards by the same rules. The names, the script and the description do not take them into account.' }, { type: 'table', head: ['Word', 'Mother', 'English', 'Built from'], rows: made.map(e => [e.form, `*${e.protoForm}`, label(e), e.derivation ? `${e.derivation.text} (${e.derivation.gloss.toLowerCase()})` : 'a root']) }] }] : [];
    const body = withIpa(() => [
        ...inPart('Sounds and writing', [phonology, under('Writing system', writingHtml(lang, opts.writing ?? 'auto', opts.direction ?? 'auto', opts.numerals ?? {}))]),
        ...inPart('Grammar', guideSections(lang, guide)),
        ...inPart('Reference tables', [...paradigmSections(lang), under('Gender assignment', genderHtml(lang)), under('Inflection classes and irregular forms', classesHtml(lang)), { title: 'Numerals', blocks: blocksOf(numeralsHtml(lang)).filter(b => b.text !== 'Number converter') }, { title: 'Calendar and time', blocks: blocksOf(calendarHtml(lang)) }]),
        ...inPart('Sentences and texts', sentences),
        ...inPart('History and names', [history, names]),
        ...inPart('Words', [under('Word formation', derivationHtml(lang)), { title: 'Semantic structure', blocks: beforeIdioms(cardOf(semanticsHtml(lang))) }, ...wordSections(lang, full), ...requested])
    ]);
    const used = new Set(body.flatMap(s => s.blocks).flatMap(b => b.type === 'igt' ? b.words.map(w => w.gloss) : b.type === 'table' && b.head[3] === 'Gloss' ? b.rows.map(r => r[3]) : []).flatMap(codesIn));
    const reading = { title: 'How to read the examples', blocks: [
        { type: 'para', text: 'An example has the sentence in the language, its pronunciation in the International Phonetic Alphabet, the words divided into their parts, the meaning of each part and the English. Parts are divided by hyphens in the same order in both lines. The abbreviations follow the Leipzig Glossing Rules; those marked † are not in the Leipzig list.' },
        { type: 'table', head: ['Abbreviation', 'Meaning'], rows: Object.entries(ABBREVIATIONS).filter(([k]) => used.has(k)).map(([k, [text, leipzig]]) => [`${k}${leipzig ? '' : '†'}`, text]) }
    ] };
    const about = { title: 'About this language', blocks: [{ type: 'para', text: 'The same language is made again by the program from the code below, or from the file saved as JSON.' }, { type: 'kv', rows: [['Program', `Tutlayin${version ? ` ${version}` : ''}`], ['Seed', s.seed], ['Language code', code]] }, ...lang.notes.map(text => ({ type: 'para', text }))] };
    const sections = [...inPart('Introduction', [description, overview, reading]), ...body, ...inPart('About', [about])];
    return { title: cap(lang.name), kind: 'A grammar, with glossary and dictionary', subtitle: `Generated by Tutlayin${version ? ` v${version}` : ''}`, id: `urn:tutlayin:${code}`, cover: nameInScript(lang, W), sections };
}

const csvCell = x => /[",\n\t]/.test(String(x)) ? `"${String(x).replace(/"/g, '""')}"` : String(x);
export function lexiconCsv(lang) {
    const rows = [['word', 'ipa', 'english', 'part_of_speech', 'domain', 'group', 'id', 'structure', 'gender', 'root', 'plural', 'made_on_request'], ...lang.lexicon.map(e => [e.form, `/${ipaWord(e.form, stressOf(lang))}/`, label(e), e.pos, e.domain, e.group, e.id, e.bound ? 'suffix on the noun' : e.composed ? e.composed : e.derivation ? e.derivation.text : e.loan ? `loan from ${e.loan.donorName} *${e.loan.source}*` : '', e.gender ?? '', e.root ? rootText(e.root) : '', e.plural?.form ?? '', e.onRequest ? 'yes' : ''])];
    return '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

// the signs of a script as SVG, keyed by the sign they write
function signSvgs(W) {
    const { base, syllables, consonants, vowels } = W.letters, out = {};
    if (W.type === 'syllabary') for (const syl of syllables) out[syl] = W.drawCell({ syl, c: syl.slice(0, -1) || null, v: syl.slice(-1) }, 44);
    for (const b of base) out[b] = W.drawCell({ b }, 44);
    if (W.type === 'abugida') for (const c of consonants) out[`${c}${W.inherent}`] = W.drawCell({ b: c, marks: [] }, 44);
    return out;
}
function sampleLinesSvg(lang, W) {
    const seen = new Set(), out = [];
    for (const s of lang.samples) {
        const words = tokenText(s.tokens).split(' ').filter(Boolean);
        if (!words.length || seen.has(s.english)) continue;
        seen.add(s.english);
        out.push({ text: words.join(' '), english: s.english, svg: W.line(words, 0, 34, false) });
        if (out.length >= 8) break;
    }
    return out;
}
export function languageJson(lang, version = '', opts = {}) {
    const { spec, morphology, phonology, syntax } = lang, full = opts.full ?? lang;
    const clean = ({ semantics, soundBias, ...rest }) => rest;
    return JSON.stringify({
        format: SAVE_FORMAT, generator: version, name: lang.name, languageCode: encodeLanguageCode(lang.input, lang.family.branch, version || undefined, lang.vocabularyPrint), family: { branch: lang.family.branch, mother: lang.family.proto, sister: lang.family.sister }, save: saveBlock(lang, opts), genre: lang.genre?.id ?? null, spec: clean(spec), phonology, syntax,
        morphology: { model: morphology.model, affixes: morphology.affixes, gender: morphology.gender, vowelHarmony: harmonyJson(morphology.harmony), rootPatterns: morphology.roots && { ...morphology.roots.patterns, brokenPlurals: morphology.roots.broken } },
        writing: (() => { const W = buildWriting(lang, opts.writing ?? 'auto', opts.direction ?? 'auto'); return { type: W.type, style: W.style, direction: W.direction, boustrophedon: W.boustrophedon, directionOdds: { rightToLeft: W.directionInfo.rtl, boustrophedon: W.directionInfo.share, age: W.directionInfo.age }, tradition: W.tradition, graphics: W.graphics, signSvg: signSvgs(W), sampleLines: sampleLinesSvg(lang, W), signs: W.letters.base.length, syllables: W.letters.syllables.length, rules: W.ruleText, exceptions: W.exceptions, ligatures: W.ligatures, joined: W.joined, numerals: (() => { const N = buildNumberSigns(lang, W, opts.numerals ?? {}); return { base: N.base, restricted: N.restricted, kind: N.cistercian ? `cistercian-${N.cistercian.system}` : N.composite ? 'dots-and-bars' : N.restricted ? 'tally' : 'glyphs', ...(N.cistercian ? { orientation: N.cistercian.orientation } : {}), examples: N.examples.map(e => ({ value: e.n, svg: N.write(e.n, 40) })) }; })() }; })(),
        description: (() => { const d = describeLanguage(lang, opts); return { infobox: Object.fromEntries(d.infobox.map(([k, v]) => [k, plainText(v)])), lead: d.lead.map(plainText), facts: d.facts, sections: d.sections.map(x => ({ title: x.title, paragraphs: [...x.paragraphs, ...(x.subsections ?? []).flatMap(y => y.paragraphs)].map(plainText) })) }; })(),
        history: lang.history ? { rules: lang.history.rules, stats: lang.history.stats, loans: lang.history.loans ? { absorbency: lang.history.loans.absorbency, donors: lang.history.loans.donors, items: lang.history.loans.items } : null, words: lang.history.lexicon.map(w => ({ lemma: w.lemma, proto: w.proto, daughter: w.daughter, changes: w.changes, loan: w.loan ? w.loan.donor : null, ...(w.replacement ? { replaced: w.replacement } : {}) })) } : null,
        wordFormation: lang.derivation ? { affixes: Object.fromEntries(Object.entries(lang.derivation.affixes).map(([t, a]) => [t, { form: a.form, position: a.position }])), derived: lang.derivation.stats.applied } : null,
        semantics: lang.semantics ? { kinship: lang.semantics.kinship.id, colourTerms: lang.semantics.colours.terms, pairs: lang.semantics.pairs.map(p => ({ original: p.original, extended: p.extended, mechanism: p.kind })), colourPairs: lang.semantics.colourPairs.map(p => [p.original, p.extended]), kinshipPairs: lang.semantics.kinshipPairs.map(p => [p.original, p.extended]) } : null,
        lexicon: full.lexicon.map(e => ({ word: e.form, id: e.id, ...(e.onRequest ? { madeOnRequest: true, mother: e.protoForm } : {}), ...(e.bound ? { bound: e.bound } : {}), ...(e.colex ? { sameWordAs: e.colex.with } : {}), english: label(e), pos: e.pos, ...(e.gender ? { gender: e.gender, genderBy: e.genderBy } : {}), domain: e.domain, group: e.group, ...(e.root ? { root: rootText(e.root), pattern: patternText(e.pattern) } : {}), ...(e.plural ? { brokenPlural: e.plural.form } : {}), ...(e.derivation ? { derivation: { type: e.derivation.type, parts: e.derivation.parts.map(p => p.text) } } : {}) })),
        numerals: { type: lang.numerals.config.type, config: lang.numerals.config, classifiers: lang.numerals.classifiers?.map(c => ({ class: c.id, form: c.form })) ?? null,
            numbers: Object.fromEntries(sampleNumbers(lang.numerals).map(n => [n, numeralForm(lang.numerals, n, lang.spec).form])) },
        calendar: { config: lang.calendar.config, logic: lang.calendar.logic, seasons: lang.calendar.seasons, months: lang.calendar.months, week: lang.calendar.week, day: lang.calendar.day, secondary: lang.calendar.secondary, small: lang.calendar.small, instruments: lang.calendar.instruments, vocabulary: lang.calendar.vocabulary },
        names: Object.fromEntries(NAME_KINDS.map(k => [k.id, generateNames(lang, { kind: k.id, count: 20 }).map(n => ({ name: n.name, meaning: n.meaning }))])),
        sentences: lang.samples.map(s => ({ scope: s.scope, topic: s.topic, english: s.english, text: punctuated(s.tokens, s.english) })),
        texts: (lang.texts ?? []).map(t => ({ title: t.title, kind: t.kind, lines: t.lines.map(l => ({ ...(l.speaker ? { speaker: l.speaker } : {}), english: l.en, text: punctuated(l.tokens, l.en), gloss: glossSentence(lang, { english: l.en, tokens: l.tokens }).words.map(w => w.gloss).join(' ') })) })),
        sentencesByKind: Object.fromEntries(Object.keys(EXAMPLES).map(k => [TYPES[k], examplesOf(k, lang).map(x => ({ english: x.english, text: punctuated(x.tokens, x.english), gloss: x.words.map(w => w.gloss).join(' ') }))])),
        grammar: buildGuide(lang).sections.map(x => ({ title: x.title, topics: x.topics.map(t => ({ title: t.title, text: t.text, inThisLanguage: t.local, examples: t.examples.map(e => ({ form: e.native ?? e.words.map(w => w.form).join(' '), parts: e.words.map(w => w.seg).join(' '), gloss: e.words.map(w => w.gloss).join(' '), english: e.translation })) })) })),
        homonyms: homonymsOf(full.lexicon).map(x => ({ word: x.form, ids: x.words.map(e => e.id) })),
        glossary: topicsOf(full.lexicon).map(t => ({ topic: t.title, words: t.groups.flatMap(g => g.words).map(e => [e.form, label(e)]) })),
        dictionary: { toEnglish: full.lexicon.map(e => [e.form, label(e)]).sort((a, b) => byText(a[0], b[0]) || byText(a[1], b[1])), fromEnglish: full.lexicon.map(e => [label(e).replace(/^to /, ''), e.form]).sort((a, b) => byText(a[0], b[0]) || byText(a[1], b[1])) },
        mySentences: (opts.sentences ?? []).map(x => compose(x, full)).filter(x => !x.problems.length).map(x => ({ english: x.english, text: punctuated(x.tokens, x.english), gloss: x.words.map(w => w.gloss).join(' '), structure: x.sentence }))
    }, null, 2);
}

export { toMarkdown, toHtml };
export const safeName = lang => String(lang.name).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'language';
