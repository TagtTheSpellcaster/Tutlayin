// Generator page controller: reads the form, asks the session (session.js, in a worker) for the language and for the parts of the page.
// The parts are made when they are first looked at, not when the language is generated.
import { VERSION } from '../version.js';
import { NAME_KINDS, PERSON_SCHEMES } from '../names.js';
import { loadVocabulary } from './vocabulary-store.js';
import { createClient } from './client.js';
import { createComposer } from './composer.js';
import { createListener } from './listen.js';
import { decodeLanguageCode } from '../code.js';
import { readSaved, comparisonText } from '../save.js';
import { overlaySize } from '../lexicon/store.js';
import { zip } from '../export/zip.js';
import { esc, uniq } from '../core/text.js';
import { CLUSTER_SETS, CLUSTER_LABELS, EXPANSIONS, EXPANSION_KEYS } from '../phonology/models.js';
import { GENRES, GENRE_IDS } from '../genres.js';
import { orderFrom } from '../spec.js';
import { initTheme } from './theme.js';
import { addIcons } from './icons.js';
import { phonotacticInfoHtml } from './render.js';

const $ = id => document.getElementById(id);
const FILTERS = ['culture', 'biome', 'era'];
const say = text => { if ($('message')) $('message').textContent = text; };

const { call } = createClient();
let listener = null;         // the buttons that say a word or a sentence
let composer = null;         // the Compose tab; it is made when the page starts
let vocabulary = [];
let print = '';              // fingerprint of the vocabulary
let localEdits = 0;          // how many edits of the user it has
let current = null;          // summary of the last generated language: { seed, input, branch, name, entries, edits }; edits: those of the dictionary of a file (../save.js), or null

const selected = id => { const e = $(id); return e ? [...e.selectedOptions].map(o => o.value).filter(Boolean) : []; };

// Nothing checked = model default; "none" = no clusters; otherwise the checked sets.
const checkedClusters = position => [...document.querySelectorAll(`input[name="${position}-clusters"]:checked`)].map(i => i.value);

// Expanded letters: the boxes show the genre's choice, so nothing checked means "no expanded letters", not "ask the genre".
const scriptBoxes = () => [...document.querySelectorAll('input[name="script"]')];
const checkedScript = () => { const on = scriptBoxes().filter(b => b.checked).map(b => b.value); return on.length ? on : ['none']; };
const setScript = (groups = []) => { for (const b of scriptBoxes()) b.checked = groups.includes(b.value); };

function readInput() {
    const v = id => $(id)?.value;
    return {
        culture: selected('culture'), biome: selected('biome'), era: selected('era'),
        vowels: v('vowels'), consonants: v('consonants'), mean: v('mean'), seed: $('seed')?.value.trim(),
        order: v('word-order'), morphology: v('morphology'), articles: v('articles'), plural: v('plural'), number: v('number'),
        gender: v('gender'), relations: v('relations'), caseSystem: v('case-system'), adjPosition: v('adj-position'),
        genre: v('genre'),
        numerals: v('numeral-system'), numeralVariant: v('numeral-variant'), classifiers: v('classifiers'), numeralPosition: v('numeral-position'),
        onsetClusters: checkedClusters('onset'), codaClusters: checkedClusters('coda'), maxCluster: v('max-cluster'),
        script: checkedScript()
    };
}

function populateFilters() {
    for (const id of FILTERS) {
        const el = $(id);
        if (!el) continue;
        const values = uniq(vocabulary.flatMap(e => e[id])).sort((a, b) => a.localeCompare(b));
        el.innerHTML = '<option value="">Any</option>' + values.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
    }
}

// the writing system chosen in the Writing tab is the one that is saved
const numeralOptions = () => ({ system: $('writing-numerals')?.value ?? 'auto', orientation: $('writing-stave')?.value ?? 'auto' });
const writingOptions = () => ({ writing: $('writing-type')?.value ?? 'auto', direction: $('writing-direction')?.value ?? 'auto', numerals: numeralOptions() });
const descOptions = () => ({ pageLinks: $('desc-page-links')?.checked, termLinks: $('desc-term-links')?.checked, infobox: $('desc-template')?.checked ? 'template' : 'table' });

