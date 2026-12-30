// Personal pronouns: the distinctions a language makes beyond the ones every language has (three persons, singular and plural).
//   clusivity  two words for "we": the hearer included or left out. Verb endings and possessors make the same distinction.
//   dual       "we two", "you two", "they two": in every language with a dual number, and in some isolating ones with the numeral two
//   gender2    a feminine "you", only in languages with genders
//   third      three words for he, she, it; or two (he = she, it); or one. Languages with genders always have three
// The new words and endings are made after everything else, with random streams of their own, so no other form depends on them.
// Pure and deterministic, no DOM.
import { rng } from '../core/rng.js';
import { createWordFactory, createAffixFactory } from '../phonology/words.js';
import { isDefined, numeralForm } from '../numerals/system.js';
import { attach } from './inflect.js';

export const CLUSIVITY = 0.3, COMPOUND_INCLUSIVE = 0.5, ISOLATING_DUAL = 0.2, GENDER2 = 0.1;
export const THIRD = Object.freeze([['one', 0.5], ['two', 0.25], ['three', 0.25]]);       // languages without genders

export function choosePronouns(spec) {
    const r = rng(`${spec.seed}|pronouns`);
    const clusive = r(), compound = r(), dual = r(), gender2 = r(), third = r();          // always the same draws, whatever they are used for
    const isolating = spec.morphology === 'isolating';
    let sum = 0;
    return Object.freeze({
        clusivity: clusive >= CLUSIVITY ? null : isolating && compound < COMPOUND_INCLUSIVE ? 'compound' : 'root',
        dual: isolating ? (dual < ISOLATING_DUAL ? 'numeral' : null) : !spec.numbers.includes('dual') ? null : spec.morphology === 'fusional' ? 'root' : 'marker',
        gender2: spec.genders.includes('feminine') && gender2 < GENDER2,
        third: spec.genders.length ? 'three' : THIRD.find(([, w]) => third < (sum += w))?.[0] ?? 'three'
    });
}

const P = 'pronoun.', I = `${P}first_person_singular`, WE = `${P}first_person_plural`, YOU = `${P}second_person_singular`, YOU_O = `${YOU}_object`;
const HE = `${P}third_person_singular_male`, SHE = `${P}third_person_singular_female`, IT = `${P}third_person_singular_neutral`;
export const PRONOUN_IDS = Object.freeze({ inclusive: `${P}first_person_inclusive`, dual: `${P}first_person_dual`, 'inclusive-dual': `${P}first_person_inclusive_dual`, ourInclusive: 'function.our_inclusive' });
const ANIMATE = [[SHE, HE], ['function.her', 'function.his'], ['function.herself', 'function.himself']], THING = [[IT, HE], ['function.its', 'function.his'], ['function.itself', 'function.himself']];

