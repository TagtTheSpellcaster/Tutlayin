import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { resolveSpec } from '../src/spec.js';
import { chooseSubordination } from '../src/syntax/subordination.js';
import { chooseSerial, SERIAL_SHARES, USES, hasSerial } from '../src/syntax/serial.js';
import { chooseChaining, CHAIN_SHARES, SWITCH_SHARE, DIFFERENT, LONGEST } from '../src/syntax/chaining.js';
import { chooseRelative, CORRELATIVE_SHARES, RELATIVISER, WHICH } from '../src/syntax/relative.js';
import { chooseLogophor, LOGOPHOR_SHARES, LOGOPHOR } from '../src/syntax/logophor.js';
import { chainLines } from '../src/discourse/texts.js';
import { inflect } from '../src/morphology/inflect.js';
import { realize, serialExamples, relativeExamples, chainExamples, logophorExamples } from '../src/syntax/realize.js';
import { buildGuide } from '../src/grammar/guide.js';
import { grammarTablesHtml, samplesHtml } from '../src/ui/render.js';
import { describeLanguage } from '../src/description/describe.js';
import { languageDocument, toMarkdown } from '../src/export.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const cache = new Map();
const gen = input => { const k = JSON.stringify(input); if (!cache.has(k)) cache.set(k, generateLanguage(input, vocabulary, templates, derivations)); return cache.get(k); };
// the first seed whose draws pass the test
const find = (input, f) => {
    for (let i = 0; i < 20000; i++) {
        const x = { ...input, seed: `c${i}` }, spec = resolveSpec(x).spec, sub = chooseSubordination(spec);
        if (f({ serial: chooseSerial(spec), chaining: chooseChaining(spec, sub), relative: chooseRelative(spec), logophor: chooseLogophor(spec, sub), sub })) return gen(x);
    }
    throw new Error('no such language');
};
const plain = { articles: 'none', order: 'SVO', adjPosition: 'before', gender: 'none', number: 'singular-plural', relations: 'cases' };
const AGG = { ...plain, morphology: 'agglutinative' }, FUS = { ...plain, morphology: 'fusional' }, ISO = { ...plain, morphology: 'isolating' };
const partsOf = L => ({ ...L.syntax, spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes, lexicon: L.lexicon, numerals: L.numerals, info: L.syntax.information });
const say = (L, t) => { const r = realize({ id: 'x', en: 'x', ...t }, partsOf(L)); assert.ok(r.tokens, JSON.stringify(r)); return r.tokens; };
const flat = tokens => tokens.flatMap(t => t.kind === 'alts' ? t.options.flatMap(flat) : [t]);
const ids = tokens => flat(tokens).map(t => t.id.split('.').pop()), kinds = w => w.parts.map(p => p.kind), meanings = w => w.parts.map(p => p.meaning).filter(Boolean);
const at = (tokens, id) => flat(tokens).find(t => t.id.endsWith(`.${id}`));
const N = (lemma, more) => ({ head: `${lemma}:noun`, ...more }), V = (lemma, more) => ({ head: `${lemma}:verb`, ...more }), I = { head: 'pronoun.first_person_singular' }, ME = { head: 'pronoun.first_person_singular_object' };
const to = np => ({ adp: 'to:adposition', case: 'dative', np }), knife = { adp: 'with:adposition', case: 'instrumental', np: N('knife') };
const CUT = { S: N('man'), V: V('cut'), O: N('bread'), A: knife }, WALK = { S: N('man'), V: V('walk'), A: to(N('river')) }, BRING = { S: N('man'), V: V('bring'), O: N('bread'), A: to(ME) };
const every = s => USES.every(u => s[u]);

