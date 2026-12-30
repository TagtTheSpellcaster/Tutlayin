import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateLanguage } from '../src/engine.js';
import { genderOf } from '../src/morphology/inflect.js';
import { shuffle, rng } from '../src/core/rng.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

// A stable merge sort: gives the same result as the built-in sort for every consistent comparator, but compares other pairs in another order.
function mergeSort(cmp = (a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)) {
    const f = a => {
        if (a.length < 2) return a;
        const m = a.length >> 1, l = f(a.slice(0, m)), r = f(a.slice(m)), out = [];
        let i = 0, j = 0;
        while (i < l.length && j < r.length) out.push(cmp(l[i], r[j]) <= 0 ? l[i++] : r[j++]);
        return [...out, ...l.slice(i), ...r.slice(j)];
    };
    f([...this]).forEach((x, i) => { this[i] = x; });
    return this;
}

test('the language does not depend on the sorting algorithm of the browser', () => {
    const native = Array.prototype.sort;
    for (const [genre, branch] of [['none', 'daughter'], ['women', 'sister'], ['machine', 'sister']]) {
        const make = () => generateLanguage({ genre, seed: 'a1' }, vocabulary, templates, derivations, { branch });
        const a = make();
        let b;
        Array.prototype.sort = mergeSort;
        try { b = make(); } finally { Array.prototype.sort = native; }
        assert.equal(JSON.stringify(b), JSON.stringify(a), `${genre} ${branch}`);
    }
});

test('no random comparator in the source', () => {
    const files = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => d.isDirectory() ? files(path.join(dir, d.name)) : [path.join(dir, d.name)]);
    for (const f of files(fileURLToPath(new URL('../src', import.meta.url)))) assert.ok(!/sort\(\(\) *=>/.test(fs.readFileSync(f, 'utf8')), f);
});

test('shuffle keeps the elements and leaves the list alone', () => {
    const list = [1, 2, 3, 4, 5, 6];
    assert.deepEqual(shuffle(list, rng('s')).sort(), list);
    assert.deepEqual(list, [1, 2, 3, 4, 5, 6]);
    assert.deepEqual(shuffle(list, rng('s')), shuffle(list, rng('s')));
});

test('gender depends on the seed word by word, in balanced shares', () => {
    const nouns = vocabulary.filter(e => e.pos === 'noun').slice(0, 400);
    for (const genders of [['m', 'f'], ['m', 'f', 'n']]) {
        const seen = new Set();
        for (let i = 0; i < 100; i++) {
            const g = nouns.map(e => genderOf(e, { seed: `s${i}`, genders }));
            seen.add(g.join(''));
            for (const x of genders) { const share = g.filter(y => y === x).length / g.length; assert.ok(Math.abs(share - 1 / genders.length) < 0.12, `${x} ${share}`); }
        }
        assert.equal(seen.size, 100);
    }
});
