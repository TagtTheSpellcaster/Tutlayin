// IPA -> sound, with eSpeak NG (espeak-tut.js and .data, 1.5 MB), which is loaded at the first call. No DOM.
import { toEspeak } from './phonemes.js';
import { VOICES, DEFAULT_VOICE, SPEED, PITCH, MANNERS } from './voices.js';
import { varyWords, varySounds } from './humanize.js';

let ready = null;
const load = () => ready ??= import('./espeak-tut.js').then(m => m.default()).then(m => new m.eSpeakNGWorker()).catch(e => { ready = null; throw e; });

// clauses: the IPA of each, with a pause between them; tone: "." falls, "?" rises, "!" command, "" a word by itself; voice: a key of VOICES; manner: of MANNERS.
// -> { samples: Float32Array, rate, heard }; heard: the sounds eSpeak NG says it made
export async function speak(clauses, { tone = '', voice = DEFAULT_VOICE, speed = SPEED.value, pitch = PITCH.value, manner = 'plain' } = {}) {
    const engine = await load(), v = VOICES[voice] ?? VOICES[DEFAULT_VOICE], m = MANNERS[manner], amount = m.variation / 100, text = clauses.join(), parts = [], marks = [];
    if (engine.set_voice(v.id) !== 0) throw new Error(`the voice "${v.id}" is missing`);
    speed = Math.round(speed * v.speed * m.speed / 10000); pitch = Math.min(99, Math.max(0, pitch + m.pitch));
    engine.set_rate(speed); engine.set_pitch(pitch);
    const words = clauses.map(c => c.trim().split(/\s+/)), varied = varyWords(words.flat().map(toEspeak), { pitch, speed, amount }), rate = engine.get_samplerate();
    let heard = '', n = 0;
    engine.synthesize(words.map(c => varied.slice(n, n += c.length).join(' ')).join(', ') + tone, (audio, events) => {
        if (audio?.length) parts.push(new Int16Array(audio));
        for (const e of events) if (e.type === 'phoneme') { heard += e.id; marks.push({ at: e.audio_position * rate / 1000, sound: e.id }); }
        return false;
    });
    const samples = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) for (const x of p) samples[at++] = x / 32768;
    return { samples: varySounds(samples, rate, marks, text, amount), rate, heard };
}
