// The working session of the generator page without the page: it holds the dictionary and the last generated language, and answers requests with
// plain data (HTML strings, texts, summaries). No DOM, so it runs in a web worker (worker.js), in the page itself when workers are not
// available (client.js) and in Node (the tests).
import { VERSION } from '../version.js';
import { generateLanguage } from '../engine.js';
import { vocabularyPrint } from '../code.js';
import { stressOf } from '../ipa.js';
import { generateNames } from '../names.js';
import { languageDocument, toHtml, toMarkdown, lexiconCsv, languageJson, safeName } from '../export.js';
import { describeLanguage } from '../description/describe.js';
import { descriptionHtml, descriptionMarkdown, descriptionWikitext } from '../description/render.js';
import { compose, changeSentence, firstSentence } from '../compose/sentence.js';
import { formHtml, kindHtml, wordListsHtml } from '../compose/form.js';
import { examplesOf, tutorialSteps } from '../compose/examples.js';
import { withWords, findSenses, whyLeftOut, makeable } from '../lexicon/on-request.js';
import { setStress, setShowIpa, writingHtml, writeTextHtml, historyHtml, derivationHtml, semanticsHtml, calendarHtml, numeralsHtml, numberResultHtml, namesHtml, resultHtml, grammarTablesHtml, grammarGuideHtml, grammarTocHtml, abbreviationsHtml, samplesHtml, textsHtml, lexiconHtml, dictionaryHtml, lexiconRows, composedHtml, composedListHtml, composedExamplesHtml, sensesHtml, makeAllHtml, madeWordsHtml } from './render.js';

// What a part of the page shows: name -> (language, options, { full, asked }) => HTML. `full` is the language with the words made on request, `asked` their
// ids. Only what lists the words, or looks one up, uses it: the rest takes the lexicon as a sample and must not change when a word is made.
const VIEWS = {
    description: (l, o) => descriptionHtml(describeLanguage(l, o.writing), { ipa: o.ipa, termLinks: o.termLinks }),
    'grammar-toc': l => grammarTocHtml(l),
    grammar: l => grammarGuideHtml(l) + grammarTablesHtml(l),
    abbreviations: l => abbreviationsHtml(l),
    numerals: l => numeralsHtml(l),
    number: (l, o) => numberResultHtml(l, o.number),
    calendar: l => calendarHtml(l),
    lexicon: (l, o, { full }) => `<div class="card">${lexiconHtml(full.lexicon)}</div>`,
    dictionary: (l, o, { full }) => dictionaryHtml(full.lexicon, o.direction || 'conlang-en', o.query),
    names: (l, o) => namesHtml(generateNames(l, { kind: o.kind, count: o.count, salt: o.salt, scheme: o.scheme }), o.kind),
    semantics: l => semanticsHtml(l),
    derivation: l => derivationHtml(l),
    texts: l => samplesHtml(l) + textsHtml(l),
    writing: (l, o) => writingHtml(l, o.writing.writing, o.writing.direction, o.writing.numerals),
    written: (l, o, { full }) => writeTextHtml(l, o.text, { lexicon: full.lexicon, choice: o.writing.writing, direction: o.writing.direction, pointed: o.pointed, lookup: o.lookup, numerals: o.writing.numerals }),
    history: l => historyHtml(l),
    'compose-words': (l, o, { full }) => wordListsHtml(full),
    'compose-made': (l, o, { full, asked }) => madeWordsHtml(l, full, asked)
};
export const VIEW_NAMES = Object.freeze(Object.keys(VIEWS));

const EXPORTS = {
    html: [(l, o, full) => toHtml(languageDocument(l, VERSION, { ...o.writing, sentences: o.sentences, full })), 'html', 'text/html'],
    md: [(l, o, full) => toMarkdown(languageDocument(l, VERSION, { ...o.writing, sentences: o.sentences, full })), 'md', 'text/markdown'],
    csv: [(l, o, full) => lexiconCsv(full), 'csv', 'text/csv'],
    json: [(l, o, full) => languageJson(l, VERSION, { ...o.writing, sentences: o.sentences, full }), 'json', 'application/json'],
    'description-wiki': [(l, o) => descriptionWikitext(describeLanguage(l, o.writing), o.description), 'wiki.txt', 'text/plain'],
    'description-md': [(l, o) => descriptionMarkdown(describeLanguage(l, o.writing)), 'description.md', 'text/plain']
};

