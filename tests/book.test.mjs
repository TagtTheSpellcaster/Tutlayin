import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { generateLanguage } from '../src/engine.js';
import { languageDocument, languageJson, toMarkdown, toHtml } from '../src/export.js';
import { toEpub, toMarkdownFiles, PAPERS } from '../src/export/render.js';
import { blocksOf, withoutPage } from '../src/export/blocks.js';
import { zip, crc32 } from '../src/export/zip.js';
import { buildGuide } from '../src/grammar/guide.js';
import { EXAMPLES, examplesOf } from '../src/compose/examples.js';
import { label } from '../src/lexicon/schema.js';
import { esc } from '../src/core/text.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const LANGS = [{ seed: 'b1', genre: 'fey', morphology: 'isolating' }, { seed: 'b2', genre: 'orcish', morphology: 'agglutinative' }, { seed: 'b3', genre: 'sacred', morphology: 'fusional', gender: 'masc-fem' }, { seed: 'b4', morphology: 'fusional', consonants: 'semitic' }];
const SCRIPTS = ['syllabary', 'alphabet', 'abjad', 'abugida'];
const books = LANGS.map((input, i) => { const L = generateLanguage(input, vocabulary, templates, derivations); return { L, doc: languageDocument(L, 'x', { writing: SCRIPTS[i] }) }; });
const section = (doc, title) => doc.sections.find(s => s.title.startsWith(title));
const igts = blocks => blocks.filter(b => b.type === 'igt');

