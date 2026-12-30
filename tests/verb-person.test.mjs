import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { resolveSpec } from '../src/spec.js';
import { chooseVerbPerson, personsAt, OBJECT_SHARES, REFLEXIVE_SHARES, PREFIX_SHARES, REFLEXIVE_KINDS, PRONOUNS_ONLY, SAME_SIDE, SUBJECT_FIRST, EACH_OTHER } from '../src/morphology/verb-person.js';
import { inflect } from '../src/morphology/inflect.js';
import { affixForms } from '../src/morphology/harmony.js';
import { personCells } from '../src/morphology/affixes.js';
import { realize, verbPersonExamples } from '../src/syntax/realize.js';
import { buildGuide } from '../src/grammar/guide.js';
import { grammarTablesHtml, samplesHtml } from '../src/ui/render.js';
import { describeLanguage } from '../src/description/describe.js';
import { languageDocument, toMarkdown, languageJson } from '../src/export.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const cache = new Map();
const gen = input => { const k = JSON.stringify(input); if (!cache.has(k)) cache.set(k, generateLanguage(input, vocabulary, templates, derivations)); return cache.get(k); };
const find = (want, input, also = () => true) => {
    for (let i = 0; i < 5000; i++) {
        const x = { ...input, seed: `v${i}` }, P = chooseVerbPerson(resolveSpec(x).spec);
        if (Object.entries(want).every(([k, v]) => P[k] === v) && also(x)) return gen(x);
    }
    throw new Error(`no such language: ${JSON.stringify(want)}`);
};
const plain = { articles: 'none', order: 'SVO', adjPosition: 'before', gender: 'none', number: 'singular-plural', relations: 'cases' };
const AGG = { ...plain, morphology: 'agglutinative' }, FUS = { ...plain, morphology: 'fusional' }, ISO = { ...plain, morphology: 'isolating' };
const partsOf = L => ({ ...L.syntax, spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes, lexicon: L.lexicon, numerals: L.numerals, info: L.syntax.information });
const clause = (L, t) => realize({ id: 'x', en: 'x', ...t }, partsOf(L)).tokens;
const verbOf = tokens => tokens.find(t => t.id === 'verb.help' || t.id === 'verb.see');
const kinds = w => w.parts.map(p => p.kind).map(k => k === 'stem-alt' ? 'stem' : k);
const P = 'pronoun.', I = { head: `${P}first_person_singular` }, ME = { head: `${P}first_person_singular_object` }, YOU = { head: `${P}second_person_singular` }, YOU_O = { head: `${P}second_person_singular_object` }, HIM = { head: `${P}third_person_singular_male` };
const SEE = { head: 'see:verb' }, DOG = { head: 'dog:noun' }, MAN = { head: 'man:noun' };
const EACH = { head: 'each other:particle' }, THEY = { head: `${P}third_person_plural` };

test('shares by morphological type and word order', () => {
    const N = 8000, near = (n, total, share, what) => assert.ok(Math.abs(n / total * 100 - share) < 3, `${what}: ${n} of ${total}, expected ${share}%`);
    for (const morphology of Object.keys(OBJECT_SHARES)) for (const order of ['SVO', 'SOV']) {
        const all = Array.from({ length: N }, (_, i) => chooseVerbPerson({ seed: `s${i}`, morphology, order })), count = (list, f) => list.filter(f).length;
        const objects = all.filter(x => x.object !== 'none'), reflexives = all.filter(x => x.reflexive !== 'none'), agg = morphology === 'agglutinative';
        near(objects.length, N, OBJECT_SHARES[morphology], `${morphology} object`);
        near(reflexives.length, N, REFLEXIVE_SHARES[morphology], `${morphology} reflexive`);
        near(count(all, x => x.subject === 'prefix'), N, agg ? PREFIX_SHARES[order === 'SVO' ? 'verbFirst' : 'objectFirst'] : 0, `${morphology} ${order} prefix`);
        if (agg) {
            near(count(objects, x => x.object === 'pronouns'), objects.length, PRONOUNS_ONLY, 'pronouns only');
            const same = objects.filter(x => x.place === x.subject);
            near(same.length, objects.length, SAME_SIDE, 'same side');
            near(count(same, x => x.first === 'subject'), same.length, SUBJECT_FIRST, 'subject first');
            for (const [k, share] of Object.entries(REFLEXIVE_KINDS)) near(count(reflexives, x => x.reflexive === k), reflexives.length, share, k);
        }
        for (const x of all) assert.equal(x.first !== null, x.object !== 'none' && x.place === x.subject);
        if (morphology === 'fusional') assert.ok(objects.every(x => x.place === 'suffix' && x.first === 'subject'));
    }
});