// Adds the pronouns of the language to its finished lexicon.
// ctx: { choice, spec (mother), motherForms, numerals (mother), taken (every form in use today), convert, endings: { dual, prefix, feminine } (mother) }
// Returns { lexicon, choice (what could be done with this dictionary), roots (new words that are not made with an ending) }.
export function addPronouns(lexicon, ctx) {
    const { choice, spec, numerals, convert, endings } = ctx;
    const byId = new Map(lexicon.map(e => [e.id, e]));
    const make = createWordFactory({ ...spec, seed: `${spec.seed}|pronouns` });
    const mother = new Set(ctx.motherForms), taken = new Set(ctx.taken);
    const root = () => { let form = make({ short: true }); for (let i = 0; mother.has(form) && i < 50; i++) form = make({ short: true }); mother.add(form); return form; };
    const joined = (...parts) => parts.reduce((built, x) => built + attach(built, x, spec));
    // the form of today; where it would coincide with another word the older shape stays, or a syllable is added
    const today = proto => { let form = convert(proto); if (taken.has(form)) form = proto; for (let i = 0; taken.has(form) && i < 20; i++) form = joined(form, make({ short: true })); taken.add(form); return form; };
    const changed = new Map(), added = new Map(), roots = [];
    const add = (base, id, protoForm, fields, composed = null, withEnding = false) => {
        const { colex, colexHeads, loan, root: _r, pattern: _p, plural: _q, derivation, ...plain } = byId.get(base);
        const e = { ...plain, id, protoForm, form: today(protoForm), ...fields, ...(composed ? { composed } : {}) };
        (added.get(base) ?? added.set(base, []).get(base)).push(e);
        if (!withEnding) roots.push(e);
        return e;
    };
    const proto = id => byId.get(id).protoForm;
    const has = (...ids) => ids.every(id => byId.has(id));

    const clusive = !!choice.clusivity && has(WE, I, YOU);
    let inclusive = null;
    if (clusive) {
        const compound = choice.clusivity === 'compound';
        inclusive = add(WE, PRONOUN_IDS.inclusive, compound ? joined(proto(YOU), proto(I)) : root(), { gloss: 'inclusive', features: { person: 1, number: 'inclusive', role: 'subject' }, tags: ['first_person', 'plural', 'inclusive'] }, compound ? 'you + I' : null);
        changed.set(WE, { gloss: 'exclusive', features: { ...byId.get(WE).features, number: 'exclusive' } });
        if (has('function.our')) {
            add('function.our', PRONOUN_IDS.ourInclusive, root(), { gloss: 'inclusive', features: { person: 1, number: 'inclusive' }, tags: ['first_person', 'plural', 'inclusive', 'possessive'] });
            changed.set('function.our', { gloss: 'exclusive', features: { ...byId.get('function.our').features, number: 'exclusive' } });
        }
    }
    const YOU_ALL = `${P}second_person_plural`, THEY = `${P}third_person_plural`;
    const dual = choice.dual === 'numeral' && !isDefined(numerals, 2) || choice.dual === 'marker' && !endings.dual ? null : choice.dual;
    if (dual) {
        const two = dual === 'numeral' ? numeralForm(numerals, 2, spec).form : null;
        const pair = (id, plural, person, lemma, gloss, number = 'dual') => {
            if (!byId.has(plural)) return;
            const base = number === 'inclusive-dual' ? inclusive.protoForm : proto(plural);
            const form = dual === 'root' ? root() : dual === 'numeral' ? joined(base, two) : endings.prefix ? joined(endings.dual, base) : joined(base, endings.dual);
            const word = `${byId.get(plural).lemma}${number === 'inclusive-dual' ? ' (inclusive)' : ''}`;
            add(plural, id, form, { lemma, gloss, features: { person, number, role: 'subject' }, tags: [`${['first', 'second', 'third'][person - 1]}_person`, 'dual'] }, dual === 'root' ? null : dual === 'numeral' ? `${word} + two` : `${word} + dual`, dual === 'marker');
        };
        pair(PRONOUN_IDS.dual, WE, 1, 'we two', clusive ? 'exclusive' : undefined, clusive ? 'exclusive-dual' : 'dual');
        if (clusive) pair(PRONOUN_IDS['inclusive-dual'], WE, 1, 'we two', 'inclusive', 'inclusive-dual');
        pair(`${P}second_person_dual`, YOU_ALL, 2, 'you two');
        pair(`${P}third_person_dual`, THEY, 3, 'they two');
    }
    const gender2 = choice.gender2 && !!endings.feminine && has(YOU);
    if (gender2) for (const [id, gloss] of [[YOU, 'feminine'], [YOU_O, 'feminine object']]) if (has(id)) {
        const e = byId.get(id);
        add(id, `${id}_female`, joined(proto(id), endings.feminine), { gloss, tags: [...e.tags, 'female'] }, 'you + feminine', true);
    }

    // one word for he and she, or for he, she and it: the others take the form of "he" (and so the possessives and the reflexives)
    const shared = new Map((choice.third === 'one' ? [...ANIMATE, ...THING] : choice.third === 'two' ? ANIMATE : []).filter(pair => has(...pair)));
    const heads = new Map();
    for (const [id, head] of shared) (heads.get(head) ?? heads.set(head, []).get(head)).push(byId.get(id).lemma);
    const out = lexicon.flatMap(e => {
        let own = e;
        if (shared.has(e.id)) {
            const A = byId.get(shared.get(e.id)), { loan, ...rest } = e;
            own = { ...rest, form: A.form, protoForm: A.protoForm, ...(A.loan ? { loan: A.loan } : {}), colex: { with: A.id, lemma: A.lemma, kind: 'generalisation', note: 'one word for the third person', group: 'pronoun' } };
        } else if (heads.has(e.id)) own = { ...e, colexLemmas: heads.get(e.id) };
        if (changed.has(e.id)) own = { ...own, ...changed.get(e.id) };
        return [own, ...(added.get(e.id) ?? [])];
    });
    return { lexicon: out, roots, shared, choice: Object.freeze({ ...choice, clusivity: clusive ? choice.clusivity : null, dual, gender2 }) };
}

// ---- endings of the verb and of possessed nouns ----
const newCells = (clusivity, spec) => clusivity ? ['1.inclusive', ...(spec.numbers.includes('dual') ? ['1.inclusive-dual'] : [])] : [];

// The endings of the inclusive in the mother language, null where nothing distinguishes it (no endings, or one word for "we").
export function clusiveEndings(spec, choice, affixes, reserved) {
    const cells = newCells(choice.clusivity, spec);
    if (!cells.length || !affixes.verb) return null;
    const make = createAffixFactory({ ...spec, seed: `${spec.seed}|pronouns` }, reserved);
    const row = () => Object.fromEntries(cells.map(c => [c, make()]));
    return { ...(affixes.possessive ? { possessive: row() } : {}), ...(affixes.verb.mode === 'fusional' ? { fused: Object.fromEntries(Object.keys(affixes.verb.fused).map(t => [t, row()])) } : { agreement: row() }) };
}
export function feminineEnding(spec, reserved) { return createAffixFactory({ ...spec, seed: `${spec.seed}|pronouns|feminine` }, reserved)(); }

