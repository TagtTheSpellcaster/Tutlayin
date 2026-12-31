// A language saved in a file and opened again. The JSON export (export.js) describes the whole language, for people and other programs; its key `save` holds
// what the generator needs to make the same language again: the options, the branch, the words made on request, the sentences of the composer, the writing
// system chosen and, where the dictionary was edited, the edits. Nothing generated is read back: the language is made anew and then compared with the words
// and sentences in the file (compareWithSaved), so that a difference, possible with another version of the program, is counted and told. Pure, no DOM.
import { VERSION } from './version.js';
import { decodeLanguageCode, normalizeInput } from './code.js';
import { OVERLAY_VERSION, diffVocabulary, overlaySize } from './lexicon/store.js';
import { cleanSentence } from './compose/sentence.js';
import { DIRECTION_MODES, WRITING_TYPES } from './writing/system.js';
import { tokenText } from './syntax/realize.js';
import { withoutMarks } from './speech/pauses.js';          // files saved before 2.8.0 have no punctuation

export const SAVE_FORMAT = 'Tutlayin language', SAVE_VERSION = 1;
export const NO_EDITS = Object.freeze({ version: OVERLAY_VERSION, added: [], modified: [], removed: [] });

const isObject = x => !!x && typeof x === 'object' && !Array.isArray(x);
const list = x => Array.isArray(x) ? x : [];
const strings = x => [...new Set(list(x).filter(s => typeof s === 'string'))];

// base, vocabulary: the dictionary of the program, and the one the language was made with
export function saveBlock(lang, { words = [], sentences = [], writing = 'auto', direction = 'auto', numerals = {}, base = null, vocabulary = null } = {}) {
    const edits = base && vocabulary && base !== vocabulary ? diffVocabulary(base, vocabulary) : null;
    return {
        version: SAVE_VERSION, input: lang.input, branch: lang.family.branch, dictionary: lang.vocabularyPrint, dictionaryEdits: overlaySize(edits) ? edits : null,
        wordsOnRequest: [...words], sentences: [...sentences],
        writing: { type: writing, direction, numerals: { system: numerals.system ?? 'auto', orientation: numerals.orientation ?? 'auto' } }
    };
}

const oneOf = (x, values) => values.includes(x) ? x : 'auto';
// text of a file -> { ok: false, error } or { ok: true, input, branch, words, sentences, writing, version, dictionary, edits, lexicon, samples }.
// edits: null where the file does not say (files older than 2.4.0). Those files have no `save`: what they need is in the code, the lexicon and the sentences.
export function readSaved(text) {
    const fail = error => ({ ok: false, error });
    let data;
    try { data = JSON.parse(String(text).replace(/^\uFEFF/, '')); } catch { return fail('This file is not JSON, or part of it is missing.'); }
    if (!isObject(data) || data.format !== SAVE_FORMAT) return fail('This is not a language saved by Tutlayin (the button “Save language (JSON)” makes one).');
    const s = isObject(data.save) ? data.save : null;
    if (s && !(s.version <= SAVE_VERSION)) return fail('This file was saved by a newer version of Tutlayin, in a format this one does not know.');
    const code = s ? null : decodeLanguageCode(data.languageCode, VERSION);
    if (code && !code.ok) return fail('The file does not say how the language was made.');
    const input = s ? normalizeInput(isObject(s.input) ? s.input : {}) : code.input;
    if (!input.seed) return fail('The file does not say how the language was made: the seed is missing.');
    const w = isObject(s?.writing) ? s.writing : {}, e = s?.dictionaryEdits, saved = list(data.lexicon).filter(x => isObject(x) && typeof x.id === 'string' && typeof x.word === 'string');
    if (e && !(isObject(e) && e.version === OVERLAY_VERSION && [e.added, e.modified, e.removed].every(Array.isArray))) return fail('The edits to the dictionary in this file cannot be read.');
    return {
        ok: true, input, branch: (s ? s.branch : code.branch) === 'sister' ? 'sister' : 'daughter', version: String(data.generator ?? code?.version ?? ''),
        words: s ? strings(s.wordsOnRequest) : saved.filter(x => x.madeOnRequest).map(x => x.id),
        sentences: (s ? list(s.sentences) : list(data.mySentences).map(x => x?.structure)).filter(isObject).map(cleanSentence),
        writing: { type: oneOf(w.type, WRITING_TYPES), direction: oneOf(w.direction, DIRECTION_MODES), numerals: { system: oneOf(w.numerals?.system, ['cistercian', 'cistercian-early']), orientation: oneOf(w.numerals?.orientation, ['vertical', 'horizontal']) } },
        dictionary: typeof s?.dictionary === 'string' ? s.dictionary : null, edits: s ? e ?? NO_EDITS : null,
        lexicon: saved.map(x => [x.id, x.word]), samples: list(data.sentences).filter(isObject).map(x => [String(x.english), String(x.text)])
    };
}

// How the language made again differs from the file: { words, changed, missing, added, sentences, changedSentences, same }
export function compareWithSaved(lang, { lexicon, samples }) {
    const now = new Map(lang.lexicon.map(e => [e.id, e.form])), then = new Map(lexicon), key = (en, text) => `${en}\n${withoutMarks(text)}`;
    const said = new Set(lang.samples.map(s => key(s.english, tokenText(s.tokens))));
    const changed = lexicon.filter(([id, form]) => now.has(id) && now.get(id) !== form).length, missing = lexicon.filter(([id]) => !now.has(id)).length, added = lang.lexicon.filter(e => !then.has(e.id)).length;
    const changedSentences = samples.filter(([en, text]) => !said.has(key(en, text))).length;
    return { words: lexicon.length, changed, missing, added, sentences: samples.length, changedSentences, same: !changed && !missing && !added && !changedSentences };
}
export function comparisonText({ words, changed, missing, added, sentences, changedSentences, same }) {
    if (same) return 'It is the same as in the file, word for word.';
    const parts = [changed && `${changed} of ${words} words have another form`, missing && `${missing} are missing`, added && `${added} are new`, changedSentences && `${changedSentences} of ${sentences} sample sentences are said otherwise or are gone`].filter(Boolean);
    return `It differs from the language in the file: ${parts.join('; ')}.`;
}
