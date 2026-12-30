import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { observePhonotactics } from '../src/phonology/words.js';
import { attach, inflect } from '../src/morphology/inflect.js';
import { generateNames } from '../src/names.js';
import { resolveSpec } from '../src/spec.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const gen = input => generateLanguage(input, vocabulary, templates, derivations);
const VOWEL = /[aeiouyøæ]/;

test('observed phonotactics: what the words show, stray sequences left out', () => {
    const words = ['strak', 'strem', 'plat', 'plok', 'akta', 'okti', 'mand', 'lund', 'sela', 'mila', 'pfro'];
    const ph = observePhonotactics(words, resolveSpec({ seed: 'x' }).spec);
    assert.deepEqual([...ph.onset].sort(), ['pl', 'str']);
    assert.deepEqual(ph.coda, ['nd']);
    assert.ok(ph.attested('kt') && ph.attested('kstr') && ph.attested('t'));
    assert.ok(!ph.attested('pf') && !ph.attested('tk') === !ph.closing.has('t'));
});

test('endings are joined by the phonotactics of the daughter, the mother keeps her own', () => {
    const L = gen({ seed: 'dp1', consonants: 'european', morphology: 'agglutinative' });
    const H = L.morphology.affixes.history;
    assert.notEqual(H.spec, L.spec);
    assert.deepEqual({ ...H.spec }, { ...L.spec }, 'the options are the same');
    const seen = new Set(L.lexicon.flatMap(e => e.form.match(/[^aeiouyøæ ]+/g) ?? []));
    for (const run of L.phonology.today.medials) assert.ok(seen.has(run), run);
    for (const e of L.lexicon.filter(x => x.pos === 'noun' && !x.loan).slice(0, 100)) {
        const r = inflect(e, { number: 'plural' }, { spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes });
        const p = r.parts[1];
        if (r.parts.length === 2 && p.raw && !r.irregular) assert.equal(p.text.length, attach(e.form, p.raw, L.spec).length);
    }
});

test('open-syllable languages stay open: no new clusters, only final consonants the model allows', () => {
    for (const input of [{ genre: 'merchant' }, { genre: 'fey' }, { genre: 'women' }, { consonants: 'japanese' }, { consonants: 'isolated' }]) for (const seed of ['o1', 'o2']) {
        const L = gen({ ...input, seed });
        assert.deepEqual(L.phonology.today.onsets, [], JSON.stringify(input));
        assert.ok(!L.history.rules.some(r => ['syncope', 'simplification'].includes(r.id)));
        for (const x of L.phonology.today.finals) assert.ok('mnk'.includes(x), `${JSON.stringify(input)} ${x}`);
        const loans = L.lexicon.filter(e => e.loan);
        assert.ok(loans.filter(e => /^[^aeiouyøæäëïöü]{2}/.test(e.form)).length <= loans.length * 0.05, 'loans get no initial clusters');
    }
});

test('sound changes: sk becomes one sound, initial clusters survive, final clusters fall in sonority', () => {
    let fused = 0, apocope = 0;
    for (let i = 0; i < 30; i++) {
        const L = gen(i < 18 ? { seed: `sk${i}`, consonants: ['european', 'slavic', 'english'][i % 3], onsetClusters: ['sibilant_stop', 'liquids'] } : { seed: `ap${i}`, genre: 'orcish' });
        const rules = new Set(L.history.rules.map(r => r.id)), words = L.history.lexicon.filter(w => !w.loan && w.proto && !/ /.test(w.proto) && !w.blocked.length);
        for (const w of words) {
            if (w.changes.includes('palatalization') || w.changes.includes('sk-fusion')) { assert.ok(!(/^sk/.test(w.proto) && /^sʃ/.test(w.daughter)), `${w.proto} > ${w.daughter}`); if (/^sk/.test(w.proto) && /^(ʃ|s)/.test(w.daughter)) fused++; }
            if (/^str/.test(w.proto)) assert.ok(!/^sr/.test(w.daughter), `${w.proto} > ${w.daughter}`);
            if (w.changes.includes('apocope')) { apocope++; assert.ok(!/[ptkbdg][rl]$/.test(w.daughter), `${w.proto} > ${w.daughter}`); }
        }
        assert.ok(rules.size >= 3);
    }
    assert.ok(fused > 20, String(fused)); assert.ok(apocope > 20, String(apocope));
});

test('invented names have gone through the sound changes', () => {
    for (const seed of ['n1', 'n2', 'n3']) {
        const L = gen({ seed }), lost = L.history.inventory.lost;
        const letters = new Set(generateNames(L, { kind: 'person', count: 40 }).filter(n => n.parts?.length !== 0).map(n => n.name.toLowerCase()).join(''));
        for (const x of lost) assert.ok(!letters.has(x), `${seed}: ${x} is no longer a sound of the language`);
    }
});