async function download({ text, files, type, name }) {
    const url = URL.createObjectURL(files ? new Blob([await zip(files)], { type }) : new Blob([text], { type: `${type};charset=utf-8` }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say(`Exported ${name}.`);
}
async function exportAs(kind) {
    if (!current) return say('Generate a language first.');
    // the window for printing is opened at once, while the click still counts as the user's; the browser itself makes the PDF
    const sheet = kind === 'pdf' ? window.open('', '_blank') : null;
    if (sheet) { sheet.document.title = 'Tutlayin'; sheet.document.body.textContent = 'Preparing the grammar…'; }
    say('Preparing the file…');
    try {
        const made = await call('export', { kind, options: { writing: writingOptions(), description: descOptions(), sentences: composer.sentences(), paper: $('paper')?.value, modified: `${new Date().toISOString().slice(0, 19)}Z` } });
        if (sheet) {
            const url = URL.createObjectURL(new Blob([made.text], { type: 'text/html;charset=utf-8' }));
            sheet.location.replace(url);
            setTimeout(() => URL.revokeObjectURL(url), 60000);
            return say('The grammar is in a new tab: in the print window choose “Save as PDF”.');
        }
        await download(made);
        if (kind === 'pdf') say(`The browser did not open the tab for printing: ${made.name} was downloaded instead. Open it and print it as PDF.`);
    } catch (e) { sheet?.close(); say('Export error: ' + e.message); }
}

let nameSalt = 0;
// The parts of the page that show the language. panel: the tab or sub-tab they are in; options: what the session needs to know.
const PARTS = [
    { id: 'description-output', panel: 'description', view: 'description', options: () => ({ writing: writingOptions(), termLinks: $('desc-term-links')?.checked }) },
    { id: 'grammar-toc', panel: 'grammar', view: 'grammar-toc', keepClass: true },
    { id: 'grammar-output', panel: 'grammar', view: 'grammar' },
    { id: 'numerals-output', panel: 'grammar', view: 'numerals', after: () => updateNumberResult() },
    { id: 'calendar-output', panel: 'grammar', view: 'calendar' },
    { id: 'grammar-abbreviations', panel: 'grammar', view: 'abbreviations', className: 'gram-section' },
    { id: 'lexicon-output', panel: 'lex-words', view: 'lexicon' },
    { id: 'dictionary-output', panel: 'lex-dictionary', view: 'dictionary', options: () => ({ direction: $('dictionary-direction')?.value, query: $('dictionary-search')?.value }) },
    { id: 'names-output', panel: 'lex-names', view: 'names', options: () => ({ kind: $('names-kind').value, count: Number($('names-count').value) || 20, salt: nameSalt, scheme: $('names-scheme').value }) },
    { id: 'semantics-output', panel: 'lex-semantics', view: 'semantics' },
    { id: 'derivation-output', panel: 'lex-derivation', view: 'derivation' },
    { id: 'sample-sentences-output', panel: 'texts', view: 'texts' },
    { id: 'writing-output', panel: 'writing', view: 'writing', options: () => ({ writing: writingOptions() }), after: () => { if ($('write-output')?.innerHTML) renderWrittenText(); } },
    { id: 'history-output', panel: 'history', view: 'history' }
];
const partOf = id => PARTS.find(p => p.id === id);
const ready = new Set();       // ids of the parts that show the current language with the current options
const asked = new Map();       // element id -> number of the last request; an older answer that arrives late is dropped

// Asks for a piece of HTML and puts it into the element, unless something newer was asked for the same element meanwhile.
async function fill(id, view, options = {}) {
    const n = (asked.get(id) ?? 0) + 1;
    asked.set(id, n);
    let html;
    try { html = await call('view', { name: view, options: { ipa: $('show-ipa')?.checked, ...options } }); } catch (e) { html = `<div class="error">${esc(e.message)}</div>`; }
    if (asked.get(id) !== n || !$(id)) return false;
    $(id).innerHTML = html;
    return true;
}
const isShown = panel => { const p = $(panel); return !!p?.classList.contains('active') && (!p.classList.contains('sub-panel') || !!p.closest('.tab-panel')?.classList.contains('active')); };
async function show(part) {
    if (!current || ready.has(part.id)) return;
    ready.add(part.id);
    if (await fill(part.id, part.view, part.options?.())) {
        if (!part.keepClass) $(part.id).className = part.className ?? '';
        part.after?.();
    }
}
// The composer is no fixed view: it keeps its sentence from one language to the next.
let composing = false;
function showComposer() { if (current && !composing && isShown('compose')) { composing = true; composer.open().catch(e => { composing = false; say('Composer error: ' + e.message); }); } }
const showParts = () => { PARTS.filter(p => isShown(p.panel)).forEach(show); showComposer(); };
// An option of a part changed: made again now if it is on screen, otherwise when it is opened.
function refresh(...ids) {
    for (const id of ids) ready.delete(id);
    showParts();
}
// A new language (or another transcription): nothing on the page is valid any more.
function invalidate(waitText = 'Preparing…') {
    ready.clear(); composing = false;
    for (const p of PARTS) {
        asked.set(p.id, (asked.get(p.id) ?? 0) + 1);
        if (p.keepClass) { $(p.id).innerHTML = ''; continue; }
        $(p.id).className = 'empty'; $(p.id).textContent = waitText;
    }
}

function updateNumberResult() {
    if (current && $('numeral-result')) fill('numeral-result', 'number', { number: Number($('numeral-input').value) });
}
function renderWrittenText() {
    const out = $('write-output');
    if (!out) return;
    if (!current) { out.innerHTML = '<p class="sub">Generate a language first.</p>'; return; }
    fill('write-output', 'written', { text: $('write-input').value, writing: writingOptions(), pointed: $('write-pointed').checked, lookup: $('write-lookup').checked });
}

function render(lang) {
    nameSalt = 0;
    const box = $('generation-output');
    box.className = 'result';
    box.innerHTML = lang.html;
    $('copy-code')?.addEventListener('click', async () => {
        const text = $('language-code').value;
        try { await navigator.clipboard.writeText(text); say('Language code copied.'); } catch { $('language-code').select(); say('Select the code and copy it (Ctrl+C).'); }
    });
    $('language-code')?.addEventListener('focus', ev => ev.target.select());
    $('make-sister')?.addEventListener('click', () => otherBranch('sister'));
    $('make-first')?.addEventListener('click', () => otherBranch('daughter'));
    $('keep-seed')?.addEventListener('click', () => { $('seed').value = lang.seed; say('Seed copied into the Seed field.'); });
    box.querySelectorAll('[data-export]').forEach(b => b.addEventListener('click', () => exportAs(b.dataset.export)));
    invalidate();
    showParts();
}

// Form controls by input key (the keys of the language code); used to put a code back into the form.
const CONTROL_IDS = { vowels: 'vowels', consonants: 'consonants', mean: 'mean', order: 'word-order', morphology: 'morphology', articles: 'articles', plural: 'plural', number: 'number', gender: 'gender', relations: 'relations', caseSystem: 'case-system', adjPosition: 'adj-position', numerals: 'numeral-system', numeralVariant: 'numeral-variant', classifiers: 'classifiers', numeralPosition: 'numeral-position', maxCluster: 'max-cluster' };
function applyInput(input) {
    const setValue = (id, value) => { const e = $(id); if (e) { e.value = value ?? ''; e.dispatchEvent(new Event('change')); e.dispatchEvent(new Event('input')); } };
    // the genre first: it fills in the other controls, which the code then overwrites
    const genre = input.genre ?? 'none';
    if ($('genre')) { $('genre').value = genre; applyGenre(genre); }
    for (const id of FILTERS) { const e = $(id); if (e) for (const o of e.options) o.selected = (input[id] ?? []).includes(o.value); }
    for (const [key, id] of Object.entries(CONTROL_IDS)) setValue(id, input[key]);
    for (const position of ['onset', 'coda']) {
        const wanted = input[`${position}Clusters`] ?? [];
        for (const box of document.querySelectorAll(`input[name="${position}-clusters"]`)) box.checked = wanted.includes(box.value);
    }
    setScript(input.script ?? GENRES[genre]?.sound.script);   // a code without the option (before 1.41.1) means the genre's choice
    if ($('seed')) $('seed').value = input.seed ?? 'auto';
}

// One language at a time: what is asked while another is being made waits, and only the last request counts.
let busy = false, queued = null;
function setBusy(on) {
    busy = on;
    for (const id of ['generate', 'regenerate', 'load-code', 'open-language', 'make-sister', 'make-first']) if ($(id)) $(id).disabled = on;
    document.body.setAttribute('aria-busy', String(on));
}
async function generate(keepSeed = false, branch = 'daughter') {
    const input = readInput();
    if (keepSeed === true && current) input.seed = current.seed;   // same language, another numeral choice
    await run({ input, branch, edits: keepSeed === true ? current?.edits ?? null : null });
}
// job: { input, branch, edits, words }; words: made on request according to the file the language comes from
async function run(job) {
    if (busy) { queued = job; return; }
    setBusy(true);
    listener.stop();
    say('Generating…');
    while (job) {
        try {
            const lang = await call('generate', { input: job.input, branch: job.branch, edits: job.edits });
            if (!queued) {
                await composer.restore(lang, job.words);
                current = { ...lang, edits: job.edits };
                render(lang);
                say(`Generated ${lang.entries} entries.`);
            }
        } catch (e) {
            console.error(e);
            say('Generation error: ' + e.message);
            const box = $('generation-output');
            box.className = 'result';
            box.innerHTML = `<div class="error">${esc(e.message)}</div>`;
        }
        job = queued; queued = null;
    }
    setBusy(false);
}

// The sister (or the first language again) of the language on screen: same seed and options, the form is put back as they were.
function otherBranch(branch) {
    if (!current) return;
    applyInput(current.input);
    run({ input: readInput(), branch, edits: current.edits });
}

async function loadCode() {
    const msg = $('code-message');
    const result = decodeLanguageCode($('code-input')?.value, VERSION, print);
    if (!result.ok) { if (msg) msg.textContent = result.error; return; }
    applyInput(result.input);
    if (msg) msg.textContent = '';
    await generate(false, result.branch);
    if (msg) msg.textContent = result.warning ?? `Code loaded (${result.branch === 'sister' ? 'sister language' : 'first language'}).`;
}

// A language saved with "Save language (JSON)" (../save.js). Its sentences join those of this browser, nothing is deleted; its dictionary is used for it only.
async function openFile(file) {
    const msg = text => { $('open-message').textContent = text; };
    const saved = readSaved(await file.text());
    if (!saved.ok) return msg(saved.error);
    msg('Opening…');
    applyInput(saved.input);
    const { type, direction, numerals } = saved.writing;
    for (const [id, value] of [['writing-type', type], ['writing-direction', direction], ['writing-numerals', numerals.system], ['writing-stave', numerals.orientation]]) if ($(id)) $(id).value = value;
    const kept = composer.addSentences(saved.sentences), edits = saved.edits && saved.dictionary !== print ? saved.edits : null, before = current;
    await run({ input: saved.input, branch: saved.branch, edits, words: saved.words });
    if (!current || current === before) return msg('The language could not be made again.');
    const opened = current, result = await call('compare', { lexicon: saved.lexicon, samples: saved.samples });
    if (current !== opened) return;
    msg([`Opened ${opened.name}.`, comparisonText(result),
        !result.same && saved.version !== VERSION ? `The file was made with version ${saved.version || 'unknown'}; this program is version ${VERSION}.` : '',
        edits && (overlaySize(edits) || localEdits) ? 'It uses the dictionary of the file; yours has not changed.' : '',
        kept ? '' : 'Some of its sentences were not kept: the browser has no room for them.'].filter(Boolean).join(' '));
}

function randomize() {
    if ($('genre')) {
        const pool = ['none', ...GENRE_IDS];
        $('genre').value = pool[Math.floor(Math.random() * pool.length)];
        applyGenre($('genre').value);
    }
    if (!$('genre') || $('genre').value === 'none') for (const id of FILTERS) {
        const e = $(id);
        if (e && e.options.length > 1) e.value = [...e.options].slice(1)[Math.floor(Math.random() * (e.options.length - 1))].value;
    }
    for (const id of $('genre')?.value && $('genre').value !== 'none' ? [] : ['vowels', 'consonants', 'morphology', 'adj-position', 'articles', 'plural', 'number', 'gender', 'relations']) {
        const e = $(id);
        if (e?.options.length) e.value = e.options[Math.floor(Math.random() * e.options.length)].value;
    }
    // the orders are as frequent as in the languages of the world, not all alike
    if ($('word-order') && !($('genre')?.value && $('genre').value !== 'none')) $('word-order').value = orderFrom(Math.random());
    $('relations')?.dispatchEvent(new Event('change'));
    if ($('mean') && !($('genre')?.value && $('genre').value !== 'none')) { $('mean').value = (1 + Math.random() * 2.5).toFixed(1); $('mean').dispatchEvent(new Event('input')); }
    if ($('seed')) $('seed').value = 'auto';
    $('consonants')?.dispatchEvent(new Event('change'));
}

// quick profiles for the culture / biome / era selectors
const PRESETS = {
    historical: { era: 'medieval' }, fantasy: { culture: 'shamanic', era: 'medieval' }, modern: { era: 'modern' }, scifi: { culture: 'technocratic', era: 'futuristic' }
};

function preset(type) {
    const p = PRESETS[type];
    if (!p) return;
    for (const id of FILTERS) if ($(id)) $(id).value = p[id] || '';
}

function installMeanSlider() {
    const mean = $('mean');
    if (!mean) return;
    mean.type = 'range'; mean.min = '1'; mean.max = '5'; mean.step = '0.1';
    const label = mean.closest('.field')?.querySelector('label[for="mean"]');
    if (label && !label.querySelector('.mean-value')) {
        const value = document.createElement('span');
        value.className = 'mean-value';
        value.style.cssText = 'float:right;color:var(--text);font-variant-numeric:tabular-nums';
        label.appendChild(value);
    }
    const update = () => {
        const display = label?.querySelector('.mean-value');
        if (display) display.textContent = (Number(mean.value) || 2.2).toFixed(1);
    };
    mean.addEventListener('input', update);
    update();
}

function installPhonotacticInfo() {
    const select = $('consonants');
    const grid = select?.closest('.compact-grid');
    if (!select || !grid) return;
    const label = select.closest('.field')?.querySelector('label[for="consonants"]');
    if (label) label.textContent = 'Phonotactic pattern';
    const info = document.createElement('div');
    info.className = 'phonotactic-info';
    info.style.cssText = 'grid-column:1 / -1;margin-top:0;padding-top:8px;border-top:1px solid var(--line);color:var(--muted);font-size:11px;line-height:1.45';
    const seedField = [...grid.querySelectorAll(':scope > .field')].find(f => f.querySelector('#seed'));
    (seedField || grid.lastElementChild).insertAdjacentElement('afterend', info);
    const refresh = () => { info.innerHTML = phonotacticInfoHtml(select.value, Number($('mean')?.value) || 2.2); };
    select.addEventListener('change', refresh);
    $('mean')?.addEventListener('input', refresh);
    refresh();
}

function installClusterControls() {
    const seed = $('seed')?.closest('.field');
    if (!seed) return;
    const box = document.createElement('div');
    box.className = 'cluster-controls';
    const group = (position, title) => {
        const items = [['none', 'None'], ...Object.keys(CLUSTER_SETS[position]).map(k => [k, CLUSTER_LABELS[k] ?? k])];
        return `<fieldset class="cluster-group" data-position="${position}"><legend>${title}</legend>${items.map(([value, text]) => `<label class="cluster-option"><input type="checkbox" name="${position}-clusters" value="${esc(value)}"> ${esc(text)}</label>`).join('')}</fieldset>`;
    };
    box.innerHTML = `${group('onset', 'Onset clusters (word-initial)')}${group('coda', 'Coda clusters (word-final)')}<div class="field"><label for="max-cluster">Maximum cluster length</label><select id="max-cluster"><option value="3" selected>3 consonants</option><option value="2">2 consonants</option></select></div><div class="sub cluster-hint">Nothing checked = default of the consonant model. Sets that use consonants outside the model are skipped.</div><fieldset class="script-controls"><legend>Expanded letters</legend><div class="script-options">${EXPANSION_KEYS.map(k => `<label class="cluster-option"><input type="checkbox" name="script" value="${esc(k)}"> ${esc(EXPANSIONS[k].label)}</label>`).join('')}</div></fieldset><div class="sub cluster-hint">Two or three letters of each checked group join the alphabet, if the language has their base letter. Nothing checked = no expanded letters.</div>`;
    seed.insertAdjacentElement('afterend', box);
    box.addEventListener('change', ev => {
        const input = ev.target;
        if (input.type !== 'checkbox' || input.name === 'script') return;
        const same = [...box.querySelectorAll(`input[name="${input.name}"]`)];
        if (input.checked && input.value === 'none') same.forEach(i => { if (i !== input) i.checked = false; });
        else if (input.checked) same.find(i => i.value === 'none').checked = false;
    });
}

// Form control ids for each genre option.
const GRAMMAR_CONTROLS = { morphology: 'morphology', articles: 'articles', order: 'word-order', plural: 'plural', number: 'number', gender: 'gender', relations: 'relations', caseSystem: 'case-system', adjPosition: 'adj-position' };
const SOUND_CONTROLS = { consonants: 'consonants', vowels: 'vowels', mean: 'mean', maxCluster: 'max-cluster' };

// Fills the grammar and sound controls with the genre's defaults; the user can change any of them afterwards.
const autoProfile = {};   // last value the genre put into each selector
function applyGenre(id) {
    const g = GENRES[id];
    const info = $('genre-info');
    if (info) info.textContent = g ? g.summary : 'No genre: every option is chosen by hand and the vocabulary is not weighted.';
    // culture / biome / era chosen by the genre; selectors the user changed by hand are kept unless the genre names one
    for (const key of FILTERS) {
        const el = $(key);
        if (!el) continue;
        const wanted = g?.profile[key] ?? '';
        if (wanted || el.value === autoProfile[key]) el.value = wanted;
        autoProfile[key] = wanted;
    }
    if (!g) return;
    const set = (control, value, eventName = 'change') => { const e = $(control); if (e && value !== undefined) { e.value = String(value); e.dispatchEvent(new Event(eventName)); } };
    const order = ['morphology', 'articles', 'order', 'plural', 'number', 'gender', 'relations', 'caseSystem', 'adjPosition'];
    for (const key of order) set(GRAMMAR_CONTROLS[key], g.grammar[key]);
    for (const [key, control] of Object.entries(SOUND_CONTROLS)) set(control, g.sound[key], key === 'mean' ? 'input' : 'change');
    for (const [position, list] of [['onset', g.sound.onsetClusters], ['coda', g.sound.codaClusters]]) {
        for (const box of document.querySelectorAll(`input[name="${position}-clusters"]`)) box.checked = !!list?.includes(box.value);
    }
    setScript(g.sound.script);
    $('consonants')?.dispatchEvent(new Event('change'));
}

function installGenreControls() {
    const controls = document.querySelector('.controls');
    if (!controls) return;
    const section = document.createElement('section');
    section.className = 'section genre-section';
    section.innerHTML = `<h2>Language genre</h2><div class="genre-row"><div class="field"><label for="genre">Genre</label><select id="genre"><option value="none">None (free choice)</option>${GENRE_IDS.map(id => `<option value="${esc(id)}">${esc(GENRES[id].label)}</option>`).join('')}</select></div><div class="sub genre-info" id="genre-info"></div></div>`;
    (document.querySelector('.parameter-col-main') ?? controls).insertAdjacentElement('afterbegin', section);
    $('genre').addEventListener('change', () => applyGenre($('genre').value));
    applyGenre('none');
}

const CASE_SYSTEM_OPTIONS = {
    accusative: [['minimal', 'Minimal — nominative / accusative'], ['moderate', 'Moderate — nominative / accusative / genitive / dative'], ['extensive', 'Extensive — nominative / accusative / genitive / dative / locative / ablative / instrumental']],
    ergative: [['minimal', 'Minimal — absolutive / ergative'], ['moderate', 'Moderate — absolutive / ergative / genitive / dative'], ['extensive', 'Extensive — absolutive / ergative / genitive / dative / locative / ablative / instrumental']]
};

function installRelationControls() {
    const relations = $('relations'), caseSystem = $('case-system');
    if (!relations || !caseSystem) return;
    const sync = () => {
        $('case-options')?.classList.toggle('visible', ['cases', 'mixed', 'ergative'].includes(relations.value));
        const options = CASE_SYSTEM_OPTIONS[relations.value === 'ergative' ? 'ergative' : 'accusative'];
        const keep = caseSystem.value;
        caseSystem.innerHTML = options.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('');
        caseSystem.value = options.some(([v]) => v === keep) ? keep : 'moderate';
    };
    relations.addEventListener('change', sync);
    sync();
}

function showTab(name) {
    document.querySelectorAll('.tab').forEach(t => { const on = t.dataset.tab === name; t.classList.toggle('active', on); t.setAttribute('aria-selected', String(on)); });
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === name));
    showParts();
}

