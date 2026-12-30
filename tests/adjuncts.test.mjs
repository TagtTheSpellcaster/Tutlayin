import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { resolveSpec } from '../src/spec.js';
import { GENRE_IDS } from '../src/genres.js';
import { chooseAdjuncts, placeAdjuncts, BEFORE_SHARE } from '../src/syntax/adjuncts.js';
import { chooseVerbPerson } from '../src/morphology/verb-person.js';
import { chooseComparison } from '../src/syntax/comparison.js';
import { chooseLocal } from '../src/syntax/local.js';
import { chooseReduplication, AGAIN } from '../src/morphology/reduplication.js';
import { neededWords, EVERYDAY_WORDS } from '../src/morphology/missing-words.js';
import { realize, adjunctExamples } from '../src/syntax/realize.js';
import { buildGuide } from '../src/grammar/guide.js';
import { grammarTablesHtml, samplesHtml } from '../src/ui/render.js';
import { describeLanguage } from '../src/description/describe.js';
import { languageDocument, toMarkdown } from '../src/export.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const cache = new Map();
const gen = (input, words = vocabulary) => { const k = JSON.stringify(input) + words.length; if (!cache.has(k)) cache.set(k, generateLanguage(input, words, templates, derivations)); return cache.get(k); };
const find = (input, f) => {
    for (let i = 0; i < 20000; i++) { const x = { ...input, seed: `a${i}` }, spec = resolveSpec(x).spec; if (f(spec)) return gen(x); }
    throw new Error('no such language');
};
const AGG = { morphology: 'agglutinative', articles: 'none', gender: 'none', number: 'singular-plural', relations: 'cases', caseSystem: 'extensive' };
const partsOf = L => ({ ...L.syntax, spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes, lexicon: L.lexicon, numerals: L.numerals, info: L.syntax.information });
const say = (L, t) => { const r = realize({ id: 'x', en: 'x', ...t }, partsOf(L)); assert.ok(r.tokens, JSON.stringify(r)); return r.tokens; };
const ids = tokens => tokens.map(t => t.id.split('.').pop()), meanings = w => w.parts.map(p => p.meaning).filter(Boolean);
const N = lemma => ({ head: `${lemma}:noun` }), V = (lemma, more) => ({ head: `${lemma}:verb`, ...more }), at = (adp, noun, kase = 'locative') => ({ adp: `${adp}:adposition`, case: kase, np: N(noun) });
const EAT = { S: N('man'), V: V('eat'), O: N('bread'), A: at('in', 'house') }, SLEEP = adp => ({ S: N('man'), V: V('sleep'), A: at(adp, 'house') });

test('the share holds where the object precedes the verb; the others never have the phrase first', () => {
    for (const order of ['SOV', 'OSV', 'OVS', 'SVO', 'VSO', 'VOS']) {
        let before = 0;
        for (let i = 0; i < 2000; i++) if (chooseAdjuncts({ seed: `s${i}`, order }) === 'before') before++;
        if (order.indexOf('O') < order.indexOf('V')) assert.ok(Math.abs(before / 20 - BEFORE_SHARE) < 5, `${order}: ${before / 20}`); else assert.equal(before, 0, order);
    }
    assert.deepEqual(placeAdjuncts(['S', 'O+', 'V+', 'O', 'V'], ['B'], 'before'), ['S', 'B', 'O+', 'V+', 'O', 'V']);
    assert.deepEqual(placeAdjuncts(['O', 'V', 'S'], ['A'], 'after'), ['O', 'V', 'S', 'A']);
});

test('the phrase stands before the object, or before the verb without one', () => {
    const wanted = { SOV: [['man', 'house', 'bread', 'eat'], ['man', 'house', 'sleep']], OSV: [['house', 'bread', 'man', 'eat'], ['house', 'man', 'sleep']], OVS: [['house', 'bread', 'eat', 'man'], ['house', 'sleep', 'man']] };
    for (const [order, [withObject, without]] of Object.entries(wanted)) {
        const first = find({ ...AGG, order }, s => chooseAdjuncts(s) === 'before'), last = find({ ...AGG, order }, s => chooseAdjuncts(s) === 'after');
        if (order === 'OSV') assert.equal(ids(say(first, SLEEP('in')))[0], 'house'); else assert.deepEqual(ids(say(first, SLEEP('in'))), without);
        assert.deepEqual(ids(say(first, EAT)), withObject);
        for (const t of [EAT, SLEEP('in')]) assert.equal(ids(say(last, t)).at(-1), 'house', order);
    }
    assert.equal(ids(say(gen({ ...AGG, seed: 'a', order: 'SVO' }), EAT)).at(-1), 'house');
});

test('"again" and "exceed" still close the clause', () => {
    const L = find({ ...AGG, order: 'SOV' }, s => chooseAdjuncts(s) === 'before' && !chooseReduplication(s).verb);
    const again = say(L, { ...EAT, V: V('eat', { iterative: true }) });
    assert.equal(again.at(-1).id, AGAIN);
    assert.equal(ids(again)[1], 'house');
    const M = find({ morphology: 'isolating', articles: 'none', order: 'SOV' }, s => chooseAdjuncts(s) === 'before' && chooseComparison(s) === 'exceed');
    assert.equal(ids(say(M, { S: N('road'), V: V('be'), O: { head: 'long:adjective', degree: 'comparative' }, A: { adp: 'than:conjunction', case: 'ablative', np: N('river') } })).at(-1), 'exceed');
});

