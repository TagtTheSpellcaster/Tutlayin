import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { resolveSpec } from '../src/spec.js';
import { choosePasts, PAST_SHARES, REMOTE, TODAY, tensesOf } from '../src/morphology/pasts.js';
import { chooseAuxiliaries, AUXILIARY_SHARES, FUNCTIONS, NEGATIVE_VERB, FUTURE_VERB } from '../src/syntax/auxiliaries.js';
import { chooseQuestions } from '../src/syntax/questions.js';
import { chooseCopula } from '../src/syntax/copula.js';
import { chooseLocal } from '../src/syntax/local.js';
import { inflect } from '../src/morphology/inflect.js';
import { personCells } from '../src/morphology/affixes.js';
import { realize, auxiliaryExamples } from '../src/syntax/realize.js';
import { buildGuide } from '../src/grammar/guide.js';
import { grammarTablesHtml, samplesHtml } from '../src/ui/render.js';
import { describeLanguage } from '../src/description/describe.js';
import { languageDocument, toMarkdown, languageJson } from '../src/export.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const everything = { byId: { has: () => true } };
const cache = new Map();
const gen = input => { const k = JSON.stringify(input); if (!cache.has(k)) cache.set(k, generateLanguage(input, vocabulary, templates, derivations)); return cache.get(k); };
// the first seed whose draws pass the test; f gets the auxiliaries and the degrees of the past
const find = (input, f) => {
    for (let i = 0; i < 20000; i++) {
        const x = { ...input, seed: `x${i}` }, spec = resolveSpec(x).spec;
        if (f(chooseAuxiliaries(spec, everything, 'have'), choosePasts(spec), spec)) return gen(x);
    }
    throw new Error('no such language');
};
const plain = { articles: 'none', order: 'SVO', adjPosition: 'before', gender: 'none', number: 'singular-plural', relations: 'cases' };
const AGG = { ...plain, morphology: 'agglutinative' }, FUS = { ...plain, morphology: 'fusional' }, ISO = { ...plain, morphology: 'isolating' };
const partsOf = L => ({ ...L.syntax, spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes, lexicon: L.lexicon, numerals: L.numerals, info: L.syntax.information });
const say = (L, t) => { const r = realize({ id: 'x', en: 'x', ...t }, partsOf(L)); assert.ok(r.tokens, JSON.stringify(r)); return r.tokens; };
const ids = tokens => tokens.map(t => t.id), kinds = w => w.parts.map(p => p.kind), bare = w => w.parts.every(p => ['stem', 'object', 'voice'].includes(p.kind));
const P = 'pronoun.', I = { head: `${P}first_person_singular` }, YOU = { head: `${P}second_person_singular` }, YOU_O = { head: `${P}second_person_singular_object` }, DOG = { head: 'dog:noun' }, EAT = { head: 'eat:verb' };
const neg = { neg: true }, can = { aux: 'can:particle' }, perfect = { aspect: 'perfect' }, progressive = { aspect: 'progressive' };
const none = a => FUNCTIONS.every(f => !a[f]);

test('shares of the pasts and of the auxiliaries', () => {
    const N = 8000, near = (n, share, what) => assert.ok(Math.abs(n / N * 100 - share) < 2.5, `${what}: ${n} of ${N}, expected ${share}%`);
    for (const morphology of ['agglutinative', 'fusional']) {
        const specs = Array.from({ length: N }, (_, i) => ({ seed: `s${i}`, morphology })), pasts = specs.map(choosePasts), aux = specs.map(s => chooseAuxiliaries(s, everything, 'have'));
        for (const [system, share] of Object.entries(PAST_SHARES[morphology])) near(pasts.filter(x => x === system).length, share, `${morphology} ${system}`);
        for (const [f, share] of Object.entries(AUXILIARY_SHARES[morphology])) near(aux.filter(x => x[f]).length, share, `${morphology} ${f}`);
        assert.ok(specs.every(s => { const a = chooseAuxiliaries(s, everything, 'dative'); return !(a.perfect === 'verb.be' && a.progressive === 'verb.be') && a.perfect !== 'verb.have'; }), 'perfect and progressive never have the same verb');
    }
    assert.equal(choosePasts({ seed: 'a', morphology: 'isolating' }), null);
    assert.ok(none(chooseAuxiliaries({ seed: 'a', morphology: 'isolating' }, everything, 'have')));
});

