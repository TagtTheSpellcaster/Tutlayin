// The buttons that say a word, a sentence or a whole text (sayButton() in render.js), and the choice of the voice. The voice itself (../speech/voice.js)
// is loaded at the first click.
import { VOICES, DEFAULT_VOICE, MANNERS, DEFAULT_MANNER, SPEED, PITCH } from '../speech/voices.js';
import { esc } from '../core/text.js';

const STORE = 'tutlayin-voice', PAUSE = .45;          // PAUSE: seconds between the sentences of a text
const within = (value, { min, max, value: usual }) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : usual;
export function readVoice(storage) {
    let kept = {};
    try { kept = JSON.parse(storage.getItem(STORE)) ?? {}; } catch { /* nothing kept, or not readable */ }
    return { voice: Object.hasOwn(VOICES, kept.voice) ? kept.voice : DEFAULT_VOICE, manner: Object.hasOwn(MANNERS, kept.manner) ? kept.manner : DEFAULT_MANNER, speed: within(kept.speed, SPEED), pitch: within(kept.pitch, PITCH) };
}
const options = (list, now) => Object.entries(list).map(([k, v]) => `<option value="${k}"${k === now ? ' selected' : ''}>${esc(v.label)}</option>`).join('');
export const voiceSettingsHtml = ({ voice, manner, speed, pitch }) => `<div class="field"><label for="voice-kind">Voice</label><select id="voice-kind">${options(VOICES, voice)}</select></div>
<div class="field"><label for="voice-manner">Tone</label><select id="voice-manner">${options(MANNERS, manner)}</select></div>
<div class="field"><label for="voice-speed">Speed</label><input type="range" id="voice-speed" min="${SPEED.min}" max="${SPEED.max}" value="${speed}"></div>
<div class="field"><label for="voice-pitch">Pitch</label><input type="range" id="voice-pitch" min="${PITCH.min}" max="${PITCH.max}" value="${pitch}"></div>
<button type="button" class="btn ghost" id="voice-reset">Usual voice</button>
<p class="sub">Speech: <a href="https://github.com/espeak-ng/espeak-ng" target="_blank" rel="noopener">eSpeak NG</a>, GNU GPL 3 or later.</p>`;

// say: the message line of the page. Answers { stop }
export function createListener({ say }) {
    const box = document.getElementById('voice-settings');
    let set = readVoice(localStorage), context = null, source = null, turn = 0, button = null;
    const show = () => { box.innerHTML = voiceSettingsHtml(set); };
    function mark(b) { button?.classList.remove('saying'); button = b; b?.classList.add('saying'); }
    function stop() { turn++; if (source) { source.onended = null; try { source.stop(); } catch { /* not started */ } source = null; } mark(null); }

    const sound = ({ samples, rate }) => new Promise(done => {
        const buffer = context.createBuffer(1, samples.length, rate);
        buffer.getChannelData(0).set(samples);
        source = context.createBufferSource(); source.buffer = buffer; source.connect(context.destination); source.onended = done; source.start();
    });
    async function play(b, list) {
        stop();
        const own = turn;
        mark(b);
        try {
            context ??= new (window.AudioContext ?? window.webkitAudioContext)();          // inside the click: browsers refuse sound that nobody asked for
            const awake = context.resume();
            const { speak } = await import('../speech/voice.js');
            await awake;
            for (const [i, { clauses, tone, voice }] of list.entries()) {
                const made = await speak(clauses, { ...set, tone, ...(voice ? { voice } : {}) });
                if (own !== turn) return;
                await sound(made);
                if (i + 1 < list.length) await new Promise(r => setTimeout(r, PAUSE * 1000));
                if (own !== turn) return;
            }
        } catch (e) { if (own === turn) say(`The voice could not be loaded or played: ${e.message}.`); }
        if (own === turn) stop();
    }
    const read = b => ({ clauses: b.dataset.say.split('|'), tone: b.dataset.tone ?? '', voice: b.dataset.voice });          // a voice of its own: a speaker of a dialogue

    document.addEventListener('click', ev => {
        const b = ev.target.closest?.('[data-say], [data-say-all]');
        if (!b) return;
        if (b === button) return stop();
        play(b, b.dataset.say ? [read(b)] : [...b.closest('.story').querySelectorAll('[data-say]')].map(read));
    });
    box.addEventListener('input', () => {
        set = { voice: document.getElementById('voice-kind').value, manner: document.getElementById('voice-manner').value, speed: Number(document.getElementById('voice-speed').value), pitch: Number(document.getElementById('voice-pitch').value) };
        try { localStorage.setItem(STORE, JSON.stringify(set)); } catch { /* not kept */ }
    });
    box.addEventListener('click', ev => { if (ev.target.id === 'voice-reset') { try { localStorage.removeItem(STORE); } catch { /* not kept */ } set = readVoice(localStorage); show(); } });
    const menu = box.closest('details');
    document.addEventListener('pointerdown', ev => { if (menu.open && !menu.contains(ev.target)) menu.open = false; });
    menu.addEventListener('keydown', ev => { if (ev.key === 'Escape') { menu.open = false; menu.querySelector('summary').focus(); } });
    show();
    return { stop };
}
