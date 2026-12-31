// Connected texts. A story is a list of lines over a small cast of actors; the referring expressions are decided from the
// discourse, not written into the template: an actor is introduced with an indefinite noun phrase, named again with a
// definite one, and referred to by a pronoun while it is the one just talked about (which a pro-drop language then leaves
// out altogether). Lines are the same templates as the sample sentences, so inflection, word order, case and agreement come
// from the language. The English is built from the same decisions (a hunter ... the hunter ... he).
import { buildIndex, templateRefs, realize } from '../syntax/realize.js';
import { rng, shuffle } from '../core/rng.js';
import { toTemplate, SUBJECT_ROLES } from '../syntax/frame.js';
import { DiscourseState } from './state.js';
import { planStories } from './planner.js';
import { LONGEST } from '../syntax/chaining.js';
const SUBJECT = new Set(SUBJECT_ROLES);
// which role is the subject of the clause, by voice (the pronoun takes the subject form)
const SUBJECT_OF = { passive: new Set(['patient', 'theme']), causative: new Set(['causer']) };

const PRON = { male: 'pronoun.third_person_singular_male', female: 'pronoun.third_person_singular_female', neutral: 'pronoun.third_person_singular_neutral', plural: 'pronoun.third_person_plural' };
const EN_PRON = { male: ['he', 'him'], female: ['she', 'her'], neutral: ['it', 'it'], plural: ['they', 'them'] };
const POSS = { male: 'function.his', female: 'function.her', neutral: 'function.its', plural: 'function.their' };
const EN_POSS = { male: 'his', female: 'her', neutral: 'its', plural: 'their' };
const EN_REFL = { male: 'himself', female: 'herself', neutral: 'itself', plural: 'themselves' };
const vowel = w => /^[aeiou]/i.test(w);
const act = (head, en, pron = 'neutral', extra = {}) => ({ head, en, pron, ...extra });

const ACTORS = {
    hunter: act('hunter:noun', 'hunter', 'male'), wolf: act('wolf:noun', 'wolf'), farmer: act('farmer:noun', 'farmer', 'male'), storm: act('storm:noun', 'storm'),
    river: act('river:noun', 'river'), king: act('king:noun', 'king', 'male'), queen: act('queen:noun', 'queen', 'female'), child: act('child:noun', 'child', 'neutral'),
    woman: act('woman:noun', 'woman', 'female'), dragon: act('dragon:noun', 'dragon'), fox: act('fox:noun', 'fox'), crow: act('crow:noun', 'crow'), ship: act('ship:noun', 'ship'),
    fisher: act('fish:noun', 'fish'), dog: act('dog:noun', 'dog'), bear: act('bear:noun', 'bear'), man: act('man:noun', 'man', 'male')
};

const loc = (adp, noun, det = 'definite') => ({ adp: `${adp}:adposition`, np: { head: `${noun}:noun`, det } });
const V = (v, extra = {}) => ({ head: `${v}:verb`, ...extra });
const cop = adj => ({ head: `${adj}:adjective` });
const np = (head, det = 'definite', extra = {}) => ({ head, det, ...extra });

