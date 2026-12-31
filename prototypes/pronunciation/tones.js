// Ways of speaking, tried on the voice of the program (../../src/speech/, which is only read). Everything is drawn from the text: a sentence sounds the same each time.
// steady: long words are not hurried (LONG in humanize.js); false is the pace of 2.5.0
import { toEspeak, soundsOf } from '../../src/speech/phonemes.js';
import { VOICES } from '../../src/speech/voices.js';
import { clausesOf } from './breath.js';
import { draws, varyWords, varySounds, LEVELS, LONG } from './humanize.js';

// pitch: points added; range: how far the melody moves (50: as usual); speed: %; variation: % of the usual one; stress: how much louder a stressed vowel is;
// bright: strength of the high sounds (1: as they are); drive: how much the voice is pressed; loud: loudness; fall: loss of strength along a clause;
// tremor: unsteadiness of the pitch, about 7 times a second; pause: length of the pauses (1: as usual); halt: a short stop, "word" after each word, "one" after one
const PLAIN = { pitch: 0, range: 50, speed: 100, variation: 100, stress: 0, bright: 1, drive: 0, loud: 1, fall: 0, tremor: 0, pause: 1 };
export const TONES = {
    plain: { label: 'Plain', ...PLAIN },
    angry: { label: 'Angry', ...PLAIN, pitch: 9, range: 88, speed: 116, stress: .7, bright: 1.8, drive: 2.2, loud: 1.45, pause: .6 },
    afraid: { label: 'Afraid', ...PLAIN, pitch: 26, range: 62, speed: 122, variation: 130, bright: 1.15, loud: .8, tremor: .03, pause: 1.3, halt: 'one' },
    sad: { label: 'Sad', ...PLAIN, pitch: -16, range: 20, speed: 78, variation: 60, bright: .5, loud: .62, fall: .45, pause: 1.9 },
    solemn: { label: 'Solemn', ...PLAIN, pitch: -18, range: 58, speed: 76, variation: 35, stress: .3, bright: .85, loud: 1.1, pause: 2.4, halt: 'word' }
};
// how marked each tone is, as chosen by ear: 1 is the table above
export const STRENGTH = { plain: 1, angry: 1.4, afraid: .6, sad: .6, solemn: .6 };
const syllables = word => word.split(/[.ˈˌ]/).filter(Boolean).length;
const scaled = (tone, k) => Object.fromEntries(Object.entries(tone).map(([key, v]) => [key, typeof v === 'number' ? PLAIN[key] + (v - PLAIN[key]) * k : v]));

let ready = null;
const load = () => ready ??= import('../../src/speech/espeak-tut.js').then(m => m.default()).then(m => new m.eSpeakNGWorker()).catch(e => { ready = null; throw e; });
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

