// What the audit reads of a language, and the figures of WALS and Grambank it is compared with. No file access and no draws.
// Counts read on wals.info on 31 December 2026 (CC BY 4.0), chapter by chapter; those of Grambank are the ones already quoted in README.md.
// `ref` holds only the classes the program can tell apart; what is left out is said in `note`. A value of null: the question does not apply.
import { hasSerial } from '../../src/syntax/serial.js';
import { homonymsOf } from '../../src/history/homonyms.js';

const verbFirst = order => order.indexOf('V') < order.indexOf('O');
const vo = l => verbFirst(l.spec.order) ? 'VO' : 'OV';
const flat = l => l.spec.morphology === 'isolating';
const bin = (n, limits) => limits.find(([max]) => n <= max)[1];

// Syllable types of WALS 12, from the clusters of today's words.
const SECOND = /^[lrjwɾɹʁʀɥɰʎ]$/;
export function syllableClass({ onsets = [], codas = [], finals = [] }) {
    const complex = codas.some(c => [...c].length > 1) || finals.some(c => [...c].length > 1) || onsets.some(o => [...o].length > 2 || ([...o].length === 2 && !SECOND.test([...o][1])));
    return complex ? 'complex' : finals.length || codas.length || onsets.some(o => [...o].length > 1) ? 'moderate' : 'simple';
}