// Lines: frame = the clause by roles, with $1, $2 … where a character goes; en = English with {1} {2}; slots = the characters
// in the order of the English. A line without slots has nothing to track (descriptions, dialogue).
export const STORIES = Object.freeze([
    {
        id: 'hunter-wolf', title: 'The hunter and the wolf', kind: 'narrative',
        lines: [
            { link: 'once:adverb', frame: { pred: V('go'), roles: { agent: '$1', oblique: loc('into', 'forest') }, tense: 'past' }, en: 'Once {1} went into the forest.', slots: ['hunter'] },
            { frame: { pred: V('see'), roles: { agent: '$1', patient: '$2' }, tense: 'past' }, en: '{1} saw {2}.', slots: ['hunter', 'wolf'] },
            { frame: { pred: V('be'), roles: { theme: '$1', attribute: cop('hungry') }, tense: 'past' }, en: '{1} was hungry.', slots: ['wolf'] },
            { frame: { pred: V('be'), roles: { theme: '$1', attribute: cop('afraid') }, tense: 'past', coord: { conj: 'but:conjunction', frame: { pred: V('run', { neg: true }), roles: { agent: '$2' }, tense: 'past' } } }, en: '{1} was afraid, but {2} did not run.', slots: ['hunter', 'hunter'] },
            { link: 'then:conjunction', frame: { pred: V('go'), roles: { agent: '$1', adjunct: { head: 'away:adverb' } }, tense: 'past' }, en: 'Then {1} went away.', slots: ['wolf'] },
            { frame: { pred: V('go'), roles: { agent: '$1', oblique: loc('to', 'village') }, tense: 'past' }, en: '{1} went to the village.', slots: ['hunter'] }
        ]
    },
    {
        id: 'farmer-storm', title: 'The farmer and the storm', kind: 'narrative',
        lines: [
            { link: 'once:adverb', frame: { pred: V('live'), roles: { agent: '$1', oblique: loc('in', 'village', 'indefinite') }, tense: 'past' }, en: 'Once {1} lived in a village.', slots: ['farmer'] },
            { frame: { pred: V('have'), roles: { agent: '$1', patient: np('field:noun', 'indefinite'), oblique: loc('by', 'river') }, tense: 'past' }, en: '{1} had a field by the river.', slots: ['farmer'] },
            { link: 'usually:adverb', frame: { pred: V('go'), roles: { agent: '$1', oblique: loc('to', 'field') }, tense: 'past' }, en: 'Usually {1} went to the field.', slots: ['farmer'] },
            { link: 'then:conjunction', frame: { pred: V('come'), roles: { agent: '$1' }, tense: 'past' }, en: 'Then {1} came.', slots: ['storm'] },
            { frame: { pred: V('be'), roles: { theme: '$1', attribute: cop('strong') }, tense: 'past', coord: { conj: 'and:conjunction', frame: { pred: V('rise'), roles: { agent: '$2' }, tense: 'past' } } }, en: '{1} was strong, and {2} rose.', slots: ['storm', 'river'] },
            { frame: { pred: V('be'), roles: { theme: '$1', attribute: cop('afraid') }, tense: 'past' }, en: '{1} was afraid.', slots: ['farmer'] },
            { link: 'but:conjunction', frame: { pred: V('go'), roles: { agent: '$1', adjunct: { head: 'away:adverb' } }, tense: 'past' }, en: 'But {1} went away.', slots: ['storm'] },
            { frame: { pred: V('be'), roles: { theme: '$1', attribute: cop('happy') }, tense: 'past' }, en: '{1} was happy.', slots: ['farmer'] }
        ]
    },
    {
        id: 'queen-crow', title: 'The queen and the crow', kind: 'narrative',
        lines: [
            { link: 'once:adverb', frame: { pred: V('live'), roles: { agent: '$1', oblique: loc('in', 'house', 'indefinite') }, tense: 'past' }, en: 'Once {1} lived in a house.', slots: ['queen'] },
            { frame: { pred: V('have'), roles: { agent: '$1', patient: '$2' }, tense: 'past' }, en: '{1} had {2}.', slots: ['queen', 'crow'] },
            { frame: { pred: V('be'), roles: { theme: '$1', attribute: cop('wise') }, tense: 'past' }, en: '{1} was wise.', slots: ['crow'] },
            { link: 'then:conjunction', frame: { pred: V('see'), roles: { agent: '$1', patient: '$2' }, tense: 'past' }, en: 'Then {1} saw {2}.', slots: ['crow', 'fox'] },
            { frame: { pred: V('be'), roles: { theme: '$1', attribute: cop('hungry') }, tense: 'past' }, en: '{1} was hungry.', slots: ['fox'] },
            { frame: { pred: V('bring'), roles: { agent: '$1', patient: np('bread:noun', 'indefinite') }, tense: 'past' }, en: '{1} brought bread.', slots: ['crow'] },
            { frame: { pred: V('be'), roles: { theme: '$1', attribute: cop('happy') }, tense: 'past' }, en: '{1} was happy.', slots: ['fox'] }
        ]
    },
    {
        id: 'man-and-dog', title: 'The man and his dog', kind: 'narrative',
        lines: [
            { link: 'once:adverb', frame: { pred: V('live'), roles: { agent: '$1', oblique: loc('in', 'village', 'indefinite') }, tense: 'past' }, en: 'Once {1} lived in a village.', slots: ['man'] },
            { frame: { pred: V('have'), roles: { agent: '$1', patient: '$2' }, tense: 'past' }, en: '{1} had {2}.', slots: ['man', 'dog'] },
            { frame: { pred: V('be'), roles: { theme: { head: 'dog:noun', poss: '$1' }, attribute: cop('hungry') }, tense: 'past' }, en: '{p1} dog was hungry.', slots: ['man'] },
            { link: 'then:conjunction', frame: { pred: V('feed'), roles: { agent: '$1', patient: '$2' }, tense: 'past' }, en: 'Then {1} fed {2}.', slots: ['man', 'dog'] },
            { link: 'then:conjunction', frame: { pred: V('wash'), roles: { agent: '$1', patient: { refl: '$1' }, oblique: loc('in', 'river', 'indefinite') }, tense: 'past' }, en: 'Then {1} washed {r1} in a river.', slots: ['man'] },
            { frame: { pred: V('see'), roles: { agent: '$1', patient: '$2' }, tense: 'past', info: { topic: 'O' } }, en: 'As for {2}, {1} saw it.', slots: ['man', 'dog'], dem: [2] },
            { frame: { pred: V('be'), roles: { theme: '$1', attribute: cop('happy') }, tense: 'past' }, en: '{1} was happy.', slots: ['dog'] }
        ]
    },
    {
        id: 'woman-and-bread', title: 'The woman and the bread', kind: 'narrative',
        lines: [
            { link: 'once:adverb', frame: { pred: V('live'), roles: { agent: '$1', oblique: loc('in', 'village', 'indefinite') }, tense: 'past' }, en: 'Once {1} lived in a village.', slots: ['woman'] },
            { frame: { pred: V('cook'), roles: { agent: '$1', patient: np('bread:noun') }, tense: 'past' }, en: '{1} cooked the bread.', slots: ['woman'] },
            { frame: { voice: 'applicative', pred: V('cut'), roles: { agent: '$1', patient: np('bread:noun'), oblique: np('knife:noun', 'indefinite') }, tense: 'past' }, en: '{1} cut the bread with a knife.', slots: ['woman'],
                alt: { frame: { pred: V('cut'), roles: { agent: '$1', patient: np('bread:noun'), oblique: loc('with', 'knife', 'indefinite') }, tense: 'past' }, en: '{1} cut the bread with a knife.' } },
            { frame: { voice: 'passive', pred: V('eat'), roles: { patient: np('bread:noun'), agent: '$1' }, tense: 'past' }, en: 'The bread was eaten by {1}.', slots: ['child'],
                alt: { frame: { pred: V('eat'), roles: { agent: '$1', patient: np('bread:noun') }, tense: 'past' }, en: '{1} ate the bread.' } },
            { frame: { voice: 'causative', pred: V('laugh'), roles: { causer: '$1', agent: '$2' }, tense: 'past' }, en: '{1} made {2} laugh.', slots: ['child', 'woman'],
                alt: { frame: { pred: V('laugh'), roles: { agent: '$2' }, tense: 'past' }, en: '{2} laughed.' } },
            { frame: { pred: V('be'), roles: { theme: '$1', attribute: cop('happy') }, tense: 'past' }, en: '{1} was happy.', slots: ['woman'] }
        ]
    },
    {
        id: 'farmer-and-fox', title: 'The farmer and the fox', kind: 'narrative',
        lines: [
            { link: 'once:adverb', frame: { pred: V('live'), roles: { agent: '$1', oblique: loc('in', 'village', 'indefinite') }, tense: 'past' }, en: 'Once {1} lived in a village.', slots: ['farmer'] },
            { frame: { pred: V('see'), roles: { agent: '$1', patient: '$2' }, tense: 'past' }, en: '{1} saw {2}.', slots: ['farmer', 'fox'] },
            { frame: { pred: V('think'), roles: { agent: '$1' }, tense: 'past', comp: { conj: 'that:conjunction', frame: { pred: V('be'), roles: { theme: '$2', attribute: cop('hungry') }, tense: 'past', shifted: true } } }, en: '{1} thought that {2} was hungry.', enNoShift: '{1} thought that {2} is hungry.', slots: ['farmer', 'fox'] },
            { frame: { pred: V('want'), roles: { agent: '$1' }, tense: 'past', comp: { control: true, frame: { pred: V('feed'), roles: { patient: '$2' } } } }, en: '{1} wanted to feed {2}.', slots: ['farmer', 'fox'] },
            { frame: { pred: V('be'), roles: { theme: '$1', attribute: cop('afraid') }, tense: 'past', adv: { conj: 'although:conjunction', frame: { pred: V('be'), roles: { theme: '$2', attribute: cop('small') }, tense: 'past' } } }, en: '{1} was afraid although {2} was small.', slots: ['farmer', 'fox'] },
            { frame: { pred: V('run'), roles: { agent: '$1' }, tense: 'past', conv: { frame: { pred: V('eat'), roles: { patient: np('bread:noun') }, tense: 'past' } } }, en: '{1} ate the bread and ran.', slots: ['fox'] },
            { frame: { pred: V('say'), roles: { agent: '$1' }, tense: 'past', quote: { prefer: 'indirect', indirect: { pred: V('be'), roles: { theme: '$2', attribute: cop('happy') }, tense: 'past', shifted: true }, direct: { pred: V('be'), roles: { theme: np('pronoun.first_person_singular'), attribute: cop('happy') } } } }, en: '{1} said that {2} was happy.', enNoShift: '{1} said that {2} is happy.', enDirect: '{1} said: "I am happy."', slots: ['fox', 'fox'] }
        ]
    },
    {
        id: 'seen-by-whom', title: 'Who saw whom', kind: 'dialogue', voices: { A: 'child', B: 'man' },
        lines: [
            { speaker: 'A', frame: { q: 'yesno', pred: V('see'), roles: { agent: np('wolf:noun'), patient: np('hunter:noun') }, tense: 'past' }, en: 'Did the wolf see the hunter?' },
            { speaker: 'B', frame: { initial: [{ head: 'no:particle' }], pred: V('see'), roles: { agent: np('hunter:noun'), patient: np('wolf:noun') }, tense: 'past', info: { focus: 'S' } }, en: 'No, it was the hunter who saw the wolf.' },
            { speaker: 'A', frame: { initial: [{ head: 'thanks:particle' }, { head: 'friend:noun' }], roles: {} }, en: 'Thank you, friend.' }
        ]
    },
    {
        id: 'river-night', title: 'Night by the river', kind: 'description',
        lines: [
            { frame: { pred: V('be'), roles: { theme: np('moon:noun'), attribute: cop('high') } }, en: 'The moon is high.' },
            { frame: { pred: V('be'), roles: { theme: np('river:noun'), attribute: cop('cold') }, coord: { conj: 'and:conjunction', frame: { pred: V('be'), roles: { theme: np('night:noun'), attribute: cop('dark') } } } }, en: 'The river is cold, and the night is dark.' },
            { frame: { pred: V('sleep'), roles: { agent: np('wolf:noun') } }, en: 'The wolf sleeps.' },
            { link: 'but:conjunction', frame: { pred: V('come'), roles: { agent: np('wind:noun') } }, en: 'But the wind comes.' },
            { frame: { pred: V('be'), roles: { theme: np('village:noun'), attribute: cop('quiet') } }, en: 'The village is quiet.' }
        ]
    },
    {
        id: 'bread-and-water', title: 'Bread and water', kind: 'dialogue', voices: { A: 'man', B: 'woman' },
        lines: [
            { speaker: 'A', frame: { initial: [{ head: 'hello:particle' }, { head: 'friend:noun' }], roles: {} }, en: 'Hello, friend.' },
            { speaker: 'B', frame: { initial: [{ head: 'hello:particle' }], q: 'yesno', pred: V('be'), roles: { theme: { head: 'pronoun.second_person_singular' }, attribute: cop('hungry') } }, en: 'Hello. Are you hungry?' },
            { speaker: 'A', frame: { initial: [{ head: 'yes:particle' }], pred: V('be'), roles: { theme: { head: 'pronoun.first_person_singular' }, attribute: cop('hungry') } }, en: 'Yes, I am hungry.' },
            { speaker: 'B', frame: { pred: V('have'), roles: { agent: { head: 'pronoun.first_person_singular' }, patient: { head: 'bread:noun', and: { head: 'water:noun' } } } }, en: 'I have bread and water.' },
            { speaker: 'B', frame: { mood: 'imperative', pred: V('eat'), roles: {} }, en: 'Eat.' },
            { speaker: 'A', frame: { initial: [{ head: 'thanks:particle' }, { head: 'friend:noun' }], roles: {} }, en: 'Thank you, friend.' }
        ]
    }
]);

