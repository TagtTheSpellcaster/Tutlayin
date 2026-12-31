import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { generateLanguage } from '../src/engine.js';
import { generateNames } from '../src/names.js';
import { LETTER_IPA, ipaWord, stressOf } from '../src/ipa.js';
import { spokenParts } from '../src/speech/pauses.js';
import { PHONEMES, soundsOf, toEspeak } from '../src/speech/phonemes.js';
import { varyWords, varySounds } from '../src/speech/humanize.js';
import { VOICES, DEFAULT_VOICE, SPEED } from '../src/speech/voices.js';
import { speak } from '../src/speech/voice.js';
import { readVoice, voiceSettingsHtml } from '../src/ui/listen.js';
import { samplesHtml, textsHtml, lexiconHtml, dictionaryHtml, namesHtml } from '../src/ui/render.js';
import { toHtml } from '../src/export/render.js';
import { languageDocument } from '../src/export.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const make = input => generateLanguage(input, vocabulary, templates, derivations);
const LANGUAGES = ['isolating', 'agglutinative', 'fusional'].flatMap(morphology => ['none', 'fey', 'dwarven', 'marine'].map((genre, i) => make({ seed: `say${i}`, genre, morphology })));
const plain = ipa => ipa.replaceAll('r.', 'ɽ').replace(/[ˈˌ. ]/g, '').replaceAll('ɡ', 'g');
const words = tokens => tokens.flatMap(t => t.kind === 'alts' ? words(t.options[0]) : [t.form]);

test('speech: every sound of the program has a phoneme, and every word and name of a language can be said', () => {
    const known = new Set(Object.keys(PHONEMES).join(''));
    for (const [letter, ipa] of Object.entries(LETTER_IPA)) assert.equal(soundsOf(ipa).join(''), ipa, letter);
    for (const L of LANGUAGES) {
        for (const e of L.lexicon) { const ipa = ipaWord(e.form, stressOf(L)); assert.ok([...ipa.replace(/[ˈˌ. ]/g, '')].every(c => known.has(c)), `${e.form} ${ipa}`); }
        for (const kind of ['person', 'place']) for (const n of generateNames(L, { kind, count: 10, salt: 0, scheme: 'genre' })) assert.ok(soundsOf(ipaWord(n.name.toLowerCase(), stressOf(L))).length, n.name);
    }
    assert.equal(toEspeak('ˈta.ta'), "[[t|'a|t|a]]"); assert.equal(toEspeak('- ˈta'), "[[t|'a]]");
});

test('speech: the pauses fall between clauses and never change the words', () => {
    let two = 0;
    for (const L of LANGUAGES) {
        const all = [...L.samples, ...L.texts.flatMap(t => t.lines.map(l => ({ english: l.en, tokens: l.tokens })))];
        for (const s of all) assert.deepEqual(spokenParts(s.tokens, s.english).clauses.flat(), words(s.tokens), s.english);
        const parts = re => { const s = all.find(x => re.test(x.english)); return s && spokenParts(s.tokens, s.english); };
        for (const re of [/^If you come, I help you/, /^I am small, but you are large/]) { const p = parts(re); if (p) { assert.equal(p.clauses.length, 2, `${L.spec.seed} ${re}`); two++; } }
        const p = parts(/^Who are you\?/); if (p) assert.equal(p.clauses.length, 1);
        assert.ok(!JSON.stringify(L.samples).includes('pause'), 'the marks are not in the data');
    }
    assert.ok(two > 15);
});

test('speech: the voice rises only in yes/no questions that nothing else marks', () => {
    const systems = new Set();
    for (const L of LANGUAGES) for (const s of L.samples) {
        const { tone } = spokenParts(s.tokens, s.english);
        if (/^(Do you understand|Can you help me)\?/.test(s.english)) { systems.add(L.syntax.questions.system); assert.equal(tone, L.syntax.questions.system === 'intonation' ? '?' : '.', `${L.spec.seed} ${s.english}`); }
        if (/^(Who|What) /.test(s.english)) assert.equal(tone, '.');
        if (s.english === 'Help me!') assert.equal(tone, '!');
    }
    assert.ok(systems.has('intonation') && systems.size > 1, [...systems].join());
});

