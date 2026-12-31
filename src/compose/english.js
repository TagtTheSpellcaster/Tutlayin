// The English of a composed sentence, built by rule from the same structure the language is built from (sentence.js). Pure, no DOM.
// Irregular forms are listed; everything else follows the spelling rules.
const IRREGULAR = Object.fromEntries(`be was been|have had had|do did done|go went gone|come came come|see saw seen|eat ate eaten|drink drank drunk|give gave given|take took taken|know knew known
make made made|say said said|tell told told|think thought thought|find found found|leave left left|feel felt felt|bring brought brought|buy bought bought|catch caught caught|teach taught taught|seek sought sought
fight fought fought|sleep slept slept|keep kept kept|sweep swept swept|weep wept wept|meet met met|feed fed fed|bleed bled bled|lead led led|read read read|speak spoke spoken|break broke broken|steal stole stolen
choose chose chosen|freeze froze frozen|weave wove woven|write wrote written|ride rode ridden|drive drove driven|rise rose risen|bite bit bitten|hide hid hidden|fall fell fallen|draw drew drawn|grow grew grown
throw threw thrown|blow blew blown|fly flew flown|begin began begun|swim swam swum|sing sang sung|sink sank sunk|run ran run|ring rang rung|sit sat sat|stand stood stood|understand understood understood
hold held held|sell sold sold|send sent sent|lend lent lent|spend spent spent|bend bent bent|build built built|lose lost lost|shoot shot shot|get got got|forget forgot forgotten|forgive forgave forgiven
hear heard heard|swear swore sworn|wear wore worn|tear tore torn|wake woke woken|awaken awakened awakened|strike struck struck|sting stung stung|spin spun spun|wring wrung wrung|hang hung hung|dig dug dug
win won won|bind bound bound|wind wound wound|unwind unwound unwound|unbind unbound unbound|grind ground ground|light lit lit|slay slew slain|cut cut cut|put put put|hurt hurt hurt|split split split|bid bid bid
shut shut shut|spread spread spread|pay paid paid|repay repaid repaid|lay laid laid|flee fled fled|sew sewed sewn|show showed shown|shake shook shaken|foretell foretold foretold|retell retold retold
rebuild rebuilt rebuilt|rewrite rewrote rewritten|remake remade remade|undo undid undone|redo redid redone|retake retook retaken|reread reread reread|oversleep overslept overslept|overeat overate overeaten
withdraw withdrew withdrawn|cast cast cast|become became become|shear sheared shorn|cleave cleft cleft|hew hewed hewn|overrun overran overrun|overwrite overwrote overwritten|cost cost cost|deal dealt dealt|spit spat spat|shine shone shone|crosscut crosscut crosscut|shit shat shat`
    .split(/[|\n]/).map(x => { const [base, past, participle] = x.trim().split(' '); return [base, { past, participle }]; }));
// Verbs that double their last consonant, with a stress no rule can see ("permit", but "visit").
const DOUBLED = new Set('ban knot flit transmit underpin crosscut shit spit stop rob beg hug nod plan ship trap wrap drop hop mop rub scrub swap trim tan sin stab hum drum flog mug con tin plot jot cut hit put sit get run swim dig begin forget win spin bet set let shut split bid rip pin peg knit fit pat hem ret grab snap clap slip skin wed bar stir spar tar shag grin chop dub drag scan strip dam ram jam jet nag tap tip whip zip gut sun thin wet permit refit pit rot wag refer occur admit commit submit compel dispel expel propel repel rebel abhor'.split(' '));
// A verb may be a phrase: only its first word changes ("weigh anchor"), unless it is joined by a hyphen.
const firstWord = (verb, change) => { const [head, ...rest] = verb.split(' '); return [change(head), ...rest].join(' '); };
const doubled = v => DOUBLED.has(v) ? v + v.at(-1) : v;
export const third = verb => firstWord(verb, v => v === 'be' ? 'is' : v === 'have' ? 'has' : /(s|x|z|ch|sh|o)$/.test(v) ? `${v}es` : /[^aeiou]y$/.test(v) ? `${v.slice(0, -1)}ies` : `${v}s`);
const regularPast = v => /e$/.test(v) ? `${v}d` : /[^aeiou]y$/.test(v) ? `${v.slice(0, -1)}ied` : `${doubled(v)}ed`;
export const past = verb => verb === 'square-up' ? 'squared up' : firstWord(verb, v => IRREGULAR[v]?.past ?? regularPast(v));
export const participle = verb => verb === 'square-up' ? 'squared up' : firstWord(verb, v => IRREGULAR[v]?.participle ?? regularPast(v));
export const gerund = verb => verb === 'square-up' ? 'squaring up' : firstWord(verb, v => v === 'be' ? 'being' : /ie$/.test(v) ? `${v.slice(0, -2)}ying` : /[^eoy]e$/.test(v) ? `${v.slice(0, -1)}ing` : `${doubled(v)}ing`);

