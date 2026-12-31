// The drawings of the script as files of their own, for the formats that cannot hold them inside the text (Markdown). Pure: SVG in, SVG out.
const NS = 'xmlns="http://www.w3.org/2000/svg"';
const attribute = (svg, name) => Number(new RegExp(` ${name}="([\\d.]+)"`).exec(svg)?.[1] ?? 0);
const inner = svg => svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));
const box = svg => / viewBox="([^"]+)"/.exec(svg)?.[1];

// a drawing inside XHTML, where an SVG has to say what it is; larger than on the page, since a book is read to learn the signs
const SCALE = 1.35, scaled = x => +(x * SCALE).toFixed(1);
export const inlineSvg = (svg, label = '') => svg.replace(/^<svg[^>]*>/, `<svg ${NS} viewBox="${box(svg)}" width="${scaled(attribute(svg, 'width'))}" height="${scaled(attribute(svg, 'height'))}"${label ? ` role="img" aria-label="${label}"` : ' aria-hidden="true"'}>`);

// One picture out of the words of a line: black on white, so that it can be read on a dark page too. dir: the side the first word is on.
export function pictureOf(svgs, { dir = 'ltr', joined = false, mirrored = false, gap = 16, pad = 6 } = {}) {
    const words = (dir === 'rtl' ? [...svgs].reverse() : svgs).map(s => ({ s, w: attribute(s, 'width'), h: attribute(s, 'height') })), high = Math.max(...words.map(x => x.h));
    let x = pad;
    const body = words.map(({ s, w, h }) => {
        const drawn = `<svg x="${+x.toFixed(2)}" y="${pad + high - h}" width="${w}" height="${h}" viewBox="${box(s)}">${mirrored ? `<g transform="translate(${box(s).split(' ')[2]} 0) scale(-1 1)">${inner(s)}</g>` : inner(s)}</svg>${joined ? `<path d="M${+x.toFixed(2)} ${pad + high + 1}h${w}" stroke="currentColor" stroke-width="1.6"/>` : ''}`;
        x += w + gap;
        return drawn;
    }).join('');
    const W = +(x - gap + pad).toFixed(2), H = +(high + 2 * pad).toFixed(2);
    return `<svg ${NS} width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" color="#000"><rect width="100%" height="100%" fill="#fff"/>${body}</svg>\n`;
}
