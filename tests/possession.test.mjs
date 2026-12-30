import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { resolveSpec } from '../src/spec.js';
import { chooseAlienability } from '../src/syntax/alienability.js';
import { choosePossession, availablePossession, possessiveClause, POSSESSION_SHARES, HAVE } from '../src/syntax/possession.js';
import { buildIndex, possessionExamples, realize } from '../src/syntax/realize.js';
import { buildGuide } from '../src/grammar/guide.js';
import { grammarTablesHtml, samplesHtml } from '../src/ui/render.js';
import { describeLanguage } from '../src/description/describe.js';
import { languageDocument, toMarkdown, languageJson } from '../src/export.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const cache = new Map();
const gen = (input, branch = 'daughter') => { const k = JSON.stringify([input, branch]); if (!cache.has(k)) cache.set(k, generateLanguage(input, vocabulary, templates, derivations, { branch })); return cache.get(k); };
const choose = input => choosePossession(resolveSpec(input).spec);
const find = (strategy, input, ok = () => true) => { for (let i = 0; i < 2000; i++) { const x = { ...input, seed: `p${i}` }; if (choose(x) === strategy && ok(x)) return gen(x); } throw new Error(strategy); };
const BASE = { articles: 'none', order: 'SVO', relations: 'cases', caseSystem: 'extensive', gender: 'none', numerals: 'decimal', classifiers: 'none' };
const AGG = { ...BASE, morphology: 'agglutinative' }, FUS = { ...BASE, morphology: 'fusional' }, ISO = { articles: 'none', order: 'SVO', morphology: 'isolating' };
const flat = tokens => tokens.flatMap(t => t.kind === 'alts' ? t.options.flatMap(flat) : [t]);
const ids = tokens => flat(tokens).map(t => t.id);
const langOf = L => ({ spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes, lexicon: L.lexicon, numerals: L.numerals, info: L.syntax.information, possession: L.syntax.possession });
const example = (L, i) => possessionExamples(L)[i].tokens;           // 0: I have a dog; 1: the man has a dog; 2: ... does not have
const meanings = t => t.parts.map(p => p.meaning).filter(Boolean);
const DOG = 'dog', dogOf = (L, tokens) => flat(tokens).find(t => L.lexicon.find(e => e.id === t.id)?.lemma === DOG);
const lemmas = (L, tokens) => flat(tokens).map(t => L.lexicon.find(e => e.id === t.id)?.lemma);

test('shares of the strategies in each morphological type', () => {
    for (const [morphology, shares] of Object.entries(POSSESSION_SHARES)) {
        assert.equal(Object.values(shares).reduce((a, b) => a + b, 0), 100, morphology);
        const N = 4000, count = {};
        for (let i = 0; i < N; i++) { const s = choosePossession({ seed: `s${i}`, morphology }); count[s] = (count[s] ?? 0) + 1; }
        for (const [k, p] of Object.entries(shares)) assert.ok(Math.abs((count[k] ?? 0) / N * 100 - p) < 2.5, `${morphology} ${k}: ${count[k]}`);
    }
});

test('"have" is in the lexicon, the history and the irregular verbs only where it is used', () => {
    for (const strategy of ['have', 'dative', 'locative', 'genitive', 'comitative', 'topic']) for (const branch of ['daughter', 'sister']) {
        const first = find(strategy, AGG), L = gen(first.input, branch), used = strategy === 'have';
        assert.equal(L.syntax.possession, strategy);
        assert.equal(L.lexicon.some(e => e.id === HAVE), used, strategy);
        assert.equal(L.history.lexicon.some(e => e.id === HAVE), used, strategy);
        if (!used) assert.ok(!(HAVE in L.morphology.affixes.suppletion));
        for (const s of [...L.samples, ...L.texts.flatMap(t => t.lines), ...L.semantics.idioms]) if (s.tokens) assert.equal(ids(s.tokens).includes(HAVE) && !used, false);
        assert.equal(L.skippedSamples.length, 0);
    }
});

test('agglutinative languages: marks, agreement and order of each strategy', () => {
    const dative = find('dative', AGG), locative = find('locative', AGG), genitive = find('genitive', AGG, x => chooseAlienability(resolveSpec(x).spec) === 'none'), comitative = find('comitative', AGG), have = find('have', AGG);
    for (const [L, c, adp] of [[dative, 'dative', 'to'], [locative, 'locative', 'at']]) {
        assert.deepEqual(lemmas(L, example(L, 0)), [adp, 'me', 'exist', DOG]);           // where "have" has subject, verb and object
        assert.deepEqual(lemmas(L, example(L, 1)), ['man', 'exist', DOG]);
        assert.ok(meanings(flat(example(L, 1))[0]).includes(c));
        assert.ok(!meanings(dogOf(L, example(L, 1))).includes('accusative'));
    }
    assert.deepEqual(lemmas(genitive, example(genitive, 0)), [DOG, 'exist']);
    assert.ok(meanings(dogOf(genitive, example(genitive, 0))).includes('poss.1.singular'));
    assert.deepEqual(lemmas(genitive, example(genitive, 1)), [DOG, 'man', 'exist']);
    assert.deepEqual(lemmas(comitative, example(comitative, 0)), ['exist', DOG]);        // the subject is the possessor: the pronoun is dropped
    assert.ok(meanings(flat(example(comitative, 0))[0]).includes('1.singular'));
    assert.ok(meanings(dogOf(comitative, example(comitative, 0))).includes('instrumental'));
    assert.deepEqual(lemmas(have, example(have, 1)), ['man', 'have', DOG]);
    assert.ok(meanings(dogOf(have, example(have, 1))).includes('accusative'));
});

