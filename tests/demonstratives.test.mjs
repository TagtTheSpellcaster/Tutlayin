import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { resolveSpec } from '../src/spec.js';
import { buildMorphologyModel } from '../src/morphology/affixes.js';
import { chooseDeterminers } from '../src/morphology/determiners.js';
import { chooseDemonstratives, demonstrativeTable, extraTerms, aloneFeatures, aloneGender, THIS, THAT, THERE } from '../src/morphology/demonstratives.js';
import { inflect } from '../src/morphology/inflect.js';
import { determinerTables } from '../src/morphology/examples.js';
import { realize, tokenText } from '../src/syntax/realize.js';
import { buildGuide } from '../src/grammar/guide.js';
import { grammarTablesHtml, lexiconRows } from '../src/ui/render.js';
import { describeLanguage } from '../src/description/describe.js';
import { languageDocument, toMarkdown, languageJson, lexiconCsv } from '../src/export.js';
import { vocabulary, templates, derivations, badHomonyms } from './helpers.mjs';

const THREE = 'masculine-feminine-neuter', KINDS = ['one', 'two', 'hearer', 'distant', 'height', 'visibility'];
const kindOf = d => d.third ?? d.terms;
const choose = input => kindOf(chooseDemonstratives(resolveSpec(input).spec));
const agrees = input => { const { spec } = resolveSpec(input); return chooseDeterminers(spec, buildMorphologyModel(spec)).agree.demonstrative; };
const cache = new Map();
const gen = (input, branch = 'daughter') => { const k = JSON.stringify([input, branch]); if (!cache.has(k)) cache.set(k, generateLanguage(input, vocabulary, templates, derivations, { branch })); return cache.get(k); };
// the first language with this system, and with or without agreement of the demonstratives
const find = (kind, input, agree = null) => { for (let i = 0; i < 2000; i++) { const x = { ...input, seed: `m${i}` }; if (choose(x) === kind && (agree === null || agrees(x) === agree)) return gen(x); } throw new Error('no seed'); };
const FUS = { morphology: 'fusional', gender: THREE, relations: 'cases' }, AGG = { ...FUS, morphology: 'agglutinative' }, ISO = { morphology: 'isolating' };
const at = (L, id) => L.lexicon.find(e => e.id === id);
const sample = (L, start) => L.samples.find(s => s.english.startsWith(start));
const morphOf = L => ({ spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes });
const langOf = L => ({ ...morphOf(L), lexicon: L.lexicon, numerals: L.numerals, info: L.syntax.information });
const flat = tokens => tokens.flatMap(t => t.kind === 'alts' ? t.options.flatMap(flat) : [t]);
const ids = tokens => flat(tokens).map(t => t.id);

test('shares of the systems', () => {
    const N = 4000, count = Object.fromEntries(KINDS.map(k => [k, 0]));
    for (let i = 0; i < N; i++) count[choose({ seed: `s${i}` })]++;
    for (const [k, p] of Object.entries({ one: 0.05, two: 0.5, hearer: 0.15, distant: 0.15, height: 0.07, visibility: 0.08 })) assert.ok(Math.abs(count[k] / N - p) < 0.025, `${k}: ${count[k] / N}`);
});

test('the words: a root for the third term and the invisible, that + up / down for height', () => {
    for (const kind of KINDS) for (const base of [AGG, ISO]) {
        const L = find(kind, base), own = L.lexicon.filter(e => e.id.startsWith('demonstrative.')).map(e => e.id);
        assert.deepEqual([...own].sort(), [THIS, ...(kind === 'one' ? [] : [THAT]), ...extraTerms(L.syntax.information.demonstrative).map(t => t.id)].sort(), kind);
        for (const t of extraTerms(L.syntax.information.demonstrative)) assert.ok(L.history.lexicon.some(w => w.id === t.id), 'in the history');
        assert.equal(L.history.lexicon.some(w => w.id === THAT), kind !== 'one');
        assert.ok(at(L, THERE) && at(L, 'space.here'));
    }
    const H = find('height', ISO), that = at(H, THAT).protoForm;
    for (const [id, adverb] of [['demonstrative.higher', 'function.up'], ['demonstrative.lower', 'function.down']]) {
        assert.ok(at(H, id).protoForm.startsWith(that) && at(H, id).protoForm.endsWith(at(H, adverb).protoForm));
        assert.match(at(H, id).composed, /^that \+ (up|down)$/);
    }
});

test('a demonstrative alone takes the case, and gender only where demonstratives agree', () => {
    for (const base of [FUS, AGG]) for (const agree of [true, false]) {
        const L = find('two', base, agree), m = morphOf(L), D = m.affixes.determiners, r = inflect(at(L, THIS), aloneFeatures(D, L.spec, 'accusative'), m);
        assert.ok(r.parts.some(p => (p.meaning ?? '').includes('accusative')), JSON.stringify(r.parts));
        assert.equal(r.parts.some(p => (p.meaning ?? '').includes('neuter')), agree);
        const tokens = sample(L, 'Do not [touch').tokens;
        assert.ok(flat(tokens).find(t => t.id === THIS).parts.some(p => (p.meaning ?? '').includes('accusative')), 'the object is in the accusative');
    }
    const I = find('two', ISO);
    assert.equal(inflect(at(I, THIS), aloneFeatures(I.morphology.affixes.determiners, I.spec, 'accusative'), morphOf(I)).form, at(I, THIS).form);
    const MF = find('two', { ...FUS, gender: 'masculine-feminine' }, true);
    assert.equal(aloneGender(MF.morphology.affixes.determiners, MF.spec), 'masculine');
});