export const TRAITS = Object.freeze([
    { id: 'order', label: 'Order of subject, object and verb', source: 'WALS 81A', note: 'without the 189 with no dominant order', get: l => l.spec.order, ref: { SOV: 564, SVO: 488, VSO: 95, VOS: 25, OVS: 11, OSV: 4 } },
    { id: 'adposition', label: 'Adpositions', source: 'WALS 85A', get: l => l.syntax.adpositionPosition === 'after' ? 'postpositions' : 'prepositions', ref: { postpositions: 577, prepositions: 511 } },
    { id: 'genitive', label: 'Possessor and noun', source: 'WALS 86A', get: l => l.syntax.adpositionPosition === 'after' ? 'before' : 'after', ref: { before: 685, after: 468 } },
    { id: 'adjective', label: 'Adjective and noun', source: 'WALS 87A', get: l => l.spec.adjPosition, ref: { before: 373, after: 879 } },
    { id: 'demonstrative', label: 'Demonstrative and noun', source: 'WALS 88A', get: l => l.syntax.information.demonstrative.position, ref: { before: 551, after: 590 } },
    { id: 'numeral', label: 'Numeral and noun', source: 'WALS 89A', get: l => l.spec.numeralSystem.position, ref: { before: 479, after: 608 } },
    { id: 'relative', label: 'Relative clause', source: 'WALS 90A', note: 'internally headed, adjoined, doubly headed and mixed left out', get: l => l.syntax.relative === 'correlative' ? 'correlative' : l.syntax.adpositionPosition === 'after' ? 'before' : 'after', ref: { after: 579, before: 141, correlative: 7 } },
    { id: 'morphology', label: 'Morphological type', source: null, get: l => l.spec.morphology },
    { id: 'syllable', label: 'Syllable structure', source: 'WALS 12A', get: l => syllableClass(l.phonology.today), ref: { simple: 61, moderate: 274, complex: 151 } },
    { id: 'consonants', label: 'Consonants', source: 'WALS 1A', get: l => bin(l.phonology.used.consonants.length, [[14, 'to 14'], [18, '15-18'], [25, '19-25'], [33, '26-33'], [99, '34 on']]), ref: { 'to 14': 89, '15-18': 122, '19-25': 201, '26-33': 94, '34 on': 57 } },
    { id: 'vowels', label: 'Vowel qualities', source: 'WALS 2A', get: l => bin(l.phonology.used.vowels.length, [[4, '2-4'], [6, '5-6'], [99, '7 on']]), ref: { '2-4': 93, '5-6': 287, '7 on': 184 } },
    { id: 'tone', label: 'Tone', source: 'WALS 13A', get: () => 'no', ref: { no: 307, yes: 220 } },
    { id: 'cases', label: 'Cases', source: 'WALS 49A', note: 'the 24 with borderline case count as none', get: l => bin(l.morphology.model.cases.length, [[1, 'none'], [3, '2-3'], [5, '4-5'], [7, '6-7'], [99, '8 on']]), ref: { none: 124, '2-3': 32, '4-5': 21, '6-7': 37, '8 on': 47 } },
    { id: 'alignment', label: 'Case marking of nouns', source: 'WALS 98A', note: 'tripartite and active left out', get: l => !l.morphology.model.cases.length ? 'neutral' : l.morphology.model.alignment === 'ergative-absolutive' ? 'ergative' : 'accusative', ref: { neutral: 98, accusative: 52, ergative: 32 } },
    { id: 'genders', label: 'Genders', source: 'WALS 30A', get: l => ({ 0: 'none', 2: 'two', 3: 'three' })[l.spec.genders.length] ?? 'one', ref: { none: 145, two: 50, three: 26, 'four on': 36 } },
    { id: 'plural', label: 'Plural of nouns', source: 'WALS 33A', note: 'clitics count as suffixes; stem change, tone and mixed left out', get: l => l.syntax.plural ? l.syntax.plural.system : l.spec.plural, ref: { prefix: 126, suffix: 594, word: 170, repeat: 8, none: 98 } },
    { id: 'classifiers', label: 'Obligatory classifiers', source: 'WALS 55A', note: 'optional ones count as no', get: l => l.spec.numeralSystem.classifiers ? 'yes' : 'no', ref: { no: 322, yes: 78 } },
    { id: 'numerals', label: 'Numeral base', source: 'WALS 131A', note: 'body-part systems left out', get: l => ({ decimal: 'decimal', hybrid: 'mixed 10 and 20', vigesimal: 'vigesimal', restricted: 'restricted' })[l.spec.numeralSystem.type] ?? 'other', ref: { decimal: 125, 'mixed 10 and 20': 22, vigesimal: 20, other: 5, restricted: 20 } },
    { id: 'definite', label: 'Definite article', source: 'WALS 37A', get: l => ['both', 'definite'].includes(l.spec.articles) ? 'yes' : 'no', ref: { yes: 377, no: 243 } },
    { id: 'clusivity', label: 'Inclusive and exclusive "we"', source: 'WALS 39A', note: 'no "we", or the same as "I", left out', get: l => l.syntax.pronouns.clusivity ? 'yes' : 'no', ref: { no: 120, yes: 68 } },
    { id: 'distance', label: 'Terms of the demonstratives', source: 'WALS 41A', note: 'height and visibility, two terms of distance here, count as two', get: l => ({ one: 'one', three: 'three' })[l.syntax.information.demonstrative.terms] ?? 'two', ref: { one: 7, two: 126, three: 88, 'four on': 13 } },
    { id: 'possession', label: 'Having', source: 'WALS 117A', get: l => ({ dative: 'locational', locative: 'locational' })[l.syntax.possession] ?? l.syntax.possession, ref: { locational: 48, genitive: 22, topic: 48, comitative: 59, have: 63 } },
    { id: 'inalienable', label: 'Classes of possession', source: 'WALS 59A', get: l => l.syntax.alienability === 'none' ? 'no' : 'yes', ref: { no: 125, yes: 118 } },
    { id: 'copula', label: 'Noun predicate without a copula', source: 'WALS 120A', get: l => ['present', 'never'].includes(l.syntax.copula.system) ? 'possible' : 'impossible', ref: { impossible: 211, possible: 175 } },
    { id: 'questions', label: 'Yes/no questions', source: 'WALS 116A', get: l => l.syntax.questions.system, ref: { particle: 585, suffix: 164, both: 15, inversion: 13, intonation: 173 } },
    { id: 'comparison', label: 'Comparison', source: 'WALS 121A', get: l => l.syntax.comparison, ref: { locational: 78, exceed: 33, conjoined: 34, than: 22 } },
    { id: 'person', label: 'Persons on the verb', source: 'WALS 102A', note: '"A or P" left out', get: l => !l.syntax.prodrop ? 'none' : l.syntax.verbPerson.object === 'none' ? 'subject' : 'both', ref: { none: 82, subject: 73, object: 24, both: 193 } },
    { id: 'syncretism', label: 'Persons with the same verb form', source: 'WALS 29A', note: 'no person on the verb left out; differences of number alone counted', get: l => !l.syntax.prodrop ? null : l.syntax.syncretism.length ? 'some' : 'none', ref: { some: 60, none: 81 } },
    { id: 'pasts', label: 'Past tenses', source: 'WALS 66A', get: l => !l.syntax.pasts ? 'none' : l.syntax.pasts === 'one' ? 'one' : 'more', ref: { none: 88, one: 94, more: 40 } },
    { id: 'passive', label: 'Passive', source: 'WALS 107A', get: l => l.syntax.valency.passive ? 'yes' : 'no', ref: { yes: 162, no: 211 } },
    { id: 'reduplication', label: 'Reduplication', source: 'WALS 27A', note: 'WALS counts every function', get: l => l.syntax.reduplication.system !== 'none' || l.syntax.plural?.system === 'repeat' ? 'yes' : 'no', ref: { yes: 313, no: 55 } },
    { id: 'serial', label: 'Serial verbs', source: 'GB118', get: l => hasSerial(l.syntax.serial) ? 'yes' : 'no', ref: { yes: 53, no: 47 } },
    { id: 'chaining', label: 'Chains of clauses', source: 'GB150', get: l => l.syntax.chaining ? 'yes' : 'no', ref: { yes: 29, no: 71 } },
    { id: 'logophor', label: 'Logophoric pronoun', source: 'GB167', get: l => l.syntax.logophor ? 'yes' : 'no', ref: { yes: 7, no: 93 } },
    { id: 'evidentials', label: 'Evidentials', source: null, get: l => l.syntax.local.evidentiality.system === 'none' ? 'no' : 'yes' },
    { id: 'harmony', label: 'Vowel harmony', source: null, get: l => l.morphology.harmony ? 'yes' : 'no' },
    { id: 'dual', label: 'Dual', source: null, get: l => l.spec.numbers.includes('dual') ? 'yes' : 'no' }
]);