test('subject and object stand on their side of the verb, in their order', () => {
    for (const subject of ['prefix', 'suffix']) for (const [place, first] of [['prefix', 'subject'], ['prefix', 'object'], ['suffix', 'subject'], ['suffix', 'object'], ['prefix', null], ['suffix', null]]) {
        if ((place === subject) !== (first !== null)) continue;
        const L = find({ object: 'pronouns', subject, place, first }, AGG), choice = L.syntax.verbPerson, slot = k => k === 'subject' ? 'agreement' : 'object';
        const w = verbOf(clause(L, { S: I, V: SEE, O: YOU_O, tense: 'past' }));
        const stem = kinds(w).find(k => ['stem', 'suppletive'].includes(k));
        assert.deepEqual(kinds(w), [...personsAt(choice, 'prefix').map(slot), stem, 'tense', ...personsAt(choice, 'suffix').map(slot)]);
        assert.equal(w.form, w.parts.map(p => p.text).join(''));
        // no person of the subject in a command, but the object stays
        const order = kinds(verbOf(clause(L, { V: SEE, O: ME, mood: 'imperative' })));
        assert.ok(order.includes('object') && !order.includes('agreement'));
        assert.equal(order[0] === 'object', place === 'prefix');
    }
});

test('an object pronoun is dropped, a noun is not; only some languages mark the noun on the verb', () => {
    for (const object of ['none', 'pronouns', 'always']) for (const input of [AGG, FUS]) {
        const L = find({ object }, input), marked = t => verbOf(t).parts.find(p => p.kind === 'object')?.meaning;
        const you = clause(L, { S: I, V: SEE, O: YOU_O }), dog = clause(L, { S: I, V: SEE, O: DOG });
        assert.equal(you.length, object === 'none' ? 2 : 1);
        assert.equal(marked(you), object === 'none' ? undefined : '2.singular');
        assert.equal(dog.length, 2);
        assert.equal(marked(dog), object === 'always' ? '3.singular' : undefined);
        assert.equal(marked(clause(L, { S: I, V: SEE, O: { ...DOG, number: 'plural' } })), object === 'always' ? '3.plural' : undefined);
        if (object === 'none') continue;
        // "him" always has a form, or "I see him" would be "I see"
        assert.ok(verbOf(clause(L, { S: MAN, V: SEE, O: HIM })).parts.some(p => p.kind === 'object' && p.text));
        // a pronoun in focus is said
        assert.ok(clause(L, { S: I, V: SEE, O: YOU_O, info: { focus: 'O' } }).some(t => t.id === YOU_O.head));
    }
});

