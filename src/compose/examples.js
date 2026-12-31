// Example sentences of the composer, five for each kind, from the simplest to the most complex, and the tutorial that builds them one choice after
// the other. They use words the sentences of every language need; with an edited dictionary the ones that cannot be said are left out. Pure, no DOM.
import { TYPES, compose, cleanSentence, changeSentence } from './sentence.js';
import { formHtml, kindHtml } from './form.js';
import { wordsOf, nameOfWord } from './words.js';

const N = (ref, more = {}) => ({ ref, det: 'definite', ...more }), P = x => ({ ref: `pronoun.${x}` }), my = x => `poss:function.${x}`;
const YOU = P('second_person_singular'), WE = P('first_person_plural'), HE = P('third_person_singular_male');
const at = (adp, np) => ({ adp: `function.${adp}`, np }), quality = ref => ({ kind: 'quality', ref: `adjective.${ref}` });
const man = N('social.man'), woman = N('social.woman'), child = N('family.child'), dog = N('nature.dog'), wolf = N('animal.wolf'), king = N('society.king'), hunter = N('society.hunter'), enemy = N('social.enemy');
const bread = N('food.bread'), water = N('nature.water', { det: '' }), house = N('object.house'), village = N('settlement.village'), forest = N('nature.forest'), knife = N('household.knife'), road = N('object.road'), river = N('nature.river'), tree = N('nature.tree');
const V = x => `verb.${x}`, many = np => ({ ...np, number: 'plural' }), adv = (conj, clause) => ({ kind: 'adv', conj, clause }), IF = 'logic.if', WHEN = 'function.when', BECAUSE = 'logic.because';

