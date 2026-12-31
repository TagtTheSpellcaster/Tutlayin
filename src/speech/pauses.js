// What a sentence has besides its words: where a clause ends and what is quoted. realize() marks it where it joins the clauses; the voice makes a pause
// of it (spokenParts) and the page a comma (punctuated). The marks are symbols, so they are not part of the words, the codes or the fingerprints.
const BEFORE = Symbol('pause before'), AFTER = Symbol('pause after'), OPENS = Symbol('quotation opens'), CLOSES = Symbol('quotation closes');

export const pauseBefore = tokens => tokens.length ? [{ ...tokens[0], [BEFORE]: true }, ...tokens.slice(1)] : tokens;
export const pauseAfter = tokens => tokens.length ? [...tokens.slice(0, -1), { ...tokens.at(-1), [AFTER]: true }] : tokens;
// the same tokens without a pause at their end: a particle that closes the sentence follows at once
export const noPauseAfter = tokens => tokens.at(-1)?.[AFTER] ? [...tokens.slice(0, -1), { ...tokens.at(-1), [AFTER]: false }] : tokens;
export const apart = tokens => pauseAfter(pauseBefore(tokens));
// words said by somebody, as they were said
export const quoted = tokens => tokens.length ? tokens.map((t, i) => i && i < tokens.length - 1 ? t : { ...t, ...(i ? {} : { [OPENS]: true }), ...(i === tokens.length - 1 ? { [CLOSES]: true } : {}) }) : tokens;

// The mark that closes a sentence is that of its English, without a note in brackets or closing quotation marks; a phrase has none.
const finalMark = english => String(english).trim().replace(/([.?!]["”]?) \([^()]*\)$/, '$1').match(/([.?!])["”]?$/)?.[1] ?? '';

// -> { clauses: [[word forms]], tone }: the first of the alternatives; tone: "?" the voice rises, "!" command or exclamation, "." it falls
export function spokenParts(tokens, english = '') {
    const clauses = [[]], cut = () => { if (clauses.at(-1).length) clauses.push([]); };
    const walk = list => list.forEach(t => {
        if (t[BEFORE]) cut();
        if (t.kind === 'alts') walk(t.options[0]); else if (t.kind === 'word') clauses.at(-1).push(t.form);
        if (t[AFTER]) cut();
    });
    walk(tokens);
    return { clauses: clauses.filter(c => c.length), tone: finalMark(english) || '.' };
}

// The sentence with its punctuation: a comma at each pause, a colon before a quotation that closes the sentence, quotation marks, and the final mark.
// show: how a word is written (its form, or the HTML of the page); first: only the first of the alternatives.
export function punctuated(tokens, english = '', show = t => t.form, first = false) {
    const edge = (t, mark, at) => !!t && (!!t[mark] || (t.kind === 'alts' && edge(t.options[0].at(at), mark, at)));
    const last = tokens.at(-1), end = finalMark(english);
    const line = list => list.map((t, i) => {
        const next = list[i + 1], word = t.kind !== 'alts' ? show(t) : first ? line(t.options[0]) : `[${t.options.map(line).join('|')}]`;
        const stop = next && (edge(t, AFTER, -1) || edge(next, BEFORE, 0)) ? (next[OPENS] && last[CLOSES] ? ':' : ',') : t === last ? end : '';
        return `${t[OPENS] ? '“' : ''}${word}${t[CLOSES] ? (t === last ? `${stop}”` : `”${stop}`) : stop}`;
    }).join(' ');
    return line(tokens);
}
// the words alone, for texts written before there was punctuation
export const withoutMarks = text => text.replace(/[.,:?!“”]/g, '');
