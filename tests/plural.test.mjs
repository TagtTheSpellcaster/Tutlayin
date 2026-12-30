import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { resolveSpec } from '../src/spec.js';
import { choosePlural, showsPlural, PLURAL_MARKER, PLURAL_SHARES, SOURCE_SHARES, USUAL_PLACE_SHARE } from '../src/syntax/plural.js';
import { chooseCopula } from '../src/syntax/copula.js';
import { buildIndex, realize, pluralExamples } from '../src/syntax/realize.js';
import { buildGuide } from '../src/grammar/guide.js';
import { grammarTablesHtml, samplesHtml } from '../src/ui/render.js';
import { describeLanguage } from '../src/description/describe.js';
import { languageDocument, toMarkdown, languageJson } from '../src/export.js';
import { vocabulary, templates, derivations, everyTemplate } from './helpers.mjs';

const cache = new Map();
const gen = input => { const k = JSON.stringify(input); if (!cache.has(k)) cache.set(k, generateLanguage(input, vocabulary, templates, derivations)); return cache.get(k); };
const systemOf = input => { const { spec } = resolveSpec(input); return choosePlural(spec, chooseCopula(spec)); };
const find = (test, input) => { for (let i = 0; i < 3000; i++) { const x = { ...input, seed: `p${i}` }; if (test(systemOf(x))) return gen(x); } throw new Error('no such language'); };
const ISO = { articles: 'none', order: 'SVO', adjPosition: 'before', morphology: 'isolating', classifiers: 'none' };
const word = (place, more = () => true) => p => p.system === 'word' && p.place === place && more(p);
const partsOf = L => ({ spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes, lexicon: L.lexicon, numerals: L.numerals, info: L.syntax.information, subordination: L.syntax.subordination, local: L.syntax.local, possession: L.syntax.possession, copula: L.syntax.copula, alienability: L.syntax.alienability, plural: L.syntax.plural });
const clause = (L, t) => realize({ id: 'x', en: 'x', ...t }, partsOf(L)).tokens;
const phrase = (L, np) => clause(L, { initial: [np] });
const shape = tokens => tokens.map(t => t.kind === 'alts' ? `[${t.options.map(shape).join('|')}]` : t.id === PLURAL_MARKER ? 'PL' : t.id.replace(/^\w+\./, '')).join(' ');
const many = (head, more = {}) => ({ head, number: 'plural', ...more });
const DOG = 'dog:noun', MAN = 'man:noun';

test('shares of the systems, of the origin and of the place of the plural word', () => {
    for (const s of [PLURAL_SHARES.plain, PLURAL_SHARES.classifiers, SOURCE_SHARES]) assert.equal(Object.values(s).reduce((a, b) => a + b, 0), 100);
    for (const [kind, shares] of Object.entries(PLURAL_SHARES)) {
        const N = 6000, count = { word: 0, repeat: 0, none: 0 }, source = { root: 0, they: 0, all: 0 };
        let usual = 0;
        for (let i = 0; i < N; i++) {
            const p = choosePlural({ seed: `s${i}`, morphology: 'isolating', order: 'SOV', numeralSystem: { classifiers: kind === 'classifiers' } }, { system: 'always' });
            count[p.system]++;
            if (p.system === 'word') { source[p.source]++; usual += p.place === 'after'; assert.equal(p.people, kind === 'classifiers'); }
        }
        for (const [k, share] of Object.entries(shares)) assert.ok(Math.abs(count[k] / N * 100 - share) < 2.5, `${kind} ${k}: ${count[k]}`);
        for (const [k, share] of Object.entries(SOURCE_SHARES)) assert.ok(Math.abs(source[k] / count.word * 100 - share) < 4, `${kind} ${k}: ${source[k]}`);
        assert.ok(Math.abs(usual / count.word * 100 - USUAL_PLACE_SHARE) < 4);
    }
    for (const morphology of ['agglutinative', 'fusional']) assert.equal(choosePlural({ seed: 'a', morphology, order: 'SVO' }), null);
});

test('without a copula the plural word is never "they"', () => {
    for (let i = 0; i < 500; i++) assert.notEqual(choosePlural({ seed: `s${i}`, morphology: 'isolating', order: 'SVO' }, { system: 'never' }).source, 'they');
});

test('a plural word stands before or after noun and adjective, once for all the alternatives', () => {
    const B = find(word('before'), ISO), A = find(word('after'), ISO);
    assert.equal(shape(phrase(B, many(DOG))), 'PL dog');
    assert.equal(shape(phrase(A, many(DOG))), 'dog PL');
    assert.equal(shape(phrase(B, many(DOG, { adj: 'good:adjective' }))), 'PL good dog');
    assert.equal(shape(phrase(A, many([DOG, MAN]))), '[dog|man] PL');
    assert.equal(shape(phrase(B, { head: DOG })), 'dog');
    assert.equal(shape(phrase(B, many(DOG, { and: many(MAN) }))), 'PL dog and PL man');
    assert.equal(shape(phrase(find(word('before'), { ...ISO, articles: 'definite' }), many(DOG, { det: 'definite' }))).includes('PL dog'), true);
});