export const EXAMPLES = Object.freeze({
    statement: [
        { S: man, verb: V('see'), O: dog },
        { S: woman, verb: V('give'), tense: 'past', O: bread, P: child },
        { S: N('social.friend', { det: my('my') }), verb: V('sleep'), tense: 'past', neg: true, A: at('in', house) },
        { S: { ref: 'nature.dog', det: 'definite', quant: 'logic.all', adj: 'adjective.large' }, verb: V('eat'), tense: 'past', O: { ref: 'nature.fish', num: 3 }, adv: 'function.quickly' },
        { S: hunter, verb: V('hide'), tense: 'future', A: at('under', { ...tree, adj: 'adjective.old' }), sub: { kind: 'rel', on: 'S', role: 'S', clause: { verb: V('see'), tense: 'past', O: wolf } } }
    ],
    yesno: [
        { S: YOU, verb: V('see'), O: dog },
        { S: N('nature.water'), verb: V('be'), pred: quality('cold') },
        { S: child, verb: V('eat'), tense: 'past', O: bread },
        { S: N('social.friend', { det: my('your') }), verb: V('find'), can: true, O: water, A: at('in', forest) },
        { S: YOU, verb: V('help'), tense: 'future', O: WE, sub: adv(IF, { S: enemy, verb: V('come'), tense: 'future' }) }
    ],
    'who-subject': [
        { verb: V('see'), O: dog },
        { verb: V('be'), pred: quality('hungry') },
        { verb: V('give'), tense: 'past', O: bread, P: child },
        { verb: V('sleep'), tense: 'past', neg: true, A: at('in', { ...house, adj: 'adjective.old' }) },
        { verb: V('know'), sub: { kind: 'that', clause: { S: king, verb: V('be'), pred: quality('dead') } } }
    ],
    'what-subject': [
        { verb: V('hurt'), O: child },
        { verb: V('be'), pred: { kind: 'place', adp: 'function.under', np: tree } },
        { verb: V('kill'), tense: 'past', O: { ref: 'animal.wolf', num: 2 } },
        { verb: V('fall'), tense: 'future', A: at('from', { ...tree, adj: 'adjective.old' }) },
        { verb: V('hide'), tense: 'past', O: road, sub: adv(WHEN, { S: N('nature.sun'), verb: V('rise'), tense: 'past' }) }
    ],
    'who-object': [
        { S: YOU, verb: V('see') },
        { S: woman, verb: V('love') },
        { S: many(N('social.friend', { det: my('your') })), verb: V('help'), tense: 'future' },
        { S: hunter, verb: V('find'), tense: 'past', neg: true, A: at('in', forest) },
        { S: king, verb: V('follow'), tense: 'past', sub: adv(BECAUSE, { S: HE, verb: V('fear'), tense: 'past', O: enemy }) }
    ],
    'what-object': [
        { S: YOU, verb: V('see') },
        { S: man, verb: V('eat'), tense: 'past' },
        { S: child, verb: V('drink'), aspect: 'progressive' },
        { S: hunter, verb: V('kill'), can: true, A: at('with', { ...knife, det: 'indefinite' }) },
        { S: YOU, verb: V('do'), tense: 'future', sub: adv(IF, { S: river, verb: V('rise'), tense: 'future' }) }
    ],
    where: [
        { S: YOU, verb: V('live') },
        { S: dog, verb: V('be') },
        { S: man, verb: V('find'), tense: 'past', O: knife },
        { S: { ref: 'society.hunter', det: 'definite', quant: 'logic.all' }, verb: V('sleep'), tense: 'future' },
        { S: YOU, verb: V('go'), tense: 'past', sub: adv(WHEN, { S: enemy, verb: V('come'), tense: 'past' }) }
    ],
    when: [
        { S: WE, verb: V('eat'), tense: 'future' },
        { S: dog, verb: V('die'), tense: 'past' },
        { S: N('family.mother', { det: my('your') }), verb: V('arrive'), tense: 'future' },
        { S: king, verb: V('give'), tense: 'past', O: knife, P: N('family.child', { det: my('his') }) },
        { S: man, verb: V('leave'), tense: 'future', O: village, sub: { kind: 'rel', on: 'S', role: 'S', clause: { verb: V('know'), O: road } } }
    ],
    why: [
        { S: YOU, verb: V('laugh') },
        { S: child, verb: V('be'), pred: quality('afraid') },
        { S: woman, verb: V('leave'), must: true, O: village },
        { S: YOU, verb: V('give'), tense: 'past', neg: true, O: water, P: many(hunter) },
        { S: king, verb: V('say'), sub: { kind: 'that', clause: { S: enemy, verb: V('be'), pred: quality('afraid') } } }
    ],
    how: [
        { S: YOU, verb: V('sleep') },
        { S: N('nature.bird'), verb: V('die'), tense: 'past' },
        { S: WE, verb: V('open'), can: true, O: N('object.door') },
        { S: hunter, verb: V('kill'), tense: 'past', O: { ref: 'animal.wolf', num: 3 }, A: at('in', forest) },
        { S: YOU, verb: V('find'), tense: 'future', O: village, sub: adv(IF, { S: YOU, verb: V('know'), neg: true, O: road }) }
    ],
    command: [
        { verb: V('eat') },
        { verb: V('open'), O: N('object.door') },
        { verb: V('give'), O: bread, P: child },
        { verb: V('touch'), neg: true, O: { ...knife, det: 'dem:demonstrative.that' } },
        { verb: V('hide'), A: at('in', house), sub: adv(WHEN, { S: enemy, verb: V('come'), tense: 'future' }) }
    ],
    wish: [
        { S: king, verb: V('live') },
        { S: YOU, verb: V('sleep') },
        { S: many(N('society.god')), verb: V('help'), O: YOU },
        { S: enemy, verb: V('find'), neg: true, O: N('settlement.village', { det: my('our') }) },
        { S: child, verb: V('die'), neg: true, sub: { kind: 'rel', on: 'S', role: 'S', clause: { verb: V('be'), pred: { kind: 'quality', ref: 'quality.sick' } } } }
    ]
});

// -> [composed sentence], those of this kind the language can say
const cache = new WeakMap();
export function examplesOf(type, lang) {
    const kind = Object.hasOwn(TYPES, type) ? type : 'statement';
    if (!cache.has(lang)) cache.set(lang, new Map());
    const made = cache.get(lang);
    if (!made.has(kind)) made.set(kind, EXAMPLES[kind].map(s => compose({ type: kind, ...s }, lang)).filter(x => !x.problems.length));
    return made.get(kind);
}

