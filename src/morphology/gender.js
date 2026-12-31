// Grammatical gender: which gender a noun has and why. Two kinds of system, chosen by the seed (Corbett's typology):
//   semantic  meaning alone decides: sex for people and sexed animals, a few semantic fields, one gender for everything else
//   formal    meaning decides for people and sexed animals; for the other nouns the ending of the stem in the mother language decides,
//             a compound follows its head, a loan follows the native words that end like it today, and a few words are exceptions
// The rule works on the mother's forms, so two sister languages agree on the gender of the words they both inherited; when a sound change
// has worn the endings away the gender stays and is no longer visible in the word (as in French).
// Pure and deterministic, no DOM.
import { rng, hashIndex } from '../core/rng.js';

const set = text => new Set(text.split(',').map(x => x.trim()).filter(Boolean));
// Words that name a female or a male being. The dictionary marks sex only on a few entries (tags "female" / "male"), which are used too.
const FEMALE = set('aunt, daughter, grandmother, mother, sister, wife, woman, girl, queen, princess, empress, duchess, baroness, countess, lady, heiress, widow, priestess, nun, abbess, goddess, prophetess, sorceress, witch, enchantress, vestal, niece, seamstress, confidante, kinswoman, stepmother, godmother, bride, bridesmaid, maiden, matron, matriarch, midwife, nursemaid, wet nurse, concubine, lioness, hen, cow, mare, ewe, dragoness, succubus, banshee, sylph, dryad, nymph, naiad, hag, shrew, crone, whore, slut, harlot, strumpet, trollop, wench, tart, hussy, trull, floozy, bawd, hag of the wood');
const MALE = set('brother, father, grandfather, husband, son, uncle, man, boy, king, prince, emperor, duke, baron, count, lord, god, widower, nephew, kinsman, friar, monk, abbot, groom, rooster, bull, incubus, warlock, cuckold, lecher, whoremonger, philanderer');
// People the dictionary does not mark as human.
const PEOPLE = set('citizen, individual, rival, follower, customer, client, companion, commoner, peasant, artisan, craftsman, slave, freedman, victim, prisoner, trader, buyer, seller, supplier, deity, heretic, student, apprentice, warrior, officer, commander, general, captain, mercenary, recruit, veteran, exile, merchant, nomad, shaman, spacefarer, technocrat, theocrat, teacher, musician, singer, composer, hunter, giant, goblin, ogre, orc, troll, vampire, werewolf, werebear, ghoul, centaur, dragon rider, dragonslayer');
const PEOPLE_GROUPS = new Set(['magic/hell_and_devils', 'magic/the_dead', 'nature/fey_folk_and_ways']);
// Marked as human in the dictionary, but names of groups or things.
const NOT_PEOPLE = set("name, army, gang, crew, mob, band, legion of devils, raider band, spy ring, thieves' guild, tribal council, sworn sisterhood, giant's club, giant's boot, giant's cave, will-spirit, wisp");
const NOT_PEOPLE_GROUPS = new Set(['war/organization', 'taboo/vulgar_body', 'taboo/taboo_bodily', 'taboo/taboo_speech', 'taboo/vulgar_things']);

const groupOf = e => `${e.domain}/${e.group}`;
const lastWord = lemma => lemma.replace(/-in-law$/, '').split(/[\s-]/).at(-1);

// 'female' | 'male' | null
export function sexOf(e) {
    if (e.tags?.includes('female')) return 'female';
    if (e.tags?.includes('male')) return 'male';
    if (e.pos !== 'noun' || e.features?.animacy === 'inanimate' || e.domain === 'body' || (e.lemma !== 'concubine' && NOT_PEOPLE_GROUPS.has(groupOf(e))) || NOT_PEOPLE.has(e.lemma)) return null;
    for (const w of [e.lemma, lastWord(e.lemma)]) { if (FEMALE.has(w)) return 'female'; if (MALE.has(w)) return 'male'; }
    return null;
}
export function isPerson(e) {
    if (e.pos !== 'noun' || NOT_PEOPLE.has(e.lemma) || NOT_PEOPLE_GROUPS.has(groupOf(e))) return false;
    return e.features?.animacy === 'human' || PEOPLE.has(e.lemma) || (e.features?.animacy === 'animate' && PEOPLE_GROUPS.has(groupOf(e)));
}