const PLURALS = { child: 'children', man: 'men', woman: 'women', person: 'people', foot: 'feet', tooth: 'teeth', goose: 'geese', ox: 'oxen', sheep: 'sheep', deer: 'deer', leaf: 'leaves', half: 'halves', calf: 'calves', loaf: 'loaves', elf: 'elves', self: 'selves', dwarf: 'dwarves', lowlife: 'lowlifes',
    talisman: 'talismans', dice: 'dice', debris: 'debris', hoof: 'hooves', regalia: 'regalia', chassis: 'chassis', matrix: 'matrices', codex: 'codices', clothing: 'clothing', kin: 'kin', ...Object.fromEntries(['hero', 'potato', 'tomato', 'echo', 'volcano', 'tornado', 'torpedo', 'cargo'].map(w => [w, `${w}es`])) };
const PATTERNS = [[/([ml])ouse$/, '$1ice'], [/(wol|scar|shel|thie)f$/, '$1ves'], [/(li|wi|kni)fe$/, '$1ves'], [/(fish|[er]craft)$/, '$1'], [/man$/, 'men'], [/([sx])is$/, '$1es'], [/(s|x|z|ch|sh)$/, '$1es'], [/([^aeiou])y$/, '$1ies'], [/$/, 's']];
const NOT_MEN = /(hu|sha|ger|ro)man$/, SINGULAR_S = /(ss|us|is|gas|canvas|geas|lens|cyclops|xiphos|peplos|rhinoceros)$/;
// "Scissors", "goods", "old ways": the dictionary has the plural itself.
const headWord = lemma => /^\S+ (of|in|at|on|with|to|from) /.test(lemma) ? lemma.split(' ')[0] : lemma.split(' ').at(-1);
export const isPluralNoun = lemma => { const w = headWord(lemma); return /s$/.test(w) && !SINGULAR_S.test(w); };
const pluralWord = w => PLURALS[w] ?? (NOT_MEN.test(w) ? `${w}s` : /s$/.test(w) && !SINGULAR_S.test(w) ? w : w.replace(...PATTERNS.find(([re]) => re.test(w))));
// "Man of war" and "mother-in-law" have the plural on the first word, the other compounds on the last.
export const pluralNoun = lemma => /^\S+ (of|in|at|on|with|to|from) /.test(lemma) ? lemma.replace(/^\S+/, pluralWord) : /-in-(law|waiting)$/.test(lemma) ? lemma.replace(/^[^-]+/, pluralWord) : lemma.replace(/\S+$/, pluralWord);

const DEGREES = { good: 'better', bad: 'worse', far: 'farther', little: 'less', many: 'more', much: 'more' };
const syllables = w => (w.replace(/e$/, '').match(/[aeiouy]+/g) ?? []).length || 1;
export const comparative = adjective => DEGREES[adjective] ?? (/[^aeiou]y$/.test(adjective) && syllables(adjective) < 3 ? `${adjective.slice(0, -1)}ier` : syllables(adjective) > 1 || / /.test(adjective) ? `more ${adjective}`
    : /e$/.test(adjective) ? `${adjective}r` : /[^aeiou][aeiou][bdgmnpt]$/.test(adjective) ? `${adjective}${adjective.at(-1)}er` : `${adjective}er`);

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const numberWord = n => NUMBERS[n] ?? String(n);
export const withArticle = phrase => `${/^(?!(uni|use|usu|eu|one\b|once))([aeiou]|hones|honou?r|hour|heir)/i.test(phrase) ? 'an' : 'a'} ${phrase}`;

