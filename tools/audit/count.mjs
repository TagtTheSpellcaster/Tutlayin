// From the records of many languages (traits.mjs) to counts, comparisons and the report. Pure.
import { TRAITS, PAIRS, IMPLICATIONS, MEASURES } from './traits.mjs';

const sum = list => list.reduce((a, b) => a + b, 0);
const shares = counts => { const total = sum(Object.values(counts)); return Object.fromEntries(Object.entries(counts).map(([k, n]) => [k, total ? 100 * n / total : 0])); };

export function tally(values) {
    const counts = {};
    for (const v of values) if (v !== null && v !== undefined) counts[v] = (counts[v] ?? 0) + 1;
    return counts;
}

// Shares side by side, and how far they are from each other: half the sum of the differences (0 = the same, 100 = nothing in common).
export function compare(counts, ref) {
    const ours = shares(counts), theirs = ref ? shares(ref) : null, keys = [...new Set([...Object.keys(ref ?? {}), ...Object.keys(counts).sort()])];
    return {
        n: sum(Object.values(counts)), rows: keys.map(k => ({ value: k, ours: ours[k] ?? 0, theirs: theirs ? theirs[k] ?? 0 : null })),
        distance: theirs ? sum(keys.map(k => Math.abs((ours[k] ?? 0) - (theirs[k] ?? 0)))) / 2 : null
    };
}

export function quantiles(values) {
    const v = values.filter(x => x !== null && x !== undefined).sort((a, b) => a - b), at = q => v[Math.min(v.length - 1, Math.floor(q * v.length))];
    return v.length ? { n: v.length, min: v[0], low: at(0.05), median: at(0.5), high: at(0.95), max: v.at(-1) } : null;
}

// Cramér's V: 0 = two traits have nothing to do with each other, 1 = one follows from the other.
export function association(records, a, b) {
    const seen = records.filter(r => r.traits[a] !== null && r.traits[b] !== null), n = seen.length;
    const A = tally(seen.map(r => r.traits[a])), B = tally(seen.map(r => r.traits[b])), both = tally(seen.map(r => `${r.traits[a]}\u0000${r.traits[b]}`));
    const smaller = Math.min(Object.keys(A).length, Object.keys(B).length) - 1;
    if (smaller < 1) return null;
    let chi = 0;
    for (const x of Object.keys(A)) for (const y of Object.keys(B)) { const expected = A[x] * B[y] / n; chi += ((both[`${x}\u0000${y}`] ?? 0) - expected) ** 2 / expected; }
    return Math.sqrt(chi / n / smaller);
}

export function summarise(records) {
    const pairs = [];
    TRAITS.forEach((a, i) => TRAITS.slice(i + 1).forEach(b => { const v = association(records, a.id, b.id); if (v !== null) pairs.push({ a: a.id, b: b.id, v }); }));
    return {
        n: records.length,
        traits: Object.fromEntries(TRAITS.map(t => [t.id, compare(tally(records.map(r => r.traits[t.id])), t.ref)])),
        pairs: Object.fromEntries(PAIRS.map(p => [p.id, Object.fromEntries(Object.keys(p.ref).map(row => [row, compare(tally(records.filter(r => r.rows[p.id] === row).map(r => r.traits[p.col])), p.ref[row])]))])),
        implications: Object.fromEntries(IMPLICATIONS.map(i => { const on = records.map(r => r.implications[i.id]).filter(x => x !== null); return [i.id, { applies: on.length, fails: on.filter(x => !x).length }]; })),
        measures: Object.fromEntries(MEASURES.map(m => [m.id, quantiles(records.map(r => r.measures[m.id]))])),
        links: pairs.sort((x, y) => y.v - x.v)
    };
}

