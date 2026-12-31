import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { GENRES, GENRE_IDS } from '../src/genres.js';
import { withWords, whyLeftOut } from '../src/lexicon/on-request.js';
import { cloneEntry, validateEntry } from '../src/lexicon/schema.js';
import { generateNames } from '../src/names.js';
import { pluralNoun } from '../src/compose/english.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const gen = (input = {}, words = vocabulary, pairs = derivations) => generateLanguage({ seed: 'rw', ...input }, words, templates, pairs);
const reserved = vocabulary.filter(e => e.genres);
const profileOf = id => Object.fromEntries(Object.entries(GENRES[id].profile).map(([k, v]) => [k, [v]]));

test('reserved words name genres that exist; the field is optional, checked and kept by a copy', () => {
    for (const id of ['court', 'spacefarer']) assert.equal(reserved.filter(e => e.genres.includes(id)).length, 72, id);
    for (const e of reserved) for (const g of e.genres) assert.ok(GENRE_IDS.includes(g), `${e.id}: ${g}`);
    const e = reserved[0];
    assert.deepEqual(cloneEntry(e), e);
    assert.ok(!('genres' in cloneEntry(vocabulary[0])));
    for (const genres of [[], 'court', ['court', 'court'], ['']]) assert.ok(validateEntry({ ...e, genres }).some(m => /genres/.test(m)), JSON.stringify(genres));
});

test('a genre has all the words reserved to it, with or without its profile, and no other language has any', () => {
    for (const id of ['court', 'spacefarer']) for (const input of [{}, profileOf(id)]) {
        const own = new Set(gen({ genre: id, ...input }).lexicon.map(e => e.id));
        assert.deepEqual(reserved.filter(e => e.genres.includes(id) && !own.has(e.id)).map(e => e.lemma), [], id);
        assert.deepEqual(reserved.filter(e => !e.genres.includes(id) && own.has(e.id)).map(e => e.lemma), [], id);
    }
    for (const genre of ['none', ...GENRE_IDS].filter(g => !['court', 'spacefarer'].includes(g))) assert.deepEqual(gen({ genre }).lexicon.filter(e => e.genres).map(e => e.lemma), [], genre);
});

test('without the reserved words the other languages are the same', () => {
    const words = vocabulary.filter(e => !e.genres), ids = new Set(words.map(e => e.id)), pairs = derivations.filter(d => ids.has(d.id));
    for (const d of pairs) assert.ok(d.bases.every(b => ids.has(b)), `${d.id} rests on a reserved word`);
    for (const genre of ['none', 'machine', 'draconic', 'merchant']) {
        const { vocabularyPrint: a, ...now } = gen({ genre }), { vocabularyPrint: b, ...before } = gen({ genre }, words, pairs);
        assert.equal(JSON.stringify(now), JSON.stringify(before), genre);
    }
});

test('a reserved word can be made on request elsewhere, and the button says why it was missing', () => {
    const L = gen({ genre: 'marine' }), vizier = reserved.find(e => e.lemma === 'vizier');
    assert.equal(whyLeftOut(vizier, L.spec), 'reserved');
    assert.ok(withWords(L, [vizier.id], vocabulary, derivations).lexicon.some(e => e.id === vizier.id && e.form));
});

test('court names have the titles of the court; spacefarers a name and a clan', () => {
    const titles = new Set(['a', 'b', 'c'].flatMap(seed => generateNames(gen({ genre: 'court', seed }), { kind: 'person', count: 20 }).map(n => n.parts[0].meaning)));
    assert.ok(titles.size >= 5 && [...titles].every(t => ['emperor', 'empress', 'king', 'queen', 'prince', 'princess', 'duke', 'duchess', 'lord', 'lady'].includes(t)), [...titles].join());
    assert.equal(generateNames(gen({ genre: 'spacefarer' }), { kind: 'person', count: 1 })[0].parts.map(p => p.role).join('+'), 'given+family');
});

test('sound: spacefarers use few sibilants, the court longer words than they', () => {
    const text = L => L.lexicon.map(e => e.protoForm).join(''), share = L => text(L).replace(/[^szʃ]/g, '').length / text(L).length, mean = L => text(L).length / L.lexicon.length;
    const over = (input, f) => ['a', 'b', 'c'].reduce((n, seed) => n + f(gen({ ...input, seed })), 0) / 3;
    assert.ok(over({ genre: 'spacefarer' }, share) < 0.6 * over({ morphology: 'isolating' }, share));
    assert.ok(over({ genre: 'court' }, mean) > over({ genre: 'spacefarer' }, mean) + 0.5);
});

test('English plurals of the new words', () => {
    assert.deepEqual(['lady-in-waiting', 'debris', 'regalia', 'coat of arms', 'embassy'].map(pluralNoun), ['ladies-in-waiting', 'debris', 'regalia', 'coats of arms', 'embassies']);
});