// The verb of a clause: { finite, rest }. `finite` is what comes before the subject in a question, null where English would need "do".
// v: { verb, tense, person, plural, neg, must, can, aspect, adverb (always, never: before the main verb) }
// "Must" has one form: elsewhere it is "have to", and what is forbidden is "not allowed to" ("had to not go" is no English). With an aspect it would
// be a guess ("he must have eaten"), so it is "have to" there too.
export function verbGroup({ verb, tense = 'present', person = 3, plural = false, neg, must, can, aspect, adverb }, { support = false, participleOf = null } = {}) {
    const chain = [];                                                        // [word, the form it asks of the next one]
    if (tense === 'future') chain.push(['will', 'base']);
    if (tense === 'would') chain.push(['would', 'base']);
    const modal = must && tense === 'present' && !aspect;
    if (must && tense === 'pluperfect') chain.push(['have', 'participle']);
    if (must) chain.push(modal ? ['must', 'base'] : neg || adverb === 'never' ? ['be', 'allowed'] : ['have', 'to']);
    if (can) { if (chain.length || tense === 'pluperfect') chain.push(['be', 'able']); else chain.push([tense === 'past' ? 'could' : 'can', 'base']); }
    if (aspect === 'perfect' || (tense === 'pluperfect' && !must)) { const x = ['have', 'participle']; if (can && !must && tense === 'pluperfect') chain.unshift(x); else chain.push(x); }
    if (aspect === 'progressive') chain.push(['be', 'gerund']);
    const finiteTense = tense === 'past' || tense === 'pluperfect' ? 'past' : 'present', singular = person === 3 && !plural;
    const finiteForm = v => v === 'be' ? (finiteTense === 'past' ? (plural || person === 2 ? 'were' : 'was') : plural || person === 2 ? 'are' : person === 1 ? 'am' : 'is') : finiteTense === 'past' ? past(v) : singular ? third(v) : v;
    const MODAL = new Set(['will', 'would', 'can', 'could', 'must']), TO = { able: ' able to', allowed: ' allowed to', to: ' to' };
    const helps = chain.length > 0 || verb === 'be';
    if (!helps && (neg || support)) chain.push([finiteForm('do'), 'base', true]);
    if (support && chain[0]?.[1] === 'to') chain.unshift([finiteForm('do'), 'base', true]);       // "did he have to go?"
    let asked = 'finite';
    const words = [];
    for (const [w, next, ready] of [...chain, [verb, null]]) {
        const form = ready || MODAL.has(w) ? w : asked === 'finite' ? finiteForm(w) : asked === 'participle' ? participle(w) : asked === 'gerund' ? gerund(w) : w;
        words.push(form + (TO[next] ?? ''));
        asked = TO[next] ? 'base' : next;
    }
    const helper = chain.length > 0 || verb === 'be', first = helper ? words[0] : null;
    if (participleOf) return { finite: null, rest: [neg ? 'not' : '', adverb, gerund(verb)].filter(Boolean).join(' ') };
    if (must && !modal) {                                                    // the adverb stands before "have to" and before "allowed"
        const at = chain.findIndex(([, next]) => next === 'to' || next === 'allowed'), [start, ...rest] = words[0].split(' '), say = (...x) => x.flat().filter(Boolean).join(' ');
        if (at) return { finite: words[0], rest: say(neg && 'not', words.slice(1, at), adverb, words.slice(at)) };
        return chain[0][1] === 'to' ? { finite: null, rest: say(adverb, words) } : { finite: start, rest: say(neg && 'not', adverb, rest, words.slice(1)) };
    }
    if (!helper) return { finite: null, rest: [adverb, ...words].filter(Boolean).join(' ') };
    const later = words.slice(1), main = later.pop();
    // "is able to": the negation follows the first word only
    const [head, ...tail] = first.split(' ');
    return { finite: head, rest: [neg ? 'not' : '', ...tail, ...later, adverb, main].filter(Boolean).join(' ') };
}
export const sentenceCase = (text, mark) => `${text.trim().replace(/\s+/g, ' ').replace(/ ([,.:?!])/g, '$1').replace(/^./, c => c.toUpperCase())}${mark}`;
