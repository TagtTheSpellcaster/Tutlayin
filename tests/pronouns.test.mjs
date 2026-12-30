import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { resolveSpec } from '../src/spec.js';
import { choosePronouns, pronounTable, PRONOUN_IDS } from '../src/morphology/pronouns.js';
import { inflect } from '../src/morphology/inflect.js';
import { compileStory } from '../src/discourse/texts.js';
import { realize } from '../src/syntax/realize.js';
import { buildGuide } from '../src/grammar/guide.js';
import { grammarTablesHtml, lexiconRows } from '../src/ui/render.js';
import { describeLanguage } from '../src/description/describe.js';
import { languageDocument, toMarkdown, languageJson, lexiconCsv } from '../src/export.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const THREE = 'masculine-feminine-neuter';
const choose = input => choosePronouns(resolveSpec(input).spec);
const cache = new Map();
const gen = (input, branch = 'daughter') => { const k = JSON.stringify([input, branch]); if (!cache.has(k)) cache.set(k, generateLanguage(input, vocabulary, templates, derivations, { branch })); return cache.get(k); };
const find = (input, ok) => { for (let i = 0; i < 900; i++) { const x = { ...input, seed: `p${i}` }; if (ok(choose(x))) return gen(x); } throw new Error('no seed'); };
const FUS = { morphology: 'fusional', gender: THREE, number: 'singular-plural-dual', relations: 'cases' }, AGG = { ...FUS, morphology: 'agglutinative' }, ISO = { morphology: 'isolating' };
const at = (L, id) => L.lexicon.find(e => e.id === id);
const sample = (L, start) => L.samples.find(s => s.english.startsWith(start));
const morphOf = L => ({ spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes });
const ids = tokens => tokens.flatMap(t => t.kind === 'alts' ? t.options.flatMap(ids) : [t.id]);

test('shares of the choices and what each type of language may have', () => {
    const N = 3000, share = (input, ok) => { let n = 0; for (let i = 0; i < N; i++) if (ok(choose({ ...input, seed: `s${i}` }))) n++; return n / N; };
    const near = (x, y) => assert.ok(Math.abs(x - y) < 0.035, `${x} vs ${y}`);
    for (const x of [FUS, AGG, ISO]) near(share(x, p => p.clusivity), 0.3);
    near(share(ISO, p => p.clusivity === 'compound'), 0.15); near(share(FUS, p => p.clusivity === 'compound'), 0);
    near(share(ISO, p => p.dual === 'numeral'), 0.2);
    assert.equal(share(FUS, p => p.dual === 'root'), 1); assert.equal(share(AGG, p => p.dual === 'marker'), 1);
    assert.equal(share({ ...AGG, number: 'singular-plural' }, p => p.dual), 0);
    near(share(FUS, p => p.gender2), 0.1); assert.equal(share(ISO, p => p.gender2), 0);
    assert.equal(share(FUS, p => p.third === 'three'), 1);
    near(share(ISO, p => p.third === 'one'), 0.5); near(share(ISO, p => p.third === 'two'), 0.25);
});