// An affix table with the endings of the inclusive; those of "we" become exclusive ("1.plural" -> "1.exclusive"), in the classes too.
export function withClusivity(affixes, extra) {
    if (!extra) return affixes;
    const NAMES = { '1.plural': '1.exclusive', '1.dual': '1.exclusive-dual' }, NEXT = { '1.plural': '1.inclusive', '1.dual': '1.inclusive-dual' };
    const cells = (table, more = {}) => table && Object.fromEntries(Object.entries(table).flatMap(([k, v]) => [[NAMES[k] ?? k, v], ...(NEXT[k] && NEXT[k] in more ? [[NEXT[k], more[NEXT[k]]]] : [])]));
    const verb = (v, more) => v && { ...v, ...(v.agreement ? { agreement: cells(v.agreement, more?.agreement) } : {}), ...(v.fused ? { fused: Object.fromEntries(Object.entries(v.fused).map(([t, row]) => [t, cells(row, more?.fused?.[t])])) } : {}) };
    const overlay = o => ({ ...o, ...(o.agreement ? { agreement: cells(o.agreement) } : {}), ...(o.fused ? { fused: Object.fromEntries(Object.entries(o.fused).map(([t, row]) => [t, cells(row)])) } : {}) });
    const ov = affixes.classOverlays;
    return { ...affixes, ...(affixes.possessive ? { possessive: cells(affixes.possessive, extra.possessive) } : {}), verb: verb(affixes.verb, extra), ...(ov?.verb ? { classOverlays: { ...ov, verb: ov.verb.map(o => o && overlay(o)) } } : {}) };
}

// ---- what the pages and the exports say ----
export function describePronouns(p, spec) {
    if (!p) return [];
    const out = [];
    if (p.clusivity) out.push(`There are two words for “we”: the inclusive counts the hearer in, the exclusive leaves the hearer out.${p.clusivity === 'compound' ? ' The inclusive is made of “you” and “I”.' : ''}${spec.morphology === 'agglutinative' ? ' Verb endings and possessor suffixes make the same distinction.' : spec.morphology === 'fusional' ? ' Verb endings and the possessive “our” make the same distinction.' : ' The possessive “our” makes the same distinction.'}`);
    else out.push('One word for “we”, whether the hearer is included or not.');
    if (p.dual) out.push(`Pronouns have a dual for two persons, ${{ marker: 'the plural pronoun with the dual marker', root: 'with words of its own', numeral: 'the plural pronoun joined with the numeral two' }[p.dual]}.`);
    if (p.gender2) out.push('“You” has a feminine form, used to address one woman.');
    out.push({ one: 'One word stands for he, she and it.', two: 'One word stands for he and she, another for it.', three: 'He, she and it are three different words.' }[p.third]);
    return out;
}

// Rows of the paradigm: { label, cells: [singular, dual, plural] }, a cell is a list of entries ([] = none). The dual column is there if the language has it.
export function pronounTable(lang) {
    const p = lang.syntax.pronouns, at = id => lang.lexicon.find(e => e.id === id), list = (...ids) => ids.map(at).filter(Boolean);
    const dual = !!p.dual, row = (label, one, two, many) => ({ label, cells: [one, ...(dual ? [two] : []), many] });
    const third = p.third === 'one' ? [['he, she, it', [HE]]] : p.third === 'two' ? [['he, she', [HE]], ['it', [IT]]] : [['he', [HE]], ['she', [SHE]], ['it', [IT]]];
    const me = `${I}_object`;
    const rows = [
        row(p.clusivity ? '1st (“we” exclusive)' : '1st', list(I, me), list(PRONOUN_IDS.dual), list(WE)),
        ...(p.clusivity ? [row('1st (“we” inclusive)', [], list(PRONOUN_IDS['inclusive-dual']), list(PRONOUN_IDS.inclusive))] : []),
        row(p.gender2 ? '2nd (masculine)' : '2nd', list(YOU, YOU_O), list(`${P}second_person_dual`), list(`${P}second_person_plural`)),
        ...(p.gender2 ? [row('2nd (feminine)', list(`${YOU}_female`, `${YOU_O}_female`), [], [])] : []),
        ...third.map(([label, ids], i) => row(`3rd (${label})`, list(...ids), i ? [] : list(`${P}third_person_dual`), i ? [] : list(`${P}third_person_plural`)))
    ];
    return { head: ['Person', 'Singular', ...(dual ? ['Dual'] : []), 'Plural'], rows };
}
