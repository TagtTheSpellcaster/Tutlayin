import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { resolveSpec } from '../src/spec.js';
import { chooseComparison, oppositeOf, hasDegree, COMPARISON_SHARES, THAN, EXCEED } from '../src/syntax/comparison.js';
import { realize, comparisonExamples, buildIndex, templateRefs } from '../src/syntax/realize.js';
import { buildGuide } from '../src/grammar/guide.js';
import { grammarTablesHtml, samplesHtml } from '../src/ui/render.js';
import { describeLanguage } from '../src/description/describe.js';
import { languageDocument, toMarkdown, languageJson } from '../src/export.js';
import { vocabulary, templates, derivations, everyTemplate } from './helpers.mjs';
import { neededWords } from '../src/morphology/missing-words.js';

const cache = new Map();
const gen = input => { const k = JSON.stringify(input); if (!cache.has(k)) cache.set(k, generateLanguage(input, vocabulary, templates, derivations)); return cache.get(k); };
const find = (system, input, test = () => true) => { for (let i = 0; i < 400; i++) { const x = { ...input, seed: `c${i}` }; if (chooseComparison(resolveSpec(x).spec) === system && test(gen(x))) return gen(x); } throw new Error('no such language'); };
const plain = { articles: 'none', order: 'SVO', adjPosition: 'before' };
const ISO = { ...plain, morphology: 'isolating' }, AGG = { ...plain, morphology: 'agglutinative', relations: 'cases', gender: 'none', number: 'singular-plural' }, FUS = { ...plain, morphology: 'fusional', gender: 'none', relations: 'cases' };
const ABL = { caseSystem: 'extensive' }, FEW = { caseSystem: 'minimal' };
const partsOf = L => ({ ...L.syntax, spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes, lexicon: L.lexicon, numerals: L.numerals, info: L.syntax.information });
const road = { head: 'road:noun' }, river = { head: 'river:noun' }, BE = { head: 'be:verb' };
const compare = (L, head, standard = river) => realize({ id: 'x', en: 'x', S: road, V: BE, O: { head, degree: 'comparative' }, A: { adp: 'than:conjunction', case: 'ablative', np: standard } }, partsOf(L)).tokens;
const ids = tokens => tokens.map(t => t.id).filter(id => id !== 'verb.be'), kinds = tokens => tokens.flatMap(t => t.parts.map(p => p.kind));
const idOf = (L, x) => buildIndex(L.lexicon).resolve(x).id;

test('shares of the systems by morphological type', () => {
    for (const [morphology, shares] of Object.entries(COMPARISON_SHARES)) {
        assert.equal(Object.values(shares).reduce((a, b) => a + b, 0), 100);
        const N = 6000, count = {};
        for (let i = 0; i < N; i++) { const c = chooseComparison({ seed: `s${i}`, morphology }); count[c] = (count[c] ?? 0) + 1; }
        for (const [k, share] of Object.entries(shares)) assert.ok(Math.abs((count[k] ?? 0) / N * 100 - share) < 2.5, `${morphology} ${k}: ${count[k]}`);
    }
});

test('locational: the ablative where there is one, otherwise the word "from"', () => {
    const cased = compare(find('locational', { ...AGG, ...ABL }), 'long:adjective');
    assert.ok(cased.at(-1).parts.some(p => p.meaning === 'ablative') && !ids(cased).includes('function.from'));
    for (const input of [{ ...AGG, ...FEW }, ISO]) { const t = ids(compare(find('locational', input), 'long:adjective')); assert.ok(t.includes('function.from') && !t.includes(THAN)); }
});

test('"than" is a word even in languages with an ablative', () => {
    const t = compare(find('than', { ...AGG, ...ABL }), 'long:adjective');
    assert.ok(ids(t).includes(THAN) && !t.some(w => w.parts.some(p => p.meaning === 'ablative')));
});

