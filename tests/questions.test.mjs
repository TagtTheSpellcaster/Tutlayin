import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { resolveSpec } from '../src/spec.js';
import { chooseQuestions, usesParticle, usesSuffix, QUESTION_SHARES, POSITION_SHARES, QUESTION_PARTICLE as Q } from '../src/syntax/questions.js';
import { chooseCopula } from '../src/syntax/copula.js';
import { realize, questionExamples, tokenText } from '../src/syntax/realize.js';
import { buildGuide } from '../src/grammar/guide.js';
import { grammarTablesHtml, samplesHtml } from '../src/ui/render.js';
import { describeLanguage } from '../src/description/describe.js';
import { languageDocument, toMarkdown, languageJson } from '../src/export.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const cache = new Map();
const gen = input => { const k = JSON.stringify(input); if (!cache.has(k)) cache.set(k, generateLanguage(input, vocabulary, templates, derivations)); return cache.get(k); };
const draw = input => { const { spec } = resolveSpec(input); return chooseQuestions(spec, chooseCopula(spec)); };
const find = (test, input, also = () => true) => { for (let i = 0; i < 5000; i++) { const x = { ...input, seed: `q${i}` }; if (test(draw(x)) && also(chooseCopula(resolveSpec(x).spec))) return gen(x); } throw new Error('no such language'); };
const plain = { articles: 'none', order: 'SVO', adjPosition: 'before' };
const ISO = { ...plain, morphology: 'isolating' }, AGG = { ...plain, morphology: 'agglutinative', relations: 'cases', gender: 'none', number: 'singular-plural' }, FUS = { ...plain, morphology: 'fusional', gender: 'none' };
const partsOf = L => ({ ...L.syntax, spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes, lexicon: L.lexicon, numerals: L.numerals, info: L.syntax.information });
const clause = (L, t) => realize({ id: 'x', en: 'x', ...t }, partsOf(L)).tokens;
const ids = tokens => tokens.map(t => t.id);
const YOU = { head: 'pronoun.second_person_singular' }, SEE = { S: { head: 'dog:noun' }, V: { head: 'see:verb' }, O: { head: 'man:noun' } }, HUNGRY = { S: YOU, V: { head: 'be:verb' }, O: { head: 'hungry:adjective' } };
const ask = (L, t) => clause(L, { q: 'yesno', ...t });
const is = (system, position) => q => q.system === system && (!position || q.position === position);

test('shares of the systems by morphological type and of the places of the particle', () => {
    for (const shares of [...Object.values(QUESTION_SHARES), ...Object.values(POSITION_SHARES)]) assert.equal(Object.values(shares).reduce((a, b) => a + b, 0), 100);
    const N = 6000, near = (n, total, share, what) => assert.ok(Math.abs(n / total * 100 - share) < 2.7, `${what}: ${n} of ${total}`);
    for (const [morphology, shares] of Object.entries(QUESTION_SHARES)) for (const order of ['SVO', 'SOV']) {
        const count = {}, places = {};
        for (let i = 0; i < N; i++) {
            const q = chooseQuestions({ seed: `s${i}`, morphology, order }, { system: 'always' });
            count[q.system] = (count[q.system] ?? 0) + 1;
            assert.equal(!!q.position, usesParticle(q));
            if (q.position) places[q.position] = (places[q.position] ?? 0) + 1;
        }
        const moved = order === 'SVO' ? 0 : shares.inversion;          // no inversion there: the particle instead
        for (const [k, share] of Object.entries(shares)) near(count[k] ?? 0, N, k === 'particle' ? share + moved : k === 'inversion' ? share - moved : share, `${morphology} ${order} ${k}`);
        const total = Object.values(places).reduce((a, b) => a + b, 0);
        for (const [k, share] of Object.entries(POSITION_SHARES[order === 'SVO' ? 'verbFirst' : 'objectFirst'])) near(places[k], total, share, `${order} ${k}`);
    }
});

test('no inversion where the copula can be left out', () => {
    for (let i = 0; i < 1500; i++) assert.notEqual(chooseQuestions({ seed: `s${i}`, morphology: 'fusional', order: 'SVO' }, { system: 'present' }).system, 'inversion');
});

test('the particle stands first, last or after the first phrase; a greeting is not part of the clause', () => {
    for (const [position, at] of [['initial', 0], ['second', 1], ['final', 3]]) {
        const L = find(is('particle', position), ISO), statement = ids(clause(L, SEE)), question = ids(ask(L, SEE));
        assert.equal(question.indexOf(Q), at);
        assert.deepEqual(question.filter(x => x !== Q), statement);
        const greeted = ids(ask(L, { initial: [{ head: 'hello:particle' }], ...SEE }));
        assert.equal(greeted.indexOf(Q), at + 1, position);
    }
    const long = find(is('particle', 'second'), { ...ISO, adjPosition: 'before' });
    assert.equal(ids(ask(long, { ...SEE, S: { head: 'dog:noun', adj: 'good:adjective' } })).indexOf(Q), 2);          // after the whole phrase
});

