// The exported grammar (../export.js: languageDocument) in its formats: HTML, which is also what is printed or saved as PDF, EPUB and Markdown. Pure: document -> texts.
import { esc } from '../core/text.js';
import { inlineSvg, pictureOf } from './pictures.js';

const isPicture = x => !!x && typeof x === 'object';
// a name for every section, used by the links of the contents
const slugs = sections => { const seen = new Map(); return sections.map(s => { const b = s.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section', n = seen.get(b) ?? 0; seen.set(b, n + 1); return n ? `${b}-${n}` : b; }); };
// [{ name, sections: [index] }]: the parts of the book in order
const partsOf = doc => { const parts = []; doc.sections.forEach((s, i) => { const name = s.part ?? ''; if (parts.at(-1)?.name !== name) parts.push({ name, sections: [] }); parts.at(-1).sections.push(i); }); return parts; };

// ---- HTML and XHTML: the same text is valid as both ----
const words = ({ svg, dir = 'ltr', joined, mirrored }, label = '') => `<span class="script${joined ? ' joined' : ''}${mirrored ? ' mirrored' : ''}" dir="${dir}">${svg.map((s, i) => `<span class="sw">${inlineSvg(s, i ? '' : esc(label))}</span>`).join(' ')}</span>`;
const cellHtml = x => isPicture(x) ? words(x) : esc(x);
const tableHtml = b => `<table class="${b.head.length > 6 ? 'wide ' : ''}${b.cls ?? ''}">${b.head.length ? `<thead><tr>${b.head.map(h => `<th>${cellHtml(h)}</th>`).join('')}</tr></thead>` : ''}<tbody>${b.rows.map(r => `<tr>${r.map(c => `<td>${cellHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const igtHtml = b => `<div class="igt">${b.number || b.speaker ? `<span class="num">${esc(b.number ? `${b.number}.` : `${b.speaker}:`)}</span>` : ''}<p class="native">${esc(b.native)}</p>${b.ipa ? `<p class="ipa">/${esc(b.ipa)}/</p>` : ''}<p class="glosses">${b.words.map(w => `<span class="w"><span class="seg">${esc(w.seg)}</span><br/><span class="gl">${esc(w.gloss)}</span></span>`).join(' ')}</p><p class="tr">‘${esc(b.english)}’</p></div>`;
function blockHtml(b) {
    switch (b.type) {
        case 'heading': return b.level === 2 ? `<h4>${esc(b.text)}</h4>` : `<h3>${esc(b.text)}</h3>`;
        case 'para': return `<p${b.small ? ' class="small"' : ''}>${esc(b.text)}</p>`;
        case 'list': return `<ul>${b.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
        case 'kv': return `<table class="kv"><tbody>${b.rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`;
        case 'table': return tableHtml(b);
        case 'signs': return `<div class="signs">${b.items.map(x => `<span class="sign">${inlineSvg(x.svg, esc(x.label))}<br/><b>${esc(x.label)}</b>${x.note ? `<br/><span class="note">${esc(x.note)}</span>` : ''}</span>`).join(' ')}</div>`;
        case 'script': return `<div class="line" dir="${b.dir}">${words(b)}</div>`;
        case 'igt': return igtHtml(b);
        case 'box': return `<div class="box"><h4>${esc(b.title)}</h4>${b.lines.map(l => `<p>${esc(l)}</p>`).join('')}${b.calque ? `<p class="calque">${esc(b.calque)}</p>` : ''}<p class="note">${esc(b.note)}</p></div>`;
        case 'entries': return `${b.letter ? `<h3 class="letter">${esc(b.letter)}</h3>` : ''}<div class="entries">${b.items.map(e => `<p><b>${esc(e.head)}</b>${e.ipa ? ` <span class="ipa">/${esc(e.ipa)}/</span>` : ''} ${esc(e.text)}${e.note ? ` <span class="note">${esc(e.note)}</span>` : ''}</p>`).join('')}</div>`;
        default: throw new Error(`Unknown block "${b.type}".`);
    }
}

// Sizes: the text is 11.5 pt and nothing is smaller than 10 pt. Nothing may be wider than the page: a browser that prints would then make the whole book smaller. A page is wide, so running text keeps to about 75 characters a line and tables use the rest.
const SERIF = '"Palatino Linotype",Palatino,"Book Antiqua","URW Palladio L",Georgia,"Gentium Plus","Charis SIL","Noto Serif","DejaVu Serif",serif', SANS = '"Segoe UI","Helvetica Neue",Helvetica,Arial,"Noto Sans","DejaVu Sans",sans-serif';
const TEXT_CSS = `body{overflow-wrap:break-word;font-family:${SERIF};color:#000;background:#fff;line-height:1.42}
h1,h2,h3,h4,table,.gl,.note,.contents{font-family:${SANS}}
h2,h3,h4{line-height:1.25;break-after:avoid;page-break-after:avoid;text-align:left}h2{font-size:1.5em;margin:1.6em 0 .6em}h3{font-size:1.09em;margin:1.4em 0 .4em}h4{font-size:1em;margin:1em 0 .3em}
p{margin:.5em 0}.small,.note{font-size:.9em}.ipa{font-family:"Gentium Plus","Charis SIL","Segoe UI","Noto Sans","DejaVu Sans",${SERIF}}
table{border-collapse:collapse;border-spacing:0;margin:.6em 0 1em;font-size:.88em;line-height:1.35}th,td{border-bottom:1px solid #bbb;padding:.25em .7em .25em 0;text-align:left;vertical-align:top;overflow-wrap:anywhere}thead th{overflow-wrap:break-word}.wide thead th{overflow-wrap:anywhere;hyphens:auto}.wide td,.wide th{padding-right:.4em}thead th{border-bottom:1.5px solid #000}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}.kv th{width:28%}
.igt{margin:.7em 0 1em;padding-left:2.2em;position:relative;break-inside:avoid;page-break-inside:avoid}.igt p{margin:.1em 0}.igt .num{position:absolute;left:0}.native{font-weight:bold}.glosses{line-height:1.3}.w{display:inline-block;vertical-align:top;margin:.15em .9em .15em 0}.seg{font-style:italic}.gl{font-size:.88em}
.box{border-left:3px solid #888;padding:.1em 0 .1em 1em;margin:1em 0;break-inside:avoid;page-break-inside:avoid}.box h4{margin:.2em 0}.calque{font-style:italic}
.sign{display:inline-block;vertical-align:top;text-align:center;min-width:4.2em;margin:.3em .3em .7em 0;break-inside:avoid;line-height:1.25}.sw{display:inline-block;margin:0 .35em}.joined .sw{border-bottom:1.6px solid currentColor;padding-bottom:2px}.mirrored .sw{transform:scaleX(-1)}.line{margin:.8em 0 .1em;break-after:avoid;page-break-after:avoid}.script[dir=rtl]{unicode-bidi:isolate}svg{vertical-align:bottom}td .sw{margin:0 .2em 0 0}.cover .script,.cover .sw{display:block;max-width:100%;margin-left:0;margin-right:0}.cover svg{max-width:100%;height:auto}
.entries p{margin:.12em 0;padding-left:1.1em;text-indent:-1.1em;break-inside:avoid;page-break-inside:avoid}.letter{font-size:1.25em}`;
// margins that leave a readable line; the sizes of the text do not follow the paper
export const PAPERS = Object.freeze({ A4: { label: 'A4', size: 'A4', margin: '24mm 24mm 22mm' }, A5: { label: 'A5', size: 'A5', margin: '16mm 14mm 16mm' }, letter: { label: 'US Letter', size: 'letter', margin: '24mm 26mm 22mm' } });
const pageCss = paper => `@page{size:${paper.size};margin:${paper.margin};@bottom-center{content:counter(page);font:10pt ${SANS}}}@page:first{@bottom-center{content:none}}
@media screen{body{font-size:18px;max-width:46rem;margin:2rem auto;padding:0 1.2rem}table{display:block;overflow-x:auto}}
@media print{body{font-size:11.5pt;margin:0}.bar{display:none}a{color:inherit;text-decoration:none}.cover{height:80vh;break-after:page}.contents{break-after:page}.part{break-before:page}.part+section h2{margin-top:.4em}table{width:100%}}
p,.igt,ul{max-width:35em}.entries{columns:2;column-gap:2.2em}.entries p{max-width:none}@media screen and (max-width:600px){.entries{columns:1}}
h1{font-size:2.6em;line-height:1.1;margin:0 0 .3em}.cover{display:flex;flex-direction:column;justify-content:center;align-items:flex-start}.cover .script{margin:1em 0}.part{font-size:1.9em;margin:2em 0 .5em}
.contents h2{margin-top:0}.contents ul{list-style:none;padding:0;margin:.2em 0 .8em;columns:2}.contents li{margin:.15em 0;break-inside:avoid}.contents h3{margin:.7em 0 .1em}
.bar{font:15px ${SANS};background:#eef2f8;border:1px solid #c9d3e3;border-radius:6px;padding:.8em 1em;margin-bottom:2em}.bar button{font:inherit;padding:.4em 1em;margin-right:.8em}`;
const printBar = '<div class="bar"><button type="button" onclick="print()">Print or save as PDF</button>In the print window choose “Save as PDF” as the printer. The paper is set already; switch off the browser’s own headers and footers.</div><script>addEventListener("load",()=>setTimeout(()=>print(),400))</script>';
const coverHtml = doc => `<div class="cover"><h1>${esc(doc.title)}</h1><p>${esc(doc.kind)}</p>${doc.cover ? words(doc.cover, doc.title) : ''}<p class="small">${esc(doc.subtitle)}</p></div>`;

// paper: a key of PAPERS; print: opens the print window by itself (the browser makes the PDF, with its fonts inside)
export function toHtml(doc, { paper = 'A4', print = false } = {}) {
    const ids = slugs(doc.sections), parts = partsOf(doc), link = i => `<li><a href="#${ids[i]}">${esc(doc.sections[i].title)}</a></li>`;
    const contents = `<nav class="contents"><h2>Contents</h2>${parts.map(p => `${p.name ? `<h3>${esc(p.name)}</h3>` : ''}<ul>${p.sections.map(link).join('')}</ul>`).join('')}</nav>`;
    const body = parts.map(p => `${p.name ? `<h1 class="part">${esc(p.name)}</h1>` : ''}${p.sections.map(i => `<section id="${ids[i]}"><h2>${esc(doc.sections[i].title)}</h2>${doc.sections[i].blocks.map(blockHtml).join('\n')}</section>`).join('\n')}`).join('\n');
    return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${esc(doc.title)}: ${esc(doc.kind)}</title><style>${TEXT_CSS}\n${pageCss(PAPERS[paper] ?? PAPERS.A4)}</style></head><body>${print ? printBar : ''}${coverHtml(doc)}${contents}${body}</body></html>\n`;
}

// ---- EPUB 3, with the contents of EPUB 2 for old readers. -> the files, to be packed in this order (zip.js) ----
// modified: a date like 2026-01-31T00:00:00Z; the format wants one, and this module has no clock
export function toEpub(doc, { modified } = {}) {
    const when = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(modified ?? '') ? modified : '2000-01-01T00:00:00Z', parts = partsOf(doc), file = i => `s${String(i + 1).padStart(2, '0')}.xhtml`, title = esc(doc.title);
    const page = (name, body, extra = '') => `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en"><head><title>${esc(name)}</title><link rel="stylesheet" type="text/css" href="style.css"/>${extra}</head><body>${body}</body></html>\n`;
    const first = new Map(parts.filter(p => p.name).map(p => [p.sections[0], p.name]));
    const pages = [{ id: 'cover', name: 'cover.xhtml', text: page(doc.title, coverHtml(doc)) }, ...doc.sections.map((s, i) => ({ id: `s${i + 1}`, name: file(i), text: page(s.title, `${first.has(i) ? `<h1>${esc(first.get(i))}</h1>` : ''}<h2>${esc(s.title)}</h2>${s.blocks.map(blockHtml).join('\n')}`) }))];
    const item = i => `<li><a href="${file(i)}">${esc(doc.sections[i].title)}</a></li>`;
    const nav = page('Contents', `<nav epub:type="toc" id="toc"><h2>Contents</h2><ol>${parts.map(p => p.name ? `<li><a href="${file(p.sections[0])}">${esc(p.name)}</a><ol>${p.sections.map(item).join('')}</ol></li>` : p.sections.map(item).join('')).join('')}</ol></nav>`);
    let order = 0;
    const point = (name, src, inside = '') => `<navPoint id="n${++order}" playOrder="${order}"><navLabel><text>${esc(name)}</text></navLabel><content src="${src}"/>${inside}</navPoint>`;
    const ncx = `<?xml version="1.0" encoding="utf-8"?>\n<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${esc(doc.id)}"/></head><docTitle><text>${title}</text></docTitle><navMap>${doc.sections.map((s, i) => point(s.title, file(i))).join('')}</navMap></ncx>\n`;
    const opf = `<?xml version="1.0" encoding="utf-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="en"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">${esc(doc.id)}</dc:identifier><dc:title>${title}: ${esc(doc.kind)}</dc:title><dc:language>en</dc:language><meta property="dcterms:modified">${when}</meta></metadata><manifest><item id="css" href="style.css" media-type="text/css"/><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>${pages.map(p => `<item id="${p.id}" href="${p.name}" media-type="application/xhtml+xml"${p.text.includes('<svg') ? ' properties="svg"' : ''}/>`).join('')}</manifest><spine toc="ncx"><itemref idref="cover"/><itemref idref="nav"/>${pages.slice(1).map(p => `<itemref idref="${p.id}"/>`).join('')}</spine></package>\n`;
    // a reader sets its own colours and size of the text
    const css = TEXT_CSS.replace('color:#000;background:#fff;', '').replaceAll('solid #000', 'solid currentColor');
    return [{ name: 'mimetype', text: 'application/epub+zip' }, { name: 'META-INF/container.xml', text: '<?xml version="1.0" encoding="utf-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>\n' },
        ...[{ name: 'book.opf', text: opf }, { name: 'nav.xhtml', text: nav }, { name: 'toc.ncx', text: ncx }, { name: 'style.css', text: css }, ...pages.map(({ name, text }) => ({ name, text }))].map(f => ({ ...f, name: `OEBPS/${f.name}` }))];
}

// ---- Markdown ----
const mdText = x => String(x).replace(/\n/g, ' ').replace(/^(\s*)([#>+-]|\d+\.)(?=\s)/, '$1\\$2').replace(/[*_`<]/g, '\\$&');
const mdCell = x => mdText(x).replace(/\|/g, '\\|');
// the segmented words above their glosses, in lines of at most `width` characters
function alignedGlosses(list, width = 84) {
    const lines = [], long = x => [...x.normalize('NFC')].length;
    let top = '', low = '';
    const flush = () => { if (top) lines.push(top.trimEnd(), low.trimEnd(), ''); top = low = ''; };
    for (const { seg, gloss } of list) {
        const w = Math.max(long(seg), long(gloss)) + 2;
        if (top && long(top) + w > width) flush();
        top += seg + ' '.repeat(w - long(seg)); low += gloss + ' '.repeat(w - long(gloss));
    }
    flush();
    return lines.slice(0, -1);
}
// picture: ({ svg, dir, … }, text) -> the Markdown of a drawing; without it a drawing is left out and said to be elsewhere
export function toMarkdown(doc, { picture = null } = {}) {
    const ids = slugs(doc.sections), parts = partsOf(doc), out = [`# ${mdText(doc.title)}`, '', `_${mdText(doc.kind)}. ${mdText(doc.subtitle)}_`, ''];
    const draw = (x, text = '') => picture ? picture(x, text) : '(sign)', cells = row => { const text = row.filter(x => !isPicture(x))[0] ?? ''; return row.map(x => isPicture(x) ? draw(x, text) : mdCell(x)); };
    const table = (head, rows) => [`| ${cells(head).join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map(r => `| ${cells(r).join(' | ')} |`), ''];
    if (doc.cover && picture) out.push(draw(doc.cover, doc.title), '');
    out.push('## Contents', '', ...parts.flatMap(p => [...(p.name ? [`- **${mdText(p.name)}**`] : []), ...p.sections.map(i => `${p.name ? '  ' : ''}- [${mdText(doc.sections[i].title)}](#${ids[i]})`)]), '');
    const said = new Set();
    for (const [i, sec] of doc.sections.entries()) {
        if (sec.part && !said.has(sec.part)) { said.add(sec.part); out.push(`# ${mdText(sec.part)}`, ''); }
        out.push(`<a id="${ids[i]}"></a>`, '', `## ${mdText(sec.title)}`, '');
        for (const b of sec.blocks) {
            if (b.type === 'heading') out.push(`${b.level === 2 ? '####' : '###'} ${mdText(b.text)}`, '');
            else if (b.type === 'para') out.push(mdText(b.text), '');
            else if (b.type === 'list') out.push(...b.items.map(x => `- ${mdText(x)}`), '');
            else if (b.type === 'kv') out.push(...b.rows.map(([k, v]) => `- **${mdText(k)}:** ${mdText(v)}`), '');
            else if (b.type === 'table') out.push(...table(b.head.length ? b.head : b.rows[0].map(() => ''), b.rows));
            else if (b.type === 'signs') { if (picture) out.push(...table(['Sign', 'Value', 'Note'], b.items.map(x => [{ svg: [x.svg] }, x.label, x.note]))); }
            else if (b.type === 'script') { if (picture) out.push(draw(b, 'text in the script'), ''); }
            else if (b.type === 'igt') out.push(`${b.number ? `**${b.number}.** ` : b.speaker ? `**${mdText(b.speaker)}:** ` : ''}**${mdText(b.native)}**${b.ipa ? `  \n/${mdText(b.ipa)}/` : ''}`, '', '```', ...alignedGlosses(b.words), '```', '', `‘${mdText(b.english)}’`, '');
            else if (b.type === 'box') out.push(`> **${mdText(b.title)}**`, '>', ...b.lines.flatMap(l => [`> ${mdText(l)}`, '>']), ...(b.calque ? [`> _${mdText(b.calque)}_`, '>'] : []), `> ${mdText(b.note)}`, '');
            else if (b.type === 'entries') out.push(...(b.letter ? [`### ${mdText(b.letter)}`, ''] : []), ...b.items.map(e => `- **${mdText(e.head)}**${e.ipa ? ` /${mdText(e.ipa)}/` : ''} ${mdText(e.text)}${e.note ? ` (${mdText(e.note)})` : ''}`), '');
            else throw new Error(`Unknown block "${b.type}".`);
        }
    }
    return out.join('\n');
}
// The Markdown and its pictures: SVG, which keep their sharpness and which the usual readers show. Equal drawings share a file. name: of the .md file.
export function toMarkdownFiles(doc, name) {
    const files = new Map();
    const picture = (x, text) => {
        const svg = pictureOf(x.svg, x);
        if (!files.has(svg)) files.set(svg, `images/${String(files.size + 1).padStart(3, '0')}.svg`);
        return `![${mdCell(text).replace(/[[\]]/g, '')}](${files.get(svg)})`;
    };
    const text = toMarkdown(doc, { picture });
    return [{ name: `${name}.md`, text }, ...[...files].map(([svg, file]) => ({ name: file, text: svg }))];
}