test('the topic comes first in every word order, with the marker if the language has one', () => {
    for (const order of ['SVO', 'SOV', 'VSO', 'VOS', 'OSV', 'OVS']) {
        const L = find('topic', { ...ISO, order }), marker = L.syntax.information.topic === 'particle' ? ['topic marker'] : [];
        const rest = order.replace('O', '').split('').map(k => k === 'S' ? DOG : 'exist');
        assert.deepEqual(lemmas(L, example(L, 1)), ['man', ...marker, ...rest], order);
    }
});

test('dative in a verb-first and in an object-first language', () => {
    for (const [order, want] of [['VSO', ['exist', 'to', 'man', DOG]], ['SOV', ['man', 'to', DOG, 'exist']], ['OVS', [DOG, 'exist', 'man', 'to']]]) {
        const L = find('dative', { ...ISO, order });
        assert.deepEqual(lemmas(L, example(L, 1)), want, order);
    }
});

test('a counted subject is plural for the verb, or dual; not with classifiers', () => {
    for (const strategy of ['have', 'dative', 'topic']) {
        const L = find(strategy, { ...AGG, number: 'singular-plural-dual' }), lang = langOf(L);
        const verb = num => flat(realize({ id: 'x', en: 'x', S: { head: 'dog:noun', num }, V: { head: 'exist:verb' } }, lang).tokens).find(t => t.id === 'verb.exist');
        assert.ok(!meanings(verb(1)).some(m => /plural|dual/.test(m)));
        assert.ok(meanings(verb(3)).includes('3.plural'));
        assert.ok(meanings(verb(2)).some(m => /^3\.(dual|plural)$/.test(m)));
    }
    const dative = find('dative', AGG), children = dative.samples.find(s => s.english.startsWith('We have [three'));
    assert.ok(meanings(flat(children.tokens).find(t => t.id === 'verb.exist')).includes('3.plural'));
});

test('clauses with a gap, without a possessed thing, with another possessor, and commands', () => {
    const I = { head: 'pronoun.first_person_singular' }, dog = { head: 'dog:noun' }, V = { head: 'have:verb' };
    assert.equal(possessiveClause({ V, O: dog }, 'dative', 'S').gap, null);              // "the man who has a dog": the subject is the dog
    assert.equal(possessiveClause({ S: I, V }, 'dative', 'O').gap, 'S');                 // "the dog that I have"
    assert.equal(possessiveClause({ S: I, V }, 'genitive', 'O').strategy, 'locative');
    assert.equal(possessiveClause({ S: I, V, O: { ...dog, poss: 'your:determiner' } }, 'genitive').strategy, 'locative');
    assert.equal(possessiveClause({ V, O: dog, mood: 'imperative' }, 'dative').strategy, 'comitative');
    assert.equal(possessiveClause({ S: I, V, O: { ...dog, det: 'indefinite' } }, 'genitive').template.S.det, undefined);
    const t = Object.freeze({ S: I, V, O: dog }); possessiveClause(t, 'topic');           // templates are shared: never changed in place
    assert.deepEqual(t, { S: I, V, O: dog });
});

test('a dictionary without "exist" keeps "have"', () => {
    const index = buildIndex(vocabulary.filter(e => e.id !== 'verb.exist'));
    assert.equal(availablePossession('topic', index), 'have');
    assert.equal(availablePossession('topic', buildIndex(vocabulary)), 'topic');
});

test('guide, tables, sentences, description and exports say how it is done', () => {
    for (const [strategy, input] of [['have', FUS], ['dative', FUS], ['locative', AGG], ['genitive', AGG], ['comitative', ISO], ['topic', ISO]]) {
        const L = find(strategy, input), text = L.syntax.possessionText;
        const topic = buildGuide(L).sections.flatMap(s => s.topics).find(t => t.id === 'having');
        assert.ok(topic.text && topic.local.includes(text) && topic.examples.length === 3 && topic.box.calque, strategy);
        assert.ok(grammarTablesHtml(L).includes('Saying “I have”') && samplesHtml(L).includes('morph-note'));
        assert.ok(describeLanguage(L).sections.flatMap(s => (s.subsections ?? []).flatMap(x => x.paragraphs)).some(p => JSON.stringify(p).includes(text.slice(0, 40))), strategy);
        assert.ok(languageDocument(L).sections.some(s => s.title === 'Predicative possession'));
        assert.ok(toMarkdown(languageDocument(L)).includes(text.slice(0, 40)));
        assert.equal(JSON.parse(languageJson(L)).syntax.possession, strategy);
    }
});
