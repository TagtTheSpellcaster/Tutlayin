import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { resolveSpec } from '../src/spec.js';
import { chooseReduplication, copyOf, REDUPLICATION_SHARES, PARTIAL_SHARE, VERY, AGAIN } from '../src/morphology/reduplication.js';
import { inflect, vowelsOf } from '../src/morphology/inflect.js';
import { realize, reduplicationExamples, templateRefs, tokenText } from '../src/syntax/realize.js';
import { buildGuide } from '../src/grammar/guide.js';
import { grammarTablesHtml, samplesHtml } from '../src/ui/render.js';
import { describeLanguage } from '../src/description/describe.js';
import { languageDocument, toMarkdown, languageJson } from '../src/export.js';
import { vocabulary, templates, derivations, everyTemplate } from './helpers.mjs';
import { neededWords } from '../src/morphology/missing-words.js';

const cache = new Map();
const gen = input => { const k = JSON.stringify(input); if (!cache.has(k)) cache.set(k, generateLanguage(input, vocabulary, templates, derivations)); return cache.get(k); };
const find = (test, input) => { for (let i = 0; i < 3000; i++) { const x = { ...input, seed: `p${i}` }; if (test(chooseReduplication(resolveSpec(x).spec))) return gen(x); } throw new Error('no such language'); };
const plain = { articles: 'none', order: 'SVO', adjPosition: 'before' };
const ISO = { ...plain, morphology: 'isolating', classifiers: 'none' }, AGG = { ...plain, morphology: 'agglutinative', relations: 'cases', gender: 'none', plural: 'suffix', number: 'singular-plural' }, FUS = { ...plain, morphology: 'fusional', gender: 'none' };
const is = (adjective, verb) => r => r.adjective === adjective && r.verb === verb;
const partsOf = L => ({ spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes, lexicon: L.lexicon, numerals: L.numerals, info: L.syntax.information, subordination: L.syntax.subordination, local: L.syntax.local, possession: L.syntax.possession, copula: L.syntax.copula, alienability: L.syntax.alienability, plural: L.syntax.plural, reduplication: L.syntax.reduplication });
const clause = (L, t) => realize({ id: 'x', en: 'x', ...t }, partsOf(L)).tokens;
const entry = (L, id) => L.lexicon.find(e => e.id === id);
const MAN = { head: 'man:noun' }, HELP = { head: 'help:verb', iterative: true };
const goodDog = L => clause(L, { initial: [{ head: 'dog:noun', adj: 'good:adjective', very: true }] });

test('shares of the systems by morphological type, and of partial reduplication', () => {
    for (const [morphology, shares] of Object.entries(REDUPLICATION_SHARES)) {
        assert.equal(Object.values(shares).reduce((a, b) => a + b, 0), 100);
        const N = 6000, count = { both: 0, adjectives: 0, verbs: 0, none: 0 }, partial = { adjective: 0, verb: 0 };
        for (let i = 0; i < N; i++) {
            const r = chooseReduplication({ seed: `s${i}`, morphology });
            count[r.system]++;
            assert.equal(!!r.adjective, ['both', 'adjectives'].includes(r.system));
            assert.equal(!!r.verb, ['both', 'verbs'].includes(r.system));
            for (const k of ['adjective', 'verb']) if (r[k] === 'partial') { partial[k]++; assert.equal(r[k === 'verb' ? 'adjective' : 'verb'], 'full'); }          // never partial alone
        }
        for (const [k, share] of Object.entries(shares)) assert.ok(Math.abs(count[k] / N * 100 - share) < 2.5, `${morphology} ${k}: ${count[k]}`);
        if (morphology === 'isolating') assert.equal(partial.adjective + partial.verb, 0);
        else for (const k of ['adjective', 'verb']) assert.ok(Math.abs(partial[k] / count.both * 100 - PARTIAL_SHARE / 2) < 6, `${morphology} partial ${k}`);
    }
});

test('what is repeated of a stem', () => {
    const v = ['a', 'e', 'i', 'o', 'u'], full = s => copyOf(s, 'full', v), partial = s => copyOf(s, 'partial', v);
    assert.deepEqual(['ta', 'tamu', 'kasimo'].map(full), ['ta', 'tamu', 'kasimo']);
    assert.deepEqual(['kasimota', 'arkamitos', 'taimoliku'].map(full), ['kasi', 'arka', 'taimo']);      // more than three syllables; a run of vowels is one
    assert.deepEqual(['tamu', 'stramu', 'api', 'arta', 'aite', 'a', 'pst'].map(partial), ['ta', 'sa', 'ap', 'ar', 'ait', 'a', 'pst']);
});