test('a sentence of one word has the second place at its end', () => {
    const L = find(is('particle', 'second'), AGG);
    assert.deepEqual(ids(ask(L, { S: YOU, V: { head: 'understand:verb' } })).slice(1), [Q]);
});

test('the suffix closes the verb, brings back the copula and is unlike any other ending', () => {
    for (const system of ['suffix', 'both']) {
        const L = find(is(system), AGG, c => c.system === 'present'), { question, comparative, ...rest } = L.morphology.affixes;
        const verb = ask(L, SEE).find(t => t.id === 'verb.see');
        assert.deepEqual([verb.parts.at(-1).kind, verb.parts.at(-1).meaning], ['question', 'question']);
        assert.equal(ids(ask(L, SEE)).includes(Q), system === 'both');
        assert.ok(!clause(L, SEE).some(t => t.parts.some(p => p.kind === 'question')));
        assert.ok(!ids(clause(L, HUNGRY)).includes('verb.be') && ids(ask(L, HUNGRY)).includes('verb.be'));
        assert.ok(question && !JSON.stringify(rest).includes(`"${question}"`) && !L.lexicon.some(e => e.form === question));
        assert.ok(L.morphology.affixes.history.proto.question);
    }
});

test('intonation only: the words of the statement', () => {
    for (const input of [ISO, AGG, FUS]) { const L = find(is('intonation'), input); for (const t of [SEE, HUNGRY]) assert.equal(tokenText(ask(L, t)), tokenText(clause(L, t))); }
});

test('inversion: the verb comes first and the subject pronoun is said', () => {
    const L = find(is('inversion'), FUS);
    assert.deepEqual(ids(clause(L, SEE)), ['nature.dog', 'verb.see', ids(clause(L, SEE))[2]]);
    assert.deepEqual(ids(ask(L, SEE)).slice(0, 2), ['verb.see', 'nature.dog']);
    assert.ok(!ids(clause(L, HUNGRY)).includes(YOU.head));
    assert.deepEqual(ids(ask(L, HUNGRY)).slice(0, 2), ['verb.be', YOU.head]);
});

test('the particle is in the lexicon only where yes/no questions use it, and question words take it only there', () => {
    for (const [want, input] of [[is('intonation'), ISO], [is('suffix'), AGG], [is('inversion'), FUS], [is('particle'), ISO], [is('both'), AGG]]) {
        const L = find(want, input), uses = usesParticle(L.syntax.questions);
        assert.equal(L.lexicon.some(e => e.id === Q), uses);
        assert.equal(L.history.lexicon.some(e => e.id === Q), uses);
        if (!uses) assert.equal(L.syntax.local.wh.particle, false);
        assert.equal(!!L.morphology.affixes.question, usesSuffix(L.syntax.questions));
        assert.equal(L.skippedSamples.length, 0);
    }
});

test('a dictionary without the particle leaves the rest of the system', () => {
    const without = vocabulary.filter(e => e.id !== Q);
    for (const [want, input, left] of [[is('particle'), ISO, 'intonation'], [is('both'), AGG, 'suffix']]) {
        const { seed } = find(want, input).spec, L = generateLanguage({ ...input, seed }, without, templates, derivations);
        assert.equal(L.syntax.questions.system, left);
        assert.equal(L.skippedSamples.length, 0);
    }
});

test('every page and export shows how questions are made', () => {
    for (const [want, input] of [[is('particle', 'second'), ISO], [is('suffix'), AGG], [is('both'), AGG], [is('intonation'), AGG], [is('inversion'), FUS]]) {
        const L = find(want, input), text = L.syntax.questionsText, guide = buildGuide(L), t = guide.sections[2].topics.find(x => x.id === 'questions');
        assert.equal(questionExamples(L).length, 6);
        assert.ok(t.text && t.local.includes(text) && t.examples.length >= 8);
        const marked = usesParticle(L.syntax.questions) || usesSuffix(L.syntax.questions);
        assert.equal(/\bQ\b/.test(t.examples.slice(0, 6).flatMap(e => e.words.map(w => w.gloss)).join(' ')), marked);
        assert.match(grammarTablesHtml(L), /class="card questions"/);
        for (const page of [samplesHtml(L), JSON.stringify(describeLanguage(L)), toMarkdown(languageDocument(L)), languageJson(L)]) assert.ok(page.includes(text), L.syntax.questions.system);
    }
});
