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
import { setStress, setShowIpa, writingHtml, writeTextHtml, historyHtml, derivationHtml, semanticsHtml, calendarHtml, numeralsHtml, numberResultHtml, namesHtml, resultHtml, grammarTablesHtml, grammarGuideHtml, grammarTocHtml, abbreviationsHtml, samplesHtml, textsHtml, lexiconHtml, dictionaryHtml, lexiconRows, composedHtml, composedListHtml, composedExamplesHtml } from './render.js';

// What a part of the page shows: name -> (language, options) => HTML.
const VIEWS = {
    description: (l, o) => descriptionHtml(describeLanguage(l, o.writing), { ipa: o.ipa, termLinks: o.termLinks }),
    'grammar-toc': l => grammarTocHtml(l),
    grammar: l => grammarGuideHtml(l) + grammarTablesHtml(l),
    abbreviations: l => abbreviationsHtml(l),
    numerals: l => numeralsHtml(l),
    number: (l, o) => numberResultHtml(l, o.number),
    calendar: l => calendarHtml(l),
    lexicon: l => `<div class="card">${lexiconHtml(l.lexicon)}</div>`,
    dictionary: (l, o) => dictionaryHtml(l.lexicon, o.direction || 'conlang-en', o.query),
    names: (l, o) => namesHtml(generateNames(l, { kind: o.kind, count: o.count, salt: o.salt, scheme: o.scheme }), o.kind),
    semantics: l => semanticsHtml(l),
    derivation: l => derivationHtml(l),
    texts: l => samplesHtml(l) + textsHtml(l),
    writing: (l, o) => writingHtml(l, o.writing.writing, o.writing.direction, o.writing.numerals),
    written: (l, o) => writeTextHtml(l, o.text, { choice: o.writing.writing, direction: o.writing.direction, pointed: o.pointed, lookup: o.lookup, numerals: o.writing.numerals }),
    history: l => historyHtml(l),
    'compose-words': l => wordListsHtml(l)
};
export const VIEW_NAMES = Object.freeze(Object.keys(VIEWS));

const EXPORTS = {
    html: [(l, o) => toHtml(languageDocument(l, VERSION, { ...o.writing, sentences: o.sentences })), 'html', 'text/html'],
    md: [(l, o) => toMarkdown(languageDocument(l, VERSION, { ...o.writing, sentences: o.sentences })), 'md', 'text/markdown'],
    csv: [l => lexiconCsv(l), 'csv', 'text/csv'],
    json: [(l, o) => languageJson(l, VERSION, { ...o.writing, sentences: o.sentences }), 'json', 'application/json'],
    'description-wiki': [(l, o) => descriptionWikitext(describeLanguage(l, o.writing), o.description), 'wiki.txt', 'text/plain'],
    'description-md': [(l, o) => descriptionMarkdown(describeLanguage(l, o.writing)), 'description.md', 'text/plain']
};

export function createSession() {
    let data = { vocabulary: [], templates: [], derivations: [] }, current = null;
    const language = () => { if (!current) throw new Error('Generate a language first.'); return current; };
    const actions = {
        // the dictionary and the sentence and derivation files; answers with the fingerprint of the dictionary
        load(p) { data = p; current = null; return { vocabularyPrint: vocabularyPrint(p.vocabulary) }; },
        generate({ input, branch }) {
            current = generateLanguage(input, data.vocabulary, data.templates, data.derivations, { branch });
            setStress(stressOf(current));
            return { seed: current.spec.seed, input: current.input, branch: current.family.branch, name: current.name, entries: current.lexicon.length, html: resultHtml(current) };
        },
        view({ name, options = {} }) {
            if (!VIEWS[name]) throw new Error(`Unknown view "${name}".`);
            setShowIpa(options.ipa);
            return VIEWS[name](language(), options);
        },
        export({ kind, options = {} }) {
            const [build, ext, type] = EXPORTS[kind];
            return { text: build(language(), options), type, name: `${safeName(current)}.${ext}` };
        },
        // the composer: a sentence (none: the first one), changed or as it is -> the form, the result, the sentence as it now is
        compose({ sentence, change, options = {} }) {
            const l = language(), { sentence: next, unknown } = change ? changeSentence(sentence, change, l) : { sentence: sentence ?? firstSentence(l) };
            setShowIpa(options.ipa);
            const made = compose(next, l);
            if (unknown) made.problems = [`This language has no ${change.word} “${unknown}”.`, ...made.problems.filter(p => !p.startsWith('Choose a'))];
            return { sentence: made.sentence, kind: kindHtml(made.sentence), examples: composedExamplesHtml(examplesOf(made.sentence.type, l)), form: formHtml(made.sentence, l), result: composedHtml(made), text: made.problems.length ? '' : made.text };
        },
        // the examples of one kind of sentence, each with the steps that build it
        'compose-tutorial'({ type, options = {} }) {
            const l = language();
            setShowIpa(options.ipa);
            return examplesOf(type, l).map(x => ({ english: x.english, sentence: x.sentence, steps: tutorialSteps(x.sentence, l).map(({ sentence, ...step }) => ({ ...step, result: composedHtml(compose(sentence, l)) })) }));
        },
        'compose-example': ({ type, index }) => examplesOf(type, language())[index]?.sentence ?? null,
        'compose-list'({ sentences, options = {} }) { setShowIpa(options.ipa); return composedListHtml(sentences.map(x => compose(x, language()))); },
        // the lexicon as tab-separated text, for the clipboard
        copy({ ipa }) {
            setShowIpa(ipa);
            const rows = lexiconRows(language().lexicon);
            return { count: rows.length, text: rows.map(x => [x.word, x.english, x.meta].filter(Boolean).join('\t')).join('\n') };
        }
    };
    return (action, payload) => { if (!Object.hasOwn(actions, action)) throw new Error(`Unknown action "${action}".`); return actions[action](payload); };
}
