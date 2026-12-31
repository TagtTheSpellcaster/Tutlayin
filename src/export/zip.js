// A ZIP file made of texts, for the EPUB and for the Markdown with its pictures. Files are compressed where the browser can (CompressionStream), otherwise only
// stored; `mimetype` is always stored and first, as an EPUB wants. No date is written, so the same files give the same archive. No DOM.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export function crc32(bytes) { let c = 0xFFFFFFFF; for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

async function deflate(bytes) {
    if (typeof CompressionStream === 'undefined') return null;
    try { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); } catch { return null; }
}
const DATE = 0x21;       // 1 January 1980, the first day the format knows
const numbers = (...fields) => { const out = new Uint8Array(fields.reduce((n, [size]) => n + size, 0)), v = new DataView(out.buffer); let at = 0; for (const [size, x] of fields) { if (size === 4) v.setUint32(at, x, true); else v.setUint16(at, x, true); at += size; } return out; };

// files: [{ name, text }] -> Uint8Array
export async function zip(files) {
    const packed = await Promise.all(files.map(async ({ name, text }) => {
        const bytes = new TextEncoder().encode(text), small = name === 'mimetype' ? null : await deflate(bytes), use = small && small.length < bytes.length;
        return { name: new TextEncoder().encode(name), data: use ? small : bytes, size: bytes.length, crc: crc32(bytes), method: use ? 8 : 0 };
    }));
    const parts = [], directory = [];
    let at = 0;
    for (const f of packed) {
        // version needed, flags (names in UTF-8), method, time, date, CRC, sizes, length of the name, no extra field
        const common = [[2, 20], [2, 0x800], [2, f.method], [2, 0], [2, DATE], [4, f.crc], [4, f.data.length], [4, f.size], [2, f.name.length], [2, 0]];
        const local = numbers([4, 0x04034B50], ...common);
        directory.push(numbers([4, 0x02014B50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]), f.name);
        parts.push(local, f.name, f.data);
        at += local.length + f.name.length + f.data.length;
    }
    const size = directory.reduce((n, x) => n + x.length, 0);
    parts.push(...directory, numbers([4, 0x06054B50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, at], [2, 0]));
    const out = new Uint8Array(parts.reduce((n, x) => n + x.length, 0));
    let to = 0;
    for (const x of parts) { out.set(x, to); to += x.length; }
    return out;
}
