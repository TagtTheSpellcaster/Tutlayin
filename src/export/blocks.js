// The blocks an exported grammar is made of, and a reader that turns the HTML of the page's own cards (../ui/render.js) into them, so that a table or an
// explanation shown on the page is not written a second time for the files. Pure, no DOM.
//   { type: 'heading', text, level: 1 | 2 }      { type: 'para', text, small? }      { type: 'list', items }      { type: 'kv', rows: [[key, text]] }
//   { type: 'table', head, rows }                a cell is a text or a picture { svg: [..], dir, joined }
//   { type: 'signs', items: [{ svg, label, note }] }      { type: 'script', svg: [..], dir, joined, mirrored }   a line of text in the script
//   { type: 'igt', number?, speaker?, native, ipa, words: [{ seg, gloss }], english }      an example with its glosses
//   { type: 'box', title, lines, calque, note }  { type: 'entries', letter?, items: [{ head, ipa, text, note }] }
const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };
const plain = text => text.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, x => ENTITIES[x]);

// -> a tree of { tag, cls, dir, children } and texts; a drawing is one leaf { tag: 'svg', svg }
function parse(html) {
    const root = { tag: 'root', cls: '', children: [] }, open = [root];
    for (const [token] of html.matchAll(/<svg[\s\S]*?<\/svg>|<\/?[a-z][^>]*>|[^<]+/gi)) {
        const at = open.at(-1);
        if (token.startsWith('<svg')) at.children.push({ tag: 'svg', cls: /^<svg class="([^"]*)"/.exec(token)?.[1] ?? '', svg: token, children: [] });
        else if (token.startsWith('</')) { const tag = token.slice(2, -1).trim().toLowerCase(), i = open.findLastIndex(n => n.tag === tag); if (i > 0) open.length = i; }
        else if (token.startsWith('<')) {
            const tag = /^<([a-z0-9]+)/i.exec(token)[1].toLowerCase(), node = { tag, cls: / class="([^"]*)"/.exec(token)?.[1] ?? '', dir: / dir="([^"]*)"/.exec(token)?.[1], children: [] };
            at.children.push(node);
            if (tag !== 'br' && !token.endsWith('/>')) open.push(node);
        } else at.children.push(plain(token));
    }
    return root;
}
const has = (n, cls) => n.cls?.split(' ').includes(cls);
const raw = n => typeof n === 'string' ? n : n.tag === 'svg' || n.tag === 'button' ? '' : n.tag === 'br' ? '; ' : n.children.map(raw).join('');
const textOf = n => raw(n).replace(/\s+/g, ' ').trim();
const all = (n, test) => typeof n === 'string' ? [] : [...(test(n) ? [n] : []), ...n.children.flatMap(c => all(c, test))];
const svgs = n => all(n, x => x.tag === 'svg' && !x.cls.includes('graph')).map(x => x.svg);
const joinedIn = n => all(n, x => has(x, 'joined')).length > 0;
const dirIn = n => all(n, x => !!x.dir)[0]?.dir ?? 'ltr';
const cell = n => { const s = svgs(n); return s.length ? { svg: s, dir: dirIn(n), joined: joinedIn(n) } : textOf(n).replace(/^\*(.+)\*$/, '$1'); };     // *form*: a word of another language, which here needs no mark

// Sentences that speak of the page (its tabs, its buttons, the graphs a file does not have) have no place in a book.
// "tab" alone may be a word of the language: the tabs of the page have a name before them, with a capital letter.
const PAGE = /\b(hover|toggle|press|click|settings|the generator|switch in the header)\b|\bEach graph\b|\bon this page\b|^Check: |\blexicon below\b/i, TAB = /\b([A-Z][a-z]+|[Tt]his|every other) tabs?\b/;
export const withoutPage = text => text.split(/(?<=[.!?:])\s+(?=[A-Z“])/).filter(x => !PAGE.test(x) && !TAB.test(x)).join(' ');

const BLOCK = new Set(['div', 'section', 'article', 'table', 'ul', 'ol', 'p', 'h2', 'h3', 'h4', 'h5', 'dl', 'svg']);
const holdsBlocks = n => n.children.some(c => typeof c !== 'string' && (BLOCK.has(c.tag) || holdsBlocks(c)));
export function blocksOf(html) {
    const out = [], para = text => { const t = withoutPage(text); if (t) out.push({ type: 'para', text: t }); };
    function walk(n) {
        if (typeof n === 'string') return para(n.trim());
        if (n.tag === 'button' || n.tag === 'svg' || /\bgraph/.test(n.cls)) return;
        if (/^h[2-5]$/.test(n.tag)) return out.push({ type: 'heading', text: textOf(n), level: n.tag === 'h5' ? 2 : 1 });
        if (n.tag === 'ul' || n.tag === 'ol') return out.push({ type: 'list', items: n.children.filter(c => c.tag === 'li').map(textOf) });
        if (n.tag === 'table') {
            const rows = all(n, x => x.tag === 'tr').map(r => r.children.filter(c => c.tag === 'td' || c.tag === 'th').map(cell)), head = all(n, x => x.tag === 'thead').length ? rows.shift() : [];
            // a column in which no row says anything is left out
            const kept = rows[0]?.map((_, i) => i).filter(i => rows.some(r => !['', '—', undefined].includes(r[i]))) ?? [], pick = r => kept.map(i => r[i] ?? '');
            return rows.length && out.push({ type: 'table', head: head.length ? pick(head) : [], rows: rows.map(pick) });
        }
        if (has(n, 'sign-grid')) return out.push({ type: 'signs', items: n.children.filter(c => has(c, 'sign')).map(c => ({ svg: svgs(c)[0], label: textOf(all(c, x => has(x, 'sign-label'))[0]), note: all(c, x => has(x, 'sign-note')).map(textOf)[0] ?? '' })) });
        if (has(n, 'script-line')) return out.push({ type: 'script', svg: svgs(n), dir: n.dir ?? 'ltr', joined: joinedIn(n), mirrored: has(n, 'mirrored') });
        if (n.tag !== 'root' && !holdsBlocks(n)) return para(textOf(n));
        n.children.forEach(walk);
    }
    walk(parse(html));
    // a heading left without its text goes
    return out.filter((b, i) => b.type !== 'heading' || (out[i + 1] && (out[i + 1].type !== 'heading' || out[i + 1].level > b.level)));
}
