import test from 'node:test';
import { VOICES } from '../src/speech/voices.js';
import assert from 'node:assert/strict';
import { generateLanguage } from '../src/engine.js';
import { STORIES, DIALOGUES, compileStory } from '../src/discourse/texts.js';
import { textsHtml, historyHtml } from '../src/ui/render.js';
import { historyStory } from '../src/history/story.js';
import { vocabulary, templates, derivations } from './helpers.mjs';

const gen = (seed, extra = {}) => generateLanguage({ seed, ...extra }, vocabulary, templates, derivations);

test('texts: every language gets a dialogue, three more texts (three of the four planned) and one more dialogue, all lines realised, deterministic', () => {
    for (const seed of ['dx1', 'dx2', 'dx3', 'dx4']) {
        const L = gen(seed), again = gen(seed);
        assert.equal(L.texts.length, 5, seed);
        assert.ok(L.texts.slice(0, 4).some(t => t.kind === 'dialogue') && L.texts[4].kind === 'dialogue'); assert.equal(new Set(L.texts.map(t => t.id)).size, 5);
        assert.deepEqual(L.texts.map(t => t.title), again.texts.map(t => t.title));
        for (const t of L.texts) for (const l of t.lines) assert.ok(l.tokens.length >= 1 && l.en, `${t.id}: ${l.en}`);
    }
});

test('texts: the two speakers of a dialogue have two voices, a story none of its own; each dialogue comes up', () => {
    const met = new Set(), seeds = Array.from({ length: 24 }, (_, i) => `dv${i}`);
    for (const s of [...STORIES, ...DIALOGUES].filter(x => x.kind === 'dialogue')) assert.equal(new Set(Object.values(s.voices)).size, 2, s.id);
    for (const [i, seed] of seeds.entries()) {
        const L = gen(seed, { morphology: ['isolating', 'agglutinative', 'fusional'][i % 3] });
        met.add(L.texts[4].id);
        for (const t of L.texts) {
            const voices = new Map(t.lines.map(l => [l.speaker, l.voice]));
            if (t.kind !== 'dialogue') { assert.deepEqual([...voices], [[undefined, undefined]]); continue; }
            assert.equal(voices.size, 2); assert.equal(new Set(voices.values()).size, 2, `${seed} ${t.id}`);
            for (const v of voices.values()) assert.ok(v in VOICES);
            const job = t.id.startsWith('plan:') && t.lines.map(l => l.en.match(/^I am an? (\w+)\.$/)?.[1]).find(Boolean);
            if (['queen', 'woman', 'baker', 'healer'].includes(job)) assert.equal(voices.get('A'), 'woman'); if (job === 'child') assert.equal(voices.get('A'), 'child');
        }
        const html = textsHtml(L); for (const v of new Set(L.texts.flatMap(t => t.lines.map(l => l.voice)).filter(Boolean))) assert.ok(html.includes(`data-voice="${v}"`));
    }
    for (const d of DIALOGUES) assert.ok(met.has(d.id), d.id);
});

test('texts: referring expressions follow the discourse (indefinite, then definite, then pronoun)', () => {
    const lines = compileStory(STORIES.find(s => s.id === 'hunter-wolf')).map(l => l.en);
    assert.equal(lines[0], 'Once a hunter went into the forest.');
    assert.equal(lines[1], 'He saw a wolf.');
    assert.equal(lines[2], 'It was hungry.');
    assert.equal(lines[3], 'The hunter was afraid, but he did not run.');
    assert.equal(lines[4], 'Then the wolf went away.');
    for (const s of STORIES) for (const l of compileStory(s)) assert.ok(!/[{}$]/.test(l.en), l.en);
});

test('texts: pro-drop languages leave out the pronoun subject, others keep it; the card renders', () => {
    for (const seed of ['dx1', 'dx2', 'dx3', 'dx4', 'dx5', 'dx6']) {
        const L = gen(seed), story = L.texts.find(t => t.id === 'hunter-wolf'), hunter = story?.lines[1];
        if (!hunter) continue;
        const words = hunter.tokens.filter(t => t.kind === 'word').length;
        assert.ok(L.syntax.prodrop ? words === 2 : words >= 3, `${seed} prodrop=${L.syntax.prodrop} words=${words}`);
    }
    assert.ok(textsHtml(gen('dx1')).includes('Connected texts'));
});

test('history story and the loans the sister did not take', () => {
    const L = gen('hs1', { genre: 'marine' }), story = historyStory(L);
    assert.ok(story.events.length >= 4 && story.intro && story.outro);
    for (let i = 1; i < story.events.length; i++) assert.ok(story.events[i - 1].years >= story.events[i].years);
    const c = L.history.sister.loanContrast;
    assert.ok(c.length >= 3);
    for (const x of c) assert.ok(x.sister !== x.daughter && x.mother && x.donor);
    const html = historyHtml(L);
    assert.ok(html.includes('History of the language') && html.includes('Loanwords this language took and') && html.includes('did not'));
});
