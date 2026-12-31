import test from 'node:test';
import { punctuated } from '../src/speech/pauses.js';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { GENRE_IDS } from '../src/genres.js';
import { rng } from '../src/core/rng.js';
import { GOVERNED, governmentOf, caseOfPreposition } from '../src/syntax/government.js';
import { ALL, EVERY, QUANTIFIERS, quantifierSide } from '../src/syntax/quantifiers.js';
import { TYPES, TENSES, SUB_KINDS, possibleSubs, cleanSentence, compose, changeSentence, firstSentence } from '../src/compose/sentence.js';
import { wordsOf } from '../src/compose/words.js';
import { formHtml, wordListsHtml } from '../src/compose/form.js';
import { EXAMPLES, examplesOf, tutorialSteps } from '../src/compose/examples.js';
import { readSentences, writeSentences } from '../src/ui/composer.js';
import { createSession } from '../src/ui/session.js';
import { buildGuide } from '../src/grammar/guide.js';
import { grammarTablesHtml } from '../src/ui/render.js';
import { describeLanguage } from '../src/description/describe.js';
import { languageDocument, toMarkdown, toHtml, languageJson } from '../src/export.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const cache = new Map();
const gen = input => { const k = JSON.stringify(input); if (!cache.has(k)) cache.set(k, generateLanguage(input, vocabulary, templates, derivations)); return cache.get(k); };
const LANGS = [['none', 'c1'], ['war', 'c2'], ['fey', 'c3'], ['sacred', 'c4'], ['nomad', 'c5'], ['dwarven', 'c6'], ['machine', 'c7'], ['marine', 'c8']].map(([genre, seed]) => ({ genre, seed }));
const id = (L, pos, ...lemmas) => { for (const l of lemmas) { const e = L.lexicon.find(x => x.pos === pos && x.lemma === l && !x.gloss); if (e) return e.id; } return wordsOf(L).lists[pos][0].id; };
const N = (L, lemma, more = {}) => ({ ref: id(L, 'noun', lemma), det: 'definite', ...more });
const glosses = (s, L) => { const r = compose(s, L); assert.deepEqual(r.problems, [], JSON.stringify(s)); return r.words.map(w => w.gloss); };
const I = 'pronoun.first_person_singular', HE = 'pronoun.third_person_singular_male';
const say = (L, lemma = 'man') => ({ S: N(L, lemma), verb: 'verb.see', O: N(L, 'dog') });

test('the government file has every verb of the dictionary once, and unknown verbs may have an object', () => {
    const verbs = vocabulary.filter(e => e.pos === 'verb').map(e => e.id), governed = GOVERNED.map(([v]) => v);
    assert.deepEqual([...governed].sort(), [...verbs].sort());
    const lemmas = new Set(vocabulary.filter(e => e.pos === 'adposition').map(e => e.lemma));
    for (const v of verbs) { const f = governmentOf(v); assert.ok(['none', 'optional', 'needed'].includes(f.object), v); if (f.preposition) assert.ok(lemmas.has(f.preposition), `${v}: ${f.preposition}`); }
    assert.equal(governmentOf('user.frobnicate').object, 'optional');
    const by = Object.fromEntries(['look', 'listen', 'talk', 'think', 'wait', 'help'].map(l => [l, governmentOf(vocabulary.find(e => e.pos === 'verb' && e.lemma === l && !e.gloss).id).preposition ?? null]));
    assert.deepEqual(by, { look: 'at', listen: 'to', talk: 'with', think: 'about', wait: null, help: null });
    assert.deepEqual(['to', 'at', 'with', 'from', 'of', 'about'].map(caseOfPreposition), ['dative', 'locative', 'instrumental', 'ablative', 'genitive', null]);
});

test('the first sentence, and every kind of sentence and subordinate clause, can be said in every language', () => {
    for (const input of LANGS) {
        const L = gen(input);
        assert.deepEqual(compose(firstSentence(L), L).problems, []);
        for (const type of Object.keys(TYPES)) for (const tense of TENSES) {
            const r = compose({ type, tense, ...say(L) }, L);
            assert.deepEqual(r.problems, [], `${input.genre} ${type}`); assert.ok(r.text && r.english);
        }
        const clause = { verb: 'verb.see', S: { ref: HE }, O: N(L, 'dog') };
        for (const [kind, verb] of [['that', 'verb.say'], ['that', 'verb.know'], ['want', 'verb.want'], ['rel', 'verb.see'], ['adv', 'verb.see'], ['same', 'verb.see']]) for (const role of kind === 'rel' ? ['S', 'O'] : ['']) {
            const s = { type: 'statement', S: N(L, 'man'), verb, ...(kind === 'rel' ? { O: N(L, 'dog') } : {}), sub: { kind, role, clause } };
            const r = compose(s, L);
            assert.deepEqual(r.problems, [], `${input.genre} ${kind}`); assert.equal(r.sentence.sub.kind, kind);
            assert.ok(r.words.filter(w => /see/.test(w.gloss)).length >= (verb === 'verb.see' ? 2 : 1), `${input.genre} ${kind}: ${r.words.map(w => w.gloss)}`);
        }
    }
});