// Semantic fields a semantic system may put into one gender as a whole. [id, label, test]
const inGroups = (...names) => { const s = new Set(names); return e => s.has(e.domain) || s.has(groupOf(e)); };
export const FIELDS = Object.freeze([
    ['plants', 'plants and fruits', inGroups('nature/vegetation', 'nature/plants', 'food/fruit', 'food/vegetable', 'food/nuts_and_seeds')],
    ['sky', 'the sky and the weather', inGroups('nature/celestial', 'nature/weather', 'nature/atmosphere', 'maritime/sea_states_and_weather')],
    ['land', 'land and water', inGroups('nature/landform', 'nature/water', 'nature/land_forms', 'nature/elements_and_land', 'maritime/coast_and_harbour')],
    ['vehicles', 'ships and vehicles', inGroups('transport', 'maritime/vessels')],
    ['ideas', 'qualities and abstract ideas', inGroups('abstract', 'quality')],
    ['arms', 'weapons and tools', inGroups('weapon', 'technology/basic_tool', 'technology/hand_tool', 'technology/agricultural_tool', 'technology/craft_tool', 'craft/tools_general', 'object/craft_tool')],
    ['food', 'food and drink', inGroups('food')],
    ['clothes', 'clothes and ornaments', inGroups('clothing')],
    ['time', 'periods of time', inGroups('time')]
].map(([id, label, test]) => Object.freeze({ id, label, test })));

export const EXCEPTIONS = 0.07;      // share of the simple words of a formal system whose gender the ending does not predict
export const FIELD_MIN = 5;          // nouns a field needs to be a rule
const FIELD_LARGE = 0.03;            // share of the nouns that makes a field large enough to carry a small gender
const FORMAL_SHARE = { fusional: 0.8, agglutinative: 0.4 };

// The system of a language; null without genders. Own random stream. `nouns`: the nouns of its lexicon (a field needs some words to be a rule).
export function chooseGender(spec, nouns = []) {
    if (!spec.genders?.length) return null;
    const r = rng(`${spec.seed}|gender system`);
    const formal = r() < (FORMAL_SHARE[spec.morphology] ?? 0.5), a = r();
    const three = spec.genders.includes('neuter');
    // the gender of whatever no other rule covers: neuter if there is one; otherwise mostly the masculine
    const rest = three ? 'neuter' : a < 0.8 || formal ? 'masculine' : 'feminine';
    if (formal) return { system: 'formal', rest, fields: [] };
    const size = f => nouns.filter(e => f.test(e) && !sexOf(e) && !isPerson(e)).length;
    const pool = FIELDS.map(f => [r(), f, size(f)]).filter(x => x[2] >= FIELD_MIN).sort((x, y) => x[0] - y[0]);
    const other = spec.genders.filter(g => g !== rest);
    // Each small gender starts with a large field, so that it has a fair number of nouns; the other places are open to every field
    // (most fields, plants among them, have only a handful of words in a lexicon). Two fields each, three when there is only one small gender.
    const lead = pool.filter(x => x[2] >= nouns.length * FIELD_LARGE).slice(0, other.length);
    const fields = [...lead, ...pool.filter(x => !lead.includes(x))].map(x => x[1]).slice(0, other.length === 1 ? 3 : 4).map((f, i) => ({ id: f.id, label: f.label, gender: other[i % other.length] }));
    return { system: 'semantic', rest, fields };
}

const lastSound = form => [...form].at(-1);