function stressed(x, marks, rate, amount) {
    if (!amount) return x;
    const out = new Float32Array(x.length);
    let k = 0, gain = 1;
    for (let i = 0; i < x.length; i++) { while (k + 1 < marks.length && marks[k + 1].at <= i) k++; const want = marks[k]?.sound.includes('ˈ') ? 1 + amount : 1; gain += (want - gain) / (rate * .012); out[i] = x[i] * gain; }
    return out;
}
function trembling(x, rate, r, amount) {
    if (!amount) return x;
    const out = [];
    let phase = 0, speed = 7;
    for (let p = 0, n = 0; p < x.length - 1; n++) {
        if (n % Math.round(rate * .1) === 0) speed = 7 + r() * 2;
        phase += 2 * Math.PI * speed / rate;
        const i = Math.floor(p), s = Math.sin(phase);
        out.push((x[i] + (x[i + 1] - x[i]) * (p - i)) * (1 + s * amount * 5));
        p += 1 + s * amount;
    }
    return Float32Array.from(out);
}
// brightness, pressure, loudness; `usual` is the loudness of the plain voice
function coloured(x, rate, { bright, drive, loud }) {
    const rms = v => Math.sqrt(v.reduce((a, b) => a + b * b, 0) / v.length) || 1, before = rms(x), a = 1 - Math.exp(-2 * Math.PI * 1300 / rate);
    let low = 0;
    let out = x.map(v => { low += a * (v - low); return low + (v - low) * bright; });
    if (drive > 0) { const k = drive / (before * 3); out = out.map(v => Math.tanh(v * k) / k); }
    const gain = before * loud / rms(out), peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0) * gain;
    return out.map(v => v * gain * (peak > .95 ? .95 / peak : 1));
}
function phrased(x, rate, count, { fall, pause }) {
    const clauses = clausesOf(x, rate, count), pieces = [];
    clauses.forEach(([a, b], k) => {
        pieces.push(x.slice(a, b).map((v, i) => v * (1 - fall * i / (b - a)) * Math.min(1, (b - a - i) / (rate * .02))));
        if (k + 1 < clauses.length) pieces.push(new Float32Array(Math.round(Math.max(.06 * rate, (clauses[k + 1][0] - b) * pause))));
    });
    pieces.push(new Float32Array(Math.round(rate * .08)));
    const all = new Float32Array(pieces.reduce((n, p) => n + p.length, 0));
    pieces.reduce((at, p) => (all.set(p, at), at + p.length), 0);
    return all;
}
export async function speakTone(clauses, { end = '.', voice = 'woman', tone = 'plain', strength = STRENGTH[tone], steady = true, speed = 128, pitch = 45 } = {}) {
    const w = await load(), v = VOICES[voice], t = scaled(TONES[tone], strength), text = clauses.join(), r = draws(`tone ${text}`), parts = [], marks = [], amount = t.variation / 100;
    if (w.set_voice(v.id) !== 0) throw new Error(`no voice ${v.id}`);
    const rate = w.get_samplerate(), s = Math.round(speed * v.speed * t.speed / 10000), p = Math.round(clamp(pitch + t.pitch, 0, 99));
    w.set_rate(s); w.set_pitch(p); w.set_range(Math.round(clamp(end === '?' ? Math.max(48, t.range) : t.range, 0, 99)));      // a question told by the voice alone must still rise
    const words = clauses.map(c => c.trim().split(/\s+/)), list = words.flat(), long = list.map(x => steady && syllables(x) >= LONG), of = list.flatMap((x, i) => soundsOf(x).map(() => i)), level = Object.fromEntries(Object.entries(LEVELS.stronger).map(([k, y]) => [k, y * amount])), all = varyWords(list.map(toEspeak), { pitch: p, speed: s, level, long }), stop = Math.floor((r() + 1) / 2 * Math.max(1, all.length - 1));
    let n = 0, heard = '', sounds = 0;
    const said = words.map(c => { const from = n; n += c.length; return all.slice(from, n).map((x, i) => i + 1 < c.length && (t.halt === 'word' || (t.halt === 'one' && from + i === stop)) ? x.replace(/\]\]$/, t.halt === 'word' ? '|_]]' : '|_:]]') : x).join(' '); }).join(', ') + end;
    w.synthesize(said, (audio, events) => { if (audio?.length) parts.push(new Int16Array(audio)); for (const e of events) if (e.type === 'phoneme') { heard += e.id; const word = e.id ? of[sounds++] : null; marks.push({ at: e.audio_position * rate / 1000, sound: e.id, word, long: !!long[word] }); } return false; });
    w.set_range(50);
    let x = new Float32Array(parts.reduce((a, q) => a + q.length, 0)), at = 0;
    for (const q of parts) for (const y of q) x[at++] = y / 32768;
    x = varySounds(stressed(x, marks, rate, t.stress), rate, marks, text, level);
    return { samples: coloured(phrased(trembling(x, rate, r, t.tremor), rate, clauses.length, t), rate, t), rate, heard };
}