function installTabs() {
    document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => showTab(tab.dataset.tab)));
    // sub-tabs inside a panel (Lexicon)
    document.querySelectorAll('.subtabs').forEach(bar => bar.addEventListener('click', ev => {
        const b = ev.target.closest('.subtab');
        if (!b) return;
        bar.querySelectorAll('.subtab').forEach(t => { t.classList.toggle('active', t === b); t.setAttribute('aria-selected', String(t === b)); });
        bar.parentElement.querySelectorAll(':scope > .sub-panel').forEach(p => p.classList.toggle('active', p.id === b.dataset.sub));
        showParts();
    }));
    // links to another tab, and in-page anchors of the Grammar tab (the page has no routing of its own)
    document.addEventListener('click', ev => {
        const go = ev.target.closest('[data-goto-tab]');
        if (go) { ev.preventDefault(); showTab(go.dataset.gotoTab); window.scrollTo(0, 0); return; }
        const dl = ev.target.closest('[data-desc-link]');
        if (dl) { ev.preventDefault(); document.getElementById(dl.dataset.descLink)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
        const toc = ev.target.closest('.toc a');
        if (toc) { ev.preventDefault(); document.getElementById(toc.getAttribute('href').slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
}

function installVocabularyTools() {
    $('open-vocabulary')?.addEventListener('click', () => { window.location.href = 'vocabulary.html'; });
    $('copy-vocabulary')?.addEventListener('click', async () => {
        if (!current) return say('Generate a language before copying its lexicon.');
        const answer = call('copy', { ipa: $('show-ipa')?.checked });
        try {
            // the clipboard is asked at once, while the click still counts as the user's; the text follows
            if (navigator.clipboard?.write && window.ClipboardItem) await navigator.clipboard.write([new ClipboardItem({ 'text/plain': answer.then(x => new Blob([x.text], { type: 'text/plain' })) })]);
            else await navigator.clipboard.writeText((await answer).text);
        } catch {
            const area = Object.assign(document.createElement('textarea'), { value: (await answer).text });
            area.style.cssText = 'position:fixed;opacity:0';
            document.body.appendChild(area); area.select(); document.execCommand('copy'); area.remove();
        }
        say(`Copied ${(await answer).count} lexicon entries to the clipboard.`);
        const b = $('copy-vocabulary'), label = b.lastChild; const old = label.textContent; label.textContent = 'Copied'; setTimeout(() => { label.textContent = old; }, 1200);
    });
}

async function loadJson(path) {
    const response = await fetch(path, { cache: 'no-store' });
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    return response.json();
}

async function start() {
    if ($('app-version')) $('app-version').textContent = `v${VERSION}`;
    $('desc-export-wiki')?.addEventListener('click', () => exportAs('description-wiki'));
    $('desc-export-md')?.addEventListener('click', () => exportAs('description-md'));
    $('desc-term-links')?.addEventListener('change', () => refresh('description-output'));
    $('lexicon-output')?.addEventListener('click', ev => { const b = ev.target.closest('[data-lex-toggle]'); if (b) document.querySelectorAll('#lexicon-output .lex-section').forEach(d => { d.open = b.dataset.lexToggle === 'open'; }); });
    listener = createListener({ say });
    composer = createComposer({ call, say, ipa: () => !!$('show-ipa')?.checked, lexiconChanged: () => { refresh('lexicon-output', 'dictionary-output'); if ($('write-output')?.innerHTML) renderWrittenText(); } });
    installTabs(); installRelationControls(); installVocabularyTools(); installMeanSlider(); installPhonotacticInfo(); installClusterControls(); installGenreControls();
    $('generate')?.addEventListener('click', () => generate());
    $('load-code')?.addEventListener('click', loadCode);
    $('open-language')?.addEventListener('click', () => $('open-file').click());
    $('open-file')?.addEventListener('change', async ev => { const file = ev.target.files[0]; ev.target.value = ''; if (file) try { await openFile(file); } catch (e) { $('open-message').textContent = 'The file could not be opened: ' + e.message; } });
    $('code-input')?.addEventListener('keydown', ev => { if (ev.key === 'Enter') loadCode(); });
    for (const id of ['writing-type', 'writing-direction', 'writing-numerals', 'writing-stave']) $(id)?.addEventListener('change', () => refresh('writing-output', 'description-output'));
    $('write-go')?.addEventListener('click', renderWrittenText);
    $('write-lookup')?.addEventListener('change', renderWrittenText);
    $('write-pointed')?.addEventListener('change', renderWrittenText);
    $('write-input')?.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); renderWrittenText(); } });
    $('show-ipa')?.addEventListener('change', () => { if (current) { invalidate(); showParts(); } });
    $('regenerate')?.addEventListener('click', () => { randomize(); generate(); });
    $('randomize')?.addEventListener('click', randomize);
    $('clear-filters')?.addEventListener('click', () => FILTERS.forEach(id => { if ($(id)) $(id).value = ''; }));
    for (const [id, type] of [['preset-historical', 'historical'], ['preset-fantasy', 'fantasy'], ['preset-modern', 'modern'], ['preset-scifi', 'scifi']]) $(id)?.addEventListener('click', () => preset(type));
    $('numeral-input')?.addEventListener('input', updateNumberResult);
    // numeral system and variant can also be chosen on the Numerals tab: same selects as in Generation, kept in step
    for (const [tab, main] of [['numeral-system-tab', 'numeral-system'], ['numeral-variant-tab', 'numeral-variant']]) {
        if (!$(tab) || !$(main)) continue;
        $(tab).innerHTML = $(main).innerHTML;
        $(tab).value = $(main).value;
        $(tab).addEventListener('change', () => { $(main).value = $(tab).value; generate(true); });
        $(main).addEventListener('change', () => { $(tab).value = $(main).value; });
    }
    if ($('names-kind')) {
        $('names-kind').innerHTML = NAME_KINDS.map(k => `<option value="${k.id}">${esc(k.label)}</option>`).join('');
        $('names-scheme').innerHTML = PERSON_SCHEMES.map(k => `<option value="${k.id}">${esc(k.label)}</option>`).join('');
        const syncScheme = () => { $('names-scheme').disabled = $('names-kind').value !== 'person'; };
        $('names-scheme').addEventListener('change', () => { nameSalt = 0; refresh('names-output'); });
        $('names-kind').addEventListener('change', () => { nameSalt = 0; syncScheme(); refresh('names-output'); });
        $('names-count').addEventListener('change', () => refresh('names-output'));
        $('names-more').addEventListener('click', () => { nameSalt++; refresh('names-output'); });
    }
    $('dictionary-direction')?.addEventListener('change', () => refresh('dictionary-output'));
    $('dictionary-search')?.addEventListener('input', () => refresh('dictionary-output'));
    try {
        const loaded = await loadVocabulary();
        vocabulary = loaded.vocabulary; localEdits = loaded.edits;
        const [templates, { derivations }] = await Promise.all([loadJson('data/sentence-templates.json'), loadJson('data/derivations.json').catch(() => ({ derivations: [] }))]);
        populateFilters();
        print = (await call('load', { vocabulary, base: localEdits ? loaded.base : undefined, templates, derivations })).vocabularyPrint;
        if ($('db-status')) $('db-status').textContent = `Vocabulary loaded: ${vocabulary.length} entries${loaded.edits ? ` (${loaded.edits} local edit${loaded.edits === 1 ? '' : 's'} from the vocabulary manager)` : ''}${loaded.warning ? ` — ${loaded.warning}` : ''}`;
    } catch (e) {
        console.error(e);
        if ($('db-status')) $('db-status').textContent = 'Vocabulary load failed';
        say('Vocabulary load failed: ' + e.message);
    }
}
start();

initTheme($('theme-toggle'));
addIcons();