test('isolating languages say the word twice; the copy comes first', () => {
    const L = find(is('full', 'full'), ISO), [a, b, dog] = goodDog(L);
    assert.equal(b.form, entry(L, b.id).form);
    assert.ok(b.form.startsWith(a.form));
    assert.deepEqual([a.parts[0].kind, a.parts[0].meaning, dog.id], ['repeated', 'very', 'nature.dog']);
    const verbs = clause(L, { S: MAN, V: { head: ['help:verb', 'see:verb'], iterative: true } }).find(t => t.kind === 'alts');
    assert.ok(verbs.options.every(o => o.length === 2 && o[0].parts[0].meaning === 'again'));
    assert.ok(!entry(L, VERY));
});

test('one word in the other languages, with the endings said once', () => {
    for (const [kinds, input] of [[['partial', 'full'], AGG], [['full', 'partial'], AGG], [['full', 'full'], AGG], [['full', 'full'], FUS]]) {
        const L = find(is(...kinds), input), vowels = vowelsOf(L.spec), morph = { spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes };
        for (const e of L.lexicon.filter(e => ['adjective', 'verb'].includes(e.pos)).slice(0, 150)) {
            const [kind, meaning, f] = e.pos === 'verb' ? [kinds[1], 'again', { tense: 'past', person: 1, number: 'plural' }] : [kinds[0], 'very', { number: 'plural' }];
            const once = inflect(e, f, morph), twice = inflect(e, { ...f, redup: { kind, meaning } }, morph), at = twice.parts.findIndex(p => p.kind === 'reduplicant');
            assert.deepEqual(twice.parts.filter((_, i) => i !== at), once.parts);
            assert.ok(twice.parts[at].text.startsWith(copyOf(twice.parts[at + 1].text, kind, vowels)), e.id);       // the stem as it is here, irregular or not
            assert.equal(twice.form, twice.parts.map(p => p.text).join(''));
        }
    }
});

test('an irregular stem is repeated as it is, and so is its regular counterpart', () => {
    const L = find(is('full', 'full'), { ...FUS, order: 'SOV' }), morph = { spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes };
    let seen = 0;
    for (const e of L.lexicon.filter(e => e.pos === 'verb')) for (const tense of ['present', 'past']) {
        const r = inflect(e, { tense, person: 1, number: 'singular', redup: { kind: 'full', meaning: 'again' } }, morph);
        if (r.parts[1].kind !== 'stem-alt') continue;
        seen++;
        assert.ok(r.irregular.regular.startsWith(copyOf(e.form, 'full', vowelsOf(L.spec))));
        assert.notEqual(r.irregular.regular, r.form);
    }
    assert.ok(seen > 0);
});

test('"very" is a word where adjectives are not repeated: before the adjective, once for all the alternatives', () => {
    for (const input of [ISO, AGG, FUS]) {
        const L = find(r => !r.adjective, input);
        assert.deepEqual(goodDog(L).map(t => t.id), [VERY, entry(L, goodDog(L)[1].id).id, 'nature.dog']);
        assert.equal(L.lexicon.filter(e => e.form === entry(L, VERY).form).length, 1);
        assert.ok(L.history.lexicon.some(w => w.id === VERY));
        const many = clause(L, { initial: [{ head: 'dog:noun', adj: ['good:adjective', 'small:adjective'], very: true }] });
        assert.deepEqual([many[0].id, many[1].kind, many[1].options.length], [VERY, 'alts', 2]);
    }
    const after = find(r => !r.adjective, { ...ISO, adjPosition: 'after' });
    assert.deepEqual(goodDog(after).map(t => t.id).slice(0, 2), ['nature.dog', VERY]);
});

