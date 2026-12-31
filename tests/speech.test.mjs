import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { generateLanguage } from '../src/engine.js';
import { generateNames } from '../src/names.js';
import { LETTER_IPA, ipaWord, stressOf } from '../src/ipa.js';
import { spokenParts, punctuated, withoutMarks, quoted, apart } from '../src/speech/pauses.js';
import { PHONEMES, soundsOf, toEspeak } from '../src/speech/phonemes.js';
import { varyWords, varySounds } from '../src/speech/humanize.js';
import { tokenText } from '../src/syntax/realize.js';
import { VOICES, DEFAULT_VOICE, MANNERS, DEFAULT_MANNER, SPEED } from '../src/speech/voices.js';
import { speak } from '../src/speech/voice.js';
import { readVoice, voiceSettingsHtml } from '../src/ui/listen.js';
import { samplesHtml, textsHtml, lexiconHtml, dictionaryHtml, namesHtml } from '../src/ui/render.js';
import { toHtml } from '../src/export/render.js';
import { languageDocument } from '../src/export.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const make = input => generateLanguage(input, vocabulary, templates, derivations);
const LANGUAGES = ['isolating', 'agglutinative', 'fusional'].flatMap(morphology => ['none', 'fey', 'dwarven', 'marine'].map((genre, i) => make({ seed: `say${i}`, genre, morphology })));
const plain = ipa => ipa.replace(/[ˈˌ. ]/g, ''), said = heard => plain(heard.replaceAll('r.', 'ɽ').replaceAll('ɡ', 'g'));          // eSpeak NG writes ɽ as "r."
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

test('speech: the voice rises in every question, whatever else marks it', () => {
    const systems = new Set();
    for (const L of LANGUAGES) for (const s of L.samples) {
        const { tone } = spokenParts(s.tokens, s.english);
        if (/^(Do you understand|Can you help me)\?/.test(s.english)) { systems.add(L.syntax.questions.system); assert.equal(tone, '?', `${L.spec.seed} ${s.english}`); }
        if (/^(Who|What) /.test(s.english)) assert.equal(tone, '?');
        if (s.english === 'Help me!') assert.equal(tone, '!');
        if (/^I am (hungry|small)/.test(s.english)) assert.equal(tone, '.');
    }
    assert.ok(systems.has('intonation') && systems.size > 1, [...systems].join());
});

test('punctuation: the final mark is that of the English, commas fall at the pauses, and the words stay as they are', () => {
    let commas = 0;
    for (const L of LANGUAGES) for (const { english, tokens } of [...L.samples, ...L.texts.flatMap(t => t.lines.map(l => ({ english: l.en, tokens: l.tokens })))]) {
        const text = punctuated(tokens, english), end = english.replace(/ \([^()]*\)$/, '').replace(/”|"$/, '').at(-1);
        assert.equal(withoutMarks(text), tokenText(tokens), english);
        assert.equal(text.replace(/”$/, '').at(-1), end, `${english} => ${text}`); assert.doesNotMatch(text, /[,:][,:.?!]|\s[,:.?!]/, text);
        if (tokens.every(t => t.kind === 'word')) { const { clauses } = spokenParts(tokens, english); assert.equal((text.match(/[,:]/g) ?? []).length, clauses.length - 1, `${english} => ${text}`); commas += clauses.length > 1; }
    }
    assert.ok(commas > 30, String(commas));
    const word = (form, more) => ({ kind: 'word', form, parts: [{ text: form, kind: 'stem' }], ...more });
    const say = [word('said')], quote = quoted([word('I'), word('come')]);
    assert.equal(punctuated([...say, ...apart(quote)], 'He said: "I come."'), 'said: “I come.”');
    assert.equal(punctuated([...apart(quote), ...say], 'He said: "I come."'), '“I come”, said.');
    assert.equal(punctuated([word('stone'), word('heart')], 'a heart of stone'), 'stone heart');
    assert.equal(punctuated([{ kind: 'alts', options: [[word('a')], [word('b')]] }, word('c')], '[A|B] c?'), '[a|b] c?');
    assert.equal(punctuated([{ kind: 'alts', options: [[word('a')], [word('b')]] }, word('c')], '[A|B] c?', undefined, true), 'a c?');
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
            assert.equal(said(heard), plain(ipa.join(''))); assert.ok(samples.length > rate / 2);
            assert.ok(samples.every(v => Math.abs(v) < 1) && samples.some(v => Math.abs(v) > .05), voice);
        }
    }
    for (const sound of Object.keys(PHONEMES)) { const ipa = /^[aeiouɛɪɔʊæøyœɨɯ]/.test(sound) ? `ˈta.t${sound}` : `ˈa.${sound}a`; assert.equal(said((await speak([ipa])).heard), plain(ipa), sound); }
});