test('structures at random never break the realiser, the form or the English', () => {
    for (const input of LANGS.slice(0, 6)) {
        const L = gen(input), w = wordsOf(L), r = rng(`composer|${input.seed}`), pick = list => list[Math.floor(r() * list.length)], maybe = (p, f) => r() < p ? f() : undefined;
        const phrase = deep => r() < 0.3 ? { ref: pick([...w.lists.pronoun.map(e => e.id), 'demonstrative.this', 'demonstrative.that', ...w.lists.demonstrative.map(e => e.id)]) }
            : { ref: pick(w.lists.noun).id, number: pick(['singular', 'plural', 'dual']), det: pick(['', 'definite', 'indefinite', 'dem:demonstrative.this', 'dem:demonstrative.that', `poss:${pick(w.lists.possessive).id}`, 'gen']), gen: deep ? undefined : phrase(true), adj: maybe(0.3, () => pick(w.lists.adjective).id), very: r() < 0.3, quant: maybe(0.3, () => pick(w.lists.quantifier).id), num: maybe(0.2, () => 1 + Math.floor(r() * 5)) };
        const clause = () => ({ S: phrase(), verb: r() < 0.2 ? pick(['verb.be', 'verb.have', 'verb.say', 'verb.want', 'verb.go']) : pick(w.lists.verb).id, O: r() < 0.1 ? { ref: 'self' } : phrase(), P: maybe(0.7, phrase), A: maybe(0.3, () => ({ adp: pick(w.lists.adposition).id, np: phrase() })), adv: maybe(0.2, () => pick(w.lists.adverb).id), tense: pick(TENSES), neg: r() < 0.2, must: r() < 0.15, can: r() < 0.15, aspect: pick(['', '', 'progressive', 'perfect']), again: r() < 0.1,
            pred: pick([{ kind: 'quality', ref: pick(w.lists.adjective).id, degree: pick(['', 'very', 'more']), than: phrase() }, { kind: 'noun', np: phrase() }, { kind: 'place', adp: 'function.under', np: phrase() }, { kind: 'adverb', ref: 'space.here' }]) });
        let said = 0;
        for (let i = 0; i < 150; i++) {
            const main = { type: pick(Object.keys(TYPES)), ...clause() }, kinds = possibleSubs(cleanSentence(main)), raw = { ...main, sub: maybe(0.6, () => ({ kind: pick(kinds), same: r() < 0.5, on: pick(['S', 'O']), role: pick(['S', 'O']), conj: pick(w.lists.conjunction).id, clause: clause() })) };
            const made = compose(raw, L), where = `${input.genre}: ${JSON.stringify(made.sentence)}`;
            assert.deepEqual(cleanSentence(made.sentence), made.sentence, where);
            assert.doesNotMatch(formHtml(made.sentence, L), /undefined|\[object|NaN/, where);
            if (made.problems.length) { assert.ok(made.problems.every(p => /^[“A-Z].*\.$/.test(p)), made.problems.join()); continue; }
            said++;
            for (const x of [made.text, made.english, made.words.map(q => `${q.form} ${q.gloss}`).join(' ')]) assert.doesNotMatch(x, /undefined|null|\[object|NaN| {2}/, where);
            assert.match(made.english, /^[“A-Z].*[.!?”)]$/, where);
            assert.equal(compose(made.sentence, L).text, made.text);
        }
        assert.ok(said > 40, `${input.genre}: ${said}`);
    }
});

test('the English of the sentence', () => {
    const L = gen(LANGS[0]), en = s => compose(s, L).english, man = N(L, 'man'), dog = N(L, 'dog');
    assert.equal(en({ S: man, verb: 'verb.see', O: { ...dog, det: '', quant: 'adjective.many' }, neg: true }), 'The man does not see many dogs.');
    assert.equal(en({ S: { ref: man.ref, quant: EVERY }, verb: 'verb.have', O: { ref: dog.ref, num: 2 } }), 'Every man has two dogs.');
    assert.equal(en({ type: 'yesno', S: { ref: I }, verb: 'verb.eat', tense: 'past' }), 'Did I eat?');
    assert.equal(en({ S: { ref: I }, verb: 'verb.eat', sub: { kind: 'adv', conj: 'logic.if', clause: { S: man, verb: 'verb.come', tense: 'future' } } }), 'I eat if the man comes.');
    assert.equal(en({ S: man, verb: 'verb.see', O: { ref: 'self' }, tense: 'past' }), 'The man saw himself.');
    assert.equal(en({ S: man, verb: 'verb.know', tense: 'past', sub: { kind: 'that', same: true, clause: { verb: 'verb.see', O: dog } } }), 'The man knew that he saw the dog.');
});

test('quantifiers: invariable, on the side of the numerals, plural except after "every"; only "all" has a determiner, and none a classifier', () => {
    for (const input of LANGS) {
        const L = gen(input), many = q => ({ S: { ref: id(L, 'noun', 'dog'), quant: q, det: 'definite' }, verb: 'verb.sleep' });
        for (const q of QUANTIFIERS) {
            const s = compose(many(q), L); assert.deepEqual(s.problems, []);
            assert.equal(s.sentence.S.det, q === ALL ? 'definite' : undefined);
            const g = s.words.map(w => w.gloss), at = g.findIndex(x => x === q.split('.')[1]), noun = g.findIndex(x => /dog/.test(x));
            assert.ok(at >= 0 && noun >= 0, g.join()); assert.equal(at < noun, quantifierSide(L.numerals, L.spec) === 'before', `${input.genre} ${g}`);
            assert.ok(!g.some(x => /classifier/.test(x)), g.join());
            if (q === EVERY) assert.ok(!g.some(x => /\bPL\b/.test(x)), g.join());
        }
        for (const page of [JSON.stringify(buildGuide(L)), grammarTablesHtml(L), JSON.stringify(describeLanguage(L)), toMarkdown(languageDocument(L, 'x')), languageJson(L)]) assert.match(page, /“every” do not inflect and stand/);
    }
});

test('constructions of the language reach composed sentences: possession, copula, serial verbs, comparison', () => {
    const find = test => { for (let i = 0; i < 80; i++) { const L = gen({ genre: ['none', ...GENRE_IDS][i % (GENRE_IDS.length + 1)], seed: `k${i}` }); if (test(L)) return L; } throw new Error('not found'); };
    const tool = find(L => L.syntax.serial?.instrument && L.lexicon.some(e => e.id === id(L, 'noun', 'knife') && e.lemma === 'knife'));
    assert.ok(glosses({ ...say(tool), A: { adp: 'function.with', np: N(tool, 'knife') } }, tool).some(g => /take/.test(g)));
    const owns = find(L => L.syntax.possession !== 'have');
    const own = glosses({ S: N(owns, 'man'), verb: 'verb.have', O: { ref: id(owns, 'noun', 'dog') } }, owns);
    assert.ok(own.some(g => /exist/.test(g)) && !own.some(g => /have/.test(g)), own.join());
    const than = find(L => L.syntax.comparison === 'exceed');
    assert.ok(glosses({ S: N(than, 'man'), verb: 'verb.be', pred: { kind: 'quality', ref: id(than, 'adjective', 'large', 'good'), degree: 'more', than: N(than, 'dog') } }, than).includes('exceed'));
});

test('changing the parts: a phrase is chosen as a whole, typed words are looked up, an unknown one is reported', () => {
    const L = gen(LANGS[0]), change = (s, path, value, word) => changeSentence(s, { path, value, word }, L);
    let s = firstSentence(L);
    s = change(s, 'S', 'noun').sentence; assert.match(compose(s, L).problems[0], /noun for the subject/);
    s = change(s, 'S.ref', 'Woman', 'noun').sentence; assert.equal(s.S.ref, id(L, 'noun', 'woman'));
    const bad = change(s, 'S.ref', 'xyzzy', 'noun'); assert.equal(bad.unknown, 'xyzzy');
    s = change(s, 'S.quant', 'num').sentence; assert.equal(s.S.num, 2);
    s = change(s, 'S.quant', ALL).sentence; assert.equal(s.S.num, undefined); assert.equal(s.S.quant, ALL);
    s = change(s, 'sub', 'rel').sentence; assert.equal(s.sub.kind, 'rel');
    s = change(s, 'S', I).sentence; s = change(s, 'O', '').sentence; assert.equal(s.sub, undefined, 'no noun left for a relative clause');
    assert.deepEqual(change(s, '__proto__.x', 1).sentence, s); assert.deepEqual(change(s, 'constructor', 1).sentence, s);
    for (const junk of [null, 5, [], { type: 'nonsense', S: 7, sub: { kind: 'x' } }, { S: { ref: { a: 1 } }, A: 'in' }]) assert.equal(cleanSentence(junk).type, 'statement');
});

test('a saved sentence is a structure: another language says it again, and the browser storage may hold anything', () => {
    const [A, B] = [gen(LANGS[1]), gen(LANGS[4])], s = JSON.parse(JSON.stringify(compose({ S: { ref: I }, verb: 'verb.see', O: { ref: HE }, tense: 'past' }, A).sentence));
    const a = compose(s, A), b = compose(s, B);
    assert.equal(a.english, b.english); assert.notEqual(a.text, b.text);
    const box = {}, storage = { getItem: k => box[k] ?? null, setItem: (k, v) => { box[k] = v; } };
    assert.deepEqual(readSentences(storage), []); assert.equal(writeSentences(storage, [s]), true); assert.deepEqual(readSentences(storage), [s]);
    for (const v of ['{', '{"a":1}', '[1,null,[]]']) { box['tutlayin-sentences'] = v; assert.deepEqual(readSentences(storage), []); }
    assert.equal(writeSentences({ setItem() { throw new Error('full'); } }, [s]), false);
    const opts = { sentences: [s] };
    for (const out of [toMarkdown(languageDocument(A, 'x', opts)), toHtml(languageDocument(A, 'x', opts))]) assert.ok(out.includes('My sentences') && out.includes(a.english));
    assert.deepEqual(JSON.parse(languageJson(A, 'x', opts)).mySentences.map(x => [x.text, x.structure]), [[punctuated(a.tokens, a.english), s]]);
    assert.ok(!toMarkdown(languageDocument(A, 'x')).includes('My sentences'));
});

test('the session answers the composer with plain data', () => {
    const session = createSession(); session('load', { vocabulary, templates, derivations }); session('generate', { input: LANGS[0] });
    const first = session('compose', { sentence: null, options: { ipa: true } });
    assert.deepEqual(structuredClone(first), first); assert.match(first.form, /data-path="verb"/); assert.match(first.result, /ipa-line/); assert.ok(first.text);
    const next = session('compose', { sentence: first.sentence, change: { path: 'verb', value: 'qwerty', word: 'verb' }, options: {} });
    assert.match(next.result, /no verb “qwerty”/); assert.equal(next.text, '');
    const list = session('compose-list', { sentences: [first.sentence], options: {} });
    assert.match(list, /data-edit="0"/); assert.match(list, /data-remove="0"/);
    assert.match(session('view', { name: 'compose-words' }), /<datalist id="compose-noun">/); assert.match(wordListsHtml(gen(LANGS[0])), /compose-adjective/);
});

test('five examples for each kind of sentence, longer and longer, in every language; the tutorial builds each of them', () => {
    assert.deepEqual(Object.keys(EXAMPLES), Object.keys(TYPES));
    for (const input of LANGS) {
        const L = gen(input);
        for (const type of Object.keys(TYPES)) {
            const list = examplesOf(type, L);
            assert.equal(list.length, 5, `${input.genre} ${type}`);
            const count = list.map(made => {
                const steps = tutorialSteps(made.sentence, L);
                assert.deepEqual(steps.at(-1).sentence, made.sentence, made.english);
                assert.match(steps[0].text, /^Open <b>Kind of sentence<\/b> and choose/);
                for (const s of steps) {
                    assert.match(s.text, /^(In <b>|Open <b>).*<\/b>.*(\.|…<\/b>)$/); assert.doesNotMatch(s.text, /undefined|<b><\/b>/);
                    assert.equal(s.picture.split('data-target').length, 2, s.text); assert.doesNotMatch(s.picture, /data-path|data-word| list=| id="c-/);
                    assert.equal(s.picture.split('<fieldset').length, s.picture.split('</fieldset>').length);
                }
                return steps.length;
            });
            assert.ok(count[4] > count[0], `${type} ${count}`);
        }
    }
    assert.ok(LANGS.every(x => examplesOf('why', gen(x))[4].english.endsWith('?')));
    assert.equal(examplesOf('statement', gen(LANGS[0]))[0].english, 'The man sees the dog.');
    assert.deepEqual(examplesOf('constructor', gen(LANGS[0])), examplesOf('statement', gen(LANGS[0])));
});

test('the session gives the examples and the tutorial as plain data', () => {
    const session = createSession(); session('load', { vocabulary, templates, derivations }); session('generate', { input: LANGS[1] });
    const first = session('compose', { sentence: null, options: {} });
    assert.match(first.kind, /data-path="type"/); assert.equal(first.examples.split('data-show=').length, 6);
    const tutorial = session('compose-tutorial', { type: 'command', options: {} });
    assert.deepEqual(structuredClone(tutorial), tutorial); assert.equal(tutorial.length, 5);
    assert.ok(tutorial.every(x => /compose-said/.test(x.steps.at(-1).result)));
    assert.deepEqual(session('compose-example', { type: 'command', index: 4 }), tutorial[4].sentence); assert.equal(session('compose-example', { type: 'command', index: 9 }), null);
});
