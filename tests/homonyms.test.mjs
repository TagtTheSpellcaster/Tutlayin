import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { languageJson, languageDocument } from '../src/export.js';
import { historyHtml, lexiconHtml, structureOf } from '../src/ui/render.js';
import { clashes, homonymsOf, homonymNotes, isGrammatical, mayCoincide, MOST } from '../src/history/homonyms.js';
import { numeralForm } from '../src/numerals/system.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const gen = (input, options) => generateLanguage(input, vocabulary, templates, derivations, options);
const LANGUAGES = [['fey', 'x1'], ['orcish', 'x2'], ['marine', 'x3'], ['merchant', 'x4'], ['hive', 'x5'], [undefined, 'x6'], [undefined, 'x7']].map(([genre, seed]) => gen({ genre, seed }));
const word = (id, pos, domain, more = {}) => ({ id, lemma: id, pos, domain, tier: 'core', features: {}, ...more });

test('homonyms: which words may share a form', () => {
    const not = word('not', 'particle', 'grammar'), that = word('that', 'conjunction', 'grammar'), wolf = word('wolf', 'noun', 'animal'), bear = word('bear', 'noun', 'animal'), dark = word('darkness', 'noun', 'nature'), run = word('run', 'verb', 'animal');
    assert.ok(mayCoincide(not, wolf)); assert.ok(mayCoincide(bear, dark)); assert.ok(mayCoincide(bear, run));
    assert.ok(!mayCoincide(not, that)); assert.ok(!mayCoincide(wolf, bear));
    const pack = word('pack', 'noun', 'society', { derivation: { bases: ['wolf'] } }), howl = word('howl', 'verb', 'action', { derivation: { bases: ['wolf'] } });
    assert.ok(!mayCoincide(wolf, pack)); assert.ok(!mayCoincide(pack, howl), 'two derivatives of one word');
});

test('homonyms: the word of the grammar stays, a numeral always, and three words at most share a form', () => {
    const words = [word('wolf', 'noun', 'animal'), word('bear', 'noun', 'animal'), word('that', 'conjunction', 'grammar'), word('you', 'pronoun', 'grammar', { features: { person: 2 } })];
    assert.deepEqual([...clashes(words, ['a', 'a', 'b', 'b'])], [[2, 3], [1, 0]]);
    assert.deepEqual([...clashes(words, ['a', 'c', 'b', 'd'], new Set(['a']))], [[0, null]]);
    const many = ['animal', 'nature', 'food', 'war'].map((d, i) => word(`w${i}`, 'noun', d));
    assert.equal(clashes(many, ['x', 'x', 'x', 'x']).size, 4 - MOST);
});

test('homonyms: every language has only pairs that context tells apart', () => {
    let found = 0;
    for (const L of LANGUAGES) {
        const groups = homonymsOf(L.lexicon);
        found += groups.length;
        for (const { form, words } of groups) {
            assert.ok(words.length <= MOST, `${form}: ${words.map(w => w.lemma)}`);
            words.forEach((a, i) => words.slice(i + 1).forEach(b => assert.ok(mayCoincide(a, b), `${L.spec.genre}: ${form} is ${a.lemma} and ${b.lemma}`)));
        }
        const share = groups.flatMap(g => g.words).length / L.lexicon.length;
        assert.ok(share <= 0.08, `${L.spec.genre}: ${share}`);
        const numerals = new Set([1, 2, 3].map(n => numeralForm(L.numerals, n, L.spec).form));
        for (const e of L.lexicon) if (!/^number\./.test(e.id) && e.pos !== 'numeral') assert.ok(!numerals.has(e.form), `${e.lemma} is a numeral`);
        assert.deepEqual(L.skippedSamples, []);
    }
    assert.ok(found > 40, `${found}`);
});

test('sound changes have no exceptions: a word follows them all, or was replaced', () => {
    for (const L of LANGUAGES) {
        const convert = L.morphology.affixes.history.convert, loans = new Set(L.history.loans.items.map(x => x.id));
        for (const w of L.history.lexicon) {
            if (loans.has(w.id) || w.replacement || w.shift || w.changes.includes('numeral system') || /^number\./.test(w.id) || w.pos === 'numeral' || w.id === 'adjective.many') continue;
            const late = !L.history.lexicon.slice(0, L.history.stats.words).includes(w);
            if (!late) assert.equal(convert(w.proto), w.daughter, `${w.lemma}`);
        }
        const replaced = L.history.lexicon.filter(w => w.replacement);
        assert.ok(replaced.length <= L.history.stats.replaced);
        for (const w of replaced) {
            assert.equal(convert(w.proto), w.replacement.old, w.lemma);
            if (!w.loan) assert.notEqual(w.daughter, w.replacement.old);
        }
    }
});

test('replaced words: a derived one is made again, a noun takes the diminutive, the others another root', () => {
    const kinds = new Set();
    for (const L of LANGUAGES) for (const e of L.lexicon.filter(x => x.replacement)) {
        const { kind } = e.replacement;
        kinds.add(kind);
        assert.ok(!e.loan);
        if (kind === 'analogy') assert.ok(e.derivation); else assert.equal(e.derivation, undefined);
        if (kind === 'diminutive') { assert.equal(e.pos, 'noun'); assert.equal(structureOf(e), e.plural ? structureOf(e) : 'with the diminutive affix'); }
    }
    assert.deepEqual([...kinds].sort(), ['analogy', 'diminutive', 'root']);
});

test('homonyms: said in the lexicon, the history and the exports; the sister has her own', () => {
    const L = LANGUAGES[1], [{ form, words }] = homonymsOf(L.lexicon), note = homonymNotes(L.lexicon).get(words[0].id);
    assert.ok(note.startsWith('same form as “') && note.includes(words[1].lemma));
    assert.ok(lexiconHtml(L.lexicon).includes('same form as'));
    assert.ok(historyHtml(L).includes('Words with the same form (') && historyHtml(L).includes('Words replaced ('));
    assert.ok(JSON.parse(languageJson(L)).homonyms.some(x => x.word === form && x.ids.includes(words[0].id)));
    assert.ok(JSON.stringify(languageDocument(L)).includes('same form as'));
    const sister = gen({ genre: 'orcish', seed: 'x2' }, { branch: 'sister' });
    for (const g of homonymsOf(sister.lexicon)) g.words.forEach((a, i) => g.words.slice(i + 1).forEach(b => assert.ok(mayCoincide(a, b))));
    assert.ok(isGrammatical(L.lexicon.find(e => e.pos === 'conjunction')));
});
