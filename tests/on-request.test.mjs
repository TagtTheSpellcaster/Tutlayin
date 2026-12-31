import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { withWords, findSenses, canBeMade, whyLeftOut, makeable } from '../src/lexicon/on-request.js';
import { compose } from '../src/compose/sentence.js';
import { rootOf } from '../src/morphology/rootpattern.js';
import { genderOfNew } from '../src/morphology/gender.js';
import { classOf } from '../src/morphology/inflect.js';
import { generateNames } from '../src/names.js';
import { languageDocument, toMarkdown, lexiconCsv, languageJson } from '../src/export.js';
import { createSession } from '../src/ui/session.js';
import { languageKey, readWords, writeWords } from '../src/ui/composer.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const cache = new Map();
const gen = (input, branch = 'daughter') => { const k = JSON.stringify([input, branch]); if (!cache.has(k)) cache.set(k, generateLanguage(input, vocabulary, templates, derivations, { branch })); return cache.get(k); };
const LANGS = [{ seed: 'r1', genre: 'none', morphology: 'isolating' }, { seed: 'r2', genre: 'orcish', morphology: 'agglutinative' }, { seed: 'r3', genre: 'sacred', morphology: 'fusional' }, { seed: 'r4', genre: 'nomad', morphology: 'fusional', consonants: 'semitic', gender: 'masc-fem' }];
const lacking = L => { const own = new Set(L.lexicon.map(e => e.id)); return vocabulary.filter(e => !own.has(e.id) && canBeMade(e)); };
const some = (list, n) => list.filter((_, i) => i % Math.ceil(list.length / n) === 0);
const add = (L, ids) => withWords(L, ids, vocabulary, derivations), madeOf = (L, full) => full.lexicon.slice(L.lexicon.length);

test('a word has the same form alone, among others, in any order and in another copy of the language', () => {
    for (const input of LANGS) {
        const L = gen(input), ids = some(lacking(L), 60).map(e => e.id), all = add(L, ids), forward = new Map(all.lexicon.map(e => [e.id, e]));
        const copy = generateLanguage(input, vocabulary, templates, derivations);
        assert.deepEqual(add(copy, [...ids].reverse()).lexicon, all.lexicon, input.genre);
        for (const id of ids.slice(0, 12)) assert.deepEqual(add(generateLanguageOnce(input), [id]).lexicon.find(e => e.id === id), forward.get(id), id);
    }
});
const single = new Map();
const generateLanguageOnce = input => { if (!single.has(input.seed)) single.set(input.seed, generateLanguage(input, vocabulary, templates, derivations)); return single.get(input.seed); };

test('every missing word can be made: never the form of a word of the language, never a sound it does not have', () => {
    for (const input of LANGS) {
        const L = gen(input), before = JSON.stringify(L.lexicon), missing = lacking(L), full = add(L, missing.map(e => e.id)), made = madeOf(L, full);
        const own = new Set(L.lexicon.map(e => e.form)), letters = new Set([...L.phonology.used.vowels, ...L.phonology.used.consonants]);
        assert.equal(made.length, missing.length);
        for (const e of made) {
            assert.ok(e.form && !own.has(e.form), `${e.id} ${e.form}`); assert.ok([...e.form.replace(/ /g, '')].every(x => letters.has(x)), e.form);
            assert.ok(e.onRequest && e.protoForm && !e.loan, e.id);
        }
        assert.equal(JSON.stringify(L.lexicon), before, 'the language itself is not touched');
    }
});

test('derived words and compounds bring their bases, and the forms show them', () => {
    for (const input of LANGS) {
        const L = gen(input), own = new Set(L.lexicon.map(e => e.id)), rules = derivations.filter(d => !own.has(d.id) && !d.bases.every(b => own.has(b))), words = some(rules, 80);
        let derived = 0;
        for (const d of words) {
            const full = add(L, [d.id]), e = full.lexicon.find(x => x.id === d.id);
            if (!e.derivation) continue;
            derived++;
            for (const b of d.bases) { const base = full.lexicon.find(x => x.id === b); assert.ok(base, `${d.id} without ${b}`); assert.notEqual(base.form, e.form); }
            assert.deepEqual(e.derivation.bases, d.bases);
        }
        assert.ok(derived > words.length * 0.85, `${input.genre}: ${derived} of ${words.length}`);
    }
});

