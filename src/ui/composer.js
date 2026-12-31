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

// Makes `old` equal to `next` and keeps every element that is in both, so a field keeps the focus and its open list while the form around it changes.
const typing = el => el === document.activeElement && el.matches('input[type=text], input[type=number]') && el.value !== el.defaultValue;
function patch(old, next) {
    if (old.nodeName !== next.nodeName || old.id !== next.id) return old.replaceWith(next);
    if (old.nodeType === Node.TEXT_NODE) { if (old.data !== next.data) old.data = next.data; return; }
    const busy = typing(old);
    for (const { name } of [...old.attributes]) if (!next.hasAttribute(name)) old.removeAttribute(name);
    for (const { name, value } of [...next.attributes]) if (old.getAttribute(name) !== value) old.setAttribute(name, value);
    patchChildren(old, next);
    if (old.nodeName === 'SELECT') old.value = next.value;
    else if (old.nodeName === 'INPUT' && !busy) { old.value = next.defaultValue; old.checked = next.defaultChecked; }
}
function patchChildren(old, next) {
    const now = [...old.childNodes], then = [...next.childNodes];
    then.forEach((n, i) => now[i] ? patch(now[i], n) : old.append(n));
    now.slice(then.length).forEach(n => n.remove());
}
function show(id, html) { const t = document.createElement('template'); t.innerHTML = html; patchChildren($(id), document.importNode(t.content, true)); }

// The tutorial: a dialog that builds the examples of one kind of sentence, a choice at a time (../compose/examples.js).
function createTutorial({ call, say, options }) {
    let examples = [], example = 0, step = 0;
    function draw() {
        const { english, steps } = examples[example], now = steps[step];
        $('tutorial-title').textContent = english;
        $('tutorial-examples').innerHTML = examples.map((x, i) => `<button type="button" class="btn ghost" data-go="${i}" aria-pressed="${i === example}" title="${esc(x.english)}">Example ${i + 1}</button>`).join('');
        $('tutorial-text').innerHTML = now.text; $('tutorial-picture').innerHTML = now.picture; $('tutorial-result').innerHTML = now.result;
        $('tutorial-count').textContent = `Step ${step + 1} of ${steps.length}`;
        const last = example === examples.length - 1 && step === steps.length - 1;
        $('tutorial-previous').disabled = !example && !step;
        $('tutorial-next').textContent = last ? 'Finish' : step === steps.length - 1 ? 'Next example →' : 'Next →';
        $('tutorial-body').scrollTop = 0;
        const target = $('tutorial-picture').querySelector('[data-target]'), body = $('tutorial-body').getBoundingClientRect(), low = target ? target.getBoundingClientRect().bottom - body.bottom : 0;
        if (low > 0) $('tutorial-body').scrollTop = low + 40;
    }
    function go(by) {
        const { steps } = examples[example];
        if (step + by >= 0 && step + by < steps.length) step += by;
        else if (by > 0) { if (example === examples.length - 1) return $('compose-tutorial').close(); example++; step = 0; }
        else { if (!example) return; example--; step = examples[example].steps.length - 1; }
        draw();
    }
    $('tutorial-next').addEventListener('click', () => go(1));
    $('tutorial-previous').addEventListener('click', () => go(-1));
    $('tutorial-close').addEventListener('click', () => $('compose-tutorial').close());
    $('tutorial-examples').addEventListener('click', ev => { const b = ev.target.closest('[data-go]'); if (b) { example = Number(b.dataset.go); step = 0; draw(); $('tutorial-examples').querySelector('[aria-pressed=true]').focus(); } });
    $('compose-tutorial').addEventListener('keydown', ev => { const by = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (by) { ev.preventDefault(); go(by); } });
    return async (type, first = 0) => {
        try { examples = await call('compose-tutorial', { type, options: options() }); } catch (e) { return say('Tutorial error: ' + e.message); }
        if (!examples.length) return say('This language lacks the words of the examples.');
        example = Math.min(first, examples.length - 1); step = 0;
        if (!$('compose-tutorial').open) $('compose-tutorial').showModal();
        draw(); $('tutorial-next').focus();
    };
}

// call: the session; say: the message line of the page; ipa: whether the transcription is shown; changed: the saved sentences are not what they were
export function createComposer({ call, say, ipa, changed = () => {} }) {
    let sentence = null, text = '', saved = readSentences(localStorage), turn = 0, waiting = Promise.resolve();
    const options = () => ({ ipa: ipa() }), tutorial = createTutorial({ call, say, options });

    function put({ kind, examples, form, result, sentence: next, text: said }) {
        const focus = document.activeElement?.closest?.('#compose-form') ? document.activeElement.id : null;
        sentence = next; text = said ?? '';
        show('compose-kind', kind); show('compose-examples', examples); show('compose-parts', form); $('compose-result').innerHTML = result;
        $('compose-save').disabled = $('compose-copy').disabled = !text;
        if (focus && document.activeElement?.id !== focus) $(focus)?.focus({ preventScroll: true });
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
    // A click in a field for a word selects the word, so that typing replaces it and Delete shows the whole list; a part selected by dragging stays.
    $('compose-form').addEventListener('click', ev => {
        const field = ev.target;
        if (field.matches('input[data-word]')) { if (field.selectionStart === field.selectionEnd) field.select(); return; }
        const b = field.closest('[data-example],[data-show]');
        if (!b) return;
        if (b.dataset.show) return tutorial(sentence.type, Number(b.dataset.show));
        call('compose-example', { type: sentence.type, index: Number(b.dataset.example) }).then(s => { if (s) { send(null, s); $('compose').scrollIntoView({ block: 'start' }); } });
    });
    $('compose-tutorial-open').addEventListener('click', () => tutorial(sentence?.type ?? 'statement'));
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