// Enough of an XML reader to find a tag left open, a bare & and an attribute without quotes.
function wellFormed(xml) {
    const open = [], text = xml.replace(/<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>/g, '');
    assert.doesNotMatch(text, /&(?!(amp|lt|gt|quot|#\d+);)/);
    for (const [tag, close, name, rest] of text.matchAll(/<(\/?)([\w:]+)([^>]*)>/g)) {
        if (close) assert.equal(open.pop(), name, tag);
        else { assert.match(rest, /^(\s+[\w:-]+="[^"<]*")*\s*\/?$/, tag); if (!rest.endsWith('/')) open.push(name); }
    }
    assert.deepEqual(open, []);
}

test('book: every example, every sentence and every text is in it, with glosses and pronunciation', () => {
    for (const { L, doc } of books) {
        const universal = igts(section(doc, 'Universal sentences').blocks), special = igts(section(doc, 'Specialised sentences')?.blocks ?? []);
        assert.equal(universal.length + special.length, L.samples.length);
        assert.equal(igts(section(doc, 'Connected texts').blocks).length, L.texts.flatMap(t => t.lines).length);
        assert.equal(igts(section(doc, 'Sentences by kind').blocks).length, Object.keys(EXAMPLES).flatMap(k => examplesOf(k, L)).length);
        const guide = buildGuide(L).sections.flatMap(s => s.topics), inBook = doc.sections.filter(s => s.part === 'Grammar').flatMap(s => s.blocks);
        assert.equal(igts(inBook).length + inBook.filter(b => b.type === 'table').reduce((n, b) => n + b.rows.length, 0), guide.flatMap(t => t.examples).length);
        for (const t of guide) assert.ok(inBook.some(b => b.text === withoutPage(t.text)), t.title);
        for (const b of doc.sections.flatMap(s => igts(s.blocks))) assert.ok(b.native && b.ipa && b.words.length && b.words.every(w => w.seg && w.gloss) && b.english, JSON.stringify(b));
        const known = new Set(section(doc, 'How to read').blocks[1].rows.map(r => r[0].replace('†', '')));
        for (const code of ['1', '3', 'PL']) if (JSON.stringify(doc.sections).includes(`${code}`)) assert.ok(known.size > 5);
    }
});

test('book: the glossary by topic and both dictionaries have every word once', () => {
    for (const { L, doc } of books) {
        const heads = title => section(doc, title).blocks.filter(b => b.type === 'entries').flatMap(b => b.items);
        const forms = L.lexicon.map(e => e.form).sort();
        assert.deepEqual(heads('Glossary').map(x => x.head).sort(), forms);
        assert.deepEqual(section(doc, 'Dictionary').blocks.filter(b => b.type === 'entries').flatMap(b => b.items).map(x => x.head).sort(), forms);
        const english = section(doc, 'Dictionary: English');
        assert.deepEqual(english.blocks.flatMap(b => b.items).map(x => x.text).sort(), forms);
        assert.equal(new Set(english.blocks.map(b => b.letter)).size, english.blocks.length);
        const verb = L.lexicon.find(e => e.id === 'verb.sleep') ?? L.lexicon.find(e => e.pos === 'verb');
        assert.ok(english.blocks.find(b => b.letter === label(verb)[3].toUpperCase()).items.some(x => x.text === verb.form), 'a verb is not under "to"');
    }
});

test('json: the same examples, the glossary by topic and the dictionary both ways', () => {
    for (const { L } of books) {
        const j = JSON.parse(languageJson(L, 'x'));
        assert.equal(j.texts.flatMap(t => t.lines).length, L.texts.flatMap(t => t.lines).length);
        assert.equal(Object.values(j.sentencesByKind).flat().length, Object.keys(EXAMPLES).flatMap(k => examplesOf(k, L)).length);
        assert.equal(j.grammar.flatMap(s => s.topics).length, buildGuide(L).sections.flatMap(s => s.topics).length);
        assert.equal(j.glossary.flatMap(t => t.words).length, L.lexicon.length);
        assert.equal(j.dictionary.toEnglish.length, L.lexicon.length); assert.equal(j.dictionary.fromEnglish.length, L.lexicon.length);
    }
});

test('book: no text speaks of the page, and nothing is left undefined', () => {
    for (const { doc } of books) {
        const md = toMarkdown(doc);
        assert.doesNotMatch(md, /undefined|\[object|NaN/);
        for (const line of md.split('\n')) assert.doesNotMatch(line, /\b(this tab|\w+ tab|hover|toggle|button|settings|the generator)\b|on this page|Each graph|^Check:/i);
    }
    assert.equal(withoutPage('One. See the Writing tab. Two.'), 'One. Two.');
    assert.equal(withoutPage('The word tab means dog. It is in this tab.'), 'The word tab means dog.');
    const b = blocksOf('<div><h4>T &amp; x</h4><p>a<br>b</p><table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>—</td></tr></tbody></table><button>no</button><ul><li>x</li></ul><h4>empty</h4></div>');
    assert.deepEqual(b, [{ type: 'heading', text: 'T & x', level: 1 }, { type: 'para', text: 'a; b' }, { type: 'table', head: ['A'], rows: [['1']] }, { type: 'list', items: ['x'] }]);
});

test('markdown: the script is in pictures of its own, each file used and none missing', () => {
    for (const { doc } of books) {
        const [md, ...images] = toMarkdownFiles(doc, 'lang'), used = new Set([...md.text.matchAll(/\]\((images\/\d+\.svg)\)/g)].map(m => m[1]));
        assert.equal(md.name, 'lang.md'); assert.ok(images.length > 20);
        assert.deepEqual([...used].sort(), images.map(f => f.name).sort());
        for (const f of images) { wellFormed(f.text); assert.match(f.text, /^<svg xmlns=/); assert.doesNotMatch(f.text, /NaN|undefined/); }
        // the links of the contents lead somewhere
        for (const [, id] of md.text.matchAll(/\]\(#([^)]+)\)/g)) assert.ok(md.text.includes(`<a id="${id}"></a>`), id);
        assert.ok(!toMarkdown(doc).includes('images/'));
    }
});

test('epub: the files a reader wants, all well formed and all declared', () => {
    for (const { doc } of books) {
        const files = toEpub(doc, { modified: '2026-01-31T10:20:30Z' }), names = files.map(f => f.name), opf = files.find(f => f.name.endsWith('.opf')).text;
        assert.deepEqual(files[0], { name: 'mimetype', text: 'application/epub+zip' }); assert.ok(names.includes('META-INF/container.xml'));
        for (const f of files) if (/\.(xhtml|opf|ncx|xml)$/.test(f.name)) wellFormed(f.text);
        const declared = [...opf.matchAll(/href="([^"]+)"/g)].map(m => `OEBPS/${m[1]}`);
        assert.deepEqual(declared.sort(), names.filter(n => n.startsWith('OEBPS/') && !n.endsWith('.opf')).sort());
        for (const f of files.filter(x => /OEBPS\/s\d+/.test(x.name))) assert.equal(new RegExp(`href="${f.name.slice(6)}"[^>]*properties="svg"`).test(opf), f.text.includes('<svg'), f.name);
        assert.match(opf, /dcterms:modified">2026-01-31T10:20:30Z</);
        assert.deepEqual(toEpub(doc), toEpub(doc));
    }
});

test('html for printing: the paper asked for, A4 otherwise, and no text under 10 points', () => {
    const { doc } = books[0], html = toHtml(doc, { print: true });
    assert.match(html, /@page\{size:A4;/); assert.match(html, /print\(\)/); assert.doesNotMatch(toHtml(doc), /<script/);
    for (const [id, p] of Object.entries(PAPERS)) assert.ok(toHtml(doc, { paper: id }).includes(`size:${p.size};`));
    const css = /<style>([\s\S]*?)<\/style>/.exec(html)[1], body = Number(/@media print\{body\{font-size:([\d.]+)pt/.exec(css)[1]);
    assert.ok(body >= 11);
    for (const [, size] of css.matchAll(/font-size:([\d.]+)em/g)) assert.ok(size * body >= 10, size);
    const odd = { ...books[0].L, name: '<i>a&b' };
    assert.ok(!toHtml(languageDocument(odd)).includes('<i>a')); assert.ok(html.includes(esc(doc.title)));
});

test('zip: the files come out as they went in, mimetype first and not compressed', async () => {
    assert.equal(crc32(new TextEncoder().encode('123456789')), 0xCBF43926);
    const files = [{ name: 'mimetype', text: 'application/epub+zip' }, { name: 'à/x.txt', text: 'ʃə '.repeat(500) }, { name: 'empty', text: '' }], bytes = await zip(files), v = new DataView(bytes.buffer);
    assert.deepEqual(await zip(files), bytes);
    let at = 0;
    for (const f of files) {
        assert.equal(v.getUint32(at, true), 0x04034B50);
        const method = v.getUint16(at + 8, true), crc = v.getUint32(at + 14, true), size = v.getUint32(at + 18, true), n = v.getUint16(at + 26, true), data = bytes.subarray(at + 30 + n, at + 30 + n + size);
        assert.equal(new TextDecoder().decode(bytes.subarray(at + 30, at + 30 + n)), f.name);
        const out = method ? inflateRawSync(data) : data;
        assert.equal(new TextDecoder().decode(out), f.text); assert.equal(crc32(new Uint8Array(out)), crc);
        if (f.name === 'mimetype') assert.equal(method, 0);
        at += 30 + n + size;
    }
    assert.equal(v.getUint32(at, true), 0x02014B50);
});
