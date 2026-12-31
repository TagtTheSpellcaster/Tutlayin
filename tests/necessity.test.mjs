import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { resolveSpec } from '../src/spec.js';
import { chooseAuxiliaries, FUTURE_VERB, NEGATIVE_VERB, MUST } from '../src/syntax/auxiliaries.js';
import { chooseQuestions } from '../src/syntax/questions.js';
import { chooseCopula } from '../src/syntax/copula.js';
import { necessityExamples } from '../src/syntax/realize.js';
import { compose, changeSentence } from '../src/compose/sentence.js';
import { formHtml } from '../src/compose/form.js';
import { verbGroup } from '../src/compose/english.js';
import { wordsOf } from '../src/compose/words.js';
import { buildGuide } from '../src/grammar/guide.js';
import { grammarTablesHtml, samplesHtml } from '../src/ui/render.js';
import { describeLanguage } from '../src/description/describe.js';
import { languageDocument, toMarkdown, languageJson } from '../src/export.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const everything = { byId: { has: () => true } }, NEED = 'action.need', SLEEP = 'verb.sleep';
const cache = new Map();
const gen = (input, words = vocabulary) => { const k = JSON.stringify(input) + words.length; if (!cache.has(k)) cache.set(k, generateLanguage(input, words, templates, derivations)); return cache.get(k); };
const find = (input, f) => {
    for (let i = 0; i < 20000; i++) { const x = { ...input, seed: `n${i}` }, spec = resolveSpec(x).spec; if (f(chooseAuxiliaries(spec, everything, 'have'), spec)) return gen(x); }
    throw new Error('no such language');
};
const plain = { articles: 'none', order: 'SVO', adjPosition: 'before', gender: 'none', number: 'singular-plural', relations: 'cases' };
const AGG = { ...plain, morphology: 'agglutinative' }, FUS = { ...plain, morphology: 'fusional' }, ISO = { ...plain, morphology: 'isolating' };
const WE = { ref: 'pronoun.first_person_plural' }, YOU = { ref: 'pronoun.second_person_singular' };
const said = (L, more = {}) => { const r = compose({ S: WE, verb: SLEEP, must: true, ...more }, L); assert.deepEqual(r.problems, []); return r; };
const ids = r => r.tokens.map(t => t.id).filter(x => !x.startsWith('pronoun.')), kinds = t => t.parts.map(p => p.kind), finite = t => kinds(t).some(k => ['agreement', 'fused'].includes(k));

test('"need" and "must" are in every language, unless the dictionary has lost them', () => {
    for (const genre of ['none', 'war', 'fey', 'machine', 'marine', 'nomad']) {
        const L = gen({ genre, seed: 'n1' });
        for (const id of [NEED, MUST]) assert.equal(L.lexicon.filter(e => e.id === id).length, 1, `${genre} ${id}`);
        assert.ok(L.history.lexicon.some(w => w.id === NEED));
        assert.equal(compose({ S: WE, verb: NEED, neg: true, sub: { kind: 'want', clause: { verb: SLEEP } } }, L).english.replace(/ \(.*\)$/, ''), 'We do not need to sleep.');
    }
    const without = gen({ genre: 'war', seed: 'n1' }, vocabulary.filter(e => e.id !== NEED && e.id !== MUST));
    assert.ok(!without.lexicon.some(e => e.id === NEED || e.id === MUST));
    assert.match(compose({ S: WE, verb: SLEEP, must: true }, without).problems[0], /no word for “must”/);
    assert.equal(necessityExamples(without).length, 0);
});

test('the draw of necessity does not move the others', () => {
    // what 2.1.0 drew for these seeds
    const drawn = s => Object.entries(chooseAuxiliaries({ seed: s, morphology: 'fusional' }, everything, 'have')).filter(([f, x]) => x && f !== 'necessity').map(([f, x]) => `${f}:${x.split('.')[1]}`).join(' ');
    assert.deepEqual(['a', 'b', 'c', 'd', 'e', 'f'].map(drawn), ['perfect:have progressive:stay ability:can', 'perfect:have progressive:be negation:negative_verb', 'perfect:have', 'perfect:have progressive:stay ability:can', 'ability:can', 'progressive:stay']);
});

test('"must not" forbids: future, necessity, negation, ability from the outside, and one finite verb', () => {
    const word = gen({ ...ISO, seed: 'must' });
    assert.deepEqual(ids(said(word, { neg: true, can: true })), [MUST, 'logic.not', 'function.can', SLEEP]);
    for (const order of ['SVO', 'SOV']) {
        const inOrder = list => order === 'SVO' ? list : [...list].reverse();
        const F = find({ ...FUS, order }, a => a.necessity && a.ability && !a.negation && !a.future), both = said(F, { neg: true, can: true });
        assert.deepEqual(ids(both).filter(x => x !== 'logic.not'), inOrder([MUST, 'function.can', SLEEP]));
        assert.deepEqual(both.tokens.filter(finite).map(t => t.id), [MUST]);
        const N = find({ ...FUS, order }, a => a.necessity && a.negation), never = said(N, { neg: true });
        assert.deepEqual(ids(never), inOrder([MUST, NEGATIVE_VERB, SLEEP])); assert.deepEqual(never.tokens.filter(finite).map(t => t.id), [MUST]);
        const later = said(find({ ...AGG, order }, a => a.necessity && a.future === FUTURE_VERB && !a.negation), { tense: 'future', neg: true });
        assert.deepEqual(ids(later), inOrder([FUTURE_VERB, MUST, SLEEP]));
        assert.deepEqual(later.tokens.filter(t => kinds(t).includes('negation')).map(t => t.id), [SLEEP], 'the negation is on what is forbidden');
        const particle = said(find({ ...AGG, order }, a => !a.necessity && !a.negation && !a.future), { tense: 'past', neg: true });
        assert.deepEqual(ids(particle), [MUST, SLEEP]); assert.ok(finite(particle.tokens.at(-1)) && kinds(particle.tokens.at(-1)).includes('negation'));
    }
});

