// The voice in the page: IPA -> sound. The module of eSpeak NG is loaded at the first call.
import { toEspeak } from './phonemes.js';
import { VOICES } from './voices.js';
import { breathe } from './breath.js';
import { LEVELS, varyWords, varySounds } from './humanize.js';
let ready = null;
export const load = () => ready ??= import('./espeak-tut.js').then(m => m.default()).then(m => new m.eSpeakNGWorker()).catch(e => { ready = null; throw e; });
// ipa: a word, or the clauses of a sentence, with a pause between them; end: "." falls, "?" rises, "!" is a command; variation: a key of LEVELS; breath: a key of BREATHS.
// -> { samples: Float32Array, rate, heard }; heard: the sounds eSpeak NG says it made
export async function speak(ipa, { speed = 128, pitch = 45, end = '', voice = 'man', variation = 'none', breath = 'none' } = {}) {
    const w = await load(), v = VOICES[voice], level = LEVELS[variation], clauses = [ipa].flat(), parts = [], marks = [];
    if (w.set_voice(v.id) !== 0) throw new Error(`The voice "${v.id}" is missing: run build.mjs.`);
    speed = Math.round(speed * v.speed / 100);
    w.set_rate(speed); w.set_pitch(pitch);
    const words = clauses.map(c => c.trim().split(/\s+/)), varied = varyWords(words.flat().map(toEspeak), { pitch, speed, level });
    let heard = '', n = 0;
    const text = words.map(c => { const mine = varied.slice(n, n + c.length); n += c.length; return mine.join(' '); }).join(', ') + end;
    const rate = w.get_samplerate();
    w.synthesize(level ? text : clauses.map(toEspeak).join(', ') + end, (audio, events) => { if (audio?.length) parts.push(new Int16Array(audio)); for (const e of events) if (e.type === 'phoneme') { heard += e.id; marks.push({ at: e.audio_position * rate / 1000, sound: e.id }); } return false; });
    const samples = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) for (const x of p) samples[at++] = x / 32768;
    const spoken = varySounds(samples, rate, marks, clauses.join(), level);
    return { samples: breathe(spoken, rate, { count: end ? clauses.length : 0, text: clauses.join(), breath, size: v.size }), rate, heard };
}
