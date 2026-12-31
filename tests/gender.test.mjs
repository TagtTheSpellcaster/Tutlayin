import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { sexOf, isPerson, describeGender } from '../src/morphology/gender.js';
import { inflect } from '../src/morphology/inflect.js';
import { realize, tokenText } from '../src/syntax/realize.js';
import { lexiconCsv, languageJson } from '../src/export.js';
import { buildGuide } from '../src/grammar/guide.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const TWO = 'masculine-feminine', THREE = 'masculine-feminine-neuter';
const cache = new Map();
const gen = (input, branch = 'daughter') => {
    const key = JSON.stringify([input, branch]);
    if (!cache.has(key)) cache.set(key, generateLanguage(input, vocabulary, templates, derivations, { branch }));
    return cache.get(key);
};
const CASES = ['a', 'b', 'c', 'd'].flatMap(seed => [TWO, THREE].map(gender => ({ seed, gender, morphology: 'agglutinative' })));
const systems = () => CASES.map(c => gen(c));
const entry = (L, lemma) => L.lexicon.find(e => e.lemma === lemma && e.pos === 'noun');

test('sex and persons are recognised in the dictionary', () => {
    const find = (lemma, gloss) => vocabulary.find(e => e.pos === 'noun' && e.lemma === lemma && e.gloss === gloss);
    for (const w of ['woman', 'queen', 'priestess', 'lioness', 'mother-in-law', 'fey queen']) assert.equal(sexOf(find(w)), 'female', w);
    for (const w of ['man', 'king', 'bull', 'mountain king']) assert.equal(sexOf(find(w)), 'male', w);
    for (const w of ['stone', 'army', "giant's club", 'hand']) { assert.equal(sexOf(find(w)), null, w); assert.equal(isPerson(find(w)), false, w); }
    assert.ok(isPerson(find('blacksmith')) && isPerson(find('merchant')));
});

test('both systems occur; every noun and only nouns have a gender; sex and persons come first', () => {
    assert.deepEqual([...new Set(systems().map(L => L.morphology.gender.system))].sort(), ['formal', 'semantic']);
    for (const L of systems()) for (const e of L.lexicon) {
        assert.equal(!!e.gender, e.pos === 'noun', e.id);
        if (e.pos !== 'noun') continue;
        assert.ok(L.spec.genders.includes(e.gender));
        const sex = sexOf(e);
        if (sex) assert.equal(e.gender, sex === 'female' ? 'feminine' : 'masculine', e.id);
        else if (isPerson(e)) assert.equal(e.gender, 'masculine', e.id);
    }
});

test('formal system: the ending in the mother decides, compounds follow the head, few exceptions', () => {
    for (const L of systems().filter(x => x.morphology.gender.system === 'formal')) {
        const g = L.morphology.gender, rule = new Map(g.endings.map(x => [x.sound, x.gender])), byId = new Map(L.lexicon.map(e => [e.id, e]));
        for (const e of L.lexicon) {
            if (e.genderBy === 'ending') assert.equal(e.gender, rule.get([...e.protoForm].at(-1)), e.id);
            if (e.genderBy === 'exception') assert.notEqual(e.gender, rule.get([...e.protoForm].at(-1)), e.id);
            const head = e.genderBy === 'head' && byId.get(e.derivation.bases[1]);
            if (head && !head.loan) assert.equal(e.gender, head.gender, e.id);
        }
        assert.ok(g.reasons.exception > 0 && g.reasons.exception < 0.15 * (g.reasons.ending + g.reasons.exception), String(g.reasons.exception));
        assert.ok(g.predictable > 0.5 && g.predictable < 1, String(g.predictable));
        for (const x of L.spec.genders) assert.ok(g.counts[x] / g.nouns > 0.1, x);
    }
});

test('semantic system: meaning alone decides', () => {
    for (const L of systems().filter(x => x.morphology.gender.system === 'semantic')) {
        const g = L.morphology.gender;
        assert.deepEqual(Object.keys(g.reasons).filter(k => !['sex', 'person', 'field', 'rest'].includes(k)), []);
        assert.ok(g.fields.length >= 2);
        for (const e of L.lexicon.filter(x => x.genderBy === 'rest')) assert.equal(e.gender, g.rest);
    }
});

test('sister languages agree on the gender of inherited words', () => {
    // a word that one sister has replaced (homonyms.js) is no longer the same word
    for (const c of CASES.slice(0, 6)) {
        const sister = new Map(gen(c, 'sister').lexicon.map(e => [e.id, e]));
        for (const e of gen(c).lexicon) { const s = sister.get(e.id); if (e.gender && s && !e.loan && !s.loan && e.protoForm === s.protoForm) assert.equal(s.gender, e.gender, e.id); }
    }
});

test('predicate adjectives agree with she and with each alternative of the subject', () => {
    const L = gen({ seed: 'a', gender: TWO, morphology: 'agglutinative' });
    const lang = { spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes, lexicon: L.lexicon, numerals: L.numerals };
    const big = L.lexicon.find(e => e.lemma === 'small' && e.pos === 'adjective'), m = { spec: L.spec, model: lang.model, affixes: lang.affixes };
    const form = gender => inflect(big, { gender, number: 'singular', case: lang.model.baseCase }, m).form;
    assert.notEqual(form('feminine'), form('masculine'));
    const say = S => tokenText(realize({ id: 'x', en: '', S, V: { head: 'be:verb' }, O: { head: 'small:adjective' } }, lang).tokens);
    assert.ok(say({ head: 'pronoun.third_person_singular_female' }).includes(form('feminine')));
    assert.ok(say({ head: 'pronoun.third_person_singular_male' }).includes(form('masculine')));
    assert.ok(say({ head: ['man:noun', 'woman:noun'] }).includes(`[${form('masculine')}|${form('feminine')}]`));
    assert.ok(say({ head: ['mother:noun', 'woman:noun'] }).includes(form('feminine')));
});

test('no genders, no system; guide, exports and texts carry it when there is one', () => {
    const none = gen({ seed: 'a', gender: 'none' });
    assert.equal(none.morphology.gender, null);
    assert.ok(none.lexicon.every(e => !e.gender));
    assert.deepEqual(describeGender(null), []);
    for (const L of systems().slice(0, 4)) {
        const topic = buildGuide(L).sections.flatMap(s => s.topics).find(t => t.id === 'gender');
        assert.ok(topic.examples.some(e => /woman|women/.test(e.translation) && /feminine/.test(e.translation)));
        const lines = lexiconCsv(L).split('\r\n');
        assert.ok(lines[0].includes(',gender'));
        const woman = entry(L, 'woman');
        assert.ok(lines.some(l => l.includes(`,${woman.id},`) && /,feminine(,|$)/.test(l)));
        assert.equal(JSON.parse(languageJson(L)).lexicon.find(e => e.id === woman.id).gender, 'feminine');
    }
});
