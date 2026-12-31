// Pure engine: generateLanguage(input, vocabulary, templates) -> everything the UI needs.
// No DOM, no globals, no I/O. Same input + same seed => identical output.
import { VERSION } from './version.js';
import { normalizeInput, vocabularyPrint } from './code.js';
import { resolveSpec } from './spec.js';
import { selectEntries, assignForms } from './lexicon/select.js';
import { describePhonology, createWordFactory } from './phonology/words.js';
import { buildMorphologyModel, generateAffixes } from './morphology/affixes.js';
import { assignClasses, buildSuppletion } from './morphology/classes.js';
import { assignGenders } from './morphology/gender.js';
import { choosePronouns, addPronouns, clusiveEndings, feminineEnding, withClusivity, describePronouns } from './morphology/pronouns.js';
import { chooseVerbPerson, personEndings, describeVerbPerson, describeReflexive } from './morphology/verb-person.js';
import { choosePasts, pastEndings, withPasts, describePasts } from './morphology/pasts.js';
import { chooseSyncretism, withSyncretism, withSharedCells, personRows, syncretismOf, describeSyncretism } from './morphology/syncretism.js';
import { addDemonstratives, describeDemonstratives } from './morphology/demonstratives.js';
import { chooseDeterminers, determinerEndings, describeDeterminers } from './morphology/determiners.js';
import { breakPlurals, describeRoots } from './morphology/rootpattern.js';
import { chooseHarmony, describeHarmony } from './morphology/harmony.js';
import { buildNumerals } from './numerals/system.js';
import { resolveCalendar, calendarLemmas } from './calendar/plan.js';
import { deriveDaughter } from './history/changes.js';
import { applyLoans } from './history/loans.js';
import { buildCalendar } from './calendar/build.js';
// Loanwords of this language that the sister did not take: there the word kept its inherited shape (Italian cane < canis,
// Spanish perro is the loan). Only words whose sister form differs from the loan are listed.
function sisterLoanContrast(spec, loans, sisterForms, motherLexicon, mateIds = new Set()) {
    const r = seededRng(`${spec.seed}|sister|loan-contrast`), mother = new Map(motherLexicon.map(e => [e.id, e.form]));
    const donor = id => loans.donors.find(d => d.id === id)?.name ?? id;
    return loans.items.filter(x => !mateIds.has(x.id) && sisterForms.has(x.id) && sisterForms.get(x.id) !== x.form && mother.has(x.id))
        .map(x => [r(), x]).sort((a, b) => a[0] - b[0]).slice(0, 12).map(([, x]) => ({ id: x.id, lemma: x.lemma, mother: mother.get(x.id), sister: sisterForms.get(x.id), daughter: x.form, source: x.source, donor: donor(x.donor), years: x.years, replaced: x.replaced }))
        .sort((a, b) => a.lemma.localeCompare(b.lemma, 'en'));
}
import { chooseStories, realizeStories } from './discourse/texts.js';
import { chooseIdioms, realizeIdioms } from './semantics/idioms.js';
import { planSemantics, colexifyRoots, reattach } from './semantics/colex.js';
import { deriveAffixes, applyDerivation, derivationPhonology } from './derivation/derive.js';
import { chooseInformation, describeInformation } from './discourse/info.js';
import { chooseValency, describeValency } from './syntax/valency.js';
import { chooseSubordination, describeSubordination } from './syntax/subordination.js';
import { chooseSerial, availableSerial, describeSerial } from './syntax/serial.js';
import { chooseChaining, chainEnding, withChainEnding, describeChaining } from './syntax/chaining.js';
import { chooseRelative, availableRelative, describeRelative, RELATIVISER } from './syntax/relative.js';
import { chooseLogophor, addLogophor, describeLogophor } from './syntax/logophor.js';
import { chooseLocal, describeLocal } from './syntax/local.js';
import { chooseAdjuncts, describeAdjuncts } from './syntax/adjuncts.js';
import { describeQuantifiers } from './syntax/quantifiers.js';
import { addMissingWords } from './morphology/missing-words.js';
import { choosePossession, availablePossession, describePossession, HAVE } from './syntax/possession.js';
import { chooseAlienability, describeAlienability } from './syntax/alienability.js';
import { chooseCopula, availableCopula, describeCopula, BE } from './syntax/copula.js';
import { chooseReduplication, addDegreeWords, describeReduplication, AGAIN } from './morphology/reduplication.js';
import { chooseQuestions, availableQuestions, usesParticle, questionEnding, describeQuestions, QUESTION_PARTICLE } from './syntax/questions.js';
import { chooseComparison, availableComparison, hasDegree, withoutComparatives, addExceed, describeComparison, THAN } from './syntax/comparison.js';
import { chooseAuxiliaries, addAuxiliaries, replacedByAuxiliary, withoutReplaced, withoutFutureStems, describeAuxiliaries, describeNecessity } from './syntax/auxiliaries.js';
import { choosePlural, addPluralWord, describePlural } from './syntax/plural.js';
import { adpositionPosition, buildIndex, generateSamples, requiredEntries, templateSets } from './syntax/realize.js';
import { GENRES } from './genres.js';
import { rng as seededRng } from './core/rng.js';
import { stressSystemFor } from './ipa.js';

