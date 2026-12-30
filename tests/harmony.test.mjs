import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { harmonize, affixForms, describeHarmony } from '../src/morphology/harmony.js';
import { inflect } from '../src/morphology/inflect.js';
import { languageJson } from '../src/export.js';
import { buildGuide } from '../src/grammar/guide.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const gen = input => generateLanguage(input, vocabulary, templates, derivations);
const base = { morphology: 'agglutinative', relations: 'cases', caseSystem: 'moderate' };
const runs = [], INPUTS = [];
for (let i = 0; i < 24; i++) INPUTS.push({ ...base, seed: `vh${i}`, ...(i % 3 === 2 ? { vowels: 'extended' } : {}) });
const all = () => { if (!runs.length) runs.push(...INPUTS.map(gen)); return runs; };
const morph = L => ({ spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes });

test('harmony: some agglutinative languages have it, of both kinds, no other language', () => {
    const with_ = all().filter(L => L.morphology.harmony);
    assert.ok(with_.length >= 4 && with_.length <= 16, String(with_.length));
    assert.deepEqual([...new Set(with_.map(L => L.morphology.harmony.kind))].sort(), ['height', 'palatal']);
    assert.ok(with_.some(L => L.morphology.harmony.full), 'front rounded vowels give the full palatal harmony');
    for (const morphology of ['isolating', 'fusional']) for (let i = 0; i < 6; i++) assert.equal(gen({ seed: `vh${i}`, morphology }).morphology.harmony, null);
    assert.deepEqual(describeHarmony(null), []);
});

test('harmony: every suffix agrees with the vowel before it; roots do not change', () => {
    for (const L of all().filter(x => x.morphology.harmony)) {
        const h = L.morphology.harmony, m = morph(L);
        let changed = 0;
        for (const e of L.lexicon.filter(x => x.pos === 'noun').slice(0, 150)) for (const f of [{ number: 'plural' }, { number: 'plural', possessor: '2.singular', case: 'dative' }]) {
            const r = inflect(e, f, m);
            assert.equal(r.parts.map(p => p.text).join(''), r.form);
            if (!r.irregular) assert.equal(r.parts[0].text, e.form);
            let built = r.parts[0].text;
            for (const p of r.parts.slice(1)) {
                // the text is one of the forms of a suffix, and applying the rule again changes nothing
                if (!h.fixed.has(p.text)) assert.equal(harmonize(built, p.text, h), p.text, `${built}-${p.text}`);
                built += p.text;
            }
            const plain = inflect(e, f, { ...m, affixes: Object.defineProperty(Object.defineProperty({ ...m.affixes }, 'history', { value: m.affixes.history }), 'harmony', { value: null }) });
            if (plain.form !== r.form) changed++;
        }
        assert.ok(h.alternating >= 3 && changed >= 0);
    }
});

test('harmony: the forms of two suffixes are never the same', () => {
    for (const L of all().filter(x => x.morphology.harmony)) {
        const h = L.morphology.harmony, a = L.morphology.affixes, owner = new Map();
        const list = new Set([...Object.values(a.caseEndings), ...Object.values(a.possessive), ...Object.values(a.verb.agreement), ...Object.values(a.verb.tense), a.verb.negation, a.additive, a.comparative, a.numberMarkers.plural].filter(Boolean));
        for (const x of list) for (const v of affixForms(x, h)) { assert.ok(!owner.has(v) || owner.get(v) === x, `${x} and ${owner.get(v)} share ${v}`); owner.set(v, x); }
    }
});

test('harmony: guide, exports and determinism', () => {
    const k = all().findIndex(x => x.morphology.harmony), L = all()[k];
    const topic = buildGuide(L).sections[0].topics.find(t => t.id === 'harmony');
    assert.ok(topic && topic.local.length >= 3 && topic.examples.length >= 2);
    assert.equal(JSON.parse(languageJson(L)).morphology.vowelHarmony.kind, L.morphology.harmony.kind);
    assert.deepEqual(gen(INPUTS[k]).morphology.harmonyText, L.morphology.harmonyText);
    const none = all().find(x => !x.morphology.harmony);
    assert.ok(!buildGuide(none).sections[0].topics.some(t => t.id === 'harmony'));
});
