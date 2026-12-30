import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { resolveSpec } from '../src/spec.js';
import { chooseCopula, availableCopula, copulaGroups, COPULA_SHARES, PLACE_EXIST_SHARE, BE } from '../src/syntax/copula.js';
import { buildIndex, copulaExamples, realize } from '../src/syntax/realize.js';
import { buildGuide } from '../src/grammar/guide.js';
import { grammarTablesHtml, samplesHtml } from '../src/ui/render.js';
import { describeLanguage } from '../src/description/describe.js';
import { languageDocument, toMarkdown, languageJson } from '../src/export.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const cache = new Map();
const gen = (input, branch = 'daughter') => { const k = JSON.stringify([input, branch]); if (!cache.has(k)) cache.set(k, generateLanguage(input, vocabulary, templates, derivations, { branch })); return cache.get(k); };
const find = (system, place, input) => { for (let i = 0; i < 2000; i++) { const x = { ...input, seed: `c${i}` }, c = chooseCopula(resolveSpec(x).spec); if (c.system === system && c.place === place) return gen(x); } throw new Error(`${system} ${place}`); };
const BASE = { articles: 'none', order: 'SVO', relations: 'cases', caseSystem: 'extensive', gender: 'none', numerals: 'decimal', classifiers: 'none' };
const AGG = { ...BASE, morphology: 'agglutinative' }, FUS = { ...BASE, morphology: 'fusional' }, ISO = { articles: 'none', order: 'SVO', morphology: 'isolating' };
const CASES = [['always', 'be', ISO], ['nominal', 'be', ISO], ['never', 'exist', ISO], ['never', 'none', ISO], ['always', 'be', AGG], ['present', 'exist', AGG], ['present', 'none', AGG], ['always', 'be', FUS], ['present', 'exist', FUS], ['present', 'none', FUS]];
const flat = tokens => tokens.flatMap(t => t.kind === 'alts' ? t.options.flatMap(flat) : [t]);
const ids = tokens => flat(tokens).map(t => t.id);
const langOf = L => ({ spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes, lexicon: L.lexicon, numerals: L.numerals, info: L.syntax.information, subordination: L.syntax.subordination, local: L.syntax.local, possession: L.syntax.possession, copula: L.syntax.copula });
const say = (L, t) => realize({ id: 'x', en: 'x', ...t }, langOf(L)).tokens;
const example = (L, en) => ids(copulaExamples(L).find(s => s.english === en).tokens);
const I = 'pronoun.first_person_singular', YOU = 'pronoun.second_person_singular', EXIST = 'verb.exist', V = { head: 'be:verb' };
const verbs = list => list.filter(id => id === BE || id === EXIST);

test('shares of the systems in each morphological type, and of "exist" with places', () => {
    for (const [morphology, shares] of Object.entries(COPULA_SHARES)) {
        assert.equal(Object.values(shares).reduce((a, b) => a + b, 0), 100, morphology);
        const N = 4000, count = {}; let exist = 0, missing = 0;
        for (let i = 0; i < N; i++) { const c = chooseCopula({ seed: `s${i}`, morphology }); count[c.system] = (count[c.system] ?? 0) + 1; if (['present', 'never'].includes(c.system)) { missing++; exist += c.place === 'exist'; } else assert.equal(c.place, 'be'); }
        for (const [k, p] of Object.entries(shares)) assert.ok(Math.abs((count[k] ?? 0) / N * 100 - p) < 2.5, `${morphology} ${k}: ${count[k]}`);
        assert.ok(Math.abs(exist / missing * 100 - PLACE_EXIST_SHARE) < 4, `${morphology}: ${exist} of ${missing}`);
    }
});

test('the verb of nouns, adjectives and places in each system', () => {
    for (const [system, place, input] of CASES) {
        const L = find(system, place, input), label = `${input.morphology} ${system} ${place}`, zero = ['present', 'never'].includes(system);
        assert.deepEqual(verbs(example(L, 'You are my friend.')), zero ? [] : [BE], label);
        assert.deepEqual(verbs(example(L, 'I am hungry.')), system === 'always' ? [BE] : [], label);
        assert.deepEqual(verbs(example(L, 'The dog is here.')), { be: [BE], exist: [EXIST], none: [] }[place], label);
        assert.deepEqual(verbs(ids(say(L, { S: { head: 'dog:noun' }, V, O: { adp: 'in:adposition', case: 'locative', np: { head: 'house:noun' } } }))), { be: [BE], exist: [EXIST], none: [] }[place], label);
        assert.deepEqual(verbs(ids(say(L, { initial: [{ head: 'interrogative.where' }], S: { head: 'dog:noun' }, V }))), { be: [BE], exist: [EXIST], none: [] }[place], label);
        assert.deepEqual(verbs(ids(say(L, { initial: [{ head: 'interrogative.who' }], S: { head: YOU }, V }))), zero ? [] : [BE], label);
        assert.equal(L.skippedSamples.length, 0, label);
    }
});

