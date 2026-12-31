// The breath behind the voice. Pure; the noise is drawn from the text. Three things:
//   pressure     the voice starts each clause full and loses strength towards its end, as the lungs empty
//   air          a little noise that follows the strength of the voice, more at the end of the clause
//   inhalation   before a long sentence and in the pauses after a long clause, which become longer to make room for it
import { draws } from './humanize.js';
export const BREATHS = { none: 0, voice: 1, full: 2 };
// noise around one frequency (a band-pass filter), about as strong as 1
function noise(n, rate, r, centre, q) {
    const w = 2 * Math.PI * centre / rate, a = Math.sin(w) / (2 * q), c = Math.cos(w), out = new Float32Array(n);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, sum = 0;
    for (let i = 0; i < n; i++) { const x = r(), y = (a * x - a * x2 + 2 * c * y1 - (1 - a) * y2) / (1 + a); x2 = x1; x1 = x; y2 = y1; y1 = y; out[i] = y; sum += y * y; }
    const k = 1 / Math.sqrt(sum / n || 1);
    return out.map(v => v * k);
}
// [start, end] of the clauses: the longest silences part them
export function clausesOf(x, rate, count) {
    const quiet = [];
    let first = x.length, last = 0;
    for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > .004) { if (first > i) first = i; else if (i - last > rate * .06) quiet.push([last, i]); last = i; }
    const cuts = quiet.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, count - 1).sort((a, b) => a[0] - b[0]);
    return [first, ...cuts.flat(), last + 1].reduce((out, v, i, all) => i % 2 ? out : [...out, [v, all[i + 1]]], []);
}
function inhalation(rate, seconds, r, size) {
    const n = Math.round(rate * seconds), low = noise(n, rate, r, 1100 * size, 1.2), high = noise(n, rate, r, 2700 * size, 1.5);
    return low.map((v, i) => { const t = i / n, e = t < .65 ? Math.sin(Math.PI / 2 * t / .65) ** 2 : Math.cos(Math.PI / 2 * (t - .65) / .35) ** 2; return (v * .65 + high[i] * .45) * e; });
}
// size: how much higher the resonances of the voice are than those of the man
export function breathe(x, rate, { count, text, breath, size = 1 }) {
    const level = BREATHS[breath];
    if (!level || !x.length) return x;
    const r = draws('breath ' + text), clauses = clausesOf(x, rate, count), air = noise(x.length, rate, r, 2300 * size, .6), pieces = [];
    const rms = Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length), gasp = (seconds, strength) => inhalation(rate, seconds, r, size).map(v => v * rms * strength), gap = s => new Float32Array(Math.round(rate * s));
    if (level > 1 && count && x.length > rate * 2) pieces.push(gasp(.3, .22), gap(.05));
    clauses.forEach(([a, b], k) => {
        const n = b - a, out = new Float32Array(n), long = n > rate * 1.1, drop = Math.min(.36, .16 + .08 * n / rate);
        let strength = 0;
        for (let i = 0; i < n; i++) {
            const t = i / n, v = x[a + i], m = Math.abs(v);
            strength += (m - strength) * (m > strength ? .02 : .0015);
            out[i] = (v + air[a + i] * strength * (.05 + .09 * t * t)) * (1.06 - drop * t) * Math.min(1, (n - i) / (rate * .05));
        }
        pieces.push(out);
        if (k + 1 < clauses.length) { if (level > 1 && long) pieces.push(gap(.1), gasp(.27 + .04 * r(), .3), gap(.05)); else pieces.push(new Float32Array(clauses[k + 1][0] - b)); }
    });
    pieces.push(gap(.05));
    const all = new Float32Array(pieces.reduce((n, p) => n + p.length, 0));
    pieces.reduce((at, p) => (all.set(p, at), at + p.length), 0);
    const peak = all.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    return peak > .95 ? all.map(v => v * .95 / peak) : all;
}