test('a locative case says "in", "on" and "at"; other places keep their adposition', () => {
    for (const order of ['SVO', 'SOV']) {
        const L = gen({ ...AGG, seed: 'loc', order }), forms = {};
        for (const adp of ['in', 'on', 'at', 'under', 'behind']) {
            const tokens = say(L, SLEEP(adp)), house = tokens.find(t => t.id.endsWith('.house')), word = tokens.find(t => t.id.endsWith(`.${adp}`));
            assert.deepEqual(meanings(house), ['locative']);
            assert.equal(!!word, ['under', 'behind'].includes(adp), adp);
            if (word) assert.equal(tokens.indexOf(word) - tokens.indexOf(house), order === 'SVO' ? -1 : 1);
            forms[adp] = tokens.map(t => t.form).join(' ');
        }
        assert.equal(new Set([forms.in, forms.under, forms.behind]).size, 3);
    }
    // without a locative the adposition has the base case, as before
    const tokens = say(gen({ ...AGG, seed: 'loc', order: 'SVO', caseSystem: 'moderate' }), SLEEP('under'));
    assert.deepEqual(meanings(tokens.find(t => t.id.endsWith('.house'))), []);
});

test('"who" and "what" have the case of what they ask for', () => {
    const what = { initial: [{ head: 'interrogative.what' }], S: N('man'), V: V('see') }, who = { initial: [{ head: 'interrogative.who' }], V: V('see'), O: N('dog') };
    const kase = (tokens, id) => meanings(tokens.find(t => t.id === `interrogative.${id}`));
    for (const front of ['front', 'in-situ']) for (const relations of ['cases', 'ergative']) {
        const L = find({ ...AGG, relations, order: 'SVO' }, s => chooseLocal(s).wh.position === front && chooseVerbPerson(s).object !== 'always'), ergative = relations === 'ergative';
        assert.deepEqual(kase(say(L, what), 'what'), ergative ? [] : ['accusative']);
        assert.deepEqual(kase(say(L, who), 'who'), ergative ? ['ergative'] : []);
        if (ergative) assert.deepEqual(meanings(say(L, what).find(t => t.id.endsWith('.man'))), ['ergative']);
        assert.deepEqual(kase(say(L, { initial: what.initial, S: N('dog'), V: V('be') }), 'what'), []);
        assert.deepEqual(kase(say(L, { initial: who.initial, V: V('come') }), 'who'), []);
    }
    const L = find({ ...AGG, order: 'SVO' }, s => chooseVerbPerson(s).object === 'always');
    const verb = t => say(L, t).find(x => x.id === 'verb.see').form;
    assert.equal(verb(what), verb({ S: N('man'), V: V('see'), O: N('dog') }));
});

test('every language has the everyday words and the reflexives it needs', () => {
    for (const [i, genre] of [undefined, ...GENRE_IDS].entries()) {
        const L = gen({ seed: `w${i}`, morphology: ['isolating', 'agglutinative', 'fusional'][i % 3], ...(genre ? { genre } : {}) }), byId = new Map(L.lexicon.map(e => [e.id, e]));
        assert.equal(byId.size, L.lexicon.length);
        for (const id of neededWords(L.syntax.information)) {
            const e = byId.get(id);
            assert.ok(e?.form && e.protoForm, `${genre}: ${id}`);
            if (!e.colex) assert.equal(L.lexicon.filter(x => x.form === e.form && !x.colex).length, 1, `${genre}: ${id} = ${e.form}`);
        }
        const he = { head: 'pronoun.third_person_singular_male' };
        assert.ok(realize({ id: 'x', en: 'x', S: he, V: V('see'), O: { refl: true } }, partsOf(L)).tokens, genre);
    }
    const added = gen({ seed: 'w1', genre: 'war' });
    for (const id of EVERYDAY_WORDS) assert.ok(added.history.lexicon.some(w => w.id === id), `history of ${id}`);
    // a word deleted by the user is not added, and the others keep their form
    const input = { seed: 'w1', genre: 'war' }, full = gen(input), less = gen(input, vocabulary.filter(e => e.id !== 'number.always'));
    assert.ok(!less.lexicon.some(e => e.id === 'number.always'));
    assert.equal(less.lexicon.find(e => e.id === 'number.never').form, full.lexicon.find(e => e.id === 'number.never').form);
    assert.equal(neededWords({ reflexive: 'invariant' }).length, EVERYDAY_WORDS.length + 1);
});

test('guide, tables, texts, description and exports say where the phrases stand', () => {
    for (const [order, system] of [['SOV', 'before'], ['SOV', 'after'], ['SVO', 'after']]) {
        const L = find({ ...AGG, order }, s => chooseAdjuncts(s) === system), text = L.syntax.adjunctsText, title = 'Phrases of place and means';
        assert.equal(adjunctExamples(L).length, 4);
        assert.ok(buildGuide(L).sections.flatMap(s => s.topics).some(t => t.id === 'adjuncts'));
        assert.ok(grammarTablesHtml(L).includes(`<h3>${title}</h3>`));
        for (const page of [samplesHtml(L), JSON.stringify(describeLanguage(L, {})), toMarkdown(languageDocument(L))]) assert.ok(page.includes(text.slice(0, 60)));
        assert.equal(/before the object/.test(text), system === 'before');
    }
});
