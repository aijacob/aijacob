// The library: one book per public repo, each its own picture so it can be its own link.
import { Canvas, esc, textPath, textWidth, plain } from "./pixel.mjs";
import { BINDING, C } from "./palette.mjs";
import { mix } from "./sky.mjs";

export const PER_SHELF = 14;
const W = 17, H = 56, PLANK = 52;
const sum = (s) => [...s].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);

function back(c, w) {
  c.rect(0, 0, w, H, "#23160F").rect(0, 0, w, 1.6, "#150D09").rect(0, PLANK, w, 2.6, C.teakLight).rect(0, PLANK + 2.6, w, 1.4, C.teakDark);
}

export function drawBook({ name, category }) {
  const c = new Canvas();
  back(c, W);
  const seed = sum(name);
  const base = BINDING[category] || BINDING.more;
  const cloth = seed % 3 === 0 ? mix(base, "#0B0D14", 0.22) : seed % 3 === 1 ? base : mix(base, "#FFFFFF", 0.1);
  const h = 44 + (seed % 5);
  const top = PLANK - h;
  const light = category === "launch";
  const ink = light ? C.ink : C.cream;
  c.rect(0.7, top, 15.6, h, cloth).rect(0.7, top, 1, h, mix(cloth, "#FFFFFF", 0.22)).rect(15, top, 1.3, h, mix(cloth, "#0B0D14", 0.35));
  for (const y of [top + 1.8, PLANK - 3]) c.rect(0.7, y, 15.6, 0.8, light ? "#6E4A12" : C.brass);
  // Long names take two lines, split at the hyphen nearest the middle
  const text = plain(name);
  const cuts = [...text.matchAll(/-/g)].map((m) => m.index + 1).sort((a, b) => Math.abs(a - text.length / 2) - Math.abs(b - text.length / 2));
  const lines = text.length > 15 && cuts.length ? [text.slice(0, cuts[0]), text.slice(cuts[0])] : [text];
  const scale = Math.min(lines.length > 1 ? 0.65 : 1, ...lines.map((l) => (h - 9) / textWidth(l)));
  lines.forEach((line, i) => {
    const x = 8.4 + 3.6 * scale + (lines.length > 1 ? (i ? -4 : 3.4) * 0.9 : 0);
    const y = top + 2.6 + (h - 5.6 - textWidth(line, scale)) / 2;
    c.add([0, 0, W, H], `<path transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(90)" d="${textPath(line, scale)}" fill="${ink}" shape-rendering="geometricPrecision"/>`);
  });
  return c.tile(0, 0, W, H, { title: name });
}

// Fills the end of the last shelf
export function drawRest(books) {
  const c = new Canvas();
  const w = W * books;
  back(c, w);
  const x = w / 2;
  c.add([x - 7, 30, 14, 22], `<g shape-rendering="geometricPrecision"><circle cx="${x}" cy="39" r="6" fill="#2F7FA8"/><path d="M${x - 4} 36l3-2 3 1-1 3-3 1zM${x} 41l3-2 2 1-2 3.5-2 .5z" fill="${C.leaf}"/><path d="M${x + 5.5} 33a8 8 0 0 1-5.500 13.8" fill="none" stroke="${C.brass}" stroke-width="1"/></g><path d="M${x - 0.7} 46h1.400v4h-1.400zM${x - 4} 50h8v2h-8z" fill="${C.brassDark}"/>`);
  return c.tile(0, 0, w, H, { title: "A globe at the end of the shelf" });
}

export function drawSign(categories, count) {
  const c = new Canvas();
  c.rect(0, 0, 240, 24, C.teakDark).rect(0, 22.4, 240, 1.6, "#150D09");
  c.text("THE LIBRARY", 7, 5, { scale: 0.9 });
  c.text(`${count} books, every one a repo. Tap a spine to open it.`, 74, 6.8, { scale: 0.5, fill: "#D8CDBB" });
  let x = 7;
  for (const { id, shelf: title } of categories) {
    c.rect(x, 15.3, 3.2, 3.8, BINDING[id]);
    c.text(title, x + 4.6, 15.4, { scale: 0.42 });
    x += textWidth(plain(title), 0.42) + 11;
  }
  return c.tile(0, 0, 240, 24, { title: `The library: ${count} repos as books. ${esc(categories.map((k) => k.title).join(", "))}` });
}