test('inclusive and exclusive: words, verb endings, possessors and sentences', () => {
    for (const base of [AGG, FUS]) {
        const L = find(base, p => p.clusivity), A = L.morphology.affixes, cells = Object.keys(A.verb.agreement ?? A.verb.fused.past);
        assert.ok(cells.includes('1.inclusive') && cells.includes('1.exclusive') && cells.includes('1.inclusive-dual') && !cells.includes('1.plural'));
        assert.notEqual(at(L, PRONOUN_IDS.inclusive).form, at(L, 'pronoun.first_person_plural').form);
        assert.notEqual(at(L, PRONOUN_IDS.ourInclusive).form, at(L, 'function.our').form);
        const verb = L.lexicon.find(e => e.lemma === 'see' && e.pos === 'verb'), f = number => inflect(verb, { tense: 'past', person: 1, number }, morphOf(L)).form;
        assert.equal(new Set(['inclusive', 'exclusive', 'inclusive-dual', 'exclusive-dual'].map(f)).size, 4);
        assert.equal(f('plural'), f('exclusive'), 'an unspecified "we" is exclusive');
        assert.match(sample(L, 'Tomorrow we').english, /\(you included\)$/); assert.match(sample(L, 'We have').english, /\(you not included\)$/);
        assert.match(JSON.stringify(sample(L, 'Tomorrow we').tokens), /1\.inclusive/);
        assert.match(sample(L, 'We help each other').english, /the two of us, you included/);
    }
    const A = find(AGG, p => p.clusivity), noun = A.lexicon.find(e => e.lemma === 'house');
    const poss = p => inflect(noun, { possessor: p }, morphOf(A)).form;
    assert.notEqual(poss('1.inclusive'), poss('1.exclusive')); assert.equal(poss('1.plural'), poss('1.exclusive'));
    const I = find(ISO, p => p.clusivity === 'compound');
    assert.ok(ids(sample(I, 'Tomorrow we').tokens).includes(PRONOUN_IDS.inclusive) && ids(sample(I, 'We have').tokens).includes('pronoun.first_person_plural'));
    const inc = at(I, PRONOUN_IDS.inclusive).protoForm;
    assert.ok(inc.startsWith(at(I, 'pronoun.second_person_singular').protoForm) && inc.endsWith(at(I, 'pronoun.first_person_singular').protoForm));
    // "our" in a sentence, inclusive and not
    const lang = { ...morphOf(I), lexicon: I.lexicon, numerals: I.numerals, info: I.syntax.information };
    const say = np => ids(realize({ id: 'x', en: 'x', S: { head: 'house:noun', poss: 'our:determiner', ...np }, V: { head: 'be:verb' } }, lang).tokens);
    assert.ok(say({ ourInclusive: true }).includes(PRONOUN_IDS.ourInclusive) && say({}).includes('function.our'));
});

test('languages with one word for "we" keep the sentences as they were', () => {
    const L = find({ ...AGG, number: 'singular-plural' }, p => !p.clusivity);
    assert.ok('1.plural' in L.morphology.affixes.verb.agreement && !at(L, PRONOUN_IDS.inclusive) && !at(L, PRONOUN_IDS.dual));
    assert.equal(sample(L, 'Tomorrow we').english, 'Tomorrow we [travel|go|come].');
});

test('reflexives follow a dual or an inclusive "we"', () => {
    const L = find(ISO, p => p.clusivity && p.dual), lang = { ...morphOf(L), lexicon: L.lexicon, numerals: L.numerals, info: { ...L.syntax.information, reflexive: 'person' } };
    const t = { id: 'x', en: 'x', V: { head: 'help:verb' }, O: { refl: true } };
    for (const S of [{ we: 'inclusive' }, { we: 'inclusive', pair: true }, {}]) {
        const r = ids(realize({ ...t, S: { head: 'pronoun.first_person_plural', ...S } }, lang).tokens);
        if (at(L, 'function.ourselves')) assert.ok(r.includes('function.ourselves'), r.join(' '));
    }
});

test('dual pronouns and the feminine "you" are built on the words they belong to', () => {
    const A = find(AGG, p => p.gender2), we = at(A, 'pronoun.first_person_plural'), two = at(A, PRONOUN_IDS.dual);
    assert.ok(two.protoForm.startsWith(we.protoForm) && two.protoForm.length > we.protoForm.length);
    const you = at(A, 'pronoun.second_person_singular'), f = at(A, 'pronoun.second_person_singular_female');
    assert.ok(f.protoForm.startsWith(you.protoForm) && f.form !== you.form);
    for (const id of ['pronoun.second_person_dual', 'pronoun.third_person_dual', 'pronoun.second_person_singular_object_female']) assert.ok(at(A, id), id);
    assert.ok(at(find(FUS, p => p.gender2), 'pronoun.second_person_singular_female'));
});