test('shares of the four systems, and the conditions they depend on', () => {
    const n = 6000, near = (k, total, share, what) => assert.ok(Math.abs(k / total * 100 - share) < 3, `${what}: ${k} of ${total}, expected ${share}%`);
    for (const morphology of ['isolating', 'agglutinative', 'fusional']) for (const [side, order] of [['OV', 'SOV'], ['VO', 'SVO']]) {
        const all = Array.from({ length: n }, (_, i) => { const spec = { seed: `s${i}`, morphology, order }, sub = chooseSubordination(spec); return { sub, serial: chooseSerial(spec), chaining: chooseChaining(spec, sub), relative: chooseRelative(spec), logophor: chooseLogophor(spec, sub) }; });
        near(all.filter(x => hasSerial(x.serial)).length, n, SERIAL_SHARES[morphology], `serial ${morphology}`);
        near(all.filter(x => x.relative === 'correlative').length, n, CORRELATIVE_SHARES[side], `correlative ${side}`);
        const indirect = all.filter(x => x.sub.reported !== 'direct');
        near(indirect.filter(x => x.logophor).length, indirect.length, LOGOPHOR_SHARES[morphology], `logophor ${morphology}`);
        assert.ok(all.every(x => !x.logophor || x.sub.reported !== 'direct'));
        const converb = all.filter(x => x.sub.converb), chains = all.filter(x => x.chaining);
        assert.ok(chains.every(x => x.sub.converb));
        if (morphology !== 'agglutinative') { assert.equal(chains.length, 0); continue; }
        near(chains.length, converb.length, CHAIN_SHARES[side], `chains ${side}`);
        assert.ok(Math.abs(chains.filter(x => x.chaining === 'switch').length / chains.length * 100 - SWITCH_SHARE) < 6);
    }
});

test('serial verbs: the two verbs in the order of the events, in every word order', () => {
    const expected = { SVO: 'man take knife cut bread', SOV: 'man knife take bread cut', VSO: 'take man knife cut bread', OVS: 'knife take bread cut man' };
    for (const [order, words] of Object.entries(expected)) {
        const L = find({ ...ISO, order }, x => every(x.serial));
        assert.equal(ids(say(L, CUT)).join(' '), words, order);
        const goal = ids(say(L, WALK)).join(' ');
        assert.ok(goal.indexOf('walk') < goal.indexOf('go'), goal);
        assert.ok(!goal.includes('to '), 'no adposition');
    }
});

test('serial verbs: tense and person on both, negation and question once', () => {
    for (const [input, host] of [[AGG, 'bring'], [{ ...AGG, order: 'SOV' }, 'give']]) {
        let L; for (let i = 0; !L; i++) { const seed = { ...input, seed: `n${i}` }; if (!chooseSerial(resolveSpec(seed).spec).recipient) continue; const x = gen(seed), v = x.morphology.affixes.verb; if (v.negation && x.morphology.affixes.question) L = x; }
        const past = say(L, { ...BRING, S: I, tense: 'past' });
        for (const v of ['bring', 'give']) assert.ok(kinds(at(past, v)).includes('tense') && kinds(at(past, v)).includes('agreement'), v);
        const no = say(L, { ...BRING, V: V('bring', { neg: true }), q: 'yesno' });
        for (const v of ['bring', 'give']) for (const kind of ['negation', 'question']) assert.equal(kinds(at(no, v)).includes(kind), v === host, `${v} ${kind}`);
    }
    const F = find(FUS, x => every(x.serial)), not = ids(say(F, { ...CUT, V: V('cut', { neg: true }) }));
    assert.ok(not.filter(x => x === 'not' || x === 'negative_verb').length === 1);
});

test('serial verbs leave alone what is no series', () => {
    const L = find(ISO, x => every(x.serial));
    const times = (t, verb) => ids(say(L, t)).filter(x => x === verb).length;
    assert.equal(times({ S: I, V: V('give'), O: N('bread'), A: to(ME) }, 'give'), 1);
    assert.equal(times({ S: N('man'), V: V('go'), A: to(N('river')) }, 'go'), 1);
    assert.equal(times({ S: I, V: V('sing'), A: to(N('man')) }, 'go'), 0, 'a verb that is not of motion');
    assert.ok(!ids(say(L, { S: I, V: V('sing'), A: { ...knife, np: N('dog') } })).includes('take'), 'company is no instrument');
    const none = find(ISO, x => !hasSerial(x.serial));
    assert.ok(!ids(say(none, CUT)).includes('take'));
});

