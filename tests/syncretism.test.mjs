import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { languageDocument, languageJson } from '../src/export.js';
import { describeLanguage, plainText } from '../src/description/describe.js';
import { buildGuide } from '../src/grammar/guide.js';
import { syncretismExamples, tokenText } from '../src/syntax/realize.js';
import { inflect, sharesEnding } from '../src/morphology/inflect.js';
import { chooseSyncretism, withSyncretism, withSharedCells, sameEnding, SYNCRETISM_SHARES } from '../src/morphology/syncretism.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const gen = input => generateLanguage(input, vocabulary, templates, derivations);
const draws = morphology => Array.from({ length: 4000 }, (_, i) => chooseSyncretism({ seed: `s${i}`, morphology }));
const near = (a, b, tolerance, text) => assert.ok(Math.abs(a - b) <= tolerance, `${text}: ${a}, expected ${b}`);

test('shared endings: the shares of the languages, tenses, numbers and persons', () => {
    assert.equal(chooseSyncretism({ seed: 'a', morphology: 'isolating' }), null);
    for (const type of ['agglutinative', 'fusional']) {
        const all = draws(type), some = all.filter(Boolean);
        near(100 * some.length / all.length, SYNCRETISM_SHARES[type], 3, type);
        const plural = some.filter(x => x.cells[1] === '3.plural');
        near(100 * plural.filter(x => x.cells[0] === '2.plural').length / plural.length, 60, 5, 'second = third');
        if (type === 'agglutinative') assert.ok(some.every(x => x.tense === null && x.cells[1] === '3.plural'));
        else {
            near(100 * some.filter(x => x.tense).length / some.length, 70, 4, 'one tense only');
            const singular = some.filter(x => x.cells[1] === '3.singular');
            assert.ok(singular.length && singular.every(x => ['past', 'future'].includes(x.tense) && x.cells[0] === '2.singular'), 'never in the present, whose third person has no ending');
        }
    }
});

test('shared endings: in the base table, in the classes, in the exclusive and in the remote past', () => {
    const choice = { tense: null, cells: ['2.plural', '3.plural'] }, table = { verb: { agreement: { '2.plural': 'a', '3.plural': 'b' } }, classOverlays: { verb: [null, { agreement: { '2.plural': 'c' } }, { agreement: { '3.plural': 'd' } }] } };
    const out = withSyncretism(table, choice);
    assert.deepEqual(out.verb.agreement, { '2.plural': 'b', '3.plural': 'b' });
    assert.deepEqual(out.classOverlays.verb.slice(1), [{ agreement: {} }, { agreement: { '2.plural': 'd', '3.plural': 'd' } }]);
    assert.equal(table.verb.agreement['2.plural'], 'a', 'the first table is not changed');
    const rows = { past: { '1.exclusive': 'x', '1.inclusive': 'y', '3.plural': 'z' }, 'remote past': { '1.exclusive': 'p', '1.inclusive': 'q', '3.plural': 'r' }, present: { '1.exclusive': 'k', '3.plural': 'm' } };
    const past = withSharedCells(rows, { tense: 'past', cells: ['1.plural', '3.plural'] });
    assert.equal(past.past['1.exclusive'], 'z'); assert.equal(past.past['1.inclusive'], 'y'); assert.equal(past['remote past']['1.exclusive'], 'r'); assert.equal(past.present['1.exclusive'], 'k');
    assert.deepEqual(sameEnding({ fused: past }, 'past', '3.plural'), ['1.exclusive']);
});

test('the subject pronoun is said where another person has the same ending, and only there', () => {
    let kept = 0, dropped = 0;
    for (let i = 0; i < 14; i++) {
        const L = gen({ genre: ['court', 'war', 'fey', 'infernal', 'wasteland', 'orcish', 'hive'][i % 7], seed: `sy${i}` });
        if (!L.morphology.affixes.verb) continue;
        for (const x of syncretismExamples(L)) {
            assert.equal(x.tokens.flat().filter(t => t.id?.startsWith('pronoun.')).length, 1, `${x.english} ${tokenText(x.tokens)}`);
            kept++;
        }
        const morph = { spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes };
        // sentences such as "I eat bread": the pronoun is there exactly where the ending is shared
        for (const s of L.samples) {
            const verb = s.tokens.find(t => t.id?.startsWith('verb.')), e = verb && L.lexicon.find(x => x.id === verb.id);
            if (!/^I (sleep|eat|see|go|come) /.test(s.english) || !e) continue;
            const pronoun = s.tokens.some(t => t.id === 'pronoun.first_person_singular');
            assert.equal(pronoun, sharesEnding(e, { tense: 'present', person: 1, number: 'singular' }, morph), `${s.english} ${tokenText(s.tokens)}`);
            if (!pronoun) dropped++;
        }
    }
    assert.ok(kept >= 6, `kept ${kept}`); assert.ok(dropped > 5, `dropped ${dropped}`);
});

test('shared endings: the two persons are one form, and the pages, the guide and the exports say so', () => {
    let L = null;
    for (let i = 0; !L; i++) { const x = gen({ genre: 'court', seed: `cp${i}` }); if (syncretismExamples(x).length) L = x; }
    const { cells, tenses } = L.syntax.syncretism[0], morph = { spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes }, tense = tenses?.[0] ?? 'present';
    const of = c => ({ tense, person: Number(c[0]), number: c.split('.')[1] }), verb = L.lexicon.find(e => e.pos === 'verb' && !L.morphology.affixes.suppletion[e.id] && sharesEnding(e, of(cells[0]), morph));
    assert.equal(inflect(verb, of(cells[0]), morph).form, inflect(verb, of(cells[1]), morph).form);
    assert.match(L.syntax.syncretismText, /same form for/);
    const topic = buildGuide(L).sections.flatMap(s => s.topics).find(t => t.title === 'Persons with the same form');
    assert.ok(topic.text && topic.examples.length >= 2);
    assert.ok(JSON.stringify(languageDocument(L)).includes('has the same form for'));
    assert.ok(describeLanguage(L).sections.flatMap(s => [...s.paragraphs, ...(s.subsections ?? []).flatMap(x => x.paragraphs)]).map(plainText).some(p => p.includes('has the same form for')));
    assert.ok(JSON.parse(languageJson(L)).syntax.syncretism.length);
});