test('the noun said twice', () => {
    const L = find(p => p.system === 'repeat', ISO), [a, b, ...rest] = phrase(L, many(DOG));
    assert.equal(rest.length, 0);
    assert.equal(a.form, b.form);
    assert.equal(b.parts[0].kind, 'repeated');
    assert.equal(shape(phrase(L, many(DOG, { adj: 'good:adjective' }))), 'good dog dog');
    assert.ok(!L.lexicon.some(e => e.id === PLURAL_MARKER));
});

test('no plural: the plain noun, and no sentence that needs one', () => {
    const L = find(p => p.system === 'none', ISO);
    assert.equal(shape(phrase(L, many(DOG))), 'dog');
    assert.ok(!L.samples.some(s => s.english.startsWith('The [dogs|birds] see')));
    for (const system of ['word', 'repeat']) assert.ok(find(p => p.system === system, ISO).samples.some(s => s.english.startsWith('The [dogs|birds] see')), system);
});

test('a counted noun is never marked', () => {
    for (const system of ['word', 'repeat']) {
        const t = shape(phrase(find(p => p.system === system, { ...ISO, numerals: 'decimal' }), { head: DOG, num: 2, number: 'plural' }));
        assert.deepEqual(t.split(' ').sort(), ['2', 'dog']);
    }
});

test('with classifiers only people, gods and spirits take the plural word', () => {
    const L = find(word('before'), { ...ISO, classifiers: 'obligatory' });
    assert.ok(L.syntax.plural.people);
    assert.equal(shape(phrase(L, many([DOG, MAN]))), '[dog|PL man]');
    const { byId } = buildIndex(vocabulary);
    for (const [id, yes] of [['war.scout', true], ['society.god', true], ['society.spirit', true], ['nature.dog', false], ['nature.stone', false]]) assert.equal(showsPlural(byId.get(id), L.syntax.plural), yes, id);
});

test('the plural word is in the lexicon: a root of its own, "they" or "all"', () => {
    for (const [source, id] of [['root', null], ['they', 'pronoun.third_person_plural'], ['all', 'logic.all']]) {
        const L = find(word('before', p => p.source === source), ISO), marker = L.lexicon.find(e => e.id === PLURAL_MARKER);
        assert.ok(marker, source);
        if (id) { assert.equal(marker.form, L.lexicon.find(e => e.id === id).form); assert.equal(marker.colex.with, id); }
        else { assert.equal(L.lexicon.filter(e => e.form === marker.form).length, 1); assert.ok(L.history.lexicon.some(w => w.id === PLURAL_MARKER)); }
    }
});

test('every page and export shows the plural of an isolating language, and no other language has it', () => {
    for (const system of ['word', 'repeat', 'none']) {
        const L = find(p => p.system === system, ISO), text = L.syntax.pluralText;
        assert.ok(pluralExamples(L).length >= 4);
        const t = buildGuide(L).sections[0].topics.find(x => x.id === 'number');
        assert.ok(t.text && t.local.includes(text));
        if (system !== 'none') assert.ok(t.examples.some(e => e.words.some(w => w.gloss === 'PL')));
        assert.match(grammarTablesHtml(L), /class="card plural"/);
        assert.ok(samplesHtml(L).includes(text));
        assert.ok(JSON.stringify(describeLanguage(L)).includes(JSON.stringify(text).slice(1, -1)));
        assert.match(toMarkdown(languageDocument(L)), /## Plural/);
        assert.ok(JSON.stringify(languageJson(L)).includes(system === 'word' ? PLURAL_MARKER : 'dog'));
    }
    const F = gen({ seed: 'f', morphology: 'fusional' });
    assert.equal(F.syntax.plural, null);
    assert.ok(!/class="card plural"/.test(grammarTablesHtml(F)));
});

test('the object does not take the number of the subject; a predicate does', () => {
    const L = gen({ seed: 'n', morphology: 'agglutinative', articles: 'none', number: 'singular-plural', plural: 'suffix', classifiers: 'none', gender: 'none', relations: 'cases' });
    const plural = tokens => tokens.filter(t => t.parts.some(p => p.kind === 'number')).map(t => t.id.replace(/^\w+\./, ''));
    assert.deepEqual(plural(clause(L, { S: many(DOG), V: { head: 'see:verb' }, O: { head: MAN } })), ['dog']);
    assert.deepEqual(plural(clause(L, { S: many(DOG), V: { head: 'be:verb' }, O: { head: 'good:adjective' } })).sort(), ['dog', 'good']);
});

test('endings a language does not have are not looked for', () => {
    const L = gen({ seed: 'n1', morphology: 'fusional', number: 'singular', relations: 'cases' });
    const ending = np => clause(L, { S: { head: 'pronoun.first_person_singular' }, V: { head: 'see:verb' }, O: np }).find(t => t.id === 'nature.dog').form;
    assert.equal(ending(many(DOG)), ending({ head: DOG }));
});

test('every genre has a sentence with a plural', () => {
    for (const [genre, list] of Object.entries(templates.genres)) assert.ok(list.some(t => JSON.stringify(t).includes('"number":"plural"')), genre);
    assert.ok(everyTemplate.filter(t => JSON.stringify(t).includes('"number":"plural"')).length >= 35);
});
