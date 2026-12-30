import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { resolveSpec } from '../src/spec.js';
import { buildMorphologyModel } from '../src/morphology/affixes.js';
import { chooseDeterminers, agreementOf } from '../src/morphology/determiners.js';
import { inflect } from '../src/morphology/inflect.js';
import { determinerTables } from '../src/morphology/examples.js';
import { realize, tokenText } from '../src/syntax/realize.js';
import { buildGuide } from '../src/grammar/guide.js';
import { grammarTablesHtml } from '../src/ui/render.js';
import { describeLanguage } from '../src/description/describe.js';
import { languageDocument, toMarkdown, languageJson, lexiconCsv } from '../src/export.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const THREE = 'masculine-feminine-neuter';
const choose = input => { const { spec } = resolveSpec(input); return chooseDeterminers(spec, buildMorphologyModel(spec)); };
const cache = new Map();
const gen = (input, branch = 'daughter') => { const k = JSON.stringify([input, branch]); if (!cache.has(k)) cache.set(k, generateLanguage(input, vocabulary, templates, derivations, { branch })); return cache.get(k); };
// the first seed whose choice passes the test
const find = (input, ok) => { for (let i = 0; i < 500; i++) { const x = { ...input, seed: `d${i}` }; if (ok(choose(x))) return gen(x); } throw new Error('no seed'); };
const morphOf = L => ({ spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes });
const langOf = L => ({ ...morphOf(L), lexicon: L.lexicon, numerals: L.numerals, info: L.syntax.information });
const tokens = (L, np) => realize({ id: 'x', en: 'x', S: np, V: { head: 'sleep:verb' } }, langOf(L)).tokens;
const FUS = { morphology: 'fusional', gender: THREE, articles: 'both', relations: 'cases' }, AGG = { ...FUS, morphology: 'agglutinative' };

test('shares and hierarchy of the choices', () => {
    const N = 2000, share = (input, ok) => { let n = 0; for (let i = 0; i < N; i++) if (ok(choose({ ...input, seed: `s${i}` }))) n++; return n / N; };
    const near = (x, y) => assert.ok(Math.abs(x - y) < 0.04, `${x} vs ${y}`);
    near(share(FUS, c => c.agree.definite), 0.85); near(share(AGG, c => c.agree.definite), 0.15);
    near(share({ ...FUS, articles: 'none' }, c => c.agree.demonstrative), 0.6); near(share({ ...AGG, articles: 'none' }, c => c.agree.demonstrative), 0.4);
    near(share({ ...FUS, adjPosition: 'before' }, c => c.article !== 'before'), 0.25); near(share({ ...FUS, adjPosition: 'after' }, c => c.article !== 'before'), 0.4);
    near(share({ ...FUS, adjPosition: 'after' }, c => c.article === 'suffix'), 0.28);
    for (let i = 0; i < 300; i++) for (const base of [FUS, AGG, { ...FUS, morphology: 'isolating' }]) {
        const c = choose({ ...base, seed: `h${i}` });
        if (c.agree.definite) assert.ok(c.agree.demonstrative);
        if (c.agree.numerals) assert.ok(c.agree.demonstrative && base.morphology === 'fusional');
        if (base.morphology === 'agglutinative') assert.equal(c.agree.indefinite, false);
        else assert.equal(c.agree.indefinite, c.agree.definite);
        if (base.morphology === 'isolating') { assert.ok(!c.agree.demonstrative); assert.notEqual(c.article, 'suffix'); }
    }
    assert.equal(choose({ ...FUS, seed: 'a', articles: 'none' }).article, null);
    assert.equal(choose({ ...FUS, seed: 'a', articles: 'indefinite' }).article, null);
});

test('fusional: the article shows the gender also in the nominative singular, with an ending the adjectives do not have', () => {
    const L = find(FUS, c => c.agree.definite && c.article === 'before'), m = morphOf(L), D = m.affixes.determiners;
    const the = L.lexicon.find(e => e.id === 'function.the'), good = L.lexicon.find(e => e.pos === 'adjective');
    const form = gender => inflect(the, agreementOf('definite', D, { gender, number: 'singular', case: 'nominative' }), m).form;
    assert.equal(form('masculine'), the.form);
    assert.equal(new Set(['masculine', 'feminine', 'neuter'].map(form)).size, 3);
    assert.deepEqual(Object.keys(D.endings), ['feminine', 'neuter']);
    assert.equal(inflect(good, { gender: 'feminine', number: 'singular', case: 'nominative' }, m).parts.length, 1);
    const acc = inflect(the, agreementOf('definite', D, { gender: 'feminine', number: 'plural', case: 'accusative' }), m);
    assert.equal(acc.parts.at(-1).raw, m.affixes.fused.feminine.plural.accusative);
    assert.equal(inflect(the, {}, m).form, the.form, 'not inflected unless it stands with a noun');
});

test('alternatives of different gender get an article each, those that share its form share it', () => {
    const L = find(FUS, c => c.agree.definite && c.article === 'before');
    const two = tokens(L, { head: ['woman:noun', 'man:noun'], det: 'definite' })[0];
    assert.equal(two.kind, 'alts');
    assert.deepEqual(two.options.map(o => o[0].id), ['function.the', 'function.the']);
    assert.notEqual(two.options[0][0].form, two.options[1][0].form);
    const same = tokens(L, { head: ['man:noun', 'father:noun'], det: 'definite' });
    assert.equal(same[0].id, 'function.the'); assert.equal(same[1].kind, 'alts');
});