test('coordinated objects, relative clauses, predicates and "exist"', () => {
    const L = find({ object: 'always' }, AGG), has = t => t.flatMap(x => x.parts ?? []).filter(p => p.kind === 'object').map(p => p.meaning);
    const both = clause(L, { S: I, V: SEE, O: { ...YOU_O, and: DOG } });
    assert.deepEqual(has(both), ['2.plural']);
    assert.ok(both.some(t => t.id === YOU_O.head));
    assert.deepEqual(has(clause(L, { S: { ...DOG, rel: { role: 'O', clause: { S: MAN, V: SEE } } }, V: { head: 'sleep:verb' } })), ['3.singular']);
    assert.deepEqual(has(clause(L, { S: I, V: { head: 'be:verb' }, O: MAN })), []);
    assert.deepEqual(has(clause(L, { S: I, V: { head: 'exist:verb' }, O: { head: 'here:adverb' } })), []);
    assert.deepEqual(has(clause(L, { S: I, V: { head: 'come:verb' }, O: { head: 'here:adverb' } })), []);
});

test('the object has a form for every person, unlike any other ending or word', () => {
    for (const input of [AGG, FUS, { ...AGG, number: 'singular-plural-dual' }]) {
        const L = find({ object: 'always', reflexive: 'distinct' }, input), { object, reflexive, reciprocal, comparative, ...rest } = L.morphology.affixes;
        assert.deepEqual(Object.keys(object), personCells(L.spec, L.morphology.affixes));
        const own = [...Object.values(object), reflexive, reciprocal], others = JSON.stringify(rest);
        assert.equal(new Set(own).size, own.length);
        for (const x of own) assert.ok(x && !others.includes(`"${x}"`) && !L.lexicon.some(e => e.form === x), x);
        assert.ok(L.morphology.affixes.history.proto.object && L.morphology.affixes.history.proto.reflexive);
    }
});

test('reflexive and reciprocal: suffixes that take the place of the object', () => {
    for (const input of [AGG, FUS]) for (const reflexive of ['none', 'same', 'distinct', 'only']) {
        const L = find({ reflexive }, input), voice = t => verbOf(t).parts.find(p => p.kind === 'voice')?.meaning;
        const self = clause(L, { S: I, V: { head: 'help:verb' }, O: { head: 'myself:pronoun' } }), each = clause(L, { S: THEY, V: { head: 'help:verb' }, O: EACH });
        assert.equal(self.length, reflexive === 'none' ? 2 : 1);
        assert.equal(voice(self), reflexive === 'none' ? undefined : 'reflexive');
        assert.equal(voice(each), { same: 'reflexive', distinct: 'reciprocal' }[reflexive]);
        assert.equal(each.some(t => t.id === EACH_OTHER), ['none', 'only'].includes(reflexive));
        assert.ok(!kinds(verbOf(self)).includes('object'));
        if (reflexive === 'none') continue;
        // after the stem in agglutinative languages, at the very end in fusional ones
        const w = verbOf(clause(L, { S: I, V: { head: 'help:verb' }, O: { refl: true }, tense: 'past' })), at = kinds(w).indexOf('voice');
        assert.equal(input === AGG ? kinds(w)[at - 1] : at, input === AGG ? 'stem' : w.parts.length - 1);
        assert.ok(L.lexicon.some(e => e.id === 'function.myself'));
    }
});

test('a reflexive verb is intransitive: its subject is absolutive in ergative languages', () => {
    const L = find({ reflexive: 'same' }, { ...AGG, relations: 'ergative' }), caseOf = t => t.find(x => x.id === 'person.man' || /\.man$/.test(x.id)).parts.find(p => p.kind === 'case')?.meaning;
    assert.equal(caseOf(clause(L, { S: MAN, V: { head: 'help:verb' }, O: DOG })), 'ergative');
    assert.equal(caseOf(clause(L, { S: MAN, V: { head: 'help:verb' }, O: { refl: 'male' } })), undefined);
});

test('isolating languages have nothing of this', () => {
    const L = gen({ ...ISO, seed: 'v1' });
    assert.deepEqual([L.syntax.verbPerson.object, L.syntax.verbPerson.reflexive, L.syntax.verbPersonText], ['none', 'none', null]);
    assert.deepEqual(verbPersonExamples(L), { object: [], reflexive: [] });
});

