// Small variations of length and pitch. Pure: they are drawn from the text, so a sentence always gets the same ones.
// pitch: of a word, in points of eSpeak NG; pace: speed of a word; length: of a sound; glide: pitch inside a word
export const LEVELS = { none: null, light: { pitch: 7, pace: .07, length: .16, glide: 0 }, strong: { pitch: 14, pace: .14, length: .32, glide: 0 }, stronger: { pitch: 19, pace: .2, length: .4, glide: .035 } };
export function draws(text) {              // mulberry32 from a hash of the text: numbers in [-1, 1), more often near 0
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
    const one = () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    return () => one() + one() - 1;
}
// Between words: pitch and speed of each, as commands of eSpeak NG before it
// long: which words have four syllables or more. They are never faster than the others, and a little slower: hurried, they are hard to follow.
export const LONG = 4;
export function varyWords(words, { pitch, speed, level, long = [] }) {
    if (!level || words.length < 2) return words;
    const r = draws(words.join(' '));
    return words.map((w, i) => `\x01${Math.round(Math.min(99, Math.max(0, pitch + r() * level.pitch)))}P\x01${Math.round(speed * (1 + (long[i] ? Math.min(0, r() * level.pace) - .02 : r() * level.pace)))}S${w}`);
}
// Inside words: each sound a little longer or shorter, without touching the pitch (WSOLA: overlapping pieces, each taken where it best continues the last).
// marks: where the sounds start, in samples, and what they are. Where the text has long vowels, a long one is never shortened and a short one hardly lengthened.
export function varySounds(x, rate, marks, text, level) {
    if (!level || marks.length < 2) return x;
    const r = draws('sounds ' + text), half = Math.round(rate * .012), reach = Math.round(rate * .007), contrast = text.includes('ː');
    const stretch = marks.map(({ sound }) => { const s = 1 + r() * level.length; return !contrast ? s : sound.includes('ː') ? Math.max(1, s) : /[aeiouɛɪɔʊæøyœɨɯ]/.test(sound) ? Math.min(1.1, s) : s; });
    // the sounds of a long word are not shorter than usual on the whole
    for (const word of new Set(marks.filter(m => m.long).map(m => m.word))) {
        const own = marks.flatMap((m, i) => m.word === word ? [i] : []), mean = own.reduce((a, i) => a + stretch[i], 0) / own.length;
        if (mean < 1) for (const i of own) stretch[i] /= mean;
    }
    const window = Float32Array.from({ length: 2 * half }, (_, i) => .5 - .5 * Math.cos(Math.PI * (i + .5) / half));
    const out = new Float32Array(Math.ceil(x.length * 1.5) + 4 * half);
    let from = 0, at = 0, k = 0, last = null;
    out.set(x.subarray(0, half));                                                   // the first half piece has nothing to overlap with
    while (from + 2 * half + reach < x.length && at + 2 * half < out.length) {
        while (k + 1 < marks.length && marks[k + 1].at <= from) k++;
        let best = Math.round(from);
        if (last !== null) {
            let top = -Infinity;
            for (let d = -reach; d <= reach; d++) {
                const p = Math.round(from) + d;
                if (p < 0) continue;
                let c = 0, e = 1e-6;
                for (let i = 0; i < half; i += 2) { c += x[p + i] * x[last + half + i]; e += x[p + i] ** 2; }
                if (c / Math.sqrt(e) > top) { top = c / Math.sqrt(e); best = p; }
            }
        }
        for (let i = last === null ? half : 0; i < 2 * half; i++) out[at + i] += x[best + i] * window[i];
        last = best; at += half; from += half / stretch[k];
    }
    return glide(out.subarray(0, at + half), rate, r, level.glide);
}
// The pitch wanders a little: the sound is read slightly faster or slower, along a curve with a new point every 0.14 seconds.
function glide(x, rate, r, amount) {
    if (!amount) return x;
    const step = rate * .14, points = Array.from({ length: Math.ceil(x.length / step) + 2 }, () => r() * amount), out = [];
    for (let p = 0; p < x.length - 1;) {
        const i = Math.floor(p), k = Math.floor(p / step), t = p / step - k, s = t * t * (3 - 2 * t);
        out.push(x[i] + (x[i + 1] - x[i]) * (p - i));
        p += 1 + points[k] + (points[k + 1] - points[k]) * s;
    }
    return Float32Array.from(out);
}
