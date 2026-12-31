import { homonymsOf, mayCoincide, MOST } from '../src/history/homonyms.js';
import { readFileSync } from 'node:fs';
const load = p => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
export const vocabularyFile = load('../data/vocabulary.json');
export const vocabulary = vocabularyFile.vocabulary;
export const templates = load('../data/sentence-templates.json');
export const derivations = load('../data/derivations.json').derivations;
export const universal = templates.universal;
export const everyTemplate = [...templates.universal, ...Object.values(templates.genres).flat()];
export const refsOf = t => {
    const refs = [];
    const walk = (x, key) => {
        if (key === 'head' || key === 'adp' || key === 'poss' || key === 'aux' || key === 'adj') refs.push(...[x].flat());
        else if (x && typeof x === 'object' && !Array.isArray(x)) Object.entries(x).forEach(([k, v]) => walk(v, k));
        else if (Array.isArray(x)) x.forEach(v => walk(v, key));
    };
    for (const k of ['S', 'V', 'O', 'A', 'B', 'initial']) if (t[k]) walk(t[k], k);
    return refs.filter(r => typeof r === 'string');
};

// Words may share a form since 2.10.0, but only where context tells them apart: the pairs that should not be there.
export const badHomonyms = lexicon => homonymsOf(lexicon).flatMap(({ form, words }) => [
    ...(words.length > MOST ? [`${form}: ${words.length} words`] : []),
    ...words.flatMap((a, i) => words.slice(i + 1).filter(b => !mayCoincide(a, b)).map(b => `${form}: ${a.id} and ${b.id}`))
]);
