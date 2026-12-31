import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { applyPattern, rootOf, rootPatterns, hasRoots, describeRoots } from '../src/morphology/rootpattern.js';
import { inflect } from '../src/morphology/inflect.js';
import { glossWord } from '../src/grammar/gloss.js';
import { buildGuide } from '../src/grammar/guide.js';
import { lexiconCsv, languageJson } from '../src/export.js';
import { derivationHtml, lexiconHtml } from '../src/ui/render.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const cache = new Map();
const gen = (input, branch = 'daughter') => { const k = JSON.stringify([input, branch]); if (!cache.has(k)) cache.set(k, generateLanguage(input, vocabulary, templates, derivations, { branch })); return cache.get(k); };
const S = { consonants: 'semitic' };
const INPUTS = [{ ...S, seed: 'r1', morphology: 'agglutinative' }, { ...S, seed: 'r2', morphology: 'fusional' }, { ...S, seed: 'r3', morphology: 'isolating' }, { ...S, seed: 'r4', vowels: 'minimal' }, { seed: 'r5', genre: 'draconic' }, { seed: 'r6', genre: 'undead' }];
const morph = L => ({ spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes });

test('patterns: only for the Semitic model, no pattern used twice for derivation', () => {
    for (const consonants of ['european', 'japanese', 'english', 'slavic', 'isolated']) { const L = gen({ seed: 'r1', consonants }); assert.equal(L.morphology.roots, null); assert.ok(L.lexicon.every(e => !e.root && !e.plural)); }
    for (const i of INPUTS) { const P = rootPatterns(gen(i).morphology.affixes.history.spec), d = Object.values(P.derived); assert.equal(new Set(d).size, d.length, d.join()); assert.ok(hasRoots(gen(i).spec)); }
    assert.equal(applyPattern(['k', 't', 'b'], 'ma12a3'), 'maktab');
    assert.deepEqual(describeRoots(null), []);
});

test('verbs, adjectives and most nouns are a pattern applied to a root of three different consonants', () => {
    for (const i of INPUTS) {
        const L = gen(i), P = L.morphology.roots.patterns;
        const plain = L.lexicon.filter(e => ['verb', 'adjective', 'noun'].includes(e.pos) && !e.loan && !e.derivation && !e.colex && !e.id.startsWith('number.'));
        const rooted = plain.filter(e => rootOf(e));
        assert.ok(rooted.length / plain.length > 0.8, `${JSON.stringify(i)} ${rooted.length}/${plain.length}`);
        for (const e of rooted) {
            assert.equal(applyPattern(e.root, e.pattern), e.protoForm);
            assert.ok(P[e.pos].includes(e.pattern), `${e.lemma} ${e.pattern}`);
            assert.equal(new Set(e.root).size, 3);
        }
        const keys = rooted.map(e => e.root.join('-'));
        assert.equal(new Set(keys).size, keys.length, 'a root of its own for every simple word');
    }
});

test('derivation by pattern keeps the root of the base; the other types and compounds keep their affixes', () => {
    for (const i of INPUTS) {
        const L = gen(i), byId = new Map(L.lexicon.map(e => [e.id, e]));
        const made = L.lexicon.filter(e => e.derivation?.position === 'pattern');
        assert.ok(made.length >= 20, String(made.length));
        for (const e of made) {
            assert.equal(L.morphology.roots.patterns.derived[e.derivation.type], e.derivation.pattern);
            const base = byId.get(e.derivation.bases[0]);
            if (base.root && !base.loan) assert.deepEqual(e.derivation.root, base.root, e.lemma);
        }
        assert.ok(L.lexicon.some(e => e.derivation?.position === 'suffix' || e.derivation?.position === 'prefix'));
        const forms = L.lexicon.filter(e => !e.colex).map(e => e.form);
        assert.equal(new Set(forms).size, forms.length);
    }
});

test('broken plurals: same root, unique, sound changes applied, right place in the paradigm', () => {
    for (const i of INPUTS) {
        const L = gen(i), m = morph(L), broken = L.lexicon.filter(e => e.plural);
        if (L.spec.morphology === 'isolating') { assert.equal(broken.length, 0); continue; }
        const info = L.morphology.roots;
        assert.ok(broken.length / info.nouns > 0.35 && broken.length / info.nouns < 0.75, `${broken.length}/${info.nouns}`);
        const words = new Set(L.lexicon.map(e => e.form)), convert = m.affixes.history.convert;
        for (const e of broken) {
            assert.equal(applyPattern(e.root, e.plural.pattern), e.plural.protoForm);
            assert.equal(convert(e.plural.protoForm), e.plural.form);
            assert.ok(!words.has(e.plural.form) && e.plural.form !== e.form, e.lemma);
            const pl = inflect(e, { number: 'plural' }, m), sg = inflect(e, { number: 'singular' }, m);
            assert.equal(sg.parts[0].text, e.form);
            assert.equal(pl.parts[0].kind, 'broken'); assert.equal(pl.parts.map(p => p.text).join(''), pl.form);
            assert.ok(!pl.parts.some(p => p.kind === 'number'));
            if (L.spec.morphology === 'agglutinative') assert.equal(pl.form, e.plural.form);
            assert.match(glossWord(e, { number: 'plural' }, m).gloss, /\\PL/);
        }
        const regular = L.lexicon.find(e => e.pos === 'noun' && !e.plural);
        assert.notEqual(inflect(regular, { number: 'plural' }, m).form, regular.form);
    }
});

test('sister languages share roots and patterns', () => {
    const a = gen(INPUTS[0]), b = gen(INPUTS[0], 'sister'), other = new Map(b.lexicon.map(e => [e.id, e]));
    assert.deepEqual(a.morphology.roots.patterns, b.morphology.roots.patterns);
    for (const e of a.lexicon) { const s = other.get(e.id); if (e.root && s?.root) assert.deepEqual(s.root, e.root); }
});

test('shown in the guide, the word formation, the lexicon and the exports', () => {
    for (const i of [INPUTS[0], INPUTS[4]]) {
        const L = gen(i), topic = buildGuide(L).sections[0].topics.find(t => t.id === 'root-pattern');
        assert.ok(topic.examples.length >= 6 && topic.local.length >= 3);
        assert.ok(derivationHtml(L).includes('<h4>Patterns</h4>'));
        const e = L.lexicon.find(x => x.plural);
        assert.ok(lexiconHtml(L.lexicon).includes(`plural ${e.plural.form}`));
        assert.ok(lexiconCsv(L).split('\r\n')[0].endsWith('gender,root,plural,made_on_request'));
        const json = JSON.parse(languageJson(L));
        assert.equal(json.lexicon.find(x => x.id === e.id).brokenPlural, e.plural.form);
        assert.equal(json.morphology.rootPatterns.brokenPlurals, L.morphology.roots.broken);
    }
});