export function createSession() {
    let data = { vocabulary: [], templates: [], derivations: [] }, current = null, full = null, asked = [];
    const language = () => { if (!current) throw new Error('Generate a language first.'); return current; };
    const extended = () => { language(); return full; };
    const extend = ids => { asked = [...new Set(ids)]; full = withWords(current, asked, data.vocabulary, data.derivations); };
    const offered = (senses, text, path) => sensesHtml(senses, e => whyLeftOut(e, current.spec), text, path);
    const actions = {
        // the dictionary and the sentence and derivation files; answers with the fingerprint of the dictionary
        load(p) { data = p; current = full = null; asked = []; return { vocabularyPrint: vocabularyPrint(p.vocabulary) }; },
        generate({ input, branch }) {
            current = generateLanguage(input, data.vocabulary, data.templates, data.derivations, { branch });
            extend([]);
            setStress(stressOf(current));
            return { seed: current.spec.seed, input: current.input, branch: current.family.branch, name: current.name, entries: current.lexicon.length, html: resultHtml(current) };
        },
        // the words made on request (../lexicon/on-request.js): all the ids the page keeps for this language. Answers with how many words that adds, bases included
        words({ ids }) { language(); extend((Array.isArray(ids) ? ids : []).filter(x => typeof x === 'string')); return { added: full.lexicon.length - current.lexicon.length }; },
        'find-words'({ text }) { return offered(findSenses(extended(), data.vocabulary, text, { more: true }), String(text ?? '').trim()); },
        view({ name, options = {} }) {
            if (!VIEWS[name]) throw new Error(`Unknown view "${name}".`);
            setShowIpa(options.ipa);
            return VIEWS[name](language(), options, { full, asked });
        },
        export({ kind, options = {} }) {
            const [build, ext, type] = EXPORTS[kind];
            return { text: build(language(), options, full), type, name: `${safeName(current)}.${ext}` };
        },
        // the composer: a sentence (none: the first one), changed or as it is -> the form, the result, the sentence as it now is
        compose({ sentence, change, options = {} }) {
            const l = extended(), { sentence: next, unknown } = change ? changeSentence(sentence, change, l) : { sentence: sentence ?? firstSentence(l) };
            setShowIpa(options.ipa);
            const made = compose(next, l);
            let offer = made.absent ? makeAllHtml(makeable(l, data.vocabulary, made.absent)) : '';
            if (unknown) {
                const kind = { kind: change.word }, exact = findSenses(l, data.vocabulary, unknown, kind), near = exact.length ? exact : findSenses(l, data.vocabulary, unknown, { ...kind, more: true, limit: 5 });
                made.problems = [`This language has no ${change.word} “${unknown}”${exact.length ? '' : ', and neither has the dictionary; words are added to it in the Vocabulary manager'}.`, ...made.problems.filter(p => !p.startsWith('Choose a'))];
                offer = near.length ? offered(near, unknown, change.path) : '';
            }
            return { sentence: made.sentence, kind: kindHtml(made.sentence), examples: composedExamplesHtml(examplesOf(made.sentence.type, l)), form: formHtml(made.sentence, l), result: composedHtml(made) + offer, text: made.problems.length ? '' : made.text };
        },
        // the examples of one kind of sentence, each with the steps that build it
        'compose-tutorial'({ type, options = {} }) {
            const l = extended();
            setShowIpa(options.ipa);
            return examplesOf(type, l).map(x => ({ english: x.english, sentence: x.sentence, steps: tutorialSteps(x.sentence, l).map(({ sentence, ...step }) => ({ ...step, result: composedHtml(compose(sentence, l)) })) }));
        },
        'compose-example': ({ type, index }) => examplesOf(type, extended())[index]?.sentence ?? null,
        'compose-list'({ sentences, options = {} }) { setShowIpa(options.ipa); const l = extended(); return composedListHtml(sentences.map(x => compose(x, l)).map(x => ({ ...x, offer: x.absent ? makeAllHtml(makeable(l, data.vocabulary, x.absent)) : '' }))); },
        // the lexicon as tab-separated text, for the clipboard
        copy({ ipa }) {
            setShowIpa(ipa);
            const rows = lexiconRows(extended().lexicon);
            return { count: rows.length, text: rows.map(x => [x.word, x.english, x.meta].filter(Boolean).join('\t')).join('\n') };
        }
    };
    return (action, payload) => { if (!Object.hasOwn(actions, action)) throw new Error(`Unknown action "${action}".`); return actions[action](payload); };
}
