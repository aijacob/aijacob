// A tiny pixel-art toolkit: a 5x7 font drawn as paths and a canvas that can be cut into tiles.
// Everything ends up as plain SVG shapes, so GitHub needs no web fonts and no scripts to show it.

// Classic 5x7 font, one byte per column, lowest bit on top, from " " to "~"
const FONT = `0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649562050 0008070300 001C224100 0041221C00
2A1C7F1C2A 08083E0808 0080703000 0808080808 0000606000 2010080402 3E5149453E 00427F4000 7249494946 2141494D33
1814127F10 2745454539 3C4A494931 4121110907 3649494936 464949291E 0000140000 0040340000 0008142241 1414141414
0041221408 0201590906 3E415D594E 7C1211127C 7F49494936 3E41414122 7F4141413E 7F49494941 7F09090901 3E41415173
7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F021C027F 7F0408107F 3E4141413E 7F09090906 3E4151215E
7F09192946 2649494932 03017F0103 3F4040403F 1F2040201F 3F4038403F 6314081463 0304780403 6159494D43 007F414141
0204081020 004141417F 0402010204 4040404040 0003070800 2054547840 7F28444438 3844444428 384444287F 3854545418
00087E0902 18A4A49C78 7F08040478 00447D4000 2040403D00 7F10284400 00417F4000 7C04780478 7C08040478 3844444438
FC18242418 18242418FC 7C08040408 4854545424 04043F4424 3C4040207C 1C2040201C 3C4030403C 4428102844 4C9090907C
4464544C44 0008364100 0000770000 0041360800 0201020402`.split(/\s+/);

const GLYPHS = new Map(
  FONT.map((hex, i) => {
    const cols = hex.match(/../g).map((h) => parseInt(h, 16));
    while (cols.length > 1 && !cols[0]) cols.shift();
    while (cols.length > 1 && !cols.at(-1)) cols.pop();
    return [String.fromCharCode(32 + i), i ? cols : [0, 0, 0]];
  })
);
const glyph = (ch) => GLYPHS.get(ch) || GLYPHS.get("?");

// Anything the font cannot draw becomes a plain equivalent or is dropped
export function plain(s) {
  s = String(s ?? "");
  if (/[^\x20-\x7E]/.test(s)) {
    s = s
      .normalize("NFKD")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, "-")
      .replace(/\u2026/g, "...")
      .replace(/[^\x20-\x7E]/g, (c) => (/\s/.test(c) ? " " : ""));
  }
  return s.replace(/\s+/g, " ").trim();
}

export function textWidth(s, scale = 1) {
  let w = -1;
  for (const ch of s) w += glyph(ch).length + 1;
  return w * scale;
}

export function fit(s, width, scale) {
  s = plain(s);
  if (textWidth(s, scale) <= width) return s;
  let left = width / scale - textWidth("..");
  let end = 0;
  while (end < s.length && (left -= glyph(s[end]).length + 1) >= 0) end++;
  return `${s.slice(0, end).trimEnd()}..`;
}

const n = (v) => Math.round(v * 100) / 100;
export const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function textPath(s, scale = 1) {
  const back = `h${n(-scale)}z`;
  const wide = `h${n(scale)}v`;
  const steps = Array.from({ length: 9 }, (_, i) => n(i * scale));
  let d = "";
  let x = 0;
  for (const ch of s) {
    for (const col of glyph(ch)) {
      const left = n(x * scale);
      for (let y = 0; y < 8; y++) {
        if (!((col >> y) & 1)) continue;
        let h = 1;
        while ((col >> (y + h)) & 1) h++;
        d += `M${left} ${steps[y]}${wide}${steps[h]}${back}`;
        y += h;
      }
      x++;
    }
    x++;
  }
  return d;
}

export class Canvas {
  items = [];
  // Raw SVG with the box it covers, so a tile only carries what it shows
  add(box, svg) {
    this.items.push({ box, svg });
    return this;
  }
  rect(x, y, w, h, fill, attrs = "") {
    return this.add([x, y, w, h], `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${attrs && ` ${attrs}`}/>`);
  }
  text(s, x, y, { scale = 1, fill = "#F1EDE3", align = "left", attrs = "" } = {}) {
    s = plain(s);
    const w = textWidth(s, scale);
    const left = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
    return this.add([left, y, w, 8 * scale], textSvg(s, left, y, scale, fill, attrs));
  }
  sprite(x, y, rows, colors, attrs = "") {
    return this.add([x, y, Math.max(...rows.map((r) => r.length)), rows.length], spriteSvg(x, y, rows, colors, attrs));
  }
  // Everything that touches the box, as a standalone SVG
  tile(x, y, w, h, { title, css = "", defs = "" }) {
    const body = this.items
      .filter(({ box: [bx, by, bw, bh] }) => bx < x + w && bx + bw > x && by < y + h && by + bh > y)
      .map((i) => i.svg)
      .join("\n");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${n(w * 4)}" height="${n(h * 4)}" preserveAspectRatio="none" role="img" aria-label="${esc(title)}" shape-rendering="crispEdges">
<title>${esc(title)}</title>
<style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
${defs ? `<defs>${defs}</defs>\n` : ""}${body}
</svg>
`;
  }
}

export const textSvg = (s, x, y, scale, fill, attrs = "") =>
  `<path transform="translate(${n(x)} ${n(y)})" d="${textPath(s, scale)}" fill="${fill}" shape-rendering="geometricPrecision"${attrs && ` ${attrs}`}/>`;

// One character per pixel, "." is empty. Runs of a colour become one shape.
export function spriteSvg(x, y, rows, colors, attrs = "") {
  const paths = {};
  rows.forEach((row, ry) => {
    for (let i = 0; i < row.length; ) {
      const c = row[i];
      let len = 1;
      while (row[i + len] === c) len++;
      if (colors[c]) paths[c] = (paths[c] || "") + `M${i} ${ry}h${len}v1h${-len}z`;
      i += len;
    }
  });
  const body = Object.entries(paths).map(([c, d]) => `<path fill="${colors[c]}" d="${d}"/>`).join("");
  return `<g transform="translate(${n(x)} ${n(y)})"${attrs && ` ${attrs}`}>${body}</g>`;
}