// More dialogues. A language has one of them after its other texts, chosen from those its words can already say, so that no word is added for it.
const I = { head: 'pronoun.first_person_singular' }, YOU = { head: 'pronoun.second_person_singular' };
const said = (speaker, en, frame) => ({ speaker, en, frame: { roles: {}, ...frame } });
const ask = word => [{ head: `interrogative.${word}` }], call = lemma => ({ head: `${lemma}:noun` }), HERE = { head: 'here:adverb' };
export const DIALOGUES = Object.freeze([
    {
        id: 'voice-in-the-night', title: 'A voice in the night', kind: 'dialogue', voices: { A: 'child', B: 'woman' },
        lines: [
            said('A', 'Mother, I am afraid.', { initial: [{ ...call('mother'), apart: true }], pred: V('be'), roles: { theme: I, attribute: cop('afraid') } }),
            said('B', 'Why are you afraid?', { initial: ask('why'), pred: V('be'), roles: { theme: YOU, attribute: cop('afraid') } }),
            said('A', 'I hear a wolf.', { pred: V('hear'), roles: { experiencer: I, patient: np('wolf:noun', 'indefinite') } }),
            said('B', 'The wolf is not here.', { pred: { ...V('be'), neg: true }, roles: { theme: np('wolf:noun'), attribute: HERE } }),
            said('B', 'Sleep, my child.', { mood: 'imperative', pred: V('sleep'), initial: [{ ...call('child'), poss: 'my:determiner', apart: true }] }),
            said('A', 'Good night, mother.', { initial: [{ head: 'night:noun', adj: 'good:adjective', apart: true }, call('mother')] })
        ]
    },
    {
        id: 'child-on-the-road', title: 'The child on the road', kind: 'dialogue', voices: { A: 'man', B: 'child' },
        lines: [
            said('A', 'Hello, child.', { initial: [{ head: 'hello:particle' }, call('child')] }),
            said('B', 'Who are you?', { initial: ask('who'), pred: V('be'), roles: { theme: YOU } }),
            said('A', 'I am a friend.', { pred: V('be'), roles: { theme: I, attribute: np('friend:noun', 'indefinite') } }),
            said('A', 'Where is the river?', { initial: ask('where'), pred: V('be'), roles: { theme: np('river:noun') } }),
            said('B', 'The river is there.', { pred: V('be'), roles: { theme: np('river:noun'), attribute: { head: 'there:adverb' } } }),
            said('A', 'Can you help me?', { q: 'yesno', pred: { ...V('help'), aux: 'can:particle' }, roles: { agent: YOU, patient: { head: 'pronoun.first_person_singular_object' } } }),
            said('B', 'Yes, I can help you.', { initial: [{ head: 'yes:particle' }], pred: { ...V('help'), aux: 'can:particle' }, roles: { agent: I, patient: { head: 'pronoun.second_person_singular_object' } } }),
            said('A', 'Thank you, child.', { initial: [{ head: 'thanks:particle' }, call('child')] })
        ]
    },
    {
        id: 'at-the-door', title: 'At the door', kind: 'dialogue', voices: { A: 'man', B: 'woman' },
        lines: [
            said('A', 'I am tired.', { pred: V('be'), roles: { theme: I, attribute: cop('tired') } }),
            said('A', 'Can I sleep here?', { q: 'yesno', pred: { ...V('sleep'), aux: 'can:particle' }, roles: { agent: I, adjunct: HERE } }),
            said('B', 'Where do you go?', { initial: ask('where'), pred: V('go'), roles: { agent: YOU } }),
            said('A', 'I go to the river.', { pred: V('go'), roles: { agent: I, oblique: { adp: 'to:adposition', case: 'dative', np: np('river:noun') } } }),
            said('B', 'The road is long, and the night is cold.', { pred: V('be'), roles: { theme: np('road:noun'), attribute: cop('long') }, coord: { conj: 'and:conjunction', frame: { pred: V('be'), roles: { theme: np('night:noun'), attribute: cop('cold') } } } }),
            said('B', 'Enter!', { mood: 'imperative', pred: V('enter') }),
            said('A', 'Thank you, friend.', { initial: [{ head: 'thanks:particle' }, call('friend')] })
        ]
    }
]);

