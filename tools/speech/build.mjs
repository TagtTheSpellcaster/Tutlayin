// Makes src/speech/espeak-tut.js and espeak-tut.data from eSpeak NG compiled for the browser: only the voices of src/speech/voices.js (one table with every sound
// of src/ipa.js) and what they need. Usage: node tools/speech/build.mjs <folder with espeak-ng.js and espeak-ng.data>
// The folder is the package @echogarden/espeak-ng-emscripten 0.3.5 of npm (25 MB, GPL-3.0-or-later), which is not kept here: npm pack, then unpack.
import fs from 'node:fs';
import path from 'node:path';
import { ADDED } from '../../src/speech/phonemes.js';
import { VOICES } from '../../src/speech/voices.js';
const from = process.argv[2];
if (!from) { console.error('Usage: node tools/speech/build.mjs <folder with espeak-ng.js and espeak-ng.data>'); process.exit(1); }
const at = name => new URL(`../../src/speech/${name}`, import.meta.url), ROOT = '/usr/share/espeak-ng-data/';
const js = fs.readFileSync(path.join(from, 'espeak-ng.js'), 'utf8'), data = fs.readFileSync(path.join(from, 'espeak-ng.data'));
const files = new Map([...js.matchAll(/filename:"([^"]*)",start:(\d+),end:(\d+)/g)].map(m => [m[1].slice(ROOT.length), data.subarray(+m[2], +m[3])]));
// phontab: the number of tables; for each the number of phonemes, the table it includes (+1), a name of 32 bytes; then 16 bytes a phoneme (name, …, code at 10)
const old = files.get('phontab'), text = b => b.toString('latin1').replace(/\0.*$/s, ''), tables = [];
for (let p = 4, i = 0; i < old[0]; i++) { const n = old[p], start = p + 36; tables.push({ name: text(old.subarray(p + 4, start)), include: old[p + 1], rows: Array.from({ length: n }, (_, k) => old.subarray(start + 16 * k, start + 16 * k + 16)) }); p = start + 16 * n; }
const base = tables.findIndex(t => t.name === 'base2');
let code = 0;
for (let i = base; ;) { const t = tables[i]; for (const r of t.rows) code = Math.max(code, r[10]); if (t.include - 1 === i || !t.include) break; i = t.include - 1; }
const rows = Object.values(ADDED).map(([table, there, here]) => {
    for (let i = tables.findIndex(t => t.name === table); i >= 0; i = tables[i].include - 1) { const found = tables[i].rows.find(r => text(r.subarray(0, 4)) === there); if (found) { const r = Buffer.from(found); r.fill(0, 0, 4); r.write(here, 0, 'latin1'); r[10] = ++code; return r; } }
    throw new Error(`No ${there} in ${table}.`);
});
if (code > 254) throw new Error('Too many phonemes.');
const head = Buffer.alloc(36); head[0] = rows.length; head[1] = base + 1; head.write('tut', 4);
const phontab = Buffer.concat([old, head, ...rows]); phontab[0]++;
const dictionary = [...files].filter(([n]) => n.endsWith('_dict')).sort((a, b) => a[1].length - b[1].length)[0];
const kept = [['phontab', phontab], ...['phonindex', 'phondata', 'intonations'].map(n => [n, files.get(n)]), ['tut_dict', dictionary[1]], ...Object.values(VOICES).map(v => [`lang/${v.id}`, Buffer.from(`name ${v.id}\nlanguage ${v.id}\nphonemes tut\ndictionary tut\n${v.file}\n`)])];
let end = 0;
const list = kept.map(([n, b]) => `{filename:"${ROOT}${n}",start:${end},end:${end += b.length}}`).join(',');
let out = js.replace(/\{filename:"[^"]*",start:\d+,end:\d+\}(,\{filename:"[^"]*",start:\d+,end:\d+\})*/, list).replace(/remote_package_size:\d+/, `remote_package_size:${end}`).replaceAll('espeak-ng.data', 'espeak-tut.data');
fs.writeFileSync(at('espeak-tut.js'), `// eSpeak NG (GPL-3.0-or-later), from @echogarden/espeak-ng-emscripten 0.3.5; changed for Tutlayin in 2026 by tools/speech/build.mjs: fewer data files, voices added. Licence: see LICENSE.\n${out}`);
fs.writeFileSync(at('espeak-tut.data'), Buffer.concat(kept.map(x => x[1])));
console.log(`${rows.length} sounds added; data ${end} bytes instead of ${data.length}; dictionary of ${dictionary[0]} (${dictionary[1].length})`);
