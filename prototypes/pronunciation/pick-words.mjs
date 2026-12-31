// Writes words.js: real words of generated languages, as few as cover every sound twice where possible.
import fs from 'node:fs';
import { generateLanguage } from '../../src/engine.js';
import { ipaWord, stressOf } from '../../src/ipa.js';
import { label } from '../../src/lexicon/schema.js';
import { EXPANSION_KEYS, MODEL_OPTIONS } from '../../src/phonology/models.js';
import { GENRE_IDS } from '../../src/genres.js';
import { PHONEMES, soundsOf } from './phonemes.js';
const load = f => JSON.parse(fs.readFileSync(new URL('../../data/' + f, import.meta.url)));
const vocabulary = load('vocabulary.json').vocabulary, templates = load('sentence-templates.json'), derivations = load('derivations.json').derivations;
const pool = [];
let n = 0;
for (const genre of ['none', ...GENRE_IDS]) for (const script of [null, ...EXPANSION_KEYS]) {
    if (n++ % 2 && script === null) continue;
    const L = generateLanguage({ seed: `say${n}`, genre, ...(n % 5 === 0 ? { consonants: 'semitic' } : {}), ...(script ? { script: [script, EXPANSION_KEYS[n % EXPANSION_KEYS.length]] } : {}) }, vocabulary, templates, derivations);
    for (const e of L.lexicon) if (e.domain !== 'taboo' && !/[ '-]/.test(e.form)) { const ipa = ipaWord(e.form, stressOf(L)); let s; try { s = soundsOf(ipa); } catch (x) { console.log(x.message); continue; } if (s.length >= 4 && s.length <= 8) pool.push({ word: e.form, ipa, meaning: label(e), sounds: [...new Set(s)] }); }
}
const need = new Map(Object.keys(PHONEMES).map(k => [k, 0])), seen = new Map();
for (const w of pool) for (const s of w.sounds) seen.set(s, (seen.get(s) ?? 0) + 1);
console.log('words', pool.length, 'sounds never met:', [...need.keys()].filter(k => !seen.has(k)).join(' ') || 'none');
const out = [];
while (out.length < 30) {
    // a sound not heard yet counts most, a rare one more than a common one; a second hearing counts a little
    const worth = w => w.sounds.reduce((a, s) => a + (need.get(s) === 0 ? 10 + 1 / seen.get(s) : need.get(s) === 1 ? 1 : 0), 0) / Math.sqrt(w.sounds.length);
    let best = null, top = 0;
    for (const w of pool) if (!out.includes(w)) { const x = worth(w); if (x > top) { top = x; best = w; } }
    if (!best) break;
    out.push(best); for (const s of best.sounds) need.set(s, need.get(s) + 1);
}
console.log(out.length, 'words; not covered:', [...need].filter(x => !x[1] && seen.has(x[0])).map(x => x[0]).join(' ') || 'none', '; heard once:', [...need].filter(x => x[1] === 1).map(x => x[0]).join(' '));
fs.writeFileSync(new URL('words.js', import.meta.url), `// Made by pick-words.mjs\nexport const WORDS = ${JSON.stringify(out.map(({ word, ipa, meaning }) => ({ word, ipa, meaning })), null, 1)};\n`);
console.log(out.map(w => `${w.word} /${w.ipa}/`).join('  '));