// ---- the tutorial ----
// The choices that make a sentence, in the order of the form: [path, value, kind of word typed]
function choices(s, w) {
    const out = [['type', s.type]], add = (path, value, word) => { if (value) out.push([path, value, word]); };
    const typed = (path, kind, id) => add(path, id && nameOfWord(w, kind, id), kind);
    const phrase = (path, np) => {
        if (!np) return;
        if (/^(pronoun|demonstrative)\.|^self$/.test(np.ref)) return add(path, np.ref);
        add(path, 'noun'); typed(`${path}.ref`, 'noun', np.ref); add(`${path}.det`, np.det); add(`${path}.quant`, np.num ? 'num' : np.quant);
        if (np.num) add(`${path}.num`, np.num);
        add(`${path}.number`, np.number); typed(`${path}.adj`, 'adjective', np.adj); add(`${path}.very`, np.very); phrase(`${path}.gen`, np.gen);
    };
    const clause = (at, c) => {
        phrase(`${at}S`, c.S); typed(`${at}verb`, 'verb', c.verb);
        for (const k of ['tense', 'aspect', 'neg', 'must', 'can', 'again']) add(at + k, c[k]);
        const p = c.pred;
        if (p) { add(`${at}pred`, p.kind); if (p.kind === 'quality') typed(`${at}pred.ref`, 'adjective', p.ref); else add(`${at}pred.ref`, p.ref); add(`${at}pred.adp`, p.adp); add(`${at}pred.degree`, p.degree); phrase(`${at}pred.np`, p.np); phrase(`${at}pred.than`, p.than); }
        phrase(`${at}O`, c.O); phrase(`${at}P`, c.P);
        if (c.A) { add(`${at}A`, c.A.adp); phrase(`${at}A.np`, c.A.np); }
        add(`${at}adv`, c.adv);
    };
    clause('', s);
    if (s.sub) { add('sub', s.sub.kind); for (const k of ['same', 'conj', 'on', 'role']) add(`sub.${k}`, s.sub[k]); clause('sub.clause.', s.sub.clause); }
    return out;
}

// Where the control of a path is in the form: { groups: the titles around it, label, control: its HTML, box: the HTML of the innermost group }
export function findControl(html, path) {
    const mark = html.indexOf(`data-path="${path}"`);
    if (mark < 0) return null;
    const open = [];
    for (const m of html.matchAll(/<fieldset[^>]*><legend>(.*?)<\/legend>|<\/fieldset>/g)) { if (m.index > mark) break; if (m[1] === undefined) open.pop(); else open.push({ at: m.index, title: m[1] }); }
    const start = html.lastIndexOf('<', mark), select = html.startsWith('<select', start), control = html.slice(start, select ? html.indexOf('</select>', mark) + 9 : html.indexOf('>', mark) + 1);
    const id = control.match(/id="([^"]+)"/)[1], label = html.match(new RegExp(`<label for="${id}">(.*?)</label>`))?.[1] ?? html.slice(start + control.length).match(/^\s*(.*?)<\/label>/)[1];
    let box = html;
    if (open.length) {
        const from = open.at(-1).at; let depth = 0;
        for (const m of html.slice(from).matchAll(/<fieldset|<\/fieldset>/g)) { depth += m[0] === '<fieldset' ? 1 : -1; if (!depth) { box = html.slice(from, from + m.index + m[0].length); break; } }
    }
    return { groups: open.map(x => x.title), label, control, box };
}
function instruction({ groups, label, control }, value) {
    const where = groups.length ? `In ${groups.map(g => `<b>${g}</b>`).join(' › ')}, ` : '', name = `<b>${label}</b>`, cap = text => text[0].toUpperCase() + text.slice(1);
    if (control.startsWith('<select')) return cap(`${where}open ${name} and choose <b>${control.match(/<option[^>]* selected>(.*?)<\/option>/)?.[1] ?? value}</b>.`).replace('…</b>.', '…</b>');
    if (control.includes('type="checkbox"')) return cap(`${where}tick ${name}.`);
    if (control.includes('type="number"')) return cap(`${where}write <b>${value}</b> in ${name}.`);
    return cap(`${where}click in ${name}, type <b>${control.match(/ value="([^"]*)"/)[1]}</b> and press Enter, or pick it from the list.`);
}
// The part of the form a step shows: the control is marked, and nothing in it is mistaken for the form of the page.
const picture = (box, path) => box.replaceAll(' id="', ' id="t-').replaceAll(' for="', ' for="t-').replace(/ list="[^"]*"/g, '').replace(`data-path="${path}"`, 'data-target').replace(/ data-(path|word)="[^"]*"/g, '');

// One example, from the empty form to the sentence -> [{ text, picture (HTML), sentence }]. A choice the form has already made is no step.
export function tutorialSteps(target, lang) {
    const w = wordsOf(lang), steps = [];
    let s = cleanSentence({ type: 'statement' });
    for (const [path, value, word] of choices(target, w)) {
        const next = changeSentence(s, { path, value, word }, lang).sentence;
        if (path !== 'type' && JSON.stringify(next) === JSON.stringify(s)) continue;
        s = next;
        const html = path === 'type' ? kindHtml(s) : formHtml(s, lang), found = findControl(html, path);
        steps.push({ text: instruction(found, value), picture: picture(found.box, path), sentence: s });
    }
    return steps;
}