test('further pasts: endings of their own, all different, with the past stem of irregular verbs', () => {
    for (const [input, system] of [[AGG, 'two'], [AGG, 'three'], [FUS, 'two']]) {
        const L = find(input, (a, p) => p === system), { affixes, model } = L.morphology, m = { spec: L.spec, model, affixes }, v = affixes.verb;
        assert.equal(L.syntax.pasts, system);
        assert.deepEqual(tensesOf(v).filter(t => t !== 'future'), system === 'three' ? ['present', TODAY, 'past', REMOTE] : ['present', 'past', REMOTE]);
        const eat = L.lexicon.find(e => e.id === 'verb.eat'), forms = tensesOf(v).map(tense => inflect(eat, { tense, person: 1, number: 'singular' }, m).form);
        assert.equal(new Set(forms).size, forms.length, forms.join(' '));
        if (v.fused) assert.deepEqual(Object.keys(v.fused[REMOTE]).sort(), personCells(L.spec, affixes).sort());
        for (const [id, s] of Object.entries(affixes.suppletion)) if (s.past) {
            const r = inflect(L.lexicon.find(e => e.id === id), { tense: REMOTE, person: 3, number: 'singular' }, m);
            assert.ok(r.parts[0].text === s.past && r.parts.length > 1, `${id}: ${r.form}`);
        }
    }
});

test('stories are told in the remote past, "yesterday" takes the recent one, one past takes no notice', () => {
    const tenses = tokens => tokens.flatMap(t => t.kind === 'alts' ? t.options.flatMap(tenses) : (t.parts ?? []).filter(p => ['tense', 'fused'].includes(p.kind)).map(p => p.meaning.split('.')[0]));
    const L = find(AGG, (a, p) => p === 'two'), story = L.texts.find(t => t.kind === 'narrative').lines.flatMap(l => tenses(l.tokens));
    assert.ok(story.includes(REMOTE) && !story.includes('past'), story.join(' '));
    assert.deepEqual([...new Set(tenses(L.samples.find(s => s.english.startsWith('Yesterday')).tokens))], ['past']);
    const one = find(AGG, (a, p) => p === 'one');
    assert.ok(one.texts.every(t => t.lines.every(l => !tenses(l.tokens).includes(REMOTE))));
    assert.deepEqual(say(one, { S: DOG, V: EAT, tense: 'past', distance: 'remote' }), say(one, { S: DOG, V: EAT, tense: 'past' }));
});

test('an auxiliary carries tense and person, the main verb is bare; before it in VO, after it in OV', () => {
    for (const morphology of ['agglutinative', 'fusional']) for (const order of ['SVO', 'SOV']) {
        const L = find({ ...plain, morphology, order }, a => a.perfect && a.progressive && a.ability && !a.negation), a = L.syntax.auxiliaries, inOrder = list => order === 'SVO' ? list : list.reverse();
        for (const [aspect, verb] of [[perfect, a.perfect], [progressive, a.progressive]]) {
            const said = say(L, { S: I, V: { ...EAT, ...aspect }, tense: 'past' });
            assert.deepEqual(ids(said), inOrder([verb, 'verb.eat']));
            const [helper, main] = inOrder([...said]);
            assert.ok(bare(main) && kinds(helper).some(k => ['tense', 'fused'].includes(k)), `${morphology} ${order}`);
        }
        const both = say(L, { S: I, V: { ...EAT, ...can, ...perfect } }), verbs = both.filter(t => t.id !== 'logic.not');
        assert.deepEqual(ids(verbs), inOrder(['function.can', a.perfect, 'verb.eat']));
        assert.equal(verbs.filter(t => kinds(t).some(k => ['agreement', 'fused'].includes(k))).length, 1, 'one finite verb');
    }
});

test('future: an auxiliary in the present, no ending of the future left', () => {
    for (const [input, own] of [[AGG, true], [FUS, false]]) {
        const L = find(input, a => a.future && (a.future === FUTURE_VERB) === own && !a.ability), { affixes } = L.morphology;
        assert.ok(!tensesOf(affixes.verb).includes('future') && affixes.classOverlays.verb.every(o => !o || !('future' in (o.tense ?? o.fused))));
        assert.ok(Object.values(affixes.suppletion).every(s => !s.future));
        const said = say(L, { S: I, V: EAT, tense: 'future' });
        assert.deepEqual(ids(said), [L.syntax.auxiliaries.future, 'verb.eat']);
        assert.ok(bare(said[1]) && !said[0].parts.some(p => /future|past/.test(p.meaning ?? '')));
        assert.equal(L.lexicon.some(e => e.id === FUTURE_VERB), own);
    }
});