test('"again" closes the clause where verbs are not repeated, also in the genres whose dictionary leaves it out', () => {
    for (const input of [ISO, AGG, { genre: 'war' }, { genre: 'machine' }]) {
        const L = find(r => !r.verb, input);
        assert.equal(clause(L, { S: MAN, V: HELP, O: { head: 'dog:noun' } }).at(-1).id, AGAIN);
        assert.equal(L.lexicon.filter(e => e.id === AGAIN).length, 1);
        assert.ok(!L.skippedSamples.length);
    }
    const M = find(r => !!r.verb, { genre: 'war' });
    assert.ok(!clause(M, { S: MAN, V: HELP }).some(t => t.id === AGAIN));
});

test('the words are made late: templates do not ask for them, so no other word depends on them', () => {
    const t = everyTemplate.filter(x => JSON.stringify(x).includes('"iterative":true') || JSON.stringify(x).includes('"very":true'));
    assert.ok(t.length >= 20);
    for (const x of t) for (const ref of templateRefs(x)) assert.ok(!/^(very|again):|\.very$|\.again$/.test(ref));
    const L = find(r => r.system === 'none', { genre: 'war' });
    assert.deepEqual(L.lexicon.map(e => e.id).filter(id => id !== 'grammar.exceed' && !neededWords(L.syntax.information).includes(id)).slice(-2), [VERY, AGAIN]);
});

test('a dictionary without "again" loses only the sentences that need it', () => {
    const seed = find(r => r.system === 'none', AGG).spec.seed, L = generateLanguage({ ...AGG, seed }, vocabulary.filter(e => e.id !== AGAIN), templates, derivations);
    assert.ok(L.skippedSamples.length > 0 && L.skippedSamples.every(s => s.missing === AGAIN));
});

test('every genre has a sentence with "very" or "again and again"; no sentence mixes them with a comparative or an aspect', () => {
    for (const [genre, list] of Object.entries(templates.genres)) assert.ok(list.some(t => t.V?.iterative || t.O?.very), genre);
    assert.ok(templates.universal.some(t => t.V?.iterative) && templates.universal.some(t => t.adv?.clause.O?.very));
    for (const t of everyTemplate) assert.ok(!(t.V?.iterative && t.V.aspect) && !(t.O?.very && t.O.degree), t.en);
});

test('predicates that agree with subjects of different genders are repeated too', () => {
    const L = find(is('full', 'full'), { ...plain, morphology: 'fusional', gender: 'masculine-feminine-neuter' });
    const t = clause(L, { S: { head: L.lexicon.filter(e => e.pos === 'noun').slice(0, 12).map(e => e.id) }, V: { head: 'be:verb' }, O: { head: 'good:adjective', very: true } });
    const flat = x => x.kind === 'alts' ? x.options.flat().flatMap(flat) : [x], good = t.flatMap(flat).filter(w => w.gloss.startsWith('good'));
    assert.ok(good.length && good.every(w => w.parts[0].kind === 'reduplicant'));
});

test('every page and export shows reduplication, or the words used instead', () => {
    for (const [want, input] of [[is('full', 'full'), ISO], [is('partial', 'full'), AGG], [r => r.system === 'verbs', AGG], [r => r.system === 'adjectives', FUS], [r => r.system === 'none', FUS]]) {
        const L = find(want, input), text = L.syntax.reduplicationText, { system } = L.syntax.reduplication, guide = buildGuide(L);
        assert.equal(reduplicationExamples(L).length, 6);
        const t = guide.sections[2].topics.find(x => x.id === 'reduplication');
        assert.ok(t.text && t.local.includes(text), system);
        const glosses = t.examples.flatMap(e => e.words.map(w => w.gloss)).join(' ');
        assert.equal(/INTS/.test(glosses), ['both', 'adjectives'].includes(system));
        assert.equal(/ITER/.test(glosses), ['both', 'verbs'].includes(system));
        assert.equal(/~/.test(glosses), system !== 'none' && input !== ISO);
        assert.equal(guide.abbreviations.some(a => a.code === 'INTS'), ['both', 'adjectives'].includes(system));
        assert.match(grammarTablesHtml(L), /class="card reduplication"/);
        assert.ok(samplesHtml(L).includes(text));
        assert.ok(JSON.stringify(describeLanguage(L)).includes(JSON.stringify(text).slice(1, -1)));
        assert.match(toMarkdown(languageDocument(L)), /## Reduplication/);
        assert.equal(JSON.stringify(languageJson(L)).includes(VERY), !L.syntax.reduplication.adjective);
        assert.ok(reduplicationExamples(L).every(r => tokenText(r.tokens)));
    }
});
