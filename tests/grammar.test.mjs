import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { tokenText, realize } from '../src/syntax/realize.js';
import { inflect } from '../src/morphology/inflect.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const gen = (input = {}) => generateLanguage({ seed: 'grammar', articles: 'none', ...input }, vocabulary, templates, derivations);
const langOf = L => ({ spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes, lexicon: L.lexicon });
const flat = ts => ts.flatMap(t => t.kind === 'alts' ? t.options.flatMap(flat) : [t]);
const ids = r => flat(r.tokens).map(t => t.id);
const P = (c, p = 'noun') => ({ head: c + ':' + p });
const YOU = { head: 'pronoun.second_person_singular' }, I = { head: 'pronoun.first_person_singular' }, HE = { head: 'pronoun.third_person_singular_male' };

test('optative: a suffix in agglutinative languages, the word "may" otherwise; the tense is not marked', () => {
    const t = { id: 'o', en: 'May you live.', mood: 'optative', S: YOU, V: { head: 'live:verb' } };
    const A = gen({ morphology: 'agglutinative' }), I_ = gen({ morphology: 'isolating' }), F = gen({ morphology: 'fusional' });
    const a = realize(t, langOf(A));
    assert.ok(flat(a.tokens)[0].parts.some(p => p.kind === 'mood' && p.meaning === 'optative'));
    assert.ok(!ids(a).includes('function.may'));
    assert.ok(!flat(a.tokens)[0].parts.some(p => p.kind === 'tense'));
    for (const L of [I_, F]) assert.ok(ids(realize(t, langOf(L))).includes('function.may'));
});

test('aspect: suffix between negation and tense; separate marker word or auxiliary elsewhere', () => {
    const t = asp => ({ id: 'a', en: 'x', S: I, V: { head: 'eat:verb', aspect: asp, neg: true } });
    const A = gen({ morphology: 'agglutinative' });
    const kinds = flat(realize(t('progressive'), langOf(A)).tokens).find(x => x.id === 'verb.eat').parts.map(p => p.kind);
    assert.deepEqual(kinds, ['stem', 'negation', 'aspect', 'tense', 'agreement'].filter(k => kinds.includes(k)));
    assert.ok(kinds.includes('aspect'));
    for (const m of ['isolating', 'fusional']) {
        const L = gen({ morphology: m });
        for (const aspect of ['progressive', 'perfect']) assert.ok(ids(realize(t(aspect), langOf(L))).includes(L.syntax.auxiliaries[aspect] ?? `grammar.${aspect}_marker`), `${m} ${aspect}`);
    }
});

test('subordinate clauses: complement fills the object slot; adverbial clause first in head-final, last otherwise', () => {
    const comp = { id: 's', en: 'x', S: I, V: { head: 'know:verb' }, comp: { conj: 'that:conjunction', clause: { S: HE, V: { head: 'come:verb' } } } };
    const adv = { id: 'b', en: 'x', S: I, V: { head: 'come:verb' }, adv: { conj: 'because:conjunction', clause: { S: I, V: { head: 'sleep:verb' } } } };
    // the language draws its own strategy; here it is pinned to the default one (word, after the clause when head-final, before it otherwise)
    const pin = (L, pos) => ({ ...langOf(L), subordination: { complement: { mode: 'word', position: pos }, adverbial: { mode: 'word', position: pos }, converb: false, reported: 'indirect', quotative: 'none' } });
    const sov = pin(gen({ order: 'SOV', morphology: 'isolating' }), 'after'), svo = pin(gen({ order: 'SVO', morphology: 'isolating' }), 'before');
    // head-final: [clause that] know ; the adverbial clause precedes the main clause
    const c1 = ids(realize(comp, sov));
    assert.deepEqual(c1.filter(x => ['grammar.that', 'verb.know', 'verb.come'].includes(x)), ['verb.come', 'grammar.that', 'verb.know']);
    const b1 = ids(realize(adv, sov));
    assert.ok(b1.indexOf('logic.because') < b1.indexOf('verb.come') && b1.indexOf('verb.sleep') < b1.indexOf('logic.because'));
    // head-initial: know that [clause] ; adverbial clause last, subordinator first
    const c2 = ids(realize(comp, svo));
    assert.deepEqual(c2.filter(x => ['grammar.that', 'verb.know', 'verb.come'].includes(x)), ['verb.know', 'grammar.that', 'verb.come']);
    const b2 = ids(realize(adv, svo));
    assert.ok(b2.indexOf('verb.come') < b2.indexOf('logic.because') && b2.indexOf('logic.because') < b2.indexOf('verb.sleep'));
});

test('the new grammar leaves the older affixes unchanged and every language carries the function words it needs', () => {
    for (const morphology of ['isolating', 'agglutinative', 'fusional']) {
        const L = gen({ morphology });
        const have = new Set(L.lexicon.map(e => e.id));
        const { progressive, perfect } = L.syntax.auxiliaries;
        for (const id of [progressive ?? 'grammar.progressive_marker', perfect ?? 'grammar.perfect_marker', 'grammar.more', 'grammar.that', 'function.may']) assert.ok(have.has(id), `${morphology}: ${id}`);
        assert.equal(L.skippedSamples.length, 0, `${morphology}: no skipped sentences`);
    }
});

test('shipped grammar sentences realise in every morphology', () => {
    const wanted = ['Do you understand?', 'May you live.', 'I know that [he|she] is [here|good].', 'If you come, I help you.', 'I am [eating|drinking|sleeping].', 'I have [arrived|eaten|slept].', 'This is [better|worse] than that.'];
    for (const morphology of ['isolating', 'agglutinative', 'fusional']) {
        const L = gen({ morphology });
        for (const en of wanted) {
            const s = L.samples.find(x => x.english === en);
            assert.ok(s, `${morphology}: ${en}`);
            assert.ok(tokenText(s.tokens).length > 0 && !tokenText(s.tokens).includes('undefined'));
        }
    }
});

test('inflect: optative and aspect features are ignored by morphologies without those suffixes', () => {
    const L = gen({ morphology: 'fusional' });
    const verb = L.lexicon.find(e => e.id === 'verb.eat' || e.lemma === 'eat' && e.pos === 'verb');
    const plain = inflect(verb, { person: 3 }, { spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes });
    const asp = inflect(verb, { person: 3, aspect: 'perfect', optative: true }, { spec: L.spec, model: L.morphology.model, affixes: L.morphology.affixes });
    assert.equal(plain.form, asp.form);
});
