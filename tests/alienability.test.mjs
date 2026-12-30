import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { resolveSpec } from '../src/spec.js';
import { chooseAlienability, isInalienable, ALIENABILITY_SHARES, INALIENABLE_SHARES } from '../src/syntax/alienability.js';
import { buildIndex, realize, possessorExamples, tokenText } from '../src/syntax/realize.js';
import { buildGuide } from '../src/grammar/guide.js';
import { grammarTablesHtml, samplesHtml } from '../src/ui/render.js';
import { describeLanguage } from '../src/description/describe.js';
import { languageDocument, toMarkdown, languageJson } from '../src/export.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const cache = new Map();
const gen = input => { const k = JSON.stringify(input); if (!cache.has(k)) cache.set(k, generateLanguage(input, vocabulary, templates, derivations)); return cache.get(k); };
const find = (which, input) => { for (let i = 0; i < 2000; i++) { const x = { ...input, seed: `a${i}` }; if (chooseAlienability(resolveSpec(x).spec) === which) return gen(x); } throw new Error(which); };
const BASE = { articles: 'none', order: 'SVO', gender: 'none', numerals: 'decimal', classifiers: 'none', numbers: 'singular-plural' };
const AGG = { ...BASE, relations: 'cases', caseSystem: 'extensive', morphology: 'agglutinative' }, ISO = { articles: 'none', order: 'SVO', morphology: 'isolating' }, FUS = { ...BASE, relations: 'cases', morphology: 'fusional' };
const langOf = L => ({ spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes, lexicon: L.lexicon, numerals: L.numerals, info: L.syntax.information, subordination: L.syntax.subordination, local: L.syntax.local, possession: L.syntax.possession, copula: L.syntax.copula, alienability: L.syntax.alienability });
const phrase = (L, np) => realize({ id: 'x', en: 'x', initial: [np] }, langOf(L)).tokens;
// "mother+possessor" : the ids of the words with the kinds of their endings
const shape = tokens => tokens.map(t => t.kind === 'alts' ? `[${t.options.map(shape).join('|')}]` : [t.id.replace(/^\w+\.(first_person_singular$)?/, (m, i) => i ? 'I' : ''), ...t.parts.filter(p => ['possessor', 'case'].includes(p.kind)).map(p => p.meaning)].join('+')).join(' ');
const my = head => ({ head, poss: 'my:determiner' }), ofMan = (head, man = {}) => ({ head, gen: { head: 'man:noun', ...man } });

test('shares by morphological type and by class of nouns', () => {
    assert.equal(Object.values(INALIENABLE_SHARES).reduce((a, b) => a + b, 0), 100);
    for (const [morphology, share] of Object.entries(ALIENABILITY_SHARES)) {
        const N = 4000, count = { none: 0, both: 0, kin: 0, body: 0 };
        for (let i = 0; i < N; i++) count[chooseAlienability({ seed: `s${i}`, morphology })]++;
        const distinct = N - count.none;
        assert.ok(Math.abs(distinct / N * 100 - share) < 2.5, `${morphology}: ${distinct}`);
        if (share) for (const [k, p] of Object.entries(INALIENABLE_SHARES)) assert.ok(Math.abs(count[k] / distinct * 100 - p) < 4, `${morphology} ${k}: ${count[k]}`);
    }
});

test('which nouns are inalienable', () => {
    const { byId } = buildIndex(vocabulary), is = (id, which) => { assert.ok(byId.has(id), id); return isInalienable(byId.get(id), which); };
    for (const id of ['family.mother', 'family.wife', 'family.mother_in_law', 'society.grandchild', 'body.granddaughter']) assert.deepEqual(['both', 'kin', 'body', 'none'].map(w => is(id, w)), [true, true, false, false], id);
    for (const id of ['body.hand', 'body.heart', 'body.eyebrow']) assert.deepEqual(['both', 'kin', 'body', 'none'].map(w => is(id, w)), [true, false, true, false], id);
    for (const lemma of ['friend', 'name', 'soul', 'clan', 'blood', 'dog', 'matchmaker', 'childbirth', 'hairdresser', 'midwife', 'ancestor']) for (const e of vocabulary.filter(x => x.lemma === lemma)) assert.ok(!isInalienable(e, 'both'), lemma);
});

test('isolating: the possessor stands next to an inalienable noun', () => {
    const L = find('both', ISO);
    assert.equal(shape(phrase(L, my('hand:noun'))), 'I hand');
    assert.equal(shape(phrase(L, my('dog:noun'))), 'my dog');
    assert.equal(shape(phrase(L, ofMan('hand:noun'))), 'hand man');
    assert.equal(shape(phrase(L, ofMan('dog:noun'))).split(' ').length, 3);
    assert.equal(shape(phrase(find('both', { ...ISO, order: 'SOV' }), ofMan('hand:noun'))), 'man hand');
    assert.equal(shape(phrase(find('kin', ISO), my('hand:noun'))), 'my hand');
    assert.equal(shape(phrase(find('body', ISO), my('mother:noun'))), 'my mother');
    assert.equal(shape(phrase(find('none', ISO), my('hand:noun'))), 'my hand');
});