test('correlative clauses: "which" and the noun inside, "that" with the case and the gender of the noun outside', () => {
    const rel = { ...N('dog'), rel: { role: 'S', clause: { V: V('eat') } } };
    for (const order of ['SVO', 'SOV']) {
        const L = find({ ...AGG, order }, x => x.relative === 'correlative'), tokens = say(L, { S: I, V: V('see'), O: rel }), words = ids(tokens);
        assert.ok(!L.lexicon.some(e => e.id === RELATIVISER) && L.lexicon.some(e => e.id === WHICH));
        assert.deepEqual(words.slice(0, 3), ['which', 'dog', 'eat']);
        const that = flat(tokens).find(t => t.id.startsWith('demonstrative.'));
        assert.ok(meanings(that).includes('accusative'));
        assert.ok(!L.skippedSamples.some(s => /who|that the man/.test(s.english)));
    }
    let checked = 0;
    for (let i = 0; i < 400 && checked < 3; i++) {
        const x = { ...FUS, gender: 'masculine-feminine', seed: `d${i}` };
        if (chooseRelative(resolveSpec(x).spec) !== 'correlative') continue;
        const L = gen(x); if (!L.morphology.affixes.determiners.agree?.demonstrative) continue;
        const both = say(L, { S: I, V: V('help'), O: { head: ['man:noun', 'woman:noun'], rel: { role: 'S', clause: { V: V('eat') } } } });
        const forms = flat(both).filter(t => t.id.startsWith('demonstrative.')).map(meanings).map(String);
        assert.ok(forms[0].includes('masculine') && forms.at(-1).includes('feminine'), forms.join(' | ')); checked++;
    }
    assert.ok(checked);
    const other = find(AGG, x => x.relative === 'adnominal');
    assert.ok(other.lexicon.some(e => e.id === RELATIVISER) && ids(say(other, { S: I, V: V('see'), O: rel })).includes('that_relative'));
});

test('the logophoric pronoun: only for the one who speaks, never dropped', () => {
    for (const input of [ISO, AGG, FUS]) {
        const L = find(input, x => x.logophor), [same, other] = logophorExamples(L);
        assert.ok(L.lexicon.some(e => e.id === LOGOPHOR));
        assert.ok(ids(same.tokens).includes('logophor') && !ids(other.tokens).includes('logophor'));
        const came = L.samples.find(s => s.english === 'He said that he came.');
        assert.ok(ids(came.tokens).includes('logophor'));
        assert.equal(L.samples.filter(s => ids(s.tokens).includes('logophor') && !/^(He|She) said/.test(s.english)).length, 0);
        const forms = L.lexicon.filter(e => e.form === L.lexicon.find(x => x.id === LOGOPHOR).form);
        assert.equal(forms.length, 1);
    }
    const none = find(ISO, x => !x.logophor && x.sub.reported === 'indirect');
    assert.ok(!none.lexicon.some(e => e.id === LOGOPHOR) && !logophorExamples(none).length);
});

test('chains: only the last verb has tense, and the suffix tells whether the subject changes', () => {
    const L = find({ ...AGG, order: 'SOV' }, x => x.chaining === 'switch'), [two, three, change] = chainExamples(L);
    assert.ok(L.morphology.affixes.subordinators[DIFFERENT] && L.morphology.affixes.subordinators[DIFFERENT] !== L.morphology.affixes.subordinators.converb);
    for (const [s, first] of [[two, 'converb'], [three, 'converb'], [change, DIFFERENT]]) {
        const verbs = flat(s.tokens).filter(t => t.id.startsWith('verb.'));
        assert.ok(verbs.slice(0, -1).every(v => meanings(v).includes(first) && !kinds(v).includes('tense')), s.english);
        assert.ok(!kinds(verbs.at(-1)).includes('converb'));
    }
    assert.equal(ids(three.tokens).filter(x => x === 'man').length, 1, 'one subject, said once');
    const see = L.lexicon.find(e => e.id === 'verb.see'), m = { spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes }, form = (person, converb) => inflect(see, { person, number: 'singular', converb }, m);
    assert.ok(kinds(form(1, DIFFERENT)).includes('agreement') && !kinds(form(1, true)).includes('agreement'));
    const same = find(AGG, x => x.chaining === 'same');
    assert.ok(!same.morphology.affixes.subordinators[DIFFERENT] && chainExamples(same).length === 2);
    assert.equal(chainExamples(find(AGG, x => !x.chaining)).length, 0);
});