test('speech: the variations are drawn from the text, and keep long and short vowels apart', () => {
    const set = { pitch: 45, speed: 128 };
    assert.deepEqual(varyWords(['a', 'b'], set), varyWords(['a', 'b'], set)); assert.notDeepEqual(varyWords(['a', 'b'], set), varyWords(['a', 'c'], set).with(1, 'b'));
    assert.deepEqual(varyWords(['a'], set), ['a']);
    const x = Float32Array.from({ length: 22050 }, (_, i) => Math.sin(i / 20) / 2), marks = sound => [0, 1].map(i => ({ at: i * 11025, sound }));
    assert.deepEqual(varySounds(x, 22050, marks('a'), 'tata'), varySounds(x, 22050, marks('a'), 'tata'));
    for (const text of ['taːta', 'miːne', 'soːlu', 'keːra']) { assert.ok(varySounds(x, 22050, marks('aː'), text).length > 21000, text); assert.ok(varySounds(x, 22050, marks('a'), text).length < 25000, text); }
});

test('speech: eSpeak NG says the sounds asked for, in every voice', async () => {
    const L = LANGUAGES.find(x => x.syntax.questions.system === 'intonation'), list = L.samples.filter(s => /^(If you come|Do you understand|I am small)/.test(s.english));
    assert.ok(list.length > 1);
    for (const voice of Object.keys(VOICES)) {
        for (const s of list) {
            const { clauses, tone } = spokenParts(s.tokens, s.english), ipa = clauses.map(c => c.map(w => ipaWord(w, stressOf(L))).join(' '));
            const { samples, rate, heard } = await speak(ipa, { voice, tone });
            assert.equal(plain(heard), plain(ipa.join(''))); assert.ok(samples.length > rate / 2);
            assert.ok(samples.every(v => Math.abs(v) < 1) && samples.some(v => Math.abs(v) > .05), voice);
        }
    }
    for (const sound of Object.keys(PHONEMES)) { const ipa = /^[aeiouɛɪɔʊæøyœɨɯ]/.test(sound) ? `ˈta.t${sound}` : `ˈa.${sound}a`; assert.equal(plain((await speak([ipa])).heard), plain(ipa), sound); }
});

test('speech: buttons on the page, none in the exported files', () => {
    const L = LANGUAGES[4], count = html => (html.match(/data-say="/g) ?? []).length;
    assert.equal(count(samplesHtml(L)) >= L.samples.length, true);
    assert.equal(count(textsHtml(L)), L.texts.flatMap(t => t.lines).length); assert.equal((textsHtml(L).match(/data-say-all/g) ?? []).length, L.texts.length);
    assert.equal(count(lexiconHtml(L.lexicon)), L.lexicon.length);
    for (const direction of ['conlang-en', 'en-conlang']) assert.equal(count(dictionaryHtml(L.lexicon, direction, '')), L.lexicon.length);
    assert.equal(count(namesHtml(generateNames(L, { kind: 'person', count: 7, salt: 0, scheme: 'genre' }), 'person')), 7);
    assert.ok(!/data-say/.test(toHtml(languageDocument(L, 'x', { writing: 'auto', direction: 'auto', numerals: { system: 'auto', orientation: 'auto' } }))));
});

test('speech: the choice of the voice is read with care, and the licence of the voice is stated', () => {
    const store = text => ({ getItem: () => text }), usual = { voice: DEFAULT_VOICE, speed: SPEED.value, pitch: 45 };
    for (const bad of [null, 'x', '[]', '{"voice":"constructor","speed":"fast","pitch":null}']) assert.deepEqual(readVoice(store(bad)), usual, String(bad));
    assert.deepEqual(readVoice(store('{"voice":"child","speed":999,"pitch":20}')), { voice: 'child', speed: SPEED.max, pitch: 20 });
    assert.ok(voiceSettingsHtml(usual).includes('selected>Woman'));
    const read = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    for (const f of ['README.md', 'src/ui/listen.js', 'src/speech/espeak-tut.js']) assert.ok(/eSpeak NG/.test(read(f)), f);
});
