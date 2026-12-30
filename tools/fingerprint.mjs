// Fingerprints of a set of languages, to see which ones a change alters. Usage:
//   node tools/fingerprint.mjs > before.txt      (before the change)
//   node tools/fingerprint.mjs > after.txt       (after it)      then compare the two files
// One line per language: branch, genre, seed, hash of the words and hash of everything else.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { generateLanguage } from '../src/engine.js';
import { GENRE_IDS } from '../src/genres.js';

const load = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const { vocabulary } = load('vocabulary.json'), templates = load('sentence-templates.json'), { derivations } = load('derivations.json');
const hash = x => createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 12);
for (const branch of ['daughter', 'sister']) for (const genre of ['none', ...GENRE_IDS]) for (const seed of ['g1', 'g2']) {
    const { version, ...rest } = generateLanguage({ genre, seed }, vocabulary, templates, derivations, { branch });
    console.log(branch, genre, seed, hash(rest.lexicon.map(e => [e.id, e.form])), hash(rest));
}
