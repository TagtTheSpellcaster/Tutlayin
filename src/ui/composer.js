// The Compose tab: shows the form and the sentence the session makes (../compose/), sends every change to it and keeps "My sentences" in the browser.
import { esc } from '../core/text.js';

const STORE = 'tutlayin-sentences', LIMIT = 500;
const $ = id => document.getElementById(id);

// Saved sentences are structures (../compose/sentence.js), not texts: any language can say them again.
export function readSentences(storage) {
    try { const list = JSON.parse(storage.getItem(STORE) ?? '[]'); return Array.isArray(list) ? list.filter(x => x && typeof x === 'object' && !Array.isArray(x)).slice(0, LIMIT) : []; } catch { return []; }
}
export function writeSentences(storage, list) {
    try { storage.setItem(STORE, JSON.stringify(list.slice(0, LIMIT))); return true; } catch { return false; }
}

// call: the session; say: the message line of the page; ipa: whether the transcription is shown; changed: the saved sentences are not what they were
export function createComposer({ call, say, ipa, changed = () => {} }) {
    let sentence = null, text = '', saved = readSentences(localStorage), turn = 0, waiting = Promise.resolve();
    const options = () => ({ ipa: ipa() });

    function put({ form, result, sentence: next, text: said }) {
        const focus = document.activeElement?.closest?.('#compose-form') ? document.activeElement.id : null;
        sentence = next; text = said ?? '';
        $('compose-form').innerHTML = form; $('compose-result').innerHTML = result;
        $('compose-save').disabled = $('compose-copy').disabled = !text;
        if (focus) $(focus)?.focus({ preventScroll: true });
    }
    // One change after the other: each starts from the sentence the one before has left.
    function send(change = null, from = undefined) {
        const own = turn;
        waiting = waiting.then(async () => {
            if (own !== turn) return;
            const answer = await call('compose', { sentence: from === undefined ? sentence : from, change, options: options() });
            if (own === turn) put(answer);
        }).catch(e => { if (own === turn) $('compose-result').innerHTML = `<div class="error">${esc(e.message)}</div>`; });
        return waiting;
    }
    async function list() {
        const own = turn, html = await call('compose-list', { sentences: saved, options: options() });
        if (own === turn) $('compose-list').innerHTML = html;
    }
    const keep = next => { if (!writeSentences(localStorage, next)) return say('The browser did not save the sentence: its storage is full or switched off.'), false; saved = next; changed(); list(); return true; };

    $('compose-form').addEventListener('change', ev => {
        const { path, word } = ev.target.dataset;
        if (path) send({ path, value: ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value, word });
    });
    $('compose-form').addEventListener('submit', ev => ev.preventDefault());
    $('compose-new').addEventListener('click', () => send(null, null));
    $('compose-save').addEventListener('click', () => {
        if (!sentence || !text) return;
        if (saved.some(x => JSON.stringify(x) === JSON.stringify(sentence))) return say('This sentence is already among yours.');
        if (saved.length >= LIMIT) return say(`No more than ${LIMIT} sentences can be saved.`);
        if (keep([...saved, sentence])) say('Sentence saved in this browser.');
    });
    $('compose-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(text); say('Sentence copied.'); } catch { say('The sentence could not be copied: select it and press Ctrl+C.'); } });
    $('compose-list').addEventListener('click', ev => {
        const b = ev.target.closest('[data-edit],[data-remove]');
        if (!b) return;
        if (b.dataset.edit) { send(null, saved[Number(b.dataset.edit)]); $('compose').scrollIntoView({ block: 'start' }); } else keep(saved.filter((_, i) => i !== Number(b.dataset.remove)));
    });
    return {
        sentences: () => saved,
        // the tab is opened with a language it has not shown yet: the sentence stays, in the new language
        async open() {
            turn++;
            $('compose-words').innerHTML = await call('view', { name: 'compose-words', options: options() });
            $('compose-body').hidden = false; $('compose-empty').hidden = true;
            await Promise.all([send(), list()]);
        }
    };
}