// Resolves the characters of a story: the frames become plain templates (language-independent) and the English text is built
// from the same decisions of the discourse state.
// third: how many words the language has for he, she and it (pronouns.js). Two characters with the same pronoun would be confused, so with one
// word for all of them the noun is repeated more often.
const SAME = { one: { female: 'male', neutral: 'male' }, two: { female: 'male' } };
// A story happened long ago: every past in it is a remote one, for the languages that have it (../morphology/pasts.js).
const longAgo = node => Array.isArray(node) ? node.map(longAgo) : node && typeof node === 'object' ? { ...Object.fromEntries(Object.entries(node).map(([k, v]) => [k, longAgo(v)])), ...(node.tense === 'past' ? { distance: 'remote' } : {}) } : node;

// Lines that may be a clause of a chain (../syntax/chaining.js): an event in the past said by a plain verb with a character as subject. "Then" is
// not needed there, and "once" opens the first one.
const STATES = new Set(['be', 'have', 'live', 'want', 'think', 'love', 'know'].map(v => `${v}:verb`));
const only = (o, keys) => Object.keys(o).every(k => keys.includes(k));
function subjectOfEvent(ln) {
    const { frame, slots } = ln, role = SUBJECT_ROLES.find(r => frame.roles?.[r]), n = /^\$(\d+)$/.exec(typeof frame.roles?.[role] === 'string' ? frame.roles[role] : '')?.[1];
    if (!n || !slots || ln.alt || ln.dem || ![undefined, 'once:adverb', 'then:conjunction'].includes(ln.link)) return null;
    if (!only(frame, ['pred', 'roles', 'tense']) || frame.tense !== 'past' || !only(frame.pred, ['head']) || STATES.has(frame.pred.head)) return null;
    return ln.en.replace(/^(Once|Then) /, '').startsWith(`{${n}} `) ? n : null;
}
// "The fox said that it was happy": the subject of the reported clause is the one who speaks (../syntax/logophor.js).
function markSpeaker(frame, slots) {
    const subject = f => { const role = SUBJECT_ROLES.find(r => f?.roles?.[r]), x = f?.roles?.[role]; return typeof x === 'string' && x[0] === '$' ? slots[x.slice(1) - 1] : null; };
    const reported = frame.quote?.indirect ?? (frame.comp?.conj === 'that:conjunction' ? frame.comp.frame : null), speaker = subject(frame);
    return !!speaker && subject(reported) === speaker;
}