test('prefixes: irregular stems are still found, and vowel harmony looks at the stem only', () => {
    let irregular = 0, harmonic = 0;
    for (let i = 0, n = 0; n < 14; i++) {
        const x = { ...AGG, order: 'SOV', vowels: 'extended', seed: `h${i}` };
        if (chooseVerbPerson(resolveSpec(x).spec).subject !== 'prefix') continue;
        n++;
        const L = gen(x), { spec, morphology: { model, affixes, harmony } } = L, morph = { spec, model, affixes };
        const prefixes = new Set([affixes.verb, ...affixes.classOverlays.verb].flatMap(v => Object.values(v?.agreement ?? {})));
        for (const e of L.lexicon.filter(e => e.pos === 'verb').slice(0, 60)) {
            const w = inflect(e, { tense: 'past', person: 1, number: 'singular' }, morph), bare = inflect(e, { tense: 'past', person: 3, number: 'singular' }, morph);
            assert.equal(w.parts[0].kind, 'agreement');
            assert.equal(w.form, w.parts.map(p => p.text).join(''));
            assert.ok([...prefixes].some(p => p && w.parts[0].text.startsWith(p)), w.parts[0].text);
            if (w.irregular) { irregular++; assert.ok(w.irregular.regular.startsWith(w.parts[0].text) && w.parts[1].kind === 'stem-alt'); }
            // the same stem, the same form of the tense suffix
            if (harmony && w.parts[1].text === bare.parts[0].text) { harmonic++; assert.equal(w.parts[2]?.text, bare.parts[1]?.text); }
        }
        if (harmony) for (const p of prefixes) if (p) assert.ok(!harmony.example.some(v => v.includes(p) && affixForms(p, harmony).length > 1), 'a prefix is no example of a suffix');
    }
    assert.ok(irregular > 0, 'some irregular stems after a prefix');
    assert.ok(harmonic > 0, 'some languages with harmony');
});

test('every page and export shows the persons and the reflexive', () => {
    for (const [want, input] of [[{ object: 'pronouns', subject: 'prefix', reflexive: 'same' }, AGG], [{ object: 'always', subject: 'suffix', reflexive: 'distinct' }, AGG], [{ object: 'none', subject: 'prefix', reflexive: 'only' }, AGG], [{ object: 'always', reflexive: 'same' }, FUS], [{ object: 'none', reflexive: 'none', subject: 'suffix' }, FUS]]) {
        const L = find(want, input), text = L.syntax.verbPersonText, topics = buildGuide(L).sections[1].topics, at = id => topics.find(t => t.id === id), html = grammarTablesHtml(L);
        for (const page of [samplesHtml(L), JSON.stringify(describeLanguage(L)), toMarkdown(languageDocument(L)), languageJson(L)]) assert.ok(page.includes(text), JSON.stringify(want));
        assert.equal(!!at('object-agreement'), want.object !== 'none');
        assert.equal(!!at('reflexive'), want.reflexive !== 'none');
        assert.equal(html.includes('class="card verb-person"'), want.object !== 'none' || want.subject === 'prefix');
        assert.equal(html.includes('class="card reflexive"'), want.reflexive !== 'none');
        if (want.object !== 'none') { assert.match(at('object-agreement').examples.map(e => e.words.map(w => w.gloss).join(' ')).join(' '), /2SG\.OBJ/); assert.match(html, /Object (pre|suf)fixes: /); }
        if (want.reflexive !== 'none') assert.match(at('reflexive').examples[0].words[0].gloss, /REFL/);
        if (want.reflexive === 'distinct') assert.match(at('reflexive').examples.map(e => e.words[0].gloss).join(' '), /RECP/);
        if (want.subject === 'prefix') assert.ok(at('verb-structure').local.some(x => /subject agreement.*, stem/.test(x)) && at('agreement').box.lines[0].includes('prefix'));
        assert.equal(L.skippedSamples.length, 0);
    }
});
