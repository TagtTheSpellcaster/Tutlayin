import { inflect } from './inflect.js';
import { numeralAsEntry } from '../numerals/system.js';
import { agreementOf } from './determiners.js';
import { extraTerms } from './demonstratives.js';

// Example words used to illustrate paradigms (on screen and in exports).
export function exampleNoun(lexicon) {
    const nouns = lexicon.filter(e => e.pos === 'noun');
    for (const lemma of ['forest', 'house', 'tree', 'village', 'stone', 'water']) {
        const hit = nouns.find(e => e.lemma === lemma && !e.gloss);
        if (hit) return hit;
    }
    return nouns[0] ?? null;
}

export function exampleVerb(lexicon) {
    const verbs = lexicon.filter(e => e.pos === 'verb');
    for (const lemma of ['see', 'eat', 'go']) { const hit = verbs.find(e => e.lemma === lemma && !e.gloss); if (hit) return hit; }
    return verbs[0] ?? null;
}

export function exampleAdjective(lexicon) {
    return lexicon.find(e => e.pos === 'adjective' && e.lemma === 'good') || lexicon.find(e => e.pos === 'adjective') || null;
}

// Forms of the determiners that agree with the noun, and the example noun with an article that is a suffix. Cells are the parts inflect() returns
// (null = the word does not occur there: "one" is singular, "two" dual or plural). Both tables are null when there is nothing to show.
export function determinerTables(lang) {
    const { spec, morphology: { model, affixes } } = lang, D = affixes.determiners, morph = { spec, model, affixes };
    if (!D || spec.morphology === 'isolating') return { agreement: null, suffixed: null };
    const at = id => lang.lexicon.find(e => e.id === id), cases = model.cases.length ? model.cases : [null];
    const two = spec.numbers.includes('dual') ? 'dual' : 'plural';
    const columns = [
        ['the', 'definite', D.agree.definite && at('function.the')], ['a', 'indefinite', D.agree.indefinite && at('function.a')],
        ['this', 'demonstrative', D.agree.demonstrative && at('demonstrative.this')], ['that', 'demonstrative', D.agree.demonstrative && at('demonstrative.that')],
        ...extraTerms(lang.syntax.information.demonstrative).map(t => [`that (${t.gloss})`, 'demonstrative', D.agree.demonstrative && at(t.id)]),
        ['one', 1, D.agree.numerals >= 1 && numeralAsEntry(lang.numerals, 1, spec, at)], ['two', 2, D.agree.numerals >= 2 && numeralAsEntry(lang.numerals, 2, spec, at)]
    ].filter(x => x[2]);
    const fits = (kind, number) => kind === 1 || kind === 'indefinite' ? number === 'singular' : kind === 2 ? number === two : true;
    const rows = !columns.length ? [] : (spec.genders.length ? spec.genders : [null]).flatMap(gender => spec.numbers.flatMap(number => cases.map(c => ({
        gender, number, case: c, cells: columns.map(([, kind, e]) => fits(kind, number) ? inflect(e, agreementOf(kind, D, { gender, number, case: c }), morph).parts : null)
    }))));
    const noun = exampleNoun(lang.lexicon);
    return {
        agreement: columns.length ? { head: columns.map(x => x[0]), rows } : null,
        suffixed: D.article === 'suffix' && noun ? { noun, rows: spec.numbers.flatMap(number => cases.map(c => ({ number, case: c, plain: inflect(noun, { number, case: c }, morph).parts, definite: inflect(noun, { number, case: c, definite: true }, morph).parts }))) } : null
    };
}