// Shares the final sounds of the stems out among the genders, the most frequent first, so that every gender gets a fair part of the nouns.
function endingRule(stems, spec) {
    const tally = new Map();
    for (const f of stems) tally.set(lastSound(f), (tally.get(lastSound(f)) ?? 0) + 1);
    const g = spec.genders, target = (g.length === 2 ? [0.52, 0.48] : [0.38, 0.32, 0.30]).map(x => x * stems.length), filled = g.map(() => 0);
    const map = new Map();
    for (const [sound, n] of [...tally].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'))) {
        let best = 0;
        for (let k = 1; k < g.length; k++) if (target[k] - filled[k] > target[best] - filled[best]) best = k;
        if (n < stems.length * 0.01) best = hashIndex(`${spec.seed}|gender ending|${sound}`, g.length);
        map.set(sound, g[best]); filled[best] += n;
    }
    return map;
}

const SEX_GENDER = { female: 'feminine', male: 'masculine' };
// The rules, for one noun: [gender, reason, expected?]. They serve the whole lexicon and a word made later (genderOfNew).
const byMeaning = e => { const sex = sexOf(e); return sex ? [SEX_GENDER[sex], 'sex'] : isPerson(e) ? ['masculine', 'person'] : null; };
function bySystem(e, plan) {
    const field = byMeaning(e) ? null : plan.fields.find(p => FIELDS.find(f => f.id === p.id).test(e));
    return byMeaning(e) ?? (field ? [field.gender, 'field'] : [plan.rest, 'rest']);
}
// form: the mother's
function byEnding(form, derived, endings, plan, spec) {
    const expected = endings.get(lastSound(form)) ?? plan.rest;
    // exceptions hang on the form, so the senses of one word share them; derived words are regular
    const odd = !derived && rng(`${spec.seed}|gender exception|${form}`)() < EXCEPTIONS;
    const others = spec.genders.filter(g => g !== expected);
    return odd ? [others[hashIndex(`${spec.seed}|gender odd|${form}`, others.length)], 'exception', expected] : [expected, 'ending'];
}
// The gender of a noun made after the lexicon (../lexicon/on-request.js). e: the noun with the mother's form; info: what assignGenders returned;
// motherEntry: id -> the entry with the mother's form. -> { gender, genderBy }
export function genderOfNew(e, info, spec, motherEntry) {
    const endings = info.system === 'formal' && new Map(info.endings.map(x => [x.sound, x.gender]));
    const rule = x => {
        if (!endings) return bySystem(x, info);
        const head = x.derivation?.type === 'compound' ? motherEntry(x.derivation.bases[1]) : null;
        return byMeaning(x) ?? (head?.pos === 'noun' ? [rule(head)[0], 'head'] : byEnding(x.form, x.derivation, endings, info, spec));
    };
    const [gender, genderBy] = rule(e);
    return { gender, genderBy };
}