test('negative verb: takes the endings, says the negation without "be", takes the imperative', () => {
    const L = find(AGG, (a, p, spec) => a.negation && !a.ability && chooseCopula(spec).system === 'present' && chooseLocal(spec).prohibitive === 'negation');
    assert.ok(!L.lexicon.some(e => e.id === 'logic.not') && L.lexicon.some(e => e.id === NEGATIVE_VERB) && !L.morphology.affixes.verb.negation);
    assert.deepEqual(ids(say(L, { S: I, V: { head: 'be:verb', ...neg }, O: { head: 'hungry:adjective' } })), [I.head, NEGATIVE_VERB, 'quality.hungry'].map((x, i) => i === 2 ? L.lexicon.find(e => e.lemma === 'hungry').id : x));
    const cannot = say(L, { S: YOU, V: { ...EAT, ...neg, ...can } });
    assert.deepEqual(ids(cannot), [NEGATIVE_VERB, 'verb.eat']);
    assert.ok(kinds(cannot[0]).includes('agreement') && kinds(cannot[1]).includes('potential') && !kinds(cannot[1]).includes('agreement'));
    const order = say(L, { mood: 'imperative', V: { ...EAT, ...neg } });
    assert.ok(kinds(order[0]).includes('mood') && bare(order[1]));
});

test('inversion moves the auxiliary alone', () => {
    const L = find(FUS, (a, p, spec) => a.ability && !a.negation && chooseQuestions(spec, chooseCopula(spec)).system === 'inversion');
    const asked = ids(say(L, { q: 'yesno', S: YOU, V: { head: 'help:verb', ...can }, O: { head: `${P}first_person_singular_object` } }));
    assert.deepEqual(asked.slice(0, 3), ['function.can', YOU.head, 'verb.help']);
    assert.deepEqual(ids(say(L, { q: 'yesno', S: YOU, V: EAT })).slice(0, 2), ['verb.eat', YOU.head], 'without an auxiliary the verb moves, as before');
});

test('a verb that depends on "want" is a bare stem in every type', () => {
    for (const input of [AGG, FUS, ISO]) {
        const L = gen({ ...input, seed: 'want' }), said = say(L, { S: I, V: { head: 'want:verb' }, comp: { control: true, clause: { V: { head: 'see:verb' }, O: YOU_O } } }), see = said.find(t => t.id === 'verb.see');
        assert.ok(bare(see), JSON.stringify(see.parts));
        if (input !== ISO) assert.ok(!bare(said.find(t => t.id === 'verb.want')));
    }
});

test('guide, tables, description and exports show pasts and auxiliaries; no sentence is lost', () => {
    const L = find(AGG, (a, p) => p === 'three' && a.perfect && a.future), F = find(FUS, (a, p) => p === 'two' && a.ability), N = find(AGG, (a, p) => none(a) && p === 'one');
    for (const X of [L, F]) {
        assert.equal(X.skippedSamples.length, 0, JSON.stringify(X.skippedSamples));
        const topics = buildGuide(X).sections.flatMap(s => s.topics), t = topics.find(x => x.id === 'auxiliaries');
        assert.ok(t.text && t.examples.length === auxiliaryExamples(X).length && t.examples.length > 1);
        assert.ok(topics.find(x => x.id === 'tense').examples.some(e => /PST\.REM/.test(e.words[0].gloss)));
        const html = grammarTablesHtml(X), md = toMarkdown(languageDocument(X));
        for (const text of [html, md]) assert.ok(text.includes('remote past') && text.includes('recent past') && text.includes('Auxiliary verbs') && !text.includes('undefined'));
        assert.ok(samplesHtml(X).includes('Auxiliary verbs'));
        assert.ok(describeLanguage(X).sections.some(s => (s.subsections ?? []).some(y => y.paragraphs.join(' ').includes('Auxiliary verbs'))));
        assert.deepEqual(JSON.parse(languageJson(X)).syntax.auxiliaries, { ...X.syntax.auxiliaries });
    }
    assert.ok(!buildGuide(N).sections.flatMap(s => s.topics).some(x => x.id === 'auxiliaries'));
    assert.equal(N.syntax.auxiliariesText, 'There are no auxiliary verbs.');
    const I_ = gen({ ...ISO, seed: 'want' });
    assert.ok(I_.syntax.auxiliariesText === null && I_.syntax.pastsText === null);
});
