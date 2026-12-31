// Personal endings that are the same for two persons, as in German "wir machen, sie machen". One pattern for each language, drawn from the seed:
//   singular  second = third, in one past or future tense only
//   plural    second = third, or first = third
// In agglutinating languages it holds in every tense, in the plural only; in fusional ones mostly in a single tense (WALS 29, whose general remarks give
// the patterns). The mother has it already. The endings of the third person serve for both. Where the ending does not tell the person the subject
// pronoun is said (ambiguousPerson). Pure, no DOM.
import { rng } from '../core/rng.js';
import { isPast, tenseLabel } from './pasts.js';
import { personCells } from './affixes.js';

// Languages with such endings, in per cent of each morphological type: estimates. The mean over the genres was compared with chapter 29 of WALS (60 of 141).
export const SYNCRETISM_SHARES = Object.freeze({ agglutinative: 30, fusional: 60 });
export const ONE_TENSE = 70;          // fusional: share of those where it is found in one tense only
export const SINGULAR = 60;           // of these: share where it is in the singular
export const SECOND = 60;             // plural: share where it is the second person that is like the third, not the first

// null, or { tense: null (all) | present | past | future, cells: [cell, cell of the third person] }
export function chooseSyncretism(spec) {
    const share = SYNCRETISM_SHARES[spec.morphology];
    if (!share) return null;
    const r = rng(`${spec.seed}|syncretism`), a = r() * 100, one = r() * 100 < ONE_TENSE, singular = r() * 100 < SINGULAR, second = r() * 100 < SECOND, when = r();
    if (a >= share) return null;
    const single = one && spec.morphology === 'fusional', number = single && singular ? 'singular' : 'plural';
    const tenses = number === 'singular' ? ['past', 'future'] : ['present', 'past', 'future'];
    return Object.freeze({ tense: single ? tenses[Math.floor(when * tenses.length)] : null, cells: Object.freeze([`${number === 'singular' || second ? 2 : 1}.${number}`, `3.${number}`]) });
}

const EXCLUSIVE = { '1.plural': '1.exclusive' };
const holds = (choice, tense) => !choice.tense || choice.tense === tense || (choice.tense === 'past' && isPast(tense));
// Rows of endings, { tense: { cell: form } }, with the pattern in them.
export function withSharedCells(rows, choice) {
    if (!choice || !rows) return rows;
    const [own, third] = choice.cells;
    return Object.fromEntries(Object.entries(rows).map(([t, row]) => {
        if (!row || typeof row !== 'object' || !holds(choice, t)) return [t, row];
        const cell = own in row ? own : EXCLUSIVE[own];          // where there are two words for "we" it is the exclusive
        return [t, cell in row && third in row ? { ...row, [cell]: row[third] } : row];
    }));
}
// The table of the mother (affixes.js) with the pattern, in every class of verbs.
export function withSyncretism(affixes, choice) {
    if (!choice || !affixes.verb) return affixes;
    const [cell, third] = choice.cells;
    const agreement = row => { const { [cell]: own, ...rest } = row; return third in row ? { ...rest, [cell]: row[third] } : rest; };
    const change = v => !v ? v : v.fused ? { ...v, fused: withSharedCells(v.fused, choice) } : v.agreement ? { ...v, agreement: agreement(v.agreement) } : v;
    const ov = affixes.classOverlays;
    return Object.freeze({ ...affixes, verb: change(affixes.verb), ...(ov?.verb ? { classOverlays: { ...ov, verb: ov.verb.map(change) } } : {}) });
}
// The endings a sound change may make the same: those of the persons within one tense. [[form]]
export function personRows(affixes) {
    const rows = v => !v ? [] : v.fused ? Object.values(v.fused) : v.agreement ? [v.agreement] : [];
    const base = affixes.verb, whole = o => o?.agreement ? { agreement: { ...base.agreement, ...o.agreement } } : o;
    return [base, ...(affixes.classOverlays?.verb ?? []).map(whole)].flatMap(rows).map(row => Object.values(row).filter(Boolean));
}

// ---- which persons a verb does not tell apart ----
// verb: the table of the class of the verb. The other cells with the same ending; one the language has no ending of its own for does not count.
export function sameEnding(verb, tense, cell) {
    const row = verb?.fused ? verb.fused[tense] : verb?.agreement;
    return row && cell in row ? Object.keys(row).filter(k => k !== cell && row[k] === row[cell]) : [];
}

// ---- what the pages and the exports say ----
const ORDINAL = { 1: 'first', 2: 'second', 3: 'third' };
export const personName = cell => { const [p, n] = cell.split('.'); return `${ORDINAL[p]} person ${n.replace('-', ' ')}`; };
// All the pairs of the language, those of the pattern and those the sound changes made: [{ tense (null = every tense), cells: [cell] }]
export function syncretismOf(affixes, spec) {
    const v = affixes.verb;
    if (!v) return [];
    const found = new Map(), cells = personCells(spec, affixes);
    const look = (table, tense, where) => { for (const c of cells) for (const other of sameEnding(table, tense, c)) if (cells.indexOf(c) < cells.indexOf(other)) { const key = `${c} ${other}`; found.set(key, { cells: [c, other], where: new Set([...(found.get(key)?.where ?? []), where]) }); } };
    const tables = [v, ...(affixes.classOverlays?.verb ?? []).filter(Boolean).map(o => ({ ...v, ...o, agreement: v.agreement && { ...v.agreement, ...o.agreement }, fused: v.fused && { ...v.fused, ...o.fused } }))];
    for (const t of tables) if (t.fused) for (const tense of Object.keys(t.fused)) look(t, tense, tense); else look(t, null, null);
    return [...found.values()].map(({ cells: pair, where }) => ({ cells: pair, tenses: where.has(null) || (v.fused && where.size === Object.keys(v.fused).length) ? null : [...where] }));
}
export function describeSyncretism(affixes, spec) {
    if (!affixes.verb) return null;
    const list = syncretismOf(affixes, spec);
    if (!list.length) return 'Every person has an ending of its own.';
    const text = ({ cells, tenses }) => `the ${personName(cells[0])} and the ${personName(cells[1])}${tenses ? ` (${tenses.map(t => tenseLabel(t, 'remote past' in (affixes.verb.fused ?? {}) ? 'two' : 'one')).join(', ')})` : ''}`;
    return `The verb has the same form for ${list.map(text).join('; for ')}${several(affixes) ? ', in some classes of verbs or in all' : ''}. There the subject pronoun is said, since the verb does not tell who it is.`;
}
const several = affixes => (affixes.classOverlays?.verb?.length ?? 1) > 1;