// Combinations. `rows`: the first trait; the shares are within each row. `ref` as above, row by row.
export const PAIRS = Object.freeze([
    { id: 'verb-adposition', label: 'Object and verb × adpositions', source: 'WALS 95A', row: vo, col: 'adposition', ref: { OV: { postpositions: 472, prepositions: 14 }, VO: { postpositions: 42, prepositions: 456 } } },
    { id: 'verb-relative', label: 'Object and verb × relative clause', source: 'WALS 96A', note: 'correlatives left out', row: l => l.syntax.relative === 'correlative' ? null : vo(l), col: 'relative', ref: { OV: { before: 132, after: 113 }, VO: { before: 5, after: 416 } } },
    { id: 'verb-adjective', label: 'Object and verb × adjective', source: 'WALS 97A', row: vo, col: 'adjective', ref: { OV: { before: 216, after: 332 }, VO: { before: 114, after: 456 } } }
]);

// What should not occur, or hardly ever. `applies`: the languages it speaks of; `fails`: the ones against it.
export const IMPLICATIONS = Object.freeze([
    { id: 'dual-plural', label: 'A dual implies a plural (Greenberg 34)', applies: l => l.spec.numbers.includes('dual'), fails: l => !l.spec.numbers.includes('plural') },
    { id: 'gender-number', label: 'Gender implies number (Greenberg 36)', applies: l => l.spec.genders.length > 0, fails: l => l.spec.numbers.length < 2 },
    { id: 'vso-preposition', label: 'Verb first implies prepositions (Greenberg 3)', applies: l => l.spec.order === 'VSO', fails: l => l.syntax.adpositionPosition !== 'before' },
    { id: 'classifier-plural', label: 'Obligatory classifiers without an obligatory plural (Greenberg, Sanches and Slobin)', applies: l => l.spec.numeralSystem.classifiers, fails: l => l.spec.plural !== 'none' },
    { id: 'partial-full', label: 'Partial reduplication implies full (Moravcsik)', applies: l => [l.syntax.reduplication.adjective, l.syntax.reduplication.verb].includes('partial'), fails: l => ![l.syntax.reduplication.adjective, l.syntax.reduplication.verb].includes('full') }
]);

// Numbers read in each language, shown as a distribution.
export const MEASURES = Object.freeze([
    { id: 'words', label: 'Words' }, { id: 'homonyms', label: 'Homonyms: words with the form of an unrelated one, %' }, { id: 'replaced', label: 'Words replaced after a clash, %' },
    { id: 'unchanged', label: 'Words no sound change touched, %' }, { id: 'rules', label: 'Sound changes' }, { id: 'loans', label: 'Loanwords, %' },
    { id: 'letters', label: 'Mean letters in a word' }, { id: 'longest', label: 'Letters of the longest word' }, { id: 'closed', label: 'Words that end in a consonant, %' },
    { id: 'skipped', label: 'Model sentences that cannot be said' }
]);

function measure(l) {
    const { stats } = l.history;
    const lengths = l.lexicon.map(e => [...e.form].length), vowels = new Set([...l.phonology.used.vowels, ...l.phonology.vowels, ...l.phonology.extraVowels]);
    return {
        words: l.lexicon.length, homonyms: 100 * homonymsOf(l.lexicon).flatMap(x => x.words).length / l.lexicon.length, replaced: 100 * stats.replaced / stats.words, unchanged: 100 * stats.unchanged / stats.words,
        rules: stats.rules, loans: 100 * (l.history.loans?.share ?? 0), letters: lengths.reduce((a, b) => a + b, 0) / lengths.length, longest: Math.max(...lengths),
        closed: 100 * l.lexicon.filter(e => !vowels.has([...e.form].at(-1))).length / l.lexicon.length,
        skipped: l.skippedSamples.length
    };
}

// The record of a language: plain data, all the rest is counted from it.
export function readLanguage(l) {
    return {
        name: l.name, traits: Object.fromEntries(TRAITS.map(t => [t.id, t.get(l)])), rows: Object.fromEntries(PAIRS.map(p => [p.id, p.row(l)])),
        implications: Object.fromEntries(IMPLICATIONS.map(i => [i.id, i.applies(l) ? !i.fails(l) : null])), measures: measure(l)
    };
}