export function compileStory(story, actors = story.actors ?? ACTORS, third = 'three') {
    const state = new DiscourseState(actors, x => SAME[third]?.[x] ?? x);
    return story.lines.map((ln, i) => {
        const id = `${story.id}:${i + 1}`;
        let frame = ln.frame, en = ln.en, enDirect = null, enNoShift = null, alt = null, event = null;
        if (ln.slots) {
            // marks which slots are subjects (they take the subject form of a pronoun); the subject role depends on the voice
            const markWith = (node, kinds) => {
                const mark = n => Array.isArray(n) ? n.map(mark) : n && typeof n === 'object'
                    ? Object.fromEntries(Object.entries(n).map(([k, v]) => [k, k === 'roles' ? Object.fromEntries(Object.entries(v).map(([role, x]) => { if (typeof x === 'string' && /^\$\d+$/.test(x)) kinds[x.slice(1)] = (SUBJECT_OF[n.voice ?? 'active'] ?? SUBJECT).has(role); return [role, x]; })) : mark(v)]))
                    : n;
                return mark(node);
            };
            const kinds = {}, skeleton = markWith(frame, kinds), nps = {}, words = {}, forms = {};
            ln.slots.forEach((key, k) => {
                const a = actors[key], isSubject = kinds[k + 1] ?? false, form = state.refer(key, isSubject);
                forms[k + 1] = form;
                if (form === 'pron') { nps[k + 1] = { head: PRON[a.pron] }; words[k + 1] = EN_PRON[a.pron][isSubject ? 0 : 1]; }
                else if (form === 'def' && ln.dem?.includes(k + 1)) { nps[k + 1] = { head: a.head, dem: 'distal' }; words[k + 1] = `that ${a.en}`; }
                else if (form === 'indef' && a.mass) { nps[k + 1] = { head: a.head }; words[k + 1] = a.en; }   // a mass noun has no indefinite article
                else { nps[k + 1] = { head: a.head, det: form === 'indef' ? 'indefinite' : 'definite' }; words[k + 1] = `${form === 'indef' ? (vowel(a.en) ? 'an' : 'a') : 'the'} ${a.en}`; }
            });
            state.endClause();
            const slotRef = v => typeof v === 'string' && /^\$\d+$/.test(v) ? v.slice(1) : null;
            const fillObject = node => {
                const out = {};
                for (const [k, v] of Object.entries(node)) {
                    const n = slotRef(v);
                    if (k === 'refl' && n) out.refl = actors[ln.slots[n - 1]].pron;
                    else if (k === 'poss' && n) { if (forms[n] === 'pron') out.poss = POSS[actors[ln.slots[n - 1]].pron]; else out.gen = nps[n]; }
                    else out[k] = fill(v);
                }
                return out;
            };
            const fill = node => Array.isArray(node) ? node.map(fill) : node && typeof node === 'object' ? fillObject(node) : typeof node === 'string' && /^\$\d+$/.test(node) ? nps[node.slice(1)] : node;
            // the English of a line; a pronoun takes the subject or the object form according to the roles of that version of the line
            const say = (text, subjects) => text.replace(/\{(\d+)\}/g, (_, n) => forms[n] === 'pron' ? EN_PRON[actors[ln.slots[n - 1]].pron][subjects[n] ? 0 : 1] : words[n])
                .replace(/\{p(\d+)\}/g, (_, n) => forms[n] === 'pron' ? EN_POSS[actors[ln.slots[n - 1]].pron] : `${words[n]}'s`)
                .replace(/\{r(\d+)\}/g, (_, n) => EN_REFL[actors[ln.slots[n - 1]].pron]);
            frame = fill(skeleton);
            en = say(ln.en, kinds);
            const doer = subjectOfEvent(ln);
            if (doer) { const said = say(ln.en.replace(/^(Once|Then) /, ''), kinds).replace(/\.$/, ''), who = say(`{${doer}} `, kinds); event = { subject: ln.slots[doer - 1], number: actors[ln.slots[doer - 1]].pron === 'plural' ? 'plural' : 'singular', said, bare: said.slice(who.length), template: toTemplate(frame) }; }
            if (ln.enDirect) enDirect = say(ln.enDirect, kinds);
            if (ln.enNoShift) { enNoShift = say(ln.enNoShift, kinds); enNoShift = enNoShift[0].toUpperCase() + enNoShift.slice(1); }
            en = en[0].toUpperCase() + en.slice(1);
            if (enDirect) enDirect = enDirect[0].toUpperCase() + enDirect.slice(1);
            if (ln.alt) {   // the same line in the active voice, for languages without the construction of the main line
                const subjectsAlt = {};
                alt = { frame: fill(markWith(ln.alt.frame, subjectsAlt)), en: say(ln.alt.en, subjectsAlt) };
            }
        }
        const build = (fr, text) => { const t = toTemplate(fr); return { id, en: text, ...t, ...(ln.link ? { initial: [{ head: ln.link }, ...(t.initial ?? [])] } : {}) }; };
        const template = build(frame, en), inner = template.quote?.indirect ?? template.comp?.clause;
        if (ln.slots && inner?.S && markSpeaker(ln.frame, ln.slots)) inner.S = { ...inner.S, coref: true };
        if (alt) { alt.en = alt.en[0].toUpperCase() + alt.en.slice(1); alt.template = build(alt.frame, alt.en); }
        return { id, speaker: ln.speaker, en, enDirect, enNoShift, frame, template, alt, ...(event ? { event, link: ln.link } : {}) };
    });
}