// Gives every noun of the finished lexicon its gender (entry.gender) and the reason (entry.genderBy). `motherLexicon`: the same words with the
// mother's forms and no loans. Returns { lexicon, info }; info is what the pages show.
export function assignGenders(lexicon, motherLexicon, spec) {
    const nouns = lexicon.filter(e => e.pos === 'noun');
    const plan = chooseGender(spec, nouns);
    if (!plan) return { lexicon, info: null };
    const out = new Map();   // id -> [gender, reason, expected?]
    let endings = null, today = null;
    if (plan.system === 'semantic') {
        for (const e of nouns) out.set(e.id, bySystem(e, plan));
    } else {
        // a word that took the place of another one (../history/homonyms.js) has the gender of its own form
        const now = new Map(nouns.filter(e => !e.loan && e.protoForm).map(e => [e.id, e]));
        const byId = new Map(motherLexicon.map(e => { const n = now.get(e.id); return [e.id, n && n.protoForm !== e.form ? { ...e, form: n.protoForm, derivation: n.derivation } : e]; }));
        const plain = motherLexicon.filter(e => e.pos === 'noun' && !byMeaning(e) && e.derivation?.type !== 'compound');
        endings = endingRule(plain.map(e => e.form), spec);
        const inherited = id => {
            if (out.has(id)) return out.get(id);
            const e = byId.get(id);
            const meaning = byMeaning(e);
            const d = e.derivation, head = d?.type === 'compound' ? byId.get(d.bases[1]) : null;
            let result = meaning;
            if (!result && head?.pos === 'noun') result = [inherited(head.id)[0], 'head'];
            if (!result) result = byEnding(e.form, d, endings, plan, spec);
            out.set(id, result);
            return result;
        };
        const native = nouns.filter(e => !e.loan);
        for (const e of native) inherited(e.id);
        // what a speaker of today can hear: the gender most native nouns with this ending have (nouns decided by meaning left out)
        const count = new Map();
        for (const e of native.filter(x => !byMeaning(x))) { const s = lastSound(e.form); if (!count.has(s)) count.set(s, {}); const c = count.get(s), g = out.get(e.id)[0]; c[g] = (c[g] ?? 0) + 1; }
        today = [...count].map(([sound, c]) => { const [gender, n] = spec.genders.map(g => [g, c[g] ?? 0]).sort((a, b) => b[1] - a[1])[0]; const words = Object.values(c).reduce((a, b) => a + b, 0); return { sound, gender, words, share: n / words }; })
            .sort((a, b) => b.words - a.words || a.sound.localeCompare(b.sound, 'en'));
        for (const e of nouns.filter(x => x.loan)) out.set(e.id, byMeaning(e) ?? [today.find(t => t.sound === lastSound(e.form))?.gender ?? plan.rest, 'loan']);
    }
    const result = lexicon.map(e => out.has(e.id) ? { ...e, gender: out.get(e.id)[0], genderBy: out.get(e.id)[1] } : e);
    const tally = key => result.reduce((c, e) => { if (e.gender) c[e[key]] = (c[e[key]] ?? 0) + 1; return c; }, {});
    const words = today?.reduce((n, t) => n + t.words, 0);
    const info = Object.freeze({
        ...plan, nouns: nouns.length, counts: tally('gender'), reasons: tally('genderBy'),
        endings: endings ? [...endings].map(([sound, gender]) => ({ sound, gender })) : null, today,
        predictable: today ? today.reduce((n, t) => n + t.share * t.words, 0) / words : null,
        exceptions: result.filter(e => e.genderBy === 'exception').slice(0, 12).map(e => ({ form: e.form, proto: e.protoForm ?? e.form, lemma: e.lemma, gender: e.gender, expected: out.get(e.id)[2] }))
    });
    return { lexicon: result, info };
}

const listText = list => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
export const posText = e => e.gender ? `${e.pos}, ${e.gender}` : e.pos;

// The rule in plain sentences, used by the guide, the tables, the description and the exports.
export function describeGender(info) {
    if (!info) return [];
    const base = 'Nouns for women and female animals are feminine, nouns for men and male animals masculine; a word for a person whose sex is not stated is masculine.';
    const count = `Nouns by gender: ${Object.entries(info.counts).sort((a, b) => b[1] - a[1]).map(([g, n]) => `${g} ${n}`).join(', ')}.`;
    if (info.system === 'semantic') {
        const byGender = [...new Set(info.fields.map(f => f.gender))].map(g => `${listText(info.fields.filter(f => f.gender === g).map(f => f.label))} are ${g}`);
        return ['The system is semantic: the meaning of a noun decides its gender.', base, ...(byGender.length ? [`By custom ${byGender.join('; ')}.`] : []), `Every other noun is ${info.rest}.`, count];
    }
    return ['The system is semantic for people and sexed animals and formal for the other nouns.', base,
        'The gender of the others was fixed by the last sound of the stem in the mother language; a compound takes the gender of its head, and a loanword that of the native words that end like it.',
        `Today the last sound of such a noun lets one guess its gender ${Math.round(info.predictable * 100)}% of the time.`, count];
}
