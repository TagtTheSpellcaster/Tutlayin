import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession } from '../src/ui/session.js';
import { readSaved, comparisonText, SAVE_FORMAT } from '../src/save.js';
import { examplesOf } from '../src/compose/examples.js';
import { VERSION } from '../src/version.js';
import { cloneEntry } from '../src/lexicon/schema.js';
import { vocabulary as raw, templates, derivations } from './helpers.mjs';
const vocabulary = raw.map(cloneEntry);      // as the page loads it

const input = { seed: 'saved', genre: 'orcish', morphology: 'agglutinative', culture: ['shamanic'] };
const WRITING = { writing: 'abjad', direction: 'rtl', numerals: { system: 'cistercian', orientation: 'vertical' } };
const session = (own = vocabulary, base) => { const s = createSession(); s('load', { vocabulary: own, base, templates, derivations }); return s; };
const save = (s, sentences = []) => s('export', { kind: 'json', options: { writing: WRITING, sentences } }).text;
const strip = text => { const x = JSON.parse(text); delete x.save.dictionaryEdits; return x; };

test('save: a language opened from its file is the same, with its words on request, its sentences and its script', () => {
    for (const branch of ['daughter', 'sister']) {
        const a = session();
        a('generate', { input, branch });
        const ids = ['number.often'].filter(id => vocabulary.some(e => e.id === id));
        assert.ok(a('words', { ids }).added > 0);
        const sentences = ['statement', 'why'].map(type => a('compose-example', { type, index: 0 }));
        const text = save(a, sentences), f = readSaved(text);
        assert.equal(f.error, undefined); assert.equal(f.branch, branch); assert.equal(f.version, VERSION);
        assert.deepEqual(f.words, ids); assert.deepEqual(f.sentences, sentences);
        assert.deepEqual(f.writing, { type: 'abjad', direction: 'rtl', numerals: WRITING.numerals });
        const b = session();
        b('generate', { input: f.input, branch: f.branch, edits: f.edits }); b('words', { ids: f.words });
        const r = b('compare', { lexicon: f.lexicon, samples: f.samples });
        assert.ok(r.same && r.words > 500 && r.sentences > 50, JSON.stringify(r)); assert.match(comparisonText(r), /same as in the file/);
        assert.equal(save(b, f.sentences), text, 'saved again, the file is the same to the letter');
    }
});

test('save: the edits to the dictionary travel in the file, and the dictionary of the reader stays as it is', () => {
    const edited = vocabulary.filter(e => e.id !== 'animal.lynx').map(e => e.id === 'body.hand' ? { ...e, lemma: 'mitt' } : e);
    const a = session(edited, vocabulary);
    a('generate', { input, branch: 'daughter' });
    const text = save(a), f = readSaved(text);
    assert.equal(f.edits.modified.length, 1);
    const b = session(), plain = b('generate', { input, branch: 'daughter' });
    b('generate', { input: f.input, branch: f.branch, edits: f.edits });
    assert.ok(b('compare', f).same); assert.deepEqual(strip(save(b)), strip(text));
    assert.deepEqual(b('generate', { input, branch: 'daughter' }), plain);
    // without edits, the file says so: a reader with edits of their own gets the language of the file
    const c = session(); c('generate', { input, branch: 'daughter' });
    const g = readSaved(save(c)), d = session(edited, vocabulary);
    d('generate', { input: g.input, branch: g.branch, edits: g.edits });
    assert.ok(d('compare', g).same);
});

test('save: files made before 2.4.0 are opened too, and differences are counted', () => {
    const s = session(); s('generate', { input, branch: 'daughter' }); s('words', { ids: ['number.often'] });
    const sentence = s('compose-example', { type: 'statement', index: 1 }), old = JSON.parse(save(s, [sentence]));
    delete old.save;
    const f = readSaved(JSON.stringify(old));
    assert.ok(f.ok); assert.equal(f.edits, null); assert.deepEqual(f.words.includes('number.often'), true); assert.deepEqual(f.sentences, [sentence]);
    const t = session(); t('generate', { input: f.input, branch: f.branch }); t('words', { ids: f.words });
    assert.ok(t('compare', f).same);
    f.lexicon[0][1] += 'x'; f.lexicon.push(['no.such', 'zz']); f.samples[0][1] = '?';
    const r = t('compare', f);
    assert.equal(r.same, false); assert.equal(r.changed, 1); assert.equal(r.missing, 1); assert.equal(r.changedSentences, 1); assert.match(comparisonText(r), /1 of \d+ words have another form; 1 are missing; 1 of/);
});

test('save: a file that is no saved language is refused with a reason', () => {
    for (const bad of ['', '{', '3', '[]', 'null', '{"format":"other"}']) { const r = readSaved(bad); assert.equal(r.ok, false); assert.ok(r.error.length > 20); }
    const file = save => JSON.stringify({ format: SAVE_FORMAT, save });
    assert.match(readSaved(file({ version: 99, input: { seed: 'a' } })).error, /newer/);
    assert.match(readSaved(file({ version: 1, input: {} })).error, /seed/);
    assert.match(readSaved(file({ version: 1, input: { seed: 'a' }, dictionaryEdits: { version: 1, added: 3 } })).error, /edits/);
    const odd = readSaved(file({ version: 1, input: { seed: 'a' }, branch: 7, wordsOnRequest: [1, 'x.y', 'x.y'], sentences: [null, 4, {}], writing: { type: '<b>' } }));
    assert.ok(odd.ok); assert.deepEqual(odd.words, ['x.y']); assert.equal(odd.writing.type, 'auto'); assert.equal(odd.branch, 'daughter');
});