// The forms in the table of the affixes; the other fields say how they are used
const NOT_FORMS = new Set(['mode', 'order', 'person', 'pronouns', 'classMap', 'determiners']);
const endingsOf = node => typeof node === 'string' ? [node] : node && typeof node === 'object' ? Object.entries(node).flatMap(([k, x]) => NOT_FORMS.has(k) ? [] : endingsOf(x)) : [];
// The letters that actually occur in the language, sorted into vowels and consonants. An ending may keep a sound that every word has lost, so the
// endings and the sentences count too.
function usedLetters(lexicon, affixes, samples, spec, phonology) {
    const vowelLetters = new Set([...phonology.vowels, ...phonology.extraVowels, ...'aeiouyøæ']);
    const forms = [...lexicon.flatMap(e => [e.form, e.plural?.form ?? '']), ...endingsOf(affixes), ...endingsOf(affixes.determiners?.endings), ...samples.flatMap(s => s.tokens.map(t => t.form ?? ''))];
    const seen = new Set(forms.flatMap(f => [...f]).filter(c => /\p{L}/u.test(c)));
    const sorted = list => [...list].sort((a, b) => a.localeCompare(b, 'en'));
    return { vowels: sorted([...seen].filter(c => vowelLetters.has(c))), consonants: sorted([...seen].filter(c => !vowelLetters.has(c))) };
}

export function languageName(spec) {
    const make = createWordFactory({
        consonants: spec.consonants, vowels: spec.vowels,
        mean: Math.max(1, Math.min(4, spec.mean * 0.8)), seed: `${spec.seed}|language-name`,
        onsetClusters: spec.onsetClusters, codaClusters: spec.codaClusters, maxCluster: spec.maxCluster, soundBias: spec.soundBias,
        extraVowels: spec.extraVowels, extraConsonants: spec.extraConsonants
    });
    return make();
}

export const sisterName = spec => languageName({ ...spec, seed: `${spec.seed}|sister-name` });