test('gender, inflection class, roots and broken plurals follow the rules of the language', () => {
    const L = gen(LANGS[3]), made = madeOf(L, add(L, lacking(L).map(e => e.id))), nouns = made.filter(e => e.pos === 'noun');
    assert.ok(nouns.every(e => L.spec.genders.includes(e.gender) && e.genderBy)); assert.ok(made.filter(e => e.pos !== 'noun').every(e => !e.gender));
    assert.ok(made.filter(e => e.pos === 'verb' && !e.derivation).every(e => rootOf(e)), 'verbs that are not derived have a root');
    const broken = nouns.filter(e => e.plural); assert.ok(broken.length > 100); assert.ok(broken.every(e => e.plural.form !== e.form));
    const { spec, morphology: { affixes } } = L, count = affixes.classOverlays?.verb?.length ?? 1;
    assert.ok(made.every(e => { const k = classOf(e, affixes, spec); return Number.isInteger(k) && k >= 0 && k < Math.max(count, affixes.classOverlays?.noun?.length ?? 1); }));
    // the rule gives the nouns of the lexicon the gender they have
    for (const input of [LANGS[2], LANGS[3]]) {
        const M = gen(input), byId = new Map(M.lexicon.map(e => [e.id, { ...e, form: e.protoForm ?? e.form }])), known = M.lexicon.filter(e => e.pos === 'noun' && !e.loan && e.protoForm);
        assert.ok(known.length > 200);
        for (const e of known) assert.deepEqual(genderOfNew(byId.get(e.id), M.morphology.gender, M.morphology.affixes.history.spec, id => byId.get(id)), { gender: e.gender, genderBy: e.genderBy }, e.id);
    }
});

test('two sister languages make the same word of the mother language', () => {
    const input = LANGS[0], A = gen(input), B = gen(input, 'sister'), ownB = new Set(B.lexicon.map(e => e.id)), rules = new Set(derivations.map(d => d.id));
    const ids = some(lacking(A).filter(e => !ownB.has(e.id) && !rules.has(e.id)), 60).map(e => e.id), proto = L => new Map(madeOf(L, add(L, ids)).map(e => [e.id, e.protoForm])), a = proto(A), b = proto(B);
    assert.ok(ids.filter(id => a.get(id) === b.get(id)).length > ids.length * 0.8);
});

test('what cannot be made: words of the grammar, "be" and "have", unknown ids, words the language has', () => {
    const L = gen(LANGS[0]);
    assert.equal(add(L, ['verb.be', 'verb.have', 'function.the', 'function.than', 'nothing.here', L.lexicon[0].id]), L);
    assert.ok(canBeMade(vocabulary.find(e => e.id === 'number.often')), 'the composer has "often" among its adverbs');
    assert.deepEqual(makeable(L, vocabulary, ['function.than', 'nothing.here', L.lexicon[0].id]), []);
});

test('the senses a text can mean', () => {
    const L = gen(LANGS[0]), target = lacking(L).find(e => e.pos === 'verb' && !e.gloss && !/ /.test(e.lemma));
    assert.ok(findSenses(L, vocabulary, ` To ${target.lemma.toUpperCase()} `, { kind: 'verb' }).some(e => e.id === target.id));
    assert.ok(!findSenses(add(L, [target.id]), vocabulary, target.lemma, { kind: 'verb' }).some(e => e.id === target.id), 'not once it is there');
    assert.deepEqual(findSenses(L, vocabulary, ''), []); assert.deepEqual(findSenses(L, vocabulary, 'xyzzy', { more: true }), []);
    const old = gen({ seed: 'r5', genre: 'none', era: ['medieval'] }), late = lacking(old).find(e => whyLeftOut(e, old.spec) === 'setting');
    assert.ok(late && add(old, [late.id]).lexicon.at(-1).onRequest, 'what the filters rule out can be made, and is marked');
});

test('a word made on request never replaces one the sentences use', () => {
    const L = gen(LANGS[1]), full = add(L, lacking(L).map(e => e.id)), s = { S: { ref: 'pronoun.third_person_singular_male' }, verb: 'verb.go', tense: 'past', A: { adp: 'function.to', np: { ref: 'pronoun.first_person_singular' } } };
    assert.equal(compose(s, full).text, compose(s, L).text);
});

