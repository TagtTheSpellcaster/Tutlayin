import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession, VIEW_NAMES } from '../src/ui/session.js';
import { createClient } from '../src/ui/client.js';
import { generateLanguage } from '../src/engine.js';
import { vocabularyPrint } from '../src/code.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const WRITING = { writing: 'auto', direction: 'auto', numerals: { system: 'auto', orientation: 'auto' } };
const OPTIONS = { writing: WRITING, kind: 'person', count: 5, salt: 0, scheme: 'genre', number: 42, text: 'water 12', pointed: true, lookup: true, description: {} };
const input = { seed: 'ses', genre: 'fey' };

test('session: a language is generated, every view and every export answers with plain data', () => {
    const s = createSession();
    assert.throws(() => s('view', { name: 'lexicon' }), /Generate a language first/);
    assert.equal(s('load', { vocabulary, templates, derivations }).vocabularyPrint, vocabularyPrint(vocabulary));
    const L = s('generate', { input, branch: 'daughter' });
    const direct = generateLanguage(input, vocabulary, templates, derivations);
    assert.equal(L.name, direct.name); assert.equal(L.entries, direct.lexicon.length); assert.equal(L.branch, 'daughter');
    assert.doesNotThrow(() => structuredClone(L), 'the summary can cross the border of a worker');
    for (const name of VIEW_NAMES) { const html = s('view', { name, options: OPTIONS }); assert.ok(typeof html === 'string' && html.length > 20 && !/undefined|\[object/.test(html), name); }
    for (const kind of ['epub', 'md']) { const x = s('export', { kind, options: OPTIONS }); assert.ok(x.files.length > 5 && x.files.every(f => f.name && f.text) && x.type, kind); assert.doesNotThrow(() => structuredClone(x)); }
    for (const kind of ['html', 'pdf', 'csv', 'json', 'description-wiki', 'description-md']) { const x = s('export', { kind, options: OPTIONS }); assert.ok(x.text.length > 500 && x.name.includes('.') && x.type, kind); }
    const copy = s('copy', { ipa: false });
    assert.equal(copy.count, L.entries); assert.equal(copy.text.split('\n').length, L.entries);
    assert.equal(s('generate', { input: L.input, branch: 'sister' }).branch, 'sister');
    assert.throws(() => s('view', { name: 'nothing' }), /Unknown view/); assert.throws(() => s('constructor'), /Unknown action/);
});

test('session: the transcription is an option of the request, not a state left behind', () => {
    const s = createSession();
    s('load', { vocabulary, templates, derivations }); s('generate', { input, branch: 'daughter' });
    assert.ok(s('view', { name: 'lexicon', options: { ipa: true } }).includes('class="ipa"'));
    assert.ok(!s('view', { name: 'lexicon' }).includes('class="ipa"'));
});

const fake = answer => () => ({ postMessage(m) { queueMicrotask(() => answer(this, m)); }, terminate() { this.dead = true; } });
const local = async () => (action, payload) => { if (action === 'fail') throw new Error('no'); return `local ${action} ${payload}`; };

test('client: answers of the worker reach the right call, errors reject', async () => {
    const c = createClient({ loadLocal: local, makeWorker: fake((w, m) => w.onmessage({ data: m.action === 'fail' ? { id: m.id, error: 'broken' } : { id: m.id, result: `worker ${m.payload}` } })) });
    assert.deepEqual(await Promise.all([c.call('a', 1), c.call('a', 2)]), ['worker 1', 'worker 2']);
    await assert.rejects(c.call('fail'), /broken/);
    assert.ok(c.inWorker());
});

test('client: without workers, or with a worker that cannot start, the session runs in the page', async () => {
    const none = createClient({ loadLocal: local, makeWorker: () => { throw new Error('no Worker'); } });
    assert.equal(await none.call('a', 1), 'local a 1'); assert.ok(!none.inWorker());
    await assert.rejects(none.call('fail'), /no/);
    let told = false;
    const broken = createClient({ loadLocal: local, makeWorker: fake(w => { if (!told) { told = true; w.onerror({}); } }) });
    assert.deepEqual(await Promise.all([broken.call('a', 1), broken.call('b', 2)]), ['local a 1', 'local b 2']);
    assert.equal(await broken.call('c', 3), 'local c 3');
});

test('client: a worker that dies after it has worked rejects what was asked and says why', async () => {
    let n = 0;
    const c = createClient({ loadLocal: local, makeWorker: fake((w, m) => (n++ ? w.onerror({ message: 'out of memory' }) : w.onmessage({ data: { id: m.id, result: 1 } }))) });
    assert.equal(await c.call('a'), 1);
    await assert.rejects(c.call('b'), /out of memory/);
});