test('the article as a suffix: on the noun, after number and case, never on the adjective nor with a possessor', () => {
    const L = find({ ...AGG, adjPosition: 'after' }, c => c.article === 'suffix' && !c.agree.definite), m = morphOf(L), the = L.lexicon.find(e => e.id === 'function.the');
    assert.equal(the.bound, 'suffix');
    const house = L.lexicon.find(e => e.id === 'object.house');
    const r = inflect(house, { number: 'plural', case: 'accusative', definite: true, additive: true }, m);
    assert.deepEqual(r.parts.map(p => p.kind).slice(1), ['number', 'case', 'article', 'additive']);
    assert.equal(r.form, r.parts.map(p => p.text).join(''));
    assert.ok(!inflect(house, { possessor: '1.singular', definite: true }, m).parts.some(p => p.kind === 'article'));
    const t = tokens(L, { head: 'house:noun', adj: 'good:adjective', det: 'definite' });
    assert.ok(t[0].parts.some(p => p.kind === 'article') && !t[1].parts.some(p => p.kind === 'article'));
    assert.ok(!t.some(x => x.id === 'function.the'));
    assert.ok(!tokens(L, { head: 'house:noun', dem: 'proximal' }).some(x => x.parts?.some(p => p.kind === 'article')), 'the demonstrative replaces it');
    assert.equal(tokens(L, { head: 'house:noun', det: 'indefinite' })[0].id, 'function.a');
    // in a fusional language the suffix keeps its own endings
    const F = find(FUS, c => c.article === 'suffix' && c.agree.definite), fm = morphOf(F), woman = F.lexicon.find(e => e.id && e.lemma === 'woman' && e.pos === 'noun');
    assert.deepEqual(inflect(woman, { number: 'plural', case: 'accusative', definite: true }, fm).parts.map(p => p.kind).slice(-3), ['fused', 'article', 'fused']);
});

test('the article as a word after the noun phrase; isolating languages too', () => {
    for (const base of [FUS, { ...FUS, morphology: 'isolating' }]) {
        const L = find({ ...base, adjPosition: 'after' }, c => c.article === 'after');
        assert.deepEqual(tokens(L, { head: 'house:noun', adj: 'good:adjective', det: 'definite' }).slice(0, 3).map(t => t.id.split('.')[1]).at(-1), 'the');
        assert.equal(tokens(L, { head: 'house:noun', det: 'indefinite' })[0].id, 'function.a');
    }
});

test('low numerals and demonstratives agree; higher numerals do not', () => {
    const L = find({ ...FUS, number: 'singular-plural' }, c => c.agree.numerals === 2);
    const num = (head, n) => { const f = []; const walk = t => t.forEach(x => x.kind === 'alts' ? x.options.forEach(walk) : f.push(x)); walk(tokens(L, { head, num: n })); return f.find(x => x.id === `numeral.${n}`).form; };
    if (!L.numerals.classifiers) { assert.notEqual(num('woman:noun', 2), num('man:noun', 2)); assert.equal(num('woman:noun', 3), num('man:noun', 3)); }
    const dem = head => tokens(L, { head, dem: 'proximal' }).find(t => t.id === 'demonstrative.this').form;
    assert.notEqual(dem('woman:noun'), dem('man:noun'));
});

test('sister languages share the system', () => {
    const input = { ...FUS, seed: 'd3' }, a = gen(input), b = gen(input, 'sister');
    assert.deepEqual(a.syntax.determiners, b.syntax.determiners);
});

test('guide, tables, description and exports show the system', () => {
    const cases = [find(FUS, c => c.agree.definite && c.agree.numerals === 2), find(AGG, c => c.article === 'suffix'), find({ ...FUS, morphology: 'isolating' }, c => c.article === 'after')];
    for (const L of cases) {
        const topic = buildGuide(L).sections[0].topics.find(t => t.id === 'determiners');
        assert.ok(topic && topic.examples.length);
        for (const e of topic.examples) for (const w of e.words) { assert.equal(w.seg.split('-').join(''), w.form); assert.equal(w.seg.split('-').length, w.gloss.split('-').length); }
        const text = L.syntax.determinersText, markdown = toMarkdown(languageDocument(L));
        assert.match(grammarTablesHtml(L), /<h3>Determiners<\/h3>/);
        assert.doesNotMatch(grammarTablesHtml(L), /&lt;span/);
        assert.match(markdown, /Determiners/);
        if (L.syntax.determiners.article !== 'before') { assert.ok(JSON.stringify(describeLanguage(L)).includes(text.article)); assert.ok(markdown.includes(text.article)); }
        assert.deepEqual(JSON.parse(languageJson(L)).syntax.determiners, JSON.parse(JSON.stringify(L.syntax.determiners)));
    }
    assert.deepEqual(determinerTables(cases[0]).agreement.head.slice(-2), ['one', 'two']);
    assert.ok(determinerTables(cases[1]).suffixed);
    assert.match(lexiconCsv(cases[1]), /suffix on the noun/);
    const none = gen({ ...FUS, morphology: 'isolating', articles: 'none', seed: 'n' });
    assert.ok(!buildGuide(none).sections[0].topics.some(t => t.id === 'determiners'));
});