test('session: a missing word is offered, made, used, exported and removed; names and script do not move', () => {
    const s = createSession(), input = LANGS[2], L = gen(input), word = lacking(L).find(e => e.pos === 'noun' && !e.gloss && /^[a-z]{4,}$/.test(e.lemma) && !derivations.some(d => d.id === e.id) && vocabulary.filter(x => x.lemma === e.lemma).length === 1);
    s('load', { vocabulary, templates, derivations }); s('generate', { input, branch: 'daughter' });
    const writing = { writing: 'auto', direction: 'auto', numerals: { system: 'auto', orientation: 'auto' } }, opts = { kind: 'person', count: 10, salt: 0, scheme: 'genre', writing };
    const stable = () => ['names', 'writing', 'description', 'grammar', 'history', 'derivation'].map(name => s('view', { name, options: opts })), before = stable();
    const typed = s('compose', { sentence: { S: { ref: '' }, verb: 'verb.sleep' }, change: { path: 'S.ref', value: word.lemma, word: 'noun' } });
    assert.match(typed.result, new RegExp(`data-make="${word.id}" data-for="S.ref"`)); assert.equal(typed.text, '');
    assert.match(s('find-words', { text: word.lemma }), /data-make/);
    const sentence = { S: { ref: word.id }, verb: 'verb.sleep' };
    assert.match(s('compose-list', { sentences: [sentence] }), /data-make/, 'a saved sentence offers the words it lacks');
    assert.deepEqual(s('words', { ids: [word.id] }), { added: 1 });
    assert.ok(s('compose', { sentence: typed.sentence, change: { path: 'S.ref', value: word.id } }).text);
    assert.match(s('view', { name: 'compose-made', options: opts }), new RegExp(`data-unmake="${word.id}"`));
    assert.match(s('view', { name: 'compose-words', options: opts }), new RegExp(`value="${word.lemma}"`));
    for (const name of ['lexicon', 'dictionary']) assert.match(s('view', { name, options: opts }), /made on request/, name);
    assert.deepEqual(stable(), before);
    const form = add(L, [word.id]).lexicon.at(-1).form;
    assert.match(s('view', { name: 'written', options: { ...opts, text: word.lemma } }), new RegExp(`dictionary: ${word.lemma}`));
    for (const kind of ['html', 'md', 'csv', 'json']) { const x = s('export', { kind, options: { writing, sentences: [sentence] } }); assert.ok((x.text ?? x.files[0].text).includes(form), kind); }
    assert.ok(s('copy', { ipa: false }).text.includes(`${form}\t${word.lemma}`));
    assert.deepEqual(s('words', { ids: [] }), { added: 0 }); assert.ok(!s('copy', { ipa: false }).text.includes('made on request'));
    s('words', { ids: [word.id] }); s('generate', { input, branch: 'daughter' });
    assert.ok(!s('copy', { ipa: false }).text.includes('made on request'), 'another language starts without them');
});

test('exports: the words are marked, and an export without them has none', () => {
    const L = gen(LANGS[0]), full = add(L, ['number.often']);
    const md = toMarkdown(languageDocument(L, 'x', { full }));
    assert.match(md, /## Words made on request/); assert.match(md, /and 1 made on request/); assert.doesNotMatch(toMarkdown(languageDocument(L, 'x')), /on request/i);
    assert.equal(lexiconCsv(full).trim().split('\r\n').filter(x => x.endsWith(',yes')).length, 1);
    const json = JSON.parse(languageJson(L, 'x', { full })), own = json.lexicon.filter(e => e.madeOnRequest);
    assert.equal(own.length, 1); assert.equal(own[0].id, 'number.often'); assert.ok(own[0].mother);
    assert.deepEqual(json.names.person, generateNames(L, { kind: 'person', count: 20 }).map(n => ({ name: n.name, meaning: n.meaning })));
});

test('the lists of words are kept for each language, and damaged storage is no error', () => {
    const data = new Map(), storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
    const a = languageKey({ input: { seed: 'a' }, branch: 'daughter' }), b = languageKey({ input: { seed: 'a' }, branch: 'sister' });
    assert.deepEqual(readWords(storage, a), []);
    writeWords(storage, a, ['x.y', 'x.y', 'x.z']); writeWords(storage, b, ['x.w']);
    assert.deepEqual(readWords(storage, a), ['x.y', 'x.z']); assert.deepEqual(readWords(storage, b), ['x.w']);
    writeWords(storage, a, []); assert.deepEqual(readWords(storage, a), []); assert.deepEqual(readWords(storage, b), ['x.w']);
    for (const bad of ['{', '3', '[["k"],[1,2],null]']) { data.set('tutlayin-words', bad); assert.deepEqual(readWords(storage, a), []); }
    assert.equal(writeWords({ getItem: () => null, setItem() { throw new Error('full'); } }, a, ['x.y']), false);
});
