// Writes sentences.js: ten sentences of generated languages, with pauses and intonation to judge.
// pause: after how many words a clause ends, given by hand (the program does not mark clauses yet). end: "." falls, "?" rises, "!" is a command.
import fs from 'node:fs';
import { generateLanguage } from '../../src/engine.js';
import { glossSentence } from '../../src/grammar/guide.js';
import { ipaWord, stressOf } from '../../src/ipa.js';
const load = f => JSON.parse(fs.readFileSync(new URL('../../data/' + f, import.meta.url)));
const vocabulary = load('vocabulary.json').vocabulary, templates = load('sentence-templates.json'), derivations = load('derivations.json').derivations;
const PICKS = [
    ['sacred', 'fusional', 2, 'Hello, friend.', '.', 'pause after the greeting', 1],
    ['fey', 'agglutinative', 1, 'Help me!', '!', 'command'],
    ['none', 'fusional', 5, 'Who are you?', '.', 'question with "who": falls'],
    ['marine', 'fusional', 14, 'Can you help me?', '?', 'yes/no question marked by intonation alone: rises'],
    ['sacred', 'agglutinative', 7, 'Can you help me?', '.', 'yes/no question with a particle: falls', null, '?'],
    ['marine', 'agglutinative', 4, 'I am small, but you are large.', '.', 'pause before "but"', 2],
    ['dwarven', 'isolating', 3, 'If you come, I help you.', '.', 'pause after the clause with "if"', 3],
    ['sacred', 'fusional', 2, 'He said: “I come.”', '.', 'pause before the quotation', 1],
    ['marine', 'agglutinative', 4, 'The farmer gave fruit to the eagle, and the eagle went away.', '.', 'long, two clauses', 4],
    ['marine', 'fusional', 14, 'Then the child came to a castle.', '.', 'long, no pause']
];
const languages = new Map(), plain = s => s.replace(/[“”]/g, '"');
const out = PICKS.map(([genre, morphology, n, english, end, note, pause, other]) => {
    if (!languages.has(n)) languages.set(n, generateLanguage({ seed: `talk${n}`, genre, morphology }, vocabulary, templates, derivations));
    const L = languages.get(n), s = [...L.samples, ...L.texts.flatMap(t => t.lines.map(l => ({ english: l.en, tokens: l.tokens })))].find(x => plain(x.english) === plain(english));
    if (!s) throw new Error(`talk${n}: no "${english}"`);
    const words = glossSentence(L, s).words, cut = pause ? [words.slice(0, pause), words.slice(pause)] : [words];
    return { english, language: L.name, note, end, ...(other ? { other } : {}), words: words.map(w => [w.form, w.gloss]), clauses: cut.map(c => c.map(w => ipaWord(w.form, stressOf(L))).join(' ')) };
});
fs.writeFileSync(new URL('sentences.js', import.meta.url), `// Made by pick-sentences.mjs\nexport const SENTENCES = ${JSON.stringify(out, null, 1)};\n`);
for (const s of out) console.log(s.english, '|', s.clauses.join(' , '), s.end);
