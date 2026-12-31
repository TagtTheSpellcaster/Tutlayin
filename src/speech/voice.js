// IPA -> sound, with eSpeak NG (espeak-tut.js and .data, 1.5 MB), which is loaded at the first call. No DOM.
import { toEspeak, soundsOf } from './phonemes.js';
import { VOICES, DEFAULT_VOICE, SPEED, PITCH, MANNERS, DEFAULT_MANNER } from './voices.js';
import { draws, varyWords, varySounds, LONG } from './humanize.js';
import { stressed, trembling, phrased, coloured } from './manner.js';

let ready = null;
const load = () => ready ??= import('./espeak-tut.js').then(m => m.default()).then(m => new m.eSpeakNGWorker()).catch(e => { ready = null; throw e; });

const syllables = word => word.split(/[.ˈˌ]/).filter(Boolean).length, within = v => Math.round(Math.min(99, Math.max(0, v)));

// clauses: the IPA of each, with a pause between them; tone: "." falls, "?" rises, "!" command, "" a word by itself; voice: a key of VOICES; manner: of MANNERS.
// -> { samples: Float32Array, rate, heard }; heard: the sounds eSpeak NG says it made
export async function speak(clauses, { tone = '', voice = DEFAULT_VOICE, speed = SPEED.value, pitch = PITCH.value, manner = DEFAULT_MANNER } = {}) {
    const engine = await load(), v = VOICES[voice] ?? VOICES[DEFAULT_VOICE], m = MANNERS[manner] ?? MANNERS[DEFAULT_MANNER], amount = m.variation / 100, text = clauses.join(), r = draws(`tone ${text}`);
    if (engine.set_voice(v.id) !== 0) throw new Error(`the voice "${v.id}" is missing`);
    speed = Math.round(speed * v.speed * m.speed / 10000); pitch = within(pitch + m.pitch);
    // a question that only the voice tells must rise in any manner
    engine.set_rate(speed); engine.set_pitch(pitch); engine.set_range(within(tone === '?' ? Math.max(48, m.range) : m.range));
    const words = clauses.map(c => c.trim().split(/\s+/)), list = words.flat(), long = list.map(w => syllables(w) >= LONG), wordOf = list.flatMap((w, i) => soundsOf(w).map(() => i));
    const varied = varyWords(list.map(toEspeak), { pitch, speed, amount, long }), one = Math.floor((r() + 1) / 2 * Math.max(1, list.length - 1)), rate = engine.get_samplerate();
    let n = 0;
    // a stop after a word, not after the last of a clause: there is a pause already
    const halt = (w, i, last) => last || !m.halt || (m.halt === 'one' && i !== one) ? w : w.replace(/\]\]$/, m.halt === 'word' ? '|_]]' : '|_:]]');
    const said = words.map(c => c.map((_, i) => halt(varied[n], n++, i === c.length - 1)).join(' ')).join(', ') + tone, parts = [], marks = [];
    let heard = '', k = 0;
    engine.synthesize(said, (audio, events) => {
        if (audio?.length) parts.push(new Int16Array(audio));
        for (const e of events) if (e.type === 'phoneme') { const word = e.id ? wordOf[k++] : null; heard += e.id; marks.push({ at: e.audio_position * rate / 1000, sound: e.id, word, long: !!long[word] }); }
        return false;
    });
    const samples = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) for (const x of p) samples[at++] = x / 32768;
    const spoken = varySounds(stressed(samples, rate, marks, m.stress), rate, marks, text, amount);
    return { samples: m === MANNERS.plain ? spoken : coloured(phrased(trembling(spoken, rate, r, m.tremor), rate, clauses.length, m), rate, m), rate, heard };
}
