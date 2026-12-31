import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ORDER_COUNTS, OPTIONS, orderFrom } from '../src/spec.js';
import { GENRE_IDS } from '../src/genres.js';
import { settings, loadData, auditOne } from '../tools/audit.mjs';
import { TRAITS, PAIRS, IMPLICATIONS, MEASURES, syllableClass } from '../tools/audit/traits.mjs';
import { tally, compare, quantiles, association, summarise, report } from '../tools/audit/count.mjs';

const data = loadData();
const records = Array.from({ length: 32 }, (_, i) => auditOne(i, 'test', data));

test('orders: every order can be drawn, as often as in WALS 81A', () => {
    assert.deepEqual(Object.keys(ORDER_COUNTS).sort(), [...OPTIONS.order].sort());
    const n = 11870, drawn = tally(Array.from({ length: n }, (_, i) => orderFrom((i + 0.5) / n)));
    for (const [order, count] of Object.entries(ORDER_COUNTS)) assert.ok(Math.abs(drawn[order] - count * 10) <= 1, `${order}: ${drawn[order]}`);
    assert.equal(orderFrom(0), 'SOV'); assert.equal(orderFrom(1 - Number.EPSILON), 'OSV');
});

test('orders: Instant generate uses the weights', () => {
    const page = fs.readFileSync(new URL('../src/ui/main.js', import.meta.url), 'utf8'), body = page.slice(page.indexOf('function randomize()'), page.indexOf('// quick profiles'));
    assert.match(body, /\$\('word-order'\)\.value = orderFrom\(Math\.random\(\)\)/);
    assert.equal(body.match(/\[[^\]]*'word-order'[^\]]*\]/), null, 'not among the settings drawn all alike');
});

test('audit: three languages in four have a genre, all the genres in turn, and the settings depend on number and seed only', () => {
    const all = Array.from({ length: 4 * GENRE_IDS.length }, (_, i) => settings(i, 'x')), genres = tally(all.map(s => s.genre));
    assert.equal(genres.none, GENRE_IDS.length);
    for (const g of GENRE_IDS) assert.equal(genres[g], 3, g);
    assert.deepEqual(settings(7, 'x'), settings(7, 'x')); assert.notDeepEqual(settings(7, 'x'), settings(7, 'y'));
    for (const s of all.filter(s => s.genre === 'none')) for (const [key, values] of Object.entries(OPTIONS)) if (key in s) assert.ok(values.includes(s[key]), key);
});

test('audit: every language is made, and every trait has a value the source knows', () => {
    for (const r of records) {
        assert.equal(r.error, undefined);
        for (const t of TRAITS) { assert.ok(r.traits[t.id] || (t.id === 'syncretism' && r.traits.person === 'none'), t.id); if (t.ref && r.traits[t.id]) assert.ok(r.traits[t.id] in t.ref, `${t.id}: ${r.traits[t.id]}`); }
        for (const m of MEASURES) assert.ok(r.measures[m.id] === null || Number.isFinite(r.measures[m.id]), m.id);
    }
    for (const id of ['serial', 'passive', 'inalienable', 'copula']) assert.equal(new Set(records.map(r => r.traits[id])).size, 2, `${id} tells languages apart`);
    assert.deepEqual(auditOne(3, 'test', data), records[3]);
});

test('audit: syllable types of WALS 12', () => {
    assert.equal(syllableClass({ onsets: ['p', 't'], codas: [], finals: [] }), 'simple');
    assert.equal(syllableClass({ onsets: ['pr'], codas: [], finals: ['n'] }), 'moderate');
    assert.equal(syllableClass({ onsets: ['st'], codas: [], finals: [] }), 'complex');
    assert.equal(syllableClass({ onsets: ['p'], codas: ['nt'], finals: ['n'] }), 'complex');
});

test('audit: shares, distances, quantiles and associations', () => {
    assert.equal(compare({ a: 5, b: 5 }, { a: 50, b: 50 }).distance, 0);
    assert.equal(compare({ a: 5 }, { b: 5 }).distance, 100);
    assert.equal(compare({ a: 5 }).distance, null);
    assert.deepEqual(quantiles([3, null, 1, 2]), { n: 3, min: 1, low: 1, median: 2, high: 3, max: 3 });
    const made = pairs => pairs.map(([order, tone]) => ({ traits: { order, tone } }));
    assert.equal(association(made([['a', 'x'], ['b', 'y'], ['a', 'x'], ['b', 'y']]), 'order', 'tone'), 1);
    assert.equal(association(made([['a', 'x'], ['a', 'y'], ['b', 'x'], ['b', 'y']]), 'order', 'tone'), 0);
    assert.equal(association(made([['a', 'x'], ['b', 'x']]), 'order', 'tone'), null);
});

test('audit: the report names every trait, combination, implication and measure', () => {
    const [genres, free] = [records.filter(r => r.genre !== 'none'), records.filter(r => r.genre === 'none')].map(summarise);
    const text = report({ genres, free }, { version: '0.0.0' });
    for (const { label } of [...TRAITS, ...PAIRS, ...IMPLICATIONS, ...MEASURES]) assert.ok(text.includes(label), label);
    assert.doesNotMatch(text, /NaN|undefined/);
});