const COMPILED = new Map([...STORIES, ...DIALOGUES].map(s => [s.id, compileStory(s)]));
const PLANNED = new WeakMap();   // planned stories are compiled once per story object
const VARIANTS = new WeakMap();  // the same for languages with fewer pronouns
const compiledFor = (story, third) => {
    if (third === 'three') return compiledOf(story);
    if (!VARIANTS.has(story)) VARIANTS.set(story, {});
    return VARIANTS.get(story)[third] ??= compileStory(story, undefined, third);
};
const compiledOf = story => COMPILED.get(story.id) ?? (PLANNED.has(story) ? PLANNED.get(story) : PLANNED.set(story, compileStory(story)).get(story));
export const storyRefs = story => [...new Set(compiledOf(story).flatMap(l => [...templateRefs(l.template), ...(l.alt ? [] : [])]))];

// Which stories a language has, in a seed-dependent order; their words become required. The planner writes a meeting, a quest
// and an event from the seed; one story written by hand (dialogue or narrative, with the constructions of the grammar steps) completes the set.
// `planned` holds the story objects of the planner, which realizeStories needs besides the ids.
export function chooseStories(spec, vocabulary, count = 4) {
    const index = buildIndex(vocabulary), r = rng(`${spec.seed}|stories`);
    const usable = s => storyRefs(s).every(ref => index.resolve(ref));
    const planned = planStories(spec, index).filter(usable);
    const ok = STORIES.filter(usable);
    const ordered = ok.map(s => [r(), s]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const dialogue = planned.find(s => s.kind === 'dialogue') ?? ordered.find(s => s.kind === 'dialogue');
    const picked = [...new Set([dialogue, ...planned, ...ordered])].filter(Boolean).slice(0, count);
    const entries = [...new Set(picked.flatMap(storyRefs))].map(ref => index.resolve(ref)).filter(Boolean);
    return { ids: picked.map(s => s.id), entries, planned: picked.filter(s => s.planned) };
}

// Neighbouring lines joined in a chain where the language has them: at most LONGEST, and with one subject unless the verb tells when it changes. The
// first line keeps its link; the subject is said again only when it changes, in English too.
export function chainLines(lines, chaining) {
    const out = [];
    for (let i = 0; i < lines.length;) {
        const group = [lines[i]];
        while (group.length < LONGEST && lines[i].event) {
            const next = lines[i + group.length];
            if (!next?.event || next.link === 'once:adverb' || (chaining !== 'switch' && next.event.subject !== lines[i].event.subject)) break;
            group.push(next);
        }
        out.push(group.length > 1 ? { ...group[0], alt: null, single: group, ...joined(group) } : lines[i]);
        i += group.length;
    }
    return out;
}
function joined(group) {
    const same = i => i > 0 && group[i].event.subject === group[i - 1].event.subject, last = group.length - 1;
    const clauses = group.map(({ event, template }, i) => {
        const { S, ...rest } = i ? event.template : template;
        return same(i) ? { ...rest, omit: event.number } : { ...rest, S };
    });
    const chain = clauses.slice(0, last).map(({ tense, id, en, ...clause }, i) => ({ same: same(i + 1), clause }));
    const text = group.map(({ event, en }, i) => i === 0 ? en.replace(/\.$/, '') : `${i < last ? ', ' : same(i) ? ' and ' : ', and '}${same(i) ? event.bare : event.said}`).join('');
    return { en: `${text}.`, template: { ...clauses[last], id: group[0].id, en: `${text}.`, chain } };
}

export function realizeStories(lang, ids, planned = [], third = 'three') {
    const out = [];
    const tell = story => {
        const told = story.kind === 'narrative' ? longAgo : t => t;
        const compiled = compiledFor(story, third), line = l => {
            let res = realize(told(l.template), lang), en = l.en;
            if (res.skipped === 'unavailable' && l.alt) { res = realize(told(l.alt.template), lang); en = l.alt.en; }
            if (res.quote === 'direct' && l.enDirect) en = l.enDirect;
            else if (res.noShift && l.enNoShift) en = l.enNoShift;
            return res.skipped ? null : { en, speaker: l.speaker, ...(l.speaker ? { voice: story.voices?.[l.speaker] } : {}), tokens: res.tokens };
        };
        const lines = lang.chaining && story.kind === 'narrative' ? chainLines(compiled, lang.chaining).flatMap(l => line(l) ?? (l.single ?? []).map(line)) : compiled.map(line);
        return lines.every(Boolean) && !!out.push({ id: story.id, title: story.title, kind: story.kind, lines });
    };
    for (const id of ids) { const story = STORIES.find(s => s.id === id) ?? planned.find(s => s.id === id); if (story) tell(story); }
    shuffle([...STORIES.filter(s => s.kind === 'dialogue' && !ids.includes(s.id)), ...DIALOGUES], rng(`${lang.spec.seed}|dialogues`)).some(tell);
    return out;
}