test('one or two words for the third person: possessives and reflexives follow, and nouns are repeated', () => {
    const form = (L, id) => at(L, id)?.form;
    const one = find(ISO, p => p.third === 'one'), two = find(ISO, p => p.third === 'two'), three = find(ISO, p => p.third === 'three');
    const [HE, SHE, IT] = ['male', 'female', 'neutral'].map(x => `pronoun.third_person_singular_${x}`);
    assert.ok(form(one, HE) === form(one, SHE) && form(one, HE) === form(one, IT) && form(one, 'function.his') === form(one, 'function.her') && form(one, 'function.his') === form(one, 'function.its'));
    assert.ok(form(two, HE) === form(two, SHE) && form(two, HE) !== form(two, IT));
    assert.equal(new Set([HE, SHE, IT].map(x => form(three, x))).size, 3);
    assert.ok(!one.history.lexicon.some(w => w.id === SHE), 'no separate history');
    const actors = { a: { head: 'man:noun', en: 'man', pron: 'male' }, b: { head: 'woman:noun', en: 'woman', pron: 'female' } };
    const go = slots => ({ frame: { pred: { head: 'see:verb' }, roles: { agent: '$1', patient: '$2' } }, en: '{1} sees {2}.', slots });
    const story = { id: 'x', actors, lines: [go(['a', 'b']), go(['b', 'a'])] };
    assert.deepEqual(['three', 'two', 'one'].map(t => compileStory(story, undefined, t)[1].en), ['She sees him.', 'The woman sees the man.', 'The woman sees the man.']);
});

test('forms stay unique, in both sisters; the mother has the same new roots', () => {
    for (const [base, ok] of [[FUS, p => p.clusivity], [AGG, p => p.clusivity], [ISO, p => p.clusivity && p.dual], [{ genre: 'undead' }, p => p.clusivity]]) {
        const a = find(base, ok), b = gen(a.input, 'sister');
        for (const L of [a, b]) { const own = L.lexicon.filter(e => !e.colex).map(e => e.form); assert.equal(new Set(own).size, own.length); }
        assert.equal(at(a, PRONOUN_IDS.inclusive).protoForm, at(b, PRONOUN_IDS.inclusive).protoForm);
    }
});

test('table, guide, description, lexicon and exports show the pronouns', () => {
    for (const L of [find(AGG, p => p.clusivity && p.gender2), find(ISO, p => p.clusivity === 'compound' && p.third === 'one'), find(FUS, p => !p.clusivity)]) {
        const p = L.syntax.pronouns, T = pronounTable(L), inc = at(L, PRONOUN_IDS.inclusive)?.form;
        assert.equal(T.head.includes('Dual'), !!p.dual); for (const r of T.rows) assert.equal(r.cells.length, T.head.length - 1);
        const guide = buildGuide(L), topic = guide.sections[0].topics.find(t => t.id === 'pronouns');
        assert.ok(topic.text && topic.local.length && topic.examples.length > 6);
        assert.equal(guide.abbreviations.some(a => a.code === 'INCL'), !!p.clusivity);
        const about = L.syntax.pronounsText[0];
        const md = toMarkdown(languageDocument(L, 'x'));
        for (const text of [grammarTablesHtml(L), md, JSON.stringify(describeLanguage(L)), languageJson(L, 'x')]) assert.ok(text.includes(about), about);
        if (inc) { for (const text of [grammarTablesHtml(L), md, lexiconCsv(L)]) assert.ok(text.includes(inc)); assert.match(md, /1pl incl|you \+ I|inclusive/); }
        if (p.third === 'one') assert.match(lexiconRows(L.lexicon).find(x => x.english === 'she').structure, /same word as “he”/);
        assert.doesNotMatch(md + grammarTablesHtml(L), /undefined/);
    }
});

test('a dictionary without the pronouns still works', () => {
    const small = vocabulary.filter(e => !/^pronoun\.first_person_plural$|singular_male$|^function\.our$/.test(e.id));
    for (const seed of ['p1', 'p2', 'p3', 'p4']) assert.ok(generateLanguage({ ...ISO, seed }, small, [], derivations).lexicon.length > 100);
});