test('in the present system the copula comes back with a tense, and where a suffix needs a verb', () => {
    for (const input of [AGG, FUS]) {
        const L = find('present', 'exist', input), O = { head: 'hungry:adjective' };
        for (const tense of ['past', 'future']) assert.deepEqual(verbs(ids(say(L, { S: { head: I }, V, O, tense }))), [BE]);
        assert.deepEqual(verbs(ids(say(L, { S: { head: 'dog:noun' }, V, O: { head: 'here:adverb' }, tense: 'past' }))), [EXIST]);   // places: "exist" in every tense
        assert.deepEqual(verbs(ids(say(L, { S: { head: I }, V: { ...V, neg: true }, O }))), input === AGG ? [BE] : []);
        const not = L.lexicon.find(e => e.lemma === 'not' && e.pos === 'particle').id;
        assert.equal(ids(say(L, { S: { head: I }, V: { ...V, neg: true }, O })).includes(not), input === FUS);
        assert.deepEqual(verbs(ids(say(L, { V, O, mood: 'imperative' }))), [BE]);
        const because = ids(say(L, { S: { head: I }, V: { head: 'come:verb' }, adv: { conj: 'because:conjunction', clause: { S: { head: I }, V, O } } }));
        assert.equal(because.includes(BE), L.syntax.subordination.adverbial.mode === 'suffix');
        assert.deepEqual(verbs(ids(say(L, { S: { head: I }, V: { head: 'want:verb' }, comp: { control: true, clause: { V, O } } }))), [BE]);
    }
});

test('a subject pronoun is dropped with the copula and kept without it', () => {
    for (const input of [AGG, FUS]) {
        const zero = find('present', 'none', input), full = find('always', 'be', input);
        assert.deepEqual(example(zero, 'I am hungry.')[0], I);
        assert.ok(!example(zero, 'I was hungry.').includes(I));
        assert.ok(!example(full, 'I am hungry.').includes(I));
    }
});

test('"be" leaves the lexicon, the history and the irregular verbs only where it is never used', () => {
    for (const [system, place, input] of CASES) for (const branch of ['daughter', 'sister']) {
        const L = gen(find(system, place, input).input, branch), used = system !== 'never';
        assert.equal(L.lexicon.some(e => e.id === BE), used);
        assert.equal(L.history.lexicon.some(e => e.id === BE), used);
        if (!used) for (const s of [...L.samples, ...L.texts.flatMap(t => t.lines), ...L.semantics.idioms]) if (s.tokens) assert.ok(!ids(s.tokens).includes(BE));
    }
});

test('alternatives that do not take the same verb become whole clauses', () => {
    const index = buildIndex(vocabulary), O = { head: ['here:adverb', 'good:adjective'] };
    assert.deepEqual(copulaGroups({ V, O }, { system: 'nominal', place: 'be' }, index), [{ verb: 'be', heads: ['here:adverb'] }, { verb: 'none', heads: ['good:adjective'] }]);
    assert.equal(copulaGroups({ V, O }, { system: 'never', place: 'none' }, index).length, 1);
    const L = find('never', 'exist', ISO), [alts] = say(L, { S: { head: 'dog:noun' }, V, O });
    assert.deepEqual(alts.options.map(o => verbs(ids(o))), [[EXIST], []]);
    assert.ok(alts.options.every(o => ids(o).length === (verbs(ids(o)).length ? 3 : 2)));
    // times go with nouns
    assert.equal(copulaGroups({ V, O: { head: ['tonight:adverb', 'tomorrow:noun'] } }, { system: 'present', place: 'exist' }, index)[0].verb, 'none');
});

test('word order: "not" stands in the place of the verb', () => {
    for (const [order, want] of [['SVO', 'S-P'], ['SOV', 'SP-'], ['VSO', '-SP']]) {
        const L = find('never', 'none', { ...ISO, order }), out = ids(say(L, { S: { head: YOU }, V: { ...V, neg: true }, O: { head: 'friend:noun' } }));
        assert.equal(out.map(id => id === YOU ? 'S' : L.lexicon.find(e => e.id === id).lemma === 'not' ? '-' : 'P').join(''), want);
    }
});

test('a dictionary without "exist" says places like nouns; templates are not changed', () => {
    const index = buildIndex(vocabulary.filter(e => e.id !== EXIST));
    assert.equal(availableCopula({ system: 'never', place: 'exist' }, index).place, 'none');
    assert.equal(availableCopula({ system: 'never', place: 'exist' }, buildIndex(vocabulary)).place, 'exist');
    const t = Object.freeze({ id: 'x', en: 'x', S: Object.freeze({ head: 'dog:noun' }), V: Object.freeze({ ...V }), O: Object.freeze({ head: 'here:adverb' }) });
    realize(t, langOf(find('never', 'exist', ISO)));
    assert.equal(t.V.head, 'be:verb');
});

test('guide, tables, sentences, description and exports say how it is done', () => {
    for (const [system, place, input] of CASES) {
        const L = find(system, place, input), text = L.syntax.copulaText, label = `${system} ${place}`;
        const topic = buildGuide(L).sections.flatMap(s => s.topics).find(t => t.id === 'copula');
        assert.ok(topic.text && topic.local.includes(text) && topic.examples.length === (input === ISO ? 4 : 5) && topic.box.calque, label);
        assert.ok(grammarTablesHtml(L).includes('Saying “I am”') && samplesHtml(L).includes(text.slice(0, 20)));
        assert.ok(describeLanguage(L).sections.flatMap(s => (s.subsections ?? []).flatMap(x => x.paragraphs)).some(p => JSON.stringify(p).includes(text.slice(0, 20))), label);
        assert.ok(languageDocument(L).sections.some(s => s.title === 'Copula'));
        assert.ok(toMarkdown(languageDocument(L)).includes(text.slice(0, 20)));
        assert.deepEqual(JSON.parse(languageJson(L)).syntax.copula, { system, place });
    }
});