test('a converb has no past stem', () => {
    for (let i = 0; i < 60; i++) {
        const L = gen({ ...AGG, seed: `p${i}` }), past = Object.entries(L.morphology.affixes.suppletion).find(([, s]) => s.past);
        if (!past || !L.syntax.subordination.converb) continue;
        const e = L.lexicon.find(x => x.id === past[0]), r = inflect(e, { tense: 'past', converb: true }, { spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes });
        assert.ok(!kinds(r).includes('suppletive')); return;
    }
    assert.fail('no irregular verb');
});

test('chains join neighbouring lines of a story, in English too', () => {
    const line = (subject, said, bare, link) => ({ id: said, en: `${link ? 'Then ' : ''}${link ? said : said[0].toUpperCase() + said.slice(1)}.`, link, template: { S: subject }, event: { subject, number: 'singular', said, bare, template: { S: subject } } });
    const lines = [line('a', 'the man came', 'came'), line('a', 'he saw a dog', 'saw a dog'), line('b', 'the dog ran', 'ran', 'then:conjunction'), line('b', 'it slept', 'slept')];
    assert.deepEqual(chainLines(lines, 'same').map(l => l.en), ['The man came and saw a dog.', 'Then the dog ran and slept.']);
    assert.deepEqual(chainLines(lines, 'switch').map(l => l.en), ['The man came, saw a dog, and the dog ran.', 'It slept.']);
    assert.ok(chainLines(lines, 'switch').every(l => (l.single?.length ?? 1) <= LONGEST));
    let joined = 0;
    for (let i = 0; i < 6; i++) { const L = find({ ...AGG, order: 'SOV', gender: ['none', 'masculine-feminine'][i % 2] }, x => x.chaining === ['same', 'switch', 'same'][i % 3]); joined += L.texts.flatMap(t => t.lines).filter(l => flat(l.tokens).some(w => kinds(w).includes('converb'))).length; }
    assert.ok(joined > 0);
});

test('guide, tables, texts, description and exports show the four systems', () => {
    const cases = [[ISO, x => every(x.serial) && x.relative === 'correlative' && x.logophor, ['serial-verbs', 'relative-clauses', 'logophor'], ['Serial verbs', 'Relative clauses', 'Logophoric pronoun']], [AGG, x => x.chaining === 'switch', ['clause-chains', 'relative-clauses'], ['Chains of clauses', 'Relative clauses']]];
    for (const [input, f, topics, titles] of cases) {
        const L = find(input, f), S = L.syntax, guide = buildGuide(L), found = guide.sections.flatMap(s => s.topics).map(t => t.id), tables = grammarTablesHtml(L), md = toMarkdown(languageDocument(L)), text = JSON.stringify(describeLanguage(L, {})), samples = samplesHtml(L);
        for (const t of topics) assert.ok(found.includes(t), t);
        for (const t of titles) assert.ok(tables.includes(`<h3>${t}</h3>`) && md.includes(t), t);
        for (const x of [S.serialText, S.relativeText, S.logophorText, S.chainingText].filter(Boolean)) { const start = x.slice(0, 40); assert.ok(md.includes(start) && text.includes(start) && samples.includes(start), start); }
        const codes = guide.abbreviations.map(a => a.code);
        assert.ok(codes.includes(input === ISO ? 'LOG' : 'DS'));
    }
    const L = find(FUS, x => !hasSerial(x.serial) && x.relative === 'adnominal');
    assert.equal(L.syntax.chainingText, null);
    assert.equal(serialExamples(L).length, 0);
    assert.equal(relativeExamples(L).length, 3);
});
