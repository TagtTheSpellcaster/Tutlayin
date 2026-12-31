// Makes thousands of languages and compares how often each trait occurs, alone and with others, with WALS and Grambank. Usage:
//   node tools/audit.mjs [languages] [--workers=n] [--seed=text] [--out=file.md] [--json=file.json]
// 720 languages by default, about a minute with 6 workers: shares within some 4 points for the genres, 7 for the languages without one.
// The report in docs/audit.md is made of 2400 (three or four minutes). The same number, seed and version give the same report, whatever the workers.
// Three languages in four are of the genres, in equal parts; the others have no genre and settings drawn as "Instant generate" does (src/ui/main.js).
import fs from 'node:fs';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { generateLanguage } from '../src/engine.js';
import { GENRE_IDS } from '../src/genres.js';
import { OPTIONS, orderFrom } from '../src/spec.js';
import { VERSION } from '../src/version.js';
import { rng, pick } from '../src/core/rng.js';
import { readLanguage } from './audit/traits.mjs';
import { summarise, report } from './audit/count.mjs';

const ALIKE = ['vowels', 'consonants', 'morphology', 'adjPosition', 'articles', 'plural', 'number', 'gender', 'relations'];

// The settings of language number i. Every one has a stream of its own, so that they do not depend on how the work is shared out.
export function settings(i, base) {
    const seed = `${base}-${i}`;
    if (i % 4 !== 3) return { genre: GENRE_IDS[(i - Math.floor(i / 4)) % GENRE_IDS.length], seed };
    const r = rng(`${seed}|settings`), input = { genre: 'none', seed, order: orderFrom(r()), mean: Number((1 + r() * 2.5).toFixed(1)) };
    for (const key of ALIKE) input[key] = pick(OPTIONS[key], r);
    return input;
}

export function loadData() {
    const load = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
    return { vocabulary: load('vocabulary.json').vocabulary, templates: load('sentence-templates.json'), derivations: load('derivations.json').derivations };
}

export function auditOne(i, base, { vocabulary, templates, derivations }) {
    const input = settings(i, base);
    try { return { i, genre: input.genre, ...readLanguage(generateLanguage(input, vocabulary, templates, derivations)) }; }
    catch (e) { return { i, genre: input.genre, seed: input.seed, error: String(e?.message ?? e) }; }
}

async function main() {
    const args = process.argv.slice(2), option = name => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
    const total = Number(args.find(a => /^\d+$/.test(a)) ?? 720), base = option('seed') ?? 'audit';
    // two processors are left to the rest of the computer; each worker takes about 300 MB
    const workers = Math.max(1, Math.min(total, Number(option('workers')) || Math.min(6, os.availableParallelism() - 2)));
    const start = Date.now(), records = [];
    let next = 0;
    await Promise.all(Array.from({ length: workers }, () => new Promise((resolve, reject) => {
        const worker = new Worker(fileURLToPath(import.meta.url), { workerData: { base } });
        const give = () => next < total ? worker.postMessage(next++) : worker.postMessage(null);
        worker.on('message', record => { if (record) records.push(record); give(); });
        worker.on('error', reject);
        worker.on('exit', code => code ? reject(new Error(`worker stopped with code ${code}`)) : resolve());
    })));
    records.sort((a, b) => a.i - b.i);
    const good = records.filter(r => !r.error), failures = records.filter(r => r.error), free = good.filter(r => r.genre === 'none'), genres = good.filter(r => r.genre !== 'none');
    const summary = { genres: summarise(genres), free: summarise(free) };
    const text = report(summary, { version: VERSION, failures, sameNames: good.length - new Set(good.map(r => r.name)).size });
    if (option('out')) fs.writeFileSync(option('out'), text); else console.log(text);
    if (option('json')) fs.writeFileSync(option('json'), JSON.stringify({ version: VERSION, total, base, ...summary, failures, records }));
    console.error(`${records.length} languages in ${((Date.now() - start) / 1000).toFixed(0)} s, ${workers} workers`);
}

if (!isMainThread && workerData?.base !== undefined) {
    const data = loadData();
    parentPort.on('message', i => { if (i === null) parentPort.close(); else parentPort.postMessage(auditOne(i, workerData.base, data)); });
    parentPort.postMessage(null);
} else if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) await main();