test('the degree is a suffix, the word "more" or a stem of its own, never two of them', () => {
    const A = compare(find('than', AGG), 'long:adjective');
    assert.ok(kinds(A).includes('degree') && !ids(A).includes('grammar.more'));
    for (const input of [ISO, FUS]) {
        const L = find('locational', input, x => x.morphology.affixes.suppletion['adjective.good']?.comparative);
        assert.ok(ids(compare(L, 'long:adjective')).includes('grammar.more'));
        const better = compare(L, 'good:adjective');
        assert.ok(kinds(better).includes('suppletive') && !ids(better).includes('grammar.more'));
    }
});

test('exceed: a plain adjective and a second verb, before the standard or after it with the order of verb and object', () => {
    for (const [order, tail] of [['SVO', [EXCEED, 'river']], ['SOV', ['river', EXCEED]]]) {
        const L = find('exceed', { ...ISO, order }), R = idOf(L, 'river:noun');
        assert.deepEqual(ids(compare(L, 'long:adjective')), [idOf(L, 'road:noun'), 'adjective.long', ...tail.map(x => x === 'river' ? R : x)]);
        // only the words the choice of the lexicon left out come after it
        const word = L.lexicon.filter(e => !neededWords(L.syntax.information).includes(e.id)).at(-1);
        assert.equal(word.id, EXCEED);
        assert.equal(L.lexicon.filter(e => e.form === word.form).length, 1);
        assert.ok(L.history.lexicon.some(w => w.id === EXCEED));
    }
});

test('two clauses: opposite adjectives, or a negation where there is no opposite', () => {
    for (const input of [ISO, AGG, FUS]) {
        const L = find('conjoined', input), [a, b] = [idOf(L, 'road:noun'), idOf(L, 'river:noun')];
        assert.deepEqual(ids(compare(L, 'long:adjective')), [a, 'adjective.long', b, 'adjective.short']);
        assert.equal(compare(L, ['long:adjective', 'large:adjective'])[0].options.length, 2);
        // "longer than me": "I" is the subject of the second clause
        assert.ok(!ids(compare(L, 'long:adjective', { head: 'pronoun.first_person_singular_object' })).includes('pronoun.first_person_singular_object'));
    }
    const L = find('conjoined', ISO), index = buildIndex(L.lexicon), odd = L.lexicon.find(e => e.pos === 'adjective' && !oppositeOf(e, index));
    const t = ids(compare(L, odd.id));
    assert.equal(t.filter(x => x === odd.id).length, 2);
    assert.ok(t.includes(idOf(L, 'not:particle')));
});

test('the comparative suffix, the comparative stems and "than" are there only where they are used', () => {
    for (const [system, input] of [['locational', AGG], ['than', AGG], ['conjoined', AGG], ['exceed', ISO], ['conjoined', FUS]]) {
        const L = find(system, input), a = L.morphology.affixes;
        assert.equal(!!a.comparative, input === AGG && hasDegree(system));
        if (!hasDegree(system)) assert.ok(!Object.values(a.suppletion).some(o => o.comparative));
        assert.equal(L.lexicon.some(e => e.id === THAN), system === 'than');
        assert.equal(L.lexicon.some(e => e.id === EXCEED), system === 'exceed');
        assert.equal(L.skippedSamples.length, 0);
    }
    for (const t of everyTemplate) assert.ok(!templateRefs(t).has(EXCEED));
});

test('every page and export shows how things are compared', () => {
    for (const [system, input] of [['locational', { ...AGG, ...ABL }], ['than', FUS], ['exceed', ISO], ['conjoined', AGG]]) {
        const L = find(system, input), text = L.syntax.comparisonText, guide = buildGuide(L), t = guide.sections[2].topics.find(x => x.id === 'comparison');
        assert.equal(comparisonExamples(L).length, 3);
        assert.ok(t.text && t.local.includes(text) && t.examples.length === 3);
        assert.match(grammarTablesHtml(L), /class="card comparison"/);
        const pages = [grammarTablesHtml(L), samplesHtml(L), JSON.stringify(guide), JSON.stringify(describeLanguage(L)), toMarkdown(languageDocument(L)), languageJson(L)];
        for (const page of pages.slice(1)) assert.ok(page.includes(text), system);
        for (const page of pages) assert.ok(!/undefined/.test(page), system);
    }
});