test('inversion moves "must" alone; "must" brings the copula back', () => {
    const L = find(FUS, (a, spec) => a.necessity && chooseQuestions(spec, chooseCopula(spec)).system === 'inversion');
    assert.deepEqual(said(L, { type: 'yesno', S: YOU }).tokens.map(t => t.id), [MUST, YOU.ref, SLEEP]);
    const C = find(FUS, (a, spec) => a.necessity && chooseCopula(spec).system === 'present'), good = { S: YOU, verb: 'verb.be', pred: { kind: 'quality', ref: 'adjective.good' } };
    assert.ok(!said(C, { ...good, must: false }).tokens.some(t => t.id === 'verb.be'));
    assert.ok(said(C, good).tokens.some(t => t.id === 'verb.be'));
});

test('the English of "must": "have to" and "not allowed to" where it has no form', () => {
    const say = (more, options) => { const { finite: f, rest } = verbGroup({ verb: 'go', must: true, ...more }, options); return [f, rest].filter(Boolean).join(' '); }, asks = { support: true };
    for (const [more, english, options] of [
        [{}, 'must go'], [{ neg: true }, 'must not go'], [{ adverb: 'never' }, 'must never go'], [{ can: true }, 'must be able to go'], [{ verb: 'be' }, 'must be'], [{}, 'must go', asks],
        [{ tense: 'past' }, 'had to go'], [{ tense: 'past' }, 'did have to go', asks], [{ tense: 'past', neg: true }, 'was not allowed to go'], [{ tense: 'past', neg: true, plural: true }, 'were not allowed to go', asks],
        [{ tense: 'past', adverb: 'always' }, 'always had to go'], [{ tense: 'past', adverb: 'never' }, 'was never allowed to go'], [{ tense: 'past', can: true }, 'had to be able to go'],
        [{ tense: 'future' }, 'will have to go'], [{ tense: 'future', neg: true }, 'will not be allowed to go'], [{ tense: 'future', adverb: 'always' }, 'will always have to go'], [{ tense: 'would' }, 'would have to go'],
        [{ tense: 'pluperfect' }, 'had had to go'], [{ tense: 'pluperfect', neg: true }, 'had not been allowed to go'], [{ aspect: 'perfect' }, 'has to have gone'], [{ aspect: 'progressive', person: 1 }, 'have to be going'], [{ aspect: 'perfect' }, 'does have to have gone', asks]
    ]) assert.equal(say(more, options), english);
    const L = gen({ genre: 'none', seed: 'n1' }), reported = compose({ S: { ref: 'pronoun.third_person_singular_male' }, verb: 'verb.know', tense: 'past', sub: { kind: 'that', same: true, clause: { verb: SLEEP, must: true } } }, L);
    assert.equal(reported.english, 'He knew that he had to sleep.');
});

test('the form has "must" where it has "can"; the auxiliaries are no verbs to choose', () => {
    const L = find(FUS, a => a.necessity && a.ability && a.future === FUTURE_VERB), s = said(L).sentence;
    assert.match(formHtml(s, L), /data-path="must" checked/);
    assert.equal(changeSentence(s, { path: 'must', value: false }, L).sentence.must, undefined);
    for (const type of ['command', 'wish']) { const r = said(L, { type }); assert.equal(r.sentence.must, undefined); assert.doesNotMatch(formHtml(r.sentence, L), /data-path="must"/); }
    const want = said(L, { must: false, verb: 'verb.want', sub: { kind: 'want', clause: { verb: SLEEP, must: true } } }); assert.equal(want.sentence.sub.clause.must, undefined);
    assert.ok(!wordsOf(L).lists.verb.some(e => e.auxiliary) && wordsOf(L).lists.verb.some(e => e.id === NEED));
});

test('guide, tables, description, texts and exports show necessity in every type', () => {
    const own = [gen({ ...ISO, seed: 'must' }), find(FUS, a => a.necessity), find(AGG, a => !a.necessity)];
    for (const L of own) {
        const t = buildGuide(L).sections.flatMap(s => s.topics).find(x => x.id === 'necessity');
        assert.equal(t.examples.length, L.morphology.affixes.verb ? 5 : 4); assert.ok(t.text && t.box);
        for (const page of [grammarTablesHtml(L), samplesHtml(L), JSON.stringify(describeLanguage(L)), toMarkdown(languageDocument(L, 'x')), languageJson(L)]) assert.match(page, /With “not” it forbids/);
        assert.equal(L.lexicon.find(e => e.id === MUST).pos, L.syntax.auxiliaries.necessity ? 'verb' : 'particle');
    }
    assert.match(own[1].syntax.auxiliariesText, /necessity with the verb “must”/);
});