const pct = x => x === null ? '–' : x > 0 && x < 0.95 ? x.toFixed(1) : String(Math.round(x));
const num = x => Number.isInteger(x) ? String(x) : x.toFixed(1);
const labels = Object.fromEntries(TRAITS.map(t => [t.id, t.label]));
export const FAR = 25;          // from this distance a trait is listed among those to look at

// groups: { genres: summary, free: summary }
export function report({ genres, free }, { version, failures = [], sameNames = 0 }) {
    const out = [`# Audit of ${genres.n + free.n} languages (${version})`, '',
        `*Genres*: ${genres.n} languages, the same number for each genre. *Free*: ${free.n} without a genre, with the settings drawn as Instant generate does.`,
        'Shares in per cent. *Distance*: half the sum of the differences from the source; 0 is the same distribution, 100 is nothing in common. A genre is not a sample of the languages of the world: a distance is something to look at, not an error.', ''];
    const cell = rows => rows.map(r => `${r.value} ${pct(r.ours)}`).join(', ');
    const line = (label, source, g, f, note) => `| ${label} | ${cell(g.rows)} | ${cell(f.rows)} | ${g.distance === null ? '–' : g.rows.map(r => `${r.value} ${pct(r.theirs)}`).join(', ')} | ${source ?? '–'} | ${g.distance === null ? '–' : `${pct(g.distance)} / ${pct(f.distance)}`} |${note ? ` ${note} |` : ' |'}`;
    out.push(`## Farthest from the source (distance from ${FAR})`, '');
    const far = (name, s) => TRAITS.filter(t => s.traits[t.id].distance >= FAR).sort((a, b) => s.traits[b.id].distance - s.traits[a.id].distance).map(t => `${t.label} ${pct(s.traits[t.id].distance)}`).join('; ') || 'none';
    out.push(`- Genres: ${far('genres', genres)}.`, `- Free: ${far('free', free)}.`, '');
    out.push('## Traits', '', '| Trait | Genres | Free | Source | Chapter | Distance (genres / free) | Note |', '|---|---|---|---|---|---|---|');
    for (const t of TRAITS) out.push(line(t.label, t.source, genres.traits[t.id], free.traits[t.id], t.note));
    out.push('', '## Combinations', '', '| Combination | Genres | Free | Source | Chapter | Distance (genres / free) | Note |', '|---|---|---|---|---|---|---|');
    for (const p of PAIRS) for (const row of Object.keys(p.ref)) out.push(line(`${p.label}: ${row}`, p.source, genres.pairs[p.id][row], free.pairs[p.id][row], p.note));
    out.push('', '## Implications', '', '| Implication | Genres: against / languages | Free: against / languages |', '|---|---|---|');
    for (const i of IMPLICATIONS) out.push(`| ${i.label} | ${genres.implications[i.id].fails} / ${genres.implications[i.id].applies} | ${free.implications[i.id].fails} / ${free.implications[i.id].applies} |`);
    out.push('', '## Traits that go together', '', "Cramér's V among the free languages: 1 = one follows from the other, 0 = nothing to do with each other. From 0.4.", '');
    for (const { a, b, v } of free.links.filter(x => x.v >= 0.4)) out.push(`- ${labels[a]} × ${labels[b]}: ${v.toFixed(2)}`);
    out.push('', '## Inside each language', '', '| Measure | | Least | 5% | Median | 95% | Most |', '|---|---|---|---|---|---|---|');
    for (const m of MEASURES) for (const [name, s] of [['genres', genres], ['free', free]]) { const q = s.measures[m.id]; if (q) out.push(`| ${m.label} | ${name} | ${[q.min, q.low, q.median, q.high, q.max].map(num).join(' | ')} |`); }
    out.push('', '## Faults', '', `- Languages that could not be made: ${failures.length}${failures.length ? ` (${failures.slice(0, 10).map(f => `${f.genre} ${f.seed}: ${f.error}`).join('; ')})` : ''}.`, `- Languages with the name of another one: ${sameNames}.`, '');
    return out.join('\n');
}