// templates: { universal: [...], genres: { id: [...] } } (data/sentence-templates.json) or a plain array of universal templates.
// derivations: data/derivations.json (optional; without it every word has its own root).
// options.branch: 'daughter' (default) or 'sister': the other language that descends from the same mother (same seed, same options).
export function generateLanguage(input, vocabulary, templates = [], derivations = [], options = {}) {
    const branch = options.branch === 'sister' ? 'sister' : 'daughter';
    if (!Array.isArray(vocabulary) || !vocabulary.length) throw new Error('Vocabulary is empty or not loaded.');
    const { spec, notes } = resolveSpec(input);
    const phonology = describePhonology(spec);
    const model = buildMorphologyModel(spec);
    const sets = templateSets(templates, spec.genre);
    const calendarPlan = resolveCalendar(spec);
    notes.push(...calendarPlan.notes);
    const wanted = new Set(calendarLemmas(calendarPlan.config));
    // one sense per lemma: the time sense when there are several
    const calendarEntries = [...wanted].map(l => { const all = vocabulary.filter(e => e.pos === 'noun' && e.lemma === l && !e.gloss); return all.find(e => e.domain === 'time') ?? all[0]; }).filter(Boolean);
    const rules = Array.isArray(derivations) ? derivations : derivations?.derivations ?? [];
    const vocabIds = new Set(vocabulary.map(e => e.id));
    const semanticPlan = planSemantics(spec, id => vocabIds.has(id));
    const semanticEntries = [...new Set([...semanticPlan.ids, ...semanticPlan.colourIds])].map(id => vocabulary.find(e => e.id === id)).filter(Boolean);
    const idiomPick = chooseIdioms(spec, vocabulary);
    const storyPick = chooseStories(spec, vocabulary);
    const infoDraw = chooseInformation(spec), valency = chooseValency(spec), subordination = chooseSubordination(spec), localDraw = chooseLocal(spec);
    const infoEntries = ['demonstrative.this', 'demonstrative.that', ...(infoDraw.topic === 'particle' ? ['grammar.topic_marker'] : []), ...(infoDraw.focus === 'particle' ? ['grammar.focus_marker'] : [])].map(id => vocabulary.find(e => e.id === id)).filter(Boolean);
    const required = [...infoEntries, ...storyPick.entries, ...idiomPick.entries, ...semanticEntries, ...requiredEntries([...sets.universal, ...sets.specialised], vocabulary), ...calendarEntries];
    const assigned = assignForms(selectEntries(vocabulary, spec, undefined, required, rules), spec);
    const { system: numerals, lexicon: rootedPlain } = buildNumerals(spec, assigned);
    const rootIds = new Set(rootedPlain.map(e => e.id));
    const derivedIds = new Set(rules.filter(d => rootIds.has(d.id) && d.bases.every(b => rootIds.has(b))).map(d => d.id));
    const colex = colexifyRoots(rootedPlain, semanticPlan, derivedIds);
    const rooted = colex.lexicon;
    // Derived words and compounds are built from the words they come from (the other roots keep their forms).
    const derivationAffixes = deriveAffixes(spec, new Set(rooted.map(e => e.form)));
    const numeralForms = new Set([...Object.values(numerals.roots ?? {}), ...Object.values(numerals.words ?? {})].filter(x => typeof x === 'string'));
    const derivationPhon = derivationPhonology(spec);
    const mother = applyDerivation(rooted, rules, spec, derivationAffixes, numeralForms, derivationPhon);
    // The generated language is the mother; what is returned is its daughter: every form has gone through the sound changes.
    const motherLexicon = mother.lexicon, motherCore = motherLexicon.filter(e => !colex.extended.has(e.id));
    const daughter = deriveDaughter(spec, motherCore, derivationAffixes, numerals, branch);
    // Words borrowed after the split: other languages, adapted to the daughter's sounds.
    const numeralFixed = [...Object.values(daughter.numerals.roots), ...Object.values(daughter.numerals.words), ...(daughter.numerals.classifiers ?? []).map(c => c.form), ...Object.values(daughter.derivationAffixes).map(a => a.form)];
    let mate = null;
    if (branch === 'sister') {
        // the first language's own loans are needed: the sister borrows some of the same words from the same donors
        const first = deriveDaughter(spec, motherCore, derivationAffixes, numerals, 'daughter');
        const firstFixed = [...Object.values(first.numerals.roots), ...Object.values(first.numerals.words), ...(first.numerals.classifiers ?? []).map(c => c.form), ...Object.values(first.derivationAffixes).map(a => a.form)];
        mate = applyLoans(spec, first.lexicon, first.history, first.later, firstFixed, first.phonotactics).loans;
    }
    const borrowed = applyLoans(spec, daughter.lexicon, daughter.history, daughter.later, numeralFixed, daughter.phonotactics, mate);
    const sem = reattach(borrowed.lexicon, motherLexicon, semanticPlan, colex.applied);
    const gendered = assignGenders(sem.lexicon, motherLexicon, spec);
    const plurals = breakPlurals(gendered.lexicon, spec, daughter.convertWord, numeralFixed);
    const determinerChoice = chooseDeterminers(spec, model);
    // an article that is a suffix is marked as such in the lexicon
    const base = determinerChoice.article === 'suffix' ? plurals.lexicon.map(e => e.id === 'function.the' ? { ...e, bound: 'suffix' } : e) : plurals.lexicon, derivationStats = mother.stats;
    const loanById = new Map(borrowed.loans.items.map(x => [x.id, x]));
    const baseHistory = { ...daughter.history, sister: { ...daughter.history.sister, examples: daughter.sisterExamples(14, new Set(borrowed.loans.items.map(x => x.id))), loanContrast: sisterLoanContrast(spec, borrowed.loans, daughter.sisterForms, motherLexicon, new Set((mate?.items ?? []).map(x => x.id))) }, loans: borrowed.loans, lexicon: daughter.history.lexicon.map(w => { const x = loanById.has(w.id) ? { ...w, daughter: loanById.get(w.id).form, loan: loanById.get(w.id) } : w; return x; }).concat(colex.applied.map(p => { const w = daughter.history.lexicon.find(h => h.id === p.original), x = loanById.has(p.original) ? { ...w, daughter: loanById.get(p.original).form } : w; const B = motherLexicon.find(e => e.id === p.extended); return { ...x, id: B.id, lemma: B.lemma, shift: { from: p.original, kind: p.kind } }; })) };
    // Inflectional affixes must not collide with any root form or derivational affix; they undergo the same changes.
    // Two persons may share an ending, in the mother already or by a sound change.
    const syncretism = chooseSyncretism(spec);
    const protoAffixes = withSyncretism(generateAffixes(spec, model, new Set([...base.map(e => e.form), ...Object.values(daughter.derivationAffixes).map(a => a.form)])), syncretism);
    const converted = daughter.convertAffixes(protoAffixes, base.map(e => e.form), personRows(protoAffixes));   // loans entered after the history was built
    // The endings only determiners have are made and converted apart, so that no other ending depends on them.
    const texts = node => typeof node === 'string' ? [node] : node && typeof node === 'object' ? Object.values(node).flatMap(texts) : [];
    const protoEndings = determinerEndings(spec, determinerChoice, new Set([...base.map(e => e.form), ...numeralFixed, ...texts(protoAffixes), ...texts(converted)]));
    const the = base.find(e => e.id === 'function.the');
    const determiners = { ...determinerChoice, article: the ? determinerChoice.article : null, form: the?.form ?? null, endings: daughter.convertAffixes(protoEndings, [...base.map(e => e.form), ...texts(converted)]) };
    const suppletion = buildSuppletion(base, spec, !!converted.verb);
    // Pronouns: the words and endings of the distinctions this language makes come last, so that nothing else depends on them.
    const inUse = [...base.map(e => e.form), ...numeralFixed, ...texts(converted), ...texts(determiners.endings), ...texts(suppletion)];
    const pronounDraw = choosePronouns(spec);
    const pronouns = addPronouns(base, {
        choice: pronounDraw, spec, numerals, motherForms: motherLexicon.map(e => e.form), taken: inUse, convert: daughter.convertWord,
        endings: { dual: protoAffixes.numberMarkers.dual, prefix: spec.plural === 'prefix', feminine: pronounDraw.gender2 ? protoAffixes.genderEndings.feminine ?? protoEndings.feminine ?? feminineEnding(spec, new Set([...inUse, ...texts(protoAffixes)])) : null }
    });
    const forms = pronouns.lexicon.map(e => e.form);
    const protoClusive = clusiveEndings(spec, pronouns.choice, protoAffixes, new Set([...inUse, ...forms, ...texts(protoAffixes), ...texts(protoEndings)]));
    const clusive = protoClusive && daughter.convertAffixes(protoClusive, [...inUse, ...forms]);
    // Demonstratives come after the pronouns, for the same reason. A language with one term loses "that" here, so that no other word moves.
    const demonstratives = addDemonstratives(pronouns.lexicon, {
        choice: infoDraw.demonstrative, spec, motherForms: [...motherLexicon.map(e => e.form), ...pronouns.lexicon.map(e => e.protoForm)], convert: daughter.convertWord,
        taken: [...inUse, ...forms, ...texts(clusive)]
    });
    // A language without the verb "have" or "be", the question particle, "than" or the relative "that" loses it at the very end: harmony, endings and the other words are
    // made as if it were there.
    const complete = demonstratives.lexicon, index = buildIndex(complete), possession = availablePossession(choosePossession(spec), index), copula = availableCopula(chooseCopula(spec), index);
    const questions = availableQuestions(chooseQuestions(spec, copula), index), comparison = availableComparison(chooseComparison(spec), index);
    const relative = availableRelative(chooseRelative(spec), index), serial = availableSerial(chooseSerial(spec), index);
    const local = Object.freeze({ ...localDraw, wh: { ...localDraw.wh, particle: localDraw.wh.particle && usesParticle(questions) } });
    const unused = id => (id === HAVE && possession !== 'have') || (id === BE && copula.system === 'never') || (id === QUESTION_PARTICLE && !usesParticle(questions)) || (id === THAN && comparison !== 'than') || (id === RELATIVISER && relative === 'correlative');
    const kept = complete.some(e => unused(e.id)) ? complete.filter(e => !unused(e.id)) : complete;
    // The plural word of an isolating language is made after them, "very" and "again" after it, and "exceed" last.
    const plurality = addPluralWord(kept, {
        choice: choosePlural(spec, copula), spec, motherForms: [...motherLexicon, ...complete].map(e => e.protoForm ?? e.form), convert: daughter.convertWord,
        taken: [...inUse, ...complete.map(e => e.form)]
    });
    const reduplication = chooseReduplication(spec), degrees = addDegreeWords(plurality.lexicon, {
        choice: reduplication, again: vocabulary.find(e => e.id === AGAIN), spec, motherForms: [...motherLexicon, ...plurality.lexicon].map(e => e.protoForm ?? e.form), convert: daughter.convertWord,
        taken: [...inUse, ...complete.map(e => e.form), ...plurality.lexicon.map(e => e.form)]
    });
    const exceeding = addExceed(degrees.lexicon, {
        choice: comparison, spec, motherForms: [...motherLexicon, ...degrees.lexicon].map(e => e.protoForm ?? e.form), convert: daughter.convertWord,
        taken: [...inUse, ...[...complete, ...degrees.lexicon].map(e => e.form)]
    });
    // Auxiliaries come after all of them: the negative verb and the verb of the future are new words, "can" and "must" become verbs, unused particles go.
    const auxiliaries = chooseAuxiliaries(spec, index, possession), helping = addAuxiliaries(exceeding.lexicon, {
        choice: auxiliaries, spec, motherForms: [...motherLexicon, ...exceeding.lexicon].map(e => e.protoForm ?? e.form), convert: daughter.convertWord,
        taken: [...inUse, ...[...complete, ...exceeding.lexicon].map(e => e.form)]
    });
    // The logophoric pronoun is the last word of a system.
    const logophor = chooseLogophor(spec, subordination), reporting = addLogophor(helping.lexicon, {
        choice: logophor, spec, motherForms: [...motherLexicon, ...helping.lexicon].map(e => e.protoForm ?? e.form), convert: daughter.convertWord,
        taken: [...inUse, ...[...complete, ...helping.lexicon].map(e => e.form)]
    });
    const plural = plurality.choice, info = Object.freeze({ ...infoDraw, demonstrative: demonstratives.choice });
    const gone = id => pronouns.shared.has(id) || demonstratives.dropped.has(id) || unused(id) || replacedByAuxiliary(id, auxiliaries);
    // The question suffix is made after every other ending; a language that has no comparative loses the suffix it would have had.
    const allForms = [...inUse, ...[...complete, ...reporting.lexicon].map(e => e.form), ...texts(clusive)];
    const protoQuestion = questionEnding(spec, questions, new Set([...allForms, ...texts(protoAffixes), ...texts(protoClusive)]));
    const question = protoQuestion && daughter.convertAffixes({ question: protoQuestion }, allForms).question;
    // Objects, reflexive and reciprocal on the verb are made after them, then the endings of further past tenses, and the suffix of a chain whose subject changes last of all.
    const verbPerson = chooseVerbPerson(spec), withQuestion = [...allForms, ...texts(question)];
    const protoPersons = personEndings(spec, verbPerson, pronouns.choice, new Set([...withQuestion, ...texts(protoAffixes), ...texts(protoClusive), ...texts(protoQuestion)]));
    const persons = protoPersons && daughter.convertAffixes(protoPersons, withQuestion);
    const pasts = choosePasts(spec), withPersons = [...withQuestion, ...texts(persons)];
    const protoPasts = withSharedCells(pastEndings(spec, pasts, pronouns.choice, new Set([...withPersons, ...texts(protoAffixes), ...texts(protoClusive), ...texts(protoQuestion), ...texts(protoPersons)])), syncretism);
    const pastForms = protoPasts && daughter.convertAffixes(protoPasts, withPersons, Object.values(protoPasts).filter(row => typeof row === 'object').map(row => Object.values(row)));
    const chaining = chooseChaining(spec, subordination), withPastForms = [...withPersons, ...texts(pastForms)];
    const protoChain = chainEnding(spec, chaining, new Set([...withPastForms, ...[protoAffixes, protoClusive, protoQuestion, protoPersons, protoPasts].flatMap(texts)]));
    const chainForms = protoChain && daughter.convertAffixes(protoChain, withPastForms);
    // Everyday words the choice of the lexicon left out come after every other word and ending.
    const everyday = addMissingWords(reporting.lexicon, {
        info, vocabulary, spec, motherForms: [...motherLexicon, ...reporting.lexicon].map(e => e.protoForm ?? e.form), convert: daughter.convertWord,
        taken: [...withPastForms, ...texts(chainForms)]
    });
    const lexicon = everyday.lexicon, newRoots = [...pronouns.roots, ...demonstratives.roots, ...plurality.roots, ...degrees.roots, ...exceeding.roots, ...helping.roots, ...reporting.roots, ...everyday.roots];
    // a derived word that gave way to another root is no longer one
    const derivedToday = { ...derivationStats, applied: 0, byType: {} };
    for (const e of lexicon) if (e.derivation) { derivedToday.applied++; derivedToday.byType[e.derivation.type] = (derivedToday.byType[e.derivation.type] ?? 0) + 1; }
    // the words that share one form are one word in the history too
    let history = { ...baseHistory,
        sister: { ...baseHistory.sister, examples: baseHistory.sister.examples.filter(x => !gone(x.id)) },
        lexicon: baseHistory.lexicon.filter(w => !gone(w.id)).concat(newRoots.map(e => ({ id: e.id, lemma: e.lemma, pos: e.pos, proto: e.protoForm, daughter: e.form, changes: daughter.traceWord(e.protoForm), replacement: null, etymology: null }))) };
    const finished = (table, clusives, ending, own, past, chain) => { const { comparative, ...rest } = withoutReplaced(withChainEnding(withPasts(withClusivity(table, clusives), past), chain), auxiliaries); return { ...rest, ...(comparative && hasDegree(comparison) ? { comparative } : {}), ...(ending ? { question: ending } : {}), ...own, person: verbPerson }; };
    // Inflection classes follow the mother's stems; irregular forms come from running the sound changes over whole words (inflect.js).
    const affixes = { ...finished(converted, clusive, question, persons, pastForms, chainForms), classMap: assignClasses(base, converted.classOverlays, spec), suppletion: Object.fromEntries(Object.entries((auxiliaries.future ? withoutFutureStems : x => x)(hasDegree(comparison) ? suppletion : withoutComparatives(suppletion))).filter(([id]) => !gone(id))), determiners, pronouns: pronouns.choice };
    Object.defineProperty(determiners, 'entry', { value: the ?? null, enumerable: false });
    Object.freeze(determiners);
    Object.defineProperty(affixes, 'history', { value: { proto: { ...finished(protoAffixes, protoClusive, protoQuestion, protoPersons, protoPasts, protoChain), determiners: { ...determinerChoice, endings: protoEndings } }, spec, convert: daughter.convertWord, trace: daughter.traceWord, survive: 45 }, enumerable: false });
    // vowel harmony of the suffixes, a trait of the language of today
    // (a prefix does not alternate: it is no suffix of the language)
    const subjects = verbPerson.subject === 'prefix' ? [converted.verb.agreement, ...(converted.classOverlays?.verb ?? []).map(o => o?.agreement), clusive?.agreement].flatMap(texts) : [];
    const { object: objectForms, ...reflexives } = persons ?? {};
    const verbs = converted.verb ?? {}, replaced = [auxiliaries.ability && verbs.potential, auxiliaries.negation && verbs.negation, auxiliaries.perfect && verbs.aspect?.perfect, auxiliaries.progressive && verbs.aspect?.progressive,
        ...(auxiliaries.future ? [verbs.tense?.future, ...(converted.classOverlays?.verb ?? []).map(o => o?.tense?.future)] : [])].filter(Boolean);
    const harmony = chooseHarmony(spec, converted, complete.filter(e => !e.loan && ['noun', 'verb', 'adjective'].includes(e.pos)).map(e => e.form), [...texts(clusive), ...texts(question), ...(verbPerson.place === 'suffix' ? texts(objectForms) : []), ...texts(reflexives), ...texts(pastForms), ...texts(chainForms)], [...new Set([...(hasDegree(comparison) ? [] : texts(converted.comparative)), ...subjects, ...replaced])]);
    Object.defineProperty(affixes, 'harmony', { value: harmony, enumerable: false });
    Object.freeze(affixes);
    const alienability = chooseAlienability(spec), adjuncts = chooseAdjuncts(spec);
    const lang = { spec: daughter.spec, model, affixes, lexicon, numerals: daughter.numerals, info, valency, subordination, local, possession, copula, alienability, plural, reduplication, questions, comparison, auxiliaries, serial, relative, chaining, logophor, adjuncts };
    const calendar = buildCalendar(calendarPlan, lang);
    const generated = generateSamples(templates, lang);
    const { samples } = generated;
    // Sentences counting beyond a restricted numeral system are not applicable by design, not a defect.
    const notApplicable = numerals.config.type === 'restricted'
        ? generated.skipped.filter(x => x.missing.startsWith('numeral')) : [];
    const skipped = generated.skipped.filter(x => !notApplicable.includes(x));
    const used = usedLetters(lexicon, affixes, samples, spec, phonology), { inventory } = history;
    // a sound that lives on in an ending is not lost
    if (inventory) history = { ...history, inventory: { ...inventory, lost: inventory.lost.filter(x => !used.vowels.includes(x) && !used.consonants.includes(x)) } };
    return Object.freeze({
        version: VERSION,
        vocabularyPrint: vocabularyPrint(vocabulary),
        input: Object.freeze(normalizeInput({ ...input, seed: spec.seed })),
        name: branch === 'sister' ? sisterName(spec) : languageName(spec),
        family: Object.freeze({ branch, name: branch === 'sister' ? sisterName(spec) : languageName(spec), sister: branch === 'sister' ? languageName(spec) : sisterName(spec), proto: `Proto-${languageName(spec).replace(/^./, c => c.toUpperCase())}` }),
        genre: spec.genre ? { id: spec.genre, label: GENRES[spec.genre].label, summary: GENRES[spec.genre].summary } : null,
        spec: daughter.spec, notes, phonology: Object.freeze({ ...phonology, today: daughter.phonotactics.today, used, stress: stressSystemFor(seededRng(`${spec.seed}|stress`)()).id }),
        morphology: { model, affixes, gender: gendered.info, harmony, harmonyText: describeHarmony(harmony), roots: plurals.info, rootsText: describeRoots(plurals.info) },
        syntax: { order: spec.order, prodrop: !!affixes.verb, syncretism: Object.freeze(syncretismOf(affixes, spec)), syncretismText: describeSyncretism(affixes, spec), adpositionPosition: adpositionPosition(spec.order), adjectivePosition: spec.adjPosition, articles: spec.articles, determiners: Object.freeze({ ...determinerChoice, article: determiners.article }), determinersText: describeDeterminers(determiners, spec, model), pronouns: pronouns.choice, pronounsText: describePronouns(pronouns.choice, spec), information: Object.freeze({ ...info }), informationText: { ...describeInformation(info), ...(verbPerson.reflexive === 'none' ? {} : { reflexive: describeReflexive(verbPerson, { ...persons, harmony }) }) }, verbPerson, verbPersonText: describeVerbPerson(verbPerson, spec), demonstrativesText: describeDemonstratives(info.demonstrative, spec, model, determiners), possession, possessionText: describePossession(possession, spec, model, info.topic === 'particle'), copula, copulaText: describeCopula(copula, spec), alienability, alienabilityText: describeAlienability(alienability, spec, model), plural, pluralText: describePlural(plural), reduplication, reduplicationText: describeReduplication(reduplication, spec), questions, questionsText: describeQuestions(questions, affixes.question), auxiliaries, auxiliariesText: describeAuxiliaries(auxiliaries, spec, questions), necessityText: describeNecessity(auxiliaries, spec), pasts, pastsText: describePasts(pasts), comparison, comparisonText: describeComparison(comparison, spec, model, affixes), valency: Object.freeze({ ...valency }), valencyText: describeValency(valency), subordination: Object.freeze({ ...subordination }), subordinationText: describeSubordination(subordination), serial, serialText: describeSerial(serial, spec), relative, relativeText: describeRelative(relative, spec, info.demonstrative.terms === 'one'), chaining, chainingText: describeChaining(chaining, spec), logophor, logophorText: describeLogophor(logophor), adjuncts, adjunctsText: describeAdjuncts(adjuncts, spec), quantifiersText: describeQuantifiers(daughter.numerals, spec), local: Object.freeze({ ...local }), localText: describeLocal(local, spec) },
        numerals: daughter.numerals, calendar, history, texts: realizeStories(lang, storyPick.ids, storyPick.planned, pronouns.choice.third), semantics: { ...sem.semantics, idioms: realizeIdioms(lang, idiomPick.ids) }, derivation: { affixes: daughter.derivationAffixes, stats: derivedToday, phonology: derivationPhon }, lexicon, samples, skippedSamples: skipped, notApplicableSamples: notApplicable
    });
}
