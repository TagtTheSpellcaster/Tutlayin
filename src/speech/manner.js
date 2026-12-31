// What a way of speaking (MANNERS in voices.js) does to the sound eSpeak NG has made. Pure; `r` draws numbers in [-1, 1) from the text (humanize.js).
// A stressed vowel is louder. marks: where the sounds start, in samples, and what they are
export function stressed(x, rate, marks, amount) {
    if (!amount) return x;
    const out = new Float32Array(x.length);
    let k = 0, gain = 1;
    for (let i = 0; i < x.length; i++) {
        while (k + 1 < marks.length && marks[k + 1].at <= i) k++;
        gain += ((marks[k]?.sound.includes('ˈ') ? 1 + amount : 1) - gain) / (rate * .012);
        out[i] = x[i] * gain;
    }
    return out;
}
// The pitch, and the strength with it, trembles about seven times a second.
export function trembling(x, rate, r, amount) {
    if (!amount) return x;
    const out = [], often = Math.round(rate * .1);
    let phase = 0, speed = 7;
    for (let p = 0, n = 0; p < x.length - 1; n++) {
        if (n % often === 0) speed = 7 + r() * 2;
        phase += 2 * Math.PI * speed / rate;
        const i = Math.floor(p), s = Math.sin(phase);
        out.push((x[i] + (x[i + 1] - x[i]) * (p - i)) * (1 + s * amount * 5));
        p += 1 + s * amount;
    }
    return Float32Array.from(out);
}
// [start, end] of the clauses: the longest silences part them
function clausesOf(x, rate, count) {
    const quiet = [];
    let first = x.length, last = 0;
    for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > .004) { if (first > i) first = i; else if (i - last > rate * .06) quiet.push([last, i]); last = i; }
    const cuts = quiet.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, count - 1).sort((a, b) => a[0] - b[0]);
    return [first, ...cuts.flat(), last + 1].reduce((out, v, i, all) => i % 2 ? out : [...out, [v, all[i + 1]]], []);
}
// The clauses lose strength towards their end, and the pauses between them become longer or shorter.
export function phrased(x, rate, count, { fall, pause }) {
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
// brightness, pressure and loudness
export function coloured(x, rate, { bright, drive, loud }) {
    const rms = v => Math.sqrt(v.reduce((a, b) => a + b * b, 0) / v.length) || 1, before = rms(x), a = 1 - Math.exp(-2 * Math.PI * 1300 / rate);
    let low = 0, out = x.map(v => { low += a * (v - low); return low + (v - low) * bright; });
    if (drive > 0) { const k = drive / (before * 3); out = out.map(v => Math.tanh(v * k) / k); }
    const gain = before * loud / rms(out), peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0) * gain;
    return out.map(v => v * gain * (peak > .95 ? .95 / peak : 1));
}