test('agglutinative: the suffix is only on inalienable nouns, also with a noun as possessor', () => {
    const L = find('both', AGG);
    assert.match(shape(phrase(L, my('hand:noun'))), /^hand\+poss\.1\.singular/);
    assert.match(shape(phrase(L, my('dog:noun'))), /^my dog(?!.*poss)/);
    assert.match(shape(phrase(L, ofMan('hand:noun'))), /^hand\+poss\.3\.singular\S* man(?!.*genitive)/);
    assert.match(shape(phrase(L, ofMan('hand:noun', { number: 'plural' }))), /^hand\+poss\.3\.plural/);
    assert.match(shape(phrase(L, ofMan('hand:noun', { and: { head: 'woman:noun' } }))), /^hand\+poss\.3\.plural/);
    assert.match(shape(phrase(L, ofMan('dog:noun'))), /^dog\S* man\+genitive$/);
    // no distinction: the suffix on every noun, the genitive with every noun
    const N = find('none', AGG);
    assert.match(shape(phrase(N, my('dog:noun'))), /^dog\+poss\.1\.singular/);
    assert.match(shape(phrase(N, ofMan('hand:noun'))), /man\+genitive$/);
});

test('alternatives of different classes are whole phrases; those of one class share the possessor', () => {
    const L = find('both', ISO);
    assert.equal(shape(phrase(L, my(['friend:noun', 'mother:noun']))), '[my friend|I mother]');
    assert.equal(shape(phrase(L, my(['father:noun', 'mother:noun']))), 'I [father|mother]');
    assert.match(shape(phrase(find('both', AGG), my(['friend:noun', 'mother:noun']))), /^\[my friend\S*\|mother\+poss\.1\.singular\S*\]$/);
    // a missing word is reported once
    assert.deepEqual(realize({ id: 'x', en: 'x', initial: [my(['friend:noun', 'nothere:noun', 'mother:noun'])] }, langOf(L)).partial, ['nothere:noun']);
});

test('inclusive "our" becomes the inclusive pronoun', () => {
    for (let i = 0; i < 4000; i++) {
        const x = { ...ISO, seed: `i${i}` };
        if (chooseAlienability(resolveSpec(x).spec) !== 'both') continue;
        const L = gen(x);
        if (!L.lexicon.some(e => e.id === 'function.our_inclusive')) { cache.delete(JSON.stringify(x)); continue; }
        const said = t => phrase(L, { head: 'mother:noun', poss: 'our:determiner', ...t })[0].id;
        assert.equal(said({ ourInclusive: true }), 'pronoun.first_person_inclusive');
        assert.equal(said({}), 'pronoun.first_person_plural');
        return;
    }
    assert.fail('no language');
});

test('"I have" with the genitive follows the class of the noun', () => {
    for (let i = 0; i < 4000; i++) {
        const x = { ...AGG, seed: `g${i}` };
        if (chooseAlienability(resolveSpec(x).spec) !== 'both') continue;
        const L = gen(x);
        if (L.syntax.possession !== 'genitive') { cache.delete(JSON.stringify(x)); continue; }
        const have = head => shape(realize({ id: 'x', en: 'x', S: { head: 'pronoun.first_person_singular' }, V: { head: 'have:verb' }, O: { head, det: 'indefinite' } }, langOf(L)).tokens);
        assert.match(have('dog:noun'), /^my dog/);
        assert.match(have('brother:noun'), /^brother\+poss\.1\.singular/);
        return;
    }
    assert.fail('no language');
});

test('guide, tables, sentences, description and exports say how it is done', () => {
    for (const [which, input, text] of [['both', ISO, 'juxtaposed'], ['kin', ISO, 'juxtaposed'], ['none', ISO, 'word'], ['both', AGG, 'split'], ['body', AGG, 'split'], ['none', AGG, 'suffix'], ['none', FUS, 'word']]) {
        const L = find(which, input), says = L.syntax.alienabilityText, label = `${input.morphology} ${which}`;
        const topics = buildGuide(L).sections[0].topics, t = topics.find(x => x.id === 'possession');
        assert.ok(t.text && t.local.includes(says) && t.examples.length >= 6 && t.box.calque, `${label} ${text}`);
        // the suffix is never shown on a noun that does not take it
        if (text === 'split') for (const e of topics.flatMap(x => x.examples)) for (const w of e.words) if (/POSS/.test(w.gloss)) assert.ok(L.lexicon.some(x => x.pos === 'noun' && isInalienable(x, which) && w.gloss.startsWith(x.lemma)), `${label}: ${w.gloss}`);
        assert.equal(possessorExamples(L).length, 6, label);
        assert.ok(grammarTablesHtml(L).includes('Saying “my”') && samplesHtml(L).includes(says.slice(0, 40)), label);
        assert.ok(JSON.stringify(describeLanguage(L).sections).includes(says.slice(0, 40)), label);
        const doc = languageDocument(L);
        assert.ok(doc.sections.some(s => s.title === 'Possessors') && toMarkdown(doc).includes(tokenText(possessorExamples(L)[0].tokens)), label);
        assert.equal(JSON.parse(languageJson(L)).syntax.alienability, which);
        assert.equal(L.skippedSamples.length, 0, label);
    }
});
