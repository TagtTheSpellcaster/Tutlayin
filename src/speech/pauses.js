// What the voice needs to know of a sentence besides its words: where a clause ends and whether the voice rises. realize() marks it where it joins the
// clauses. The marks are symbols, so they are not part of the words, the codes, the fingerprints or the exported files.
const BEFORE = Symbol('pause before'), AFTER = Symbol('pause after'), RISES = Symbol('rises');

export const pauseBefore = tokens => tokens.length ? [{ ...tokens[0], [BEFORE]: true }, ...tokens.slice(1)] : tokens;
export const pauseAfter = tokens => tokens.length ? [...tokens.slice(0, -1), { ...tokens.at(-1), [AFTER]: true }] : tokens;
// the same tokens without a pause at their end: a particle that closes the sentence follows at once
export const noPauseAfter = tokens => tokens.at(-1)?.[AFTER] ? [...tokens.slice(0, -1), { ...tokens.at(-1), [AFTER]: false }] : tokens;
export const apart = tokens => pauseAfter(pauseBefore(tokens));
// a question that only the voice tells from a statement
export function rising(tokens) { tokens[RISES] = true; return tokens; }

// -> { clauses: [[word forms]], tone }: the first of the alternatives; tone: "?" the voice rises, "!" command or exclamation, "." it falls
export function spokenParts(tokens, english = '') {
    const clauses = [[]], cut = () => { if (clauses.at(-1).length) clauses.push([]); };
    const walk = list => list.forEach(t => {
        if (t[BEFORE]) cut();
        if (t.kind === 'alts') walk(t.options[0]); else if (t.kind === 'word') clauses.at(-1).push(t.form);
        if (t[AFTER]) cut();
    });
    walk(tokens);
    return { clauses: clauses.filter(c => c.length), tone: tokens[RISES] ? '?' : /!["”]?$/.test(String(english).trim()) ? '!' : '.' };
}
