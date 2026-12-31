// The form of the composer as HTML, made from the sentence and the words of the language. Every control carries the place it changes (data-path) and,
// where a word is typed, its kind (data-word); ../ui/composer.js sends the change to the session and shows the form again. Pure, no DOM.
import { esc } from '../core/text.js';
import { label } from '../lexicon/schema.js';
import { TYPES, SUB_KINDS, possibleSubs, isPronoun, BE, SELF, EACH_OTHER } from './sentence.js';
import { THIS, THAT, wordsOf, nameOfWord } from './words.js';
import { governmentOf } from '../syntax/government.js';
import { ALL } from '../syntax/quantifiers.js';
import { maxDefined } from '../numerals/system.js';

const idOf = path => `c-${path.replace(/\./g, '-')}`;
const field = (path, text, control) => `<div class="field"><label for="${idOf(path)}">${esc(text)}</label>${control}</div>`;
const select = (path, text, value, options) => field(path, text, `<select id="${idOf(path)}" data-path="${path}">${options.map(([v, l]) => `<option value="${esc(v)}"${v === (value ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`);
const check = (path, text, on) => `<label class="ipa-toggle"><input type="checkbox" id="${idOf(path)}" data-path="${path}"${on ? ' checked' : ''}> ${esc(text)}</label>`;
const word = (path, text, kind, id, w) => field(path, text, `<input type="text" id="${idOf(path)}" data-path="${path}" data-word="${kind}" list="compose-${kind}" value="${esc(nameOfWord(w, kind, id) || (id ? w.byId.get(id)?.lemma ?? '' : ''))}" placeholder="type a word…" autocomplete="off" spellcheck="false">`);
const group = (title, body, className = '') => `<fieldset class="compose-group ${className}"><legend>${esc(title)}</legend>${body}</fieldset>`;
const row = (...items) => `<div class="compose-row">${items.filter(Boolean).join('')}</div>`;
const checks = (...items) => items.some(Boolean) ? `<div class="compose-checks">${items.filter(Boolean).join('')}</div>` : '';

const pronounName = e => `${label(e)}${e.id === 'pronoun.second_person_plural' ? ' (plural)' : ''}`;
function phrase(path, title, np, w, lang, { object = false, optional = true, owner = false } = {}) {
    const { pronoun, demonstrative, possessive, quantifier } = w.lists, isNoun = !!np && !isPronoun(np.ref);
    const options = [...(optional ? [['', '—']] : []), ['noun', 'a noun…'], ...pronoun.map(e => [e.id, pronounName(e)]), [THIS, 'this'], [THAT, 'that'], ...demonstrative.map(e => [e.id, label(e)]), ...(object ? [[SELF, 'myself, himself…'], [EACH_OTHER, 'each other']] : [])];
    const what = select(path, owner ? 'Possessor' : title, isNoun ? 'noun' : np?.ref, options);
    if (!isNoun) return row(what);
    const determiners = [['', '—'], ['definite', 'the'], ...(np.quant || np.num ? [] : [['indefinite', 'a, an']]), [`dem:${THIS}`, 'this'], [`dem:${THAT}`, 'that'], ...demonstrative.map(e => [`dem:${e.id}`, label(e)]), ...possessive.map(e => [`poss:${e.id}`, label(e)]), ...(owner ? [] : [['gen', 'of … (a possessor)']])];
    const alone = np.quant && np.quant !== ALL, counted = np.quant || np.num;
    const quantity = [['', '—'], ...quantifier.map(e => [e.id, label(e)]), ['num', 'a number…']];
    return row(what, word(`${path}.ref`, 'Noun', 'noun', np.ref, w), alone ? '' : select(`${path}.det`, 'Determiner', np.det, determiners),
        owner ? '' : select(`${path}.quant`, 'Quantity', np.num ? 'num' : np.quant, quantity),
        np.num ? field(`${path}.num`, 'How many', `<input type="number" id="${idOf(`${path}.num`)}" data-path="${path}.num" min="1" max="${maxDefined(lang.numerals)}" value="${np.num}">`) : '',
        counted ? '' : select(`${path}.number`, 'Number', np.number ?? 'singular', [['singular', 'one'], ['plural', 'more than one'], ['dual', 'two (dual)']]),
        owner ? '' : word(`${path}.adj`, 'Adjective', 'adjective', np.adj, w)) + checks(np.adj && check(`${path}.very`, 'very', np.very)) + (np.det === 'gen' ? `<div class="compose-owner">${phrase(`${path}.gen`, 'Possessor', np.gen, w, lang, { optional: false, owner: true })}</div>` : '');
}
const adpositions = w => w.lists.adposition.map(e => [e.id, label(e)]);

function predicate(path, p, w, lang) {
    const kind = select(path, 'What is said of it', p.kind, [['quality', 'a quality (adjective)'], ['noun', 'what or who it is'], ['place', 'a place (in, on, under…)'], ['adverb', 'here, there…']]);
    if (p.kind === 'noun') return row(kind) + phrase(`${path}.np`, 'It is', p.np, w, lang, { optional: false });
    if (p.kind === 'place') return row(kind, select(`${path}.adp`, 'Place', p.adp, adpositions(w))) + phrase(`${path}.np`, 'Of what', p.np, w, lang, { optional: false });
    if (p.kind === 'adverb') return row(kind, select(`${path}.ref`, 'Adverb', p.ref, w.lists.adverb.map(e => [e.id, label(e)])));
    return row(kind, word(`${path}.ref`, 'Adjective', 'adjective', p.ref, w), select(`${path}.degree`, 'Degree', p.degree, [['', '—'], ['very', 'very'], ['more', 'more than…']])) + (p.degree === 'more' ? phrase(`${path}.than`, 'Than', p.than, w, lang, { optional: false }) : '');
}
function frameText(frame) {
    if (frame.predicate) return 'takes something that is said of the subject';
    const main = [{ optional: 'an object (optional)', needed: 'an object' }[frame.object], frame.that && 'a clause with “that”', frame.want && 'a verb with “to”'].filter(Boolean), phrase = frame.preposition && `a phrase with “${frame.preposition}” (optional)`;
    const either = main.length > 1 ? `${main.slice(0, -1).join(', ')} or ${main.at(-1)}` : main[0];
    return `takes ${[either, phrase].filter(Boolean).join(', and ') || 'no object'}`;
}
// bare: no tense, aspect, "must" or "can" of its own; without: the slots the sentence fills in another way
function clause(prefix, c, w, lang, { type = 'statement', bare = false, without = [], sub = null } = {}) {
    const at = key => prefix + key, frame = governmentOf(c.verb), inflected = !bare && type !== 'command' && type !== 'wish', pasts = lang.syntax.pasts, tenses = [['present', 'present'], ['past', pasts && pasts !== 'one' ? 'past (recent)' : 'past'], ...(pasts && pasts !== 'one' ? [['remote', 'past (remote)']] : []), ['future', 'future']];
    const asksS = type.endsWith('-subject'), asksO = type.endsWith('-object'), clausal = ['that', 'want'].includes(sub?.kind) && !c.O && !['action.warn', 'society.inform'].includes(c.verb);
    const out = [];
    if (!without.includes('S') && type !== 'command' && !asksS) out.push(group('Subject', phrase(at('S'), 'Who or what', c.S, w, lang)));
    out.push(group('Verb', row(word(at('verb'), 'Verb', 'verb', c.verb, w), inflected ? select(at('tense'), 'Tense', c.tense ?? 'present', tenses) : '', inflected ? select(at('aspect'), 'Aspect', c.aspect, [['', '—'], ...(frame.predicate ? [] : [['progressive', 'progressive (is …ing)']]), ['perfect', 'perfect (has …)']]) : '')
        + checks(check(at('neg'), 'not', c.neg), inflected && check(at('must'), 'must', c.must), inflected && check(at('can'), 'can', c.can), !c.aspect && !frame.predicate && check(at('again'), 'again and again', c.again))
        + (c.verb ? `<p class="sub">“${esc(nameOfWord(w, 'verb', c.verb) || w.byId.get(c.verb)?.lemma)}” ${esc(frameText(frame))}.${inflected && lang.spec.morphology === 'isolating' ? ' This language does not mark tense: only the English changes.' : ''}</p>` : '')));
    if (c.pred) out.push(group(c.verb === BE ? 'Predicate' : 'What is said', predicate(at('pred'), c.pred, w, lang)));
    if (!frame.predicate && frame.object !== 'none' && !without.includes('O') && !asksO && !clausal) out.push(group('Object', phrase(at('O'), frame.object === 'needed' ? 'Whom or what' : 'Whom or what (optional)', c.O, w, lang, { object: true })));
    if (frame.preposition) out.push(group(`Phrase with “${frame.preposition}”`, phrase(at('P'), 'Whom or what (optional)', c.P, w, lang)));
    out.push(group('Place, means and manner', row(select(at('A'), 'Phrase', c.A?.adp, [['', '—'], ...adpositions(w)]), select(at('adv'), 'Adverb', c.adv, [['', '—'], ...w.lists.adverb.map(e => [e.id, label(e)])])) + (c.A ? phrase(at('A.np'), 'Of what', c.A.np, w, lang, { optional: false }) : '')));
    return out.join('');
}
function subordinate(s, w, lang) {
    const kinds = possibleSubs(s), { sub } = s, choose = select('sub', 'Kind', sub?.kind, [['', '— (none)'], ...kinds.map(k => [k, SUB_KINDS[k]])]);
    if (!sub) return group('Subordinate clause', row(choose), 'compose-sub');
    const inner = options => clause('sub.clause.', sub.clause, w, lang, options), noun = k => s[k] && !isPronoun(s[k].ref);
    const body = {
        that: () => (s.S ? checks(check('sub.same', 'its subject is the subject of the main clause', sub.same)) : '') + inner({ without: sub.same ? ['S'] : [] }),
        want: () => inner({ bare: true, without: ['S'] }), same: () => inner({ bare: true, without: ['S'] }),
        adv: () => row(select('sub.conj', 'Conjunction', sub.conj, w.lists.conjunction.map(e => [e.id, label(e)]))) + inner({}),
        rel: () => row(select('sub.on', 'It is about', sub.on, [['S', 'the subject'], ['O', 'the object']].filter(([k]) => noun(k))), select('sub.role', 'In the relative clause the noun is', sub.role, [['S', 'the subject (“who sees”)'], ['O', 'the object (“whom I see”)']])) + inner({ without: [sub.role] })
    }[sub.kind]();
    return group('Subordinate clause', row(choose) + body, 'compose-sub');
}
// What each kind of sentence asks for, under its name.
const KIND_NOTES = {
    statement: 'Says that something is so. Choose a subject and a verb; the rest depends on the verb.', yesno: 'Asks whether something is so. The parts are those of a statement; the language adds its own sign of the question.',
    'who-subject': 'Asks which person does it: there is no box for the subject, because it is what you ask for.', 'what-subject': 'Asks which thing does it: there is no box for the subject, because it is what you ask for.',
    'who-object': 'Asks to whom it is done: there is no box for the object, because it is what you ask for.', 'what-object': 'Asks to what it is done: there is no box for the object, because it is what you ask for.',
    where: 'Asks for the place.', when: 'Asks for the time.', why: 'Asks for the reason.', how: 'Asks for the manner.',
    command: 'Tells the listener to do something: there is no subject and no tense. With “not” it is a prohibition.', wish: 'Hopes that something happens: “may the king live”. It has no tense.'
};
export const kindHtml = s => row(select('type', 'Kind of sentence', s.type, Object.entries(TYPES))) + `<p class="sub">${KIND_NOTES[s.type]}</p>`;
export function formHtml(s, lang) {
    const w = wordsOf(lang);
    return clause('', s, w, lang, { type: s.type, sub: s.sub }) + subordinate(s, w, lang);
}
// The words the text fields suggest: once for each language.
export const wordListsHtml = lang => { const w = wordsOf(lang); return ['noun', 'verb', 'adjective'].map(k => `<datalist id="compose-${k}">${w.lists[k].map(e => `<option value="${esc(nameOfWord(w, k, e.id))}">${esc(e.form ?? '')}</option>`).join('')}</datalist>`).join(''); };
