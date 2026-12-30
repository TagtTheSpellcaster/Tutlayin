// The five errors corrected in 1.45.1 (found while comparing the generator with GramBank).
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { resolveSpec, OPTIONS } from '../src/spec.js';
import { encodeLanguageCode, decodeLanguageCode } from '../src/code.js';
import { inflect } from '../src/morphology/inflect.js';
import { chooseGender, FIELDS, FIELD_MIN, sexOf, isPerson } from '../src/morphology/gender.js';
import { realize, tokenText } from '../src/syntax/realize.js';
import { describeLanguage } from '../src/description/describe.js';
import { vocabulary, templates, derivations, everyTemplate } from './helpers.mjs';

const gen = input => generateLanguage(input, vocabulary, templates, derivations);
const langOf = L => ({ spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes, lexicon: L.lexicon });
const text = (L, t) => tokenText(realize({ id: 'x', en: 'x', ...t }, langOf(L)).tokens);

test('isolating languages do not claim a marking of tense they do not have', () => {
    const L = gen({ seed: 'iso', morphology: 'isolating' });
    const say = tense => text(L, { tense, S: { head: 'dog:noun' }, V: { head: 'run:verb' } });
    assert.equal(say('past'), say('present')); assert.equal(say('future'), say('present'));
    const all = JSON.stringify(describeLanguage(L));
    assert.match(all, /tense is not marked and is understood/);
    assert.doesNotMatch(all, /tense, aspect and negation are marked/);
    assert.match(L.syntax.localText.tenseSequence, /not marked/);
});

test('commands, questions and sentences with an adverb of time follow the basic order of the language', () => {
    assert.ok(everyTemplate.every(t => !('seq' in t)), 'no template imposes an order');
    const parts = { S: { head: 'pronoun.first_person_plural' }, V: { head: 'see:verb' }, O: { head: 'water:noun' } };
    for (const order of OPTIONS.order) {
        const L = gen({ seed: 'ord', order, morphology: 'isolating', articles: 'none' });
        const word = { S: text(L, { S: parts.S }), V: text(L, { V: parts.V }), O: text(L, { O: parts.O }), T: text(L, { initial: [{ head: 'tomorrow:noun' }] }) };
        const want = letters => letters.map(k => word[k]).join(' '), of = keep => [...order].filter(k => keep.includes(k));
        assert.equal(text(L, { mood: 'imperative', V: parts.V, O: parts.O }), want(of('VO')), order);
        assert.equal(text(L, { tense: 'future', initial: [{ head: 'tomorrow:noun' }], S: parts.S, V: parts.V }), want(['T', ...of('SV')]), order);
    }
});

test('fusional languages with genders give pronouns a case ending, in the gender of the pronoun', () => {
    const L = gen({ seed: 'pro', morphology: 'fusional', gender: 'masculine-feminine-neuter', relations: 'cases' });
    const m = { spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes }, fused = m.affixes.fused;
    const get = id => L.lexicon.find(e => e.id === `pronoun.${id}`);
    for (const [id, gender, named] of [['third_person_singular_male', 'masculine', true], ['third_person_singular_female', 'feminine', true], ['third_person_singular_neutral', 'neuter', true], ['third_person_plural', 'masculine', false], ['first_person_plural', 'masculine', false]]) {
        const acc = inflect(get(id), { case: 'accusative' }, m), end = acc.parts.at(-1);
        assert.equal(end.kind, 'fused', id);
        assert.equal(end.raw, fused[gender].singular.accusative, id);
        assert.equal(end.meaning.startsWith(gender), named, `${id}: ${end.meaning}`);
        assert.equal(inflect(get(id), { case: 'nominative' }, m).parts.length, 1, id);
    }
    // the object form already contains the case
    assert.equal(inflect(get('first_person_singular_object'), { case: 'accusative' }, m).parts.length, 1);
});

test('every semantic field, plants included, can belong to a gender; each small gender has a large field', () => {
    const { lexicon } = gen({ seed: 'fields', gender: 'none' }), nouns = lexicon.filter(e => e.pos === 'noun');
    // five words of every field, many of time and ideas
    const free = e => !sexOf(e) && !isPerson(e), words = f => vocabulary.filter(e => e.pos === 'noun' && f.test(e) && free(e));
    const large = new Set(['time', 'ideas']);
    const sample = [...nouns.filter(e => !FIELDS.some(f => f.test(e))), ...FIELDS.flatMap(f => words(f).slice(0, large.has(f.id) ? 60 : FIELD_MIN))];
    const seen = {}; let semantic = 0;
    for (let i = 0; i < 400; i++) {
        const spec = { seed: `s${i}`, morphology: 'agglutinative', genders: ['masculine', 'feminine', 'neuter'] };
        const g = chooseGender(spec, sample);
        if (g.system !== 'semantic') continue;
        semantic++;
        assert.equal(g.fields.length, 4);
        assert.equal(new Set(g.fields.map(f => f.id)).size, 4);
        assert.deepEqual(g.fields.slice(0, 2).map(f => f.id).sort(), ['ideas', 'time']);
        assert.equal(new Set(g.fields.slice(0, 2).map(f => f.gender)).size, 2);
        for (const f of g.fields) seen[f.id] = (seen[f.id] ?? 0) + 1;
    }
    for (const f of FIELDS) assert.ok(seen[f.id] > semantic * 0.1, `${f.id}: ${seen[f.id]} of ${semantic}`);
    const few = sample.filter(e => !FIELDS[0].test(e));
    for (let i = 0; i < 100; i++) assert.ok(!chooseGender({ seed: `s${i}`, morphology: 'agglutinative', genders: ['masculine', 'feminine'] }, few).fields.some(f => f.id === 'plants'), 'a field without words is no rule');
});

test('the partitive article is gone; old codes that ask for it give the same language as "both"', () => {
    assert.ok(!OPTIONS.articles.includes('partitive'));
    const { spec, notes } = resolveSpec({ seed: 'p', articles: 'partitive' });
    assert.equal(spec.articles, 'both'); assert.deepEqual(notes, resolveSpec({ seed: 'p', articles: 'both' }).notes);
    assert.equal(decodeLanguageCode(encodeLanguageCode({ seed: 'p', articles: 'partitive' })).input.articles, 'both');
});