test('speech: a word of four syllables or more is never hurried', () => {
    const speeds = (words, long) => varyWords(words, { pitch: 45, speed: 128, long }).map(w => Number(w.match(/P\x01(\d+)S/)[1]));
    let faster = 0;
    for (let i = 0; i < 60; i++) { const words = [`a${i}`, `b${i}`, `c${i}`], [, , free] = speeds(words), [first, , long] = speeds(words, [false, false, true]); faster += free > 128; assert.ok(long < 128, String(i)); assert.equal(first, speeds(words)[0], 'the other words keep their speed'); }
    assert.ok(faster > 15);
    const x = Float32Array.from({ length: 22050 }, (_, i) => Math.sin(i / 20) / 2), marks = Array.from({ length: 8 }, (_, i) => ({ at: i * 2756, sound: 'k', word: 0, long: true }));
    for (let i = 0; i < 12; i++) assert.ok(varySounds(x, 22050, marks, `text ${i}`).length > 20800, String(i));
});

test('speech: every manner says the same sounds, in its own way, and a question still rises', async () => {
    const clauses = ['ˌje.aˈzu.fi geˌvu.gurˈna.u', 'be diˈe.mu zuˌu.gurˈna.u'], one = {};
    const rms = x => Math.sqrt(x.reduce((a, b) => a + b * b, 0) / x.length);
    for (const voice of Object.keys(VOICES)) for (const manner of Object.keys(MANNERS)) {
        const { samples, heard } = await speak(clauses, { voice, manner, tone: '.' });
        assert.equal(said(heard), plain(clauses.join('')), `${voice} ${manner}`); assert.ok(samples.every(v => Math.abs(v) < 1) && !samples.some(Number.isNaN), `${voice} ${manner}`);
        if (voice === DEFAULT_VOICE) one[manner] = { length: samples.length, loud: rms(samples) };
    }
    assert.ok(one.angry.length < one.afraid.length && one.afraid.length < one.plain.length && one.plain.length < one.sad.length, JSON.stringify(one));
    assert.ok(one.solemn.length > one.plain.length && one.angry.loud > one.plain.loud && one.plain.loud > one.sad.loud, JSON.stringify(one));
    // the pitch of the last voiced moments (the middle one of five), by autocorrelation
    const lastPitch = (x, rate) => {
        const n = Math.round(rate * .04), found = [];
        for (let from = x.length - Math.round(rate / 90) - n; from > 0 && found.length < 5; from -= Math.round(rate * .01)) {
            let own = 0, best = 0, lag = 0;
            for (let i = 0; i < n; i++) own += x[from + i] ** 2;
            if (own / n < 2e-4) continue;
            for (let l = Math.round(rate / 330); l < rate / 90; l++) { let c = 0, e = 1e-9; for (let i = 0; i < n; i++) { c += x[from + i] * x[from + i + l]; e += x[from + i + l] ** 2; } const like = c / Math.sqrt(e * own); if (like > best + .03) { best = like; lag = l; } }
            if (best > .7) found.push(rate / lag);
        }
        return found.sort((a, b) => a - b)[found.length >> 1];
    };
    for (const manner of Object.keys(MANNERS)) {
        const last = async tone => { const { samples, rate } = await speak(['voˈla loˈra miˌmi.leˈlu'], { manner, tone }); return lastPitch(samples, rate); };
        const up = await last('?'), down = await last('.'); assert.ok(up > down * 1.05, `${manner}: ${up} ${down}`);
    }
    await assert.doesNotReject(speak(['ˈta'], { manner: 'none' }));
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
    const store = text => ({ getItem: () => text }), usual = { voice: DEFAULT_VOICE, manner: DEFAULT_MANNER, speed: SPEED.value, pitch: 45 };
    for (const bad of [null, 'x', '[]', '{"voice":"constructor","manner":"toString","speed":"fast","pitch":null}']) assert.deepEqual(readVoice(store(bad)), usual, String(bad));
    assert.deepEqual(readVoice(store('{"voice":"child","manner":"sad","speed":999,"pitch":20}')), { voice: 'child', manner: 'sad', speed: SPEED.max, pitch: 20 });
    assert.ok(voiceSettingsHtml(usual).includes('selected>Woman')); assert.ok(voiceSettingsHtml({ ...usual, manner: 'angry' }).includes('selected>Angry'));
    const read = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    for (const f of ['README.md', 'src/ui/listen.js', 'src/speech/espeak-tut.js']) assert.ok(/eSpeak NG/.test(read(f)), f);
});