test('the adjective of the predicate agrees with it, also next to a subject of another gender', () => {
    const A = find('two', AGG, true), adj = (L, english) => flat(sample(L, english).tokens).filter(t => /good|large/.test(t.id) || t.gloss.startsWith('large') || t.gloss.startsWith('good'));
    assert.ok(adj(A, 'This is [large').every(t => t.parts.some(p => p.meaning === 'neuter')));
    const both = adj(A, '[This|Everything]').flatMap(t => t.parts.filter(p => p.kind === 'gender').map(p => p.meaning));
    assert.deepEqual(both, ['neuter', 'masculine']);
    const N = find('two', AGG, false);
    assert.ok(adj(N, 'This is [large').every(t => t.parts.some(p => p.meaning === 'masculine')));
});

test('one term: a contrast is "this there"; nothing is missing', () => {
    for (const base of [FUS, AGG, ISO, { ...AGG, order: 'SOV' }]) {
        const L = find('one', base), s = sample(L, 'This is [better');
        assert.ok(s, 'the comparison is there');
        const list = ids(s.tokens), i = list.lastIndexOf(THIS);
        assert.equal(list.filter(x => x === THIS).length, 2);
        assert.equal(list[i + 1] === THERE || list[list.indexOf(THIS) + 1] === THERE, true);
        assert.deepEqual(L.skippedSamples, []);
        assert.ok(!L.samples.some(x => ids(x.tokens).includes(THAT)));
        const np = realize({ id: 'x', en: 'x', S: { head: 'house:noun', dem: 'distal' }, V: { head: 'be:verb' } }, langOf(L));
        assert.ok(ids(np.tokens).includes(THIS) && !ids(np.tokens).includes(THERE), 'before a noun there is no contrast');
    }
});

test('the other terms are alternatives of "this" in one sentence, in English too', () => {
    const english = { one: 'this', two: 'this', hearer: '[this|that near you]', distant: '[this|that over there]', height: '[this|that up there|that down there]', visibility: '[this|that out of sight]' };
    for (const kind of KINDS) {
        const L = find(kind, AGG), s = sample(L, 'Do not [touch');
        assert.equal(s.english, `Do not [touch|eat|take] ${english[kind]}.`);
        const dem = s.tokens.map(t => flat([t]).map(x => x.id)).find(x => x.includes(THIS));
        assert.deepEqual(dem, [THIS, ...extraTerms(L.syntax.information.demonstrative).map(t => t.id)]);
    }
});

test('homonyms are tolerable; sisters share the system; the first word lists do not depend on it', () => {
    for (const kind of KINDS) {
        const a = find(kind, AGG), b = gen(a.input, 'sister');
        assert.deepEqual(a.syntax.information, b.syntax.information);
        for (const L of [a, b]) assert.deepEqual(badHomonyms(L.lexicon), []);
        // a compound differs where one of the sisters has replaced a word it is made of (homonyms.js)
        const shared = id => !id || at(a, id).protoForm === at(b, id).protoForm;
        for (const t of extraTerms(a.syntax.information.demonstrative)) if (!t.adverb || (shared('demonstrative.that') && shared(t.adverb))) assert.equal(at(a, t.id).protoForm, at(b, t.id).protoForm);
    }
});

test('tables, guide, description, lexicon and exports show every system', () => {
    for (const kind of KINDS) for (const base of [FUS, ISO]) {
        const L = find(kind, base), T = demonstrativeTable(L), n = extraTerms(L.syntax.information.demonstrative).length;
        assert.equal(T.rows.length, 2 + n);
        const html = grammarTablesHtml(L), md = toMarkdown(languageDocument(L, 'x')), about = L.syntax.demonstrativesText[0];
        assert.match(html, /<h3>Demonstratives<\/h3>/);
        for (const text of [html, md, JSON.stringify(describeLanguage(L)), languageJson(L, 'x')]) assert.ok(text.includes(about), about);
        const topic = buildGuide(L).sections[2].topics.find(t => t.id === 'demonstratives');
        assert.ok(topic.text && topic.local.includes(about) && topic.examples.length > n + 1);
        for (const e of topic.examples) for (const w of e.words) assert.equal(w.seg.split('-').length, w.gloss.split('-').length);
        for (const t of extraTerms(L.syntax.information.demonstrative)) {
            assert.ok(html.includes(`that (${t.gloss})`) && lexiconRows(L.lexicon).some(r => r.english === `that (${t.gloss})`) && lexiconCsv(L).includes(t.id));
            const agreement = determinerTables(L).agreement;
            if (agreement && L.syntax.determiners.agree.demonstrative) assert.ok(agreement.head.includes(`that (${t.gloss})`));
        }
        assert.doesNotMatch(html + md, /undefined/);
        assert.ok(tokenText(L.samples[0].tokens).length);
    }
});

test('a dictionary without the words a system needs falls back to two terms', () => {
    const without = (kind, re) => generateLanguage(find(kind, ISO).input, vocabulary.filter(e => !re.test(e.id)), [], derivations).syntax.information.demonstrative;
    assert.equal(without('height', /^function\.up$/).terms, 'two');
    assert.equal(without('one', /^space\.there$/).terms, 'two');
    assert.equal(without('hearer', /^demonstrative\.that$/).terms, 'two');
});
