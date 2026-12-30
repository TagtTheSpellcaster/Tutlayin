// Serial verbs: two verbs in one clause, with nothing that joins them, where other languages have a verb and an adposition. Three uses, a draw for
// each; a language with serial verbs has at least one of them:
//   direction    "we walk go the temple" is "we walk to the temple"
//   recipient    "I write a letter give you" is "I write you a letter"
//   instrument   "the man take a knife cut the bread" is "the man cut the bread with a knife"
// Both verbs have the tense and the person: with a single finite verb it would be a chain of clauses (chaining.js). What is said once (negation,
// ability, question, evidential, subordination) is on the first verb where the verb precedes the object and on the last one otherwise.
// The two verbs stand in the order of the events. Templates are written with "to" and "with". Pure, no DOM.
import { rng } from '../core/rng.js';

// Shares by morphological type, in per cent: estimates. The mean over the genres was compared with GB118 of Grambank.
export const SERIAL_SHARES = Object.freeze({ isolating: 90, agglutinative: 45, fusional: 15 });
export const USE_SHARE = 60;
export const NO_SERIAL = Object.freeze({ direction: false, recipient: false, instrument: false });
export const USES = Object.freeze(Object.keys(NO_SERIAL));
const VERB = { direction: 'verb.go', recipient: 'verb.give', instrument: 'verb.take' };

export function chooseSerial(spec) {
    const r = rng(`${spec.seed}|serial`), present = r() * 100 < SERIAL_SHARES[spec.morphology], draws = USES.map(() => r() * 100 < USE_SHARE), one = Math.floor(r() * USES.length);       // always the same draws
    return present ? Object.freeze(Object.fromEntries(USES.map((u, i) => [u, draws.includes(true) ? draws[i] : i === one]))) : NO_SERIAL;
}
export const availableSerial = (serial, index) => Object.freeze(Object.fromEntries(USES.map(u => [u, serial[u] && index.byId.has(VERB[u])])));
export const hasSerial = serial => USES.some(u => serial?.[u]);

// Verbs of motion, and verbs whose object ends up with somebody. Closed lists: "pray to the god" and "say to the man" are neither.
const MOTION = new Set(['walk', 'run', 'travel', 'return', 'climb', 'jump', 'swim', 'fly', 'march', 'sail', 'row', 'wander', 'crawl', 'migrate', 'ride', 'flee']);
const TRANSFER = new Set(['bring', 'carry', 'send', 'throw', 'offer', 'write', 'sell', 'lend', 'buy', 'make', 'build', 'cook', 'bake', 'gather', 'catch']);
const TO = 'to:adposition', WITH = 'with:adposition', TOOLS = new Set(['knife', 'axe', 'sword', 'hammer', 'spear', 'needle', 'saw', 'rope', 'stone', 'stick', 'spoon']);
const list = x => x === undefined ? [] : [x].flat();

// The template with a second verb in `serial` ({ use, head, np, first: it precedes the main verb }) instead of the phrase it replaces, or the
// template as it is. applicative: whether the language has that voice, which is then left alone.
export function serialClause(template, serial, index, applicative) {
    const { V, O, A } = template;
    if (!hasSerial(serial) || !V || !A) return template;
    const entries = ref => list(ref).map(x => index.resolve(x)).filter(Boolean), all = (ref, test) => { const found = entries(ref); return found.length > 0 && found.every(test); };
    const add = (use, np, first, rest = {}) => { const { A: _, ...kept } = template; return { ...kept, ...rest, serial: { use, head: VERB[use], np, first } }; };
    const tool = np => all(np?.head, e => e.pos === 'noun' && TOOLS.has(e.lemma));
    if (V.voice === 'applicative' && !applicative && serial.instrument && tool(O) && A.adp === TO) { const { voice, ...plain } = V; return add('instrument', O, true, { V: plain, O: A.np }); }
    if (V.voice) return template;
    if (A.adp === WITH) return serial.instrument && O && tool(A.np) ? add('instrument', A.np, true) : template;
    if (A.adp !== TO) return template;
    if (!O) return serial.direction && all(V.head, e => MOTION.has(e.lemma)) && all(A.np.head, e => e.pos === 'noun') ? add('direction', A.np, false) : template;
    return serial.recipient && all(V.head, e => TRANSFER.has(e.lemma)) ? add('recipient', A.np, false) : template;
}

// ---- what the pages and the exports say ----
export function describeSerial(serial, spec) {
    if (!hasSerial(serial)) return 'There are no serial verbs: one clause has one verb.';
    const objectFirst = spec.order.indexOf('O') < spec.order.indexOf('V');
    const uses = { direction: `“walk ${objectFirst ? 'the temple go' : 'go the temple'}” is “walk to the temple”`, recipient: `“${objectFirst ? 'a letter write, you give' : 'write a letter, give you'}” is “write you a letter”`, instrument: `“${objectFirst ? 'a knife take, the bread cut' : 'take a knife, cut the bread'}” is “cut the bread with a knife”` };
    return `Two verbs may stand in one clause, with nothing between them that joins them: ${USES.filter(u => serial[u]).map(u => uses[u]).join('; ')}.${spec.morphology === 'isolating' ? '' : ' Both verbs have the same tense and person.'} Negation is said once.`;
}
