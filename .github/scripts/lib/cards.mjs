// The cards under the room: link signs, the numbers, a container yard and a cargo ship.
import { Canvas, textWidth } from "./pixel.mjs";
import { C, shares } from "./room.mjs";

const num = (v) => v.toLocaleString("en-US");

export const LINKS = [
  ["website", "WEBSITE"], ["oldport", "OLD PORT"], ["linkedin", "LINKEDIN"],
  ["behance", "BEHANCE"], ["instagram", "INSTAGRAM"], ["email", "EMAIL"],
];
export function drawLink(label) {
  const c = new Canvas();
  c.rect(1, 1, 38, 11, C.line).rect(1.6, 1.6, 36.8, 9.8, C.panel).rect(1.6, 1.6, 1.2, 9.8, C.red);
  c.text(label, 20.6, 4.7, { scale: 0.55, align: "center" });
  return c.tile(0, 0, 40, 13, { title: label });
}

export function drawStats(data) {
  const c = new Canvas();
  c.rect(0, 0, 240, 30, C.panel);
  const figures = [
    [data.tools, "OPEN SOURCE TOOLS"], [data.stars, "STARS"], [data.commits12m, "COMMITS IN A YEAR"],
    [data.pulls, "PULL REQUESTS"], [`${data.streak.longest}D`, "BEST STREAK"],
  ];
  const at = [8, 63, 103, 158, 206];
  figures.forEach(([value, label], i) => {
    const x = at[i];
    if (i) c.rect(x - 6, 7, 0.5, 16, C.line);
    c.text(typeof value === "number" ? num(value) : value, x, 6, { scale: 1.5, fill: i ? C.cream : "#FF5A60" });
    c.text(label, x, 21, { scale: 0.42, fill: C.muted });
  });
  return c.tile(0, 0, 240, 30, { title: figures.map(([v, l]) => `${v} ${l.toLowerCase()}`).join(", ") });
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const LIVERY = ["#C8323A", "#2F6F8F", "#D9A441", "#4E8C6A"]; // one container colour per month, in turn

export function drawYard(data) {
  const c = new Canvas();
  const weeks = data.weeks.slice(-53);
  const max = Math.max(...weeks.map((w) => w.count), 1);
  const unit = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find((u) => max / u <= 9) || 1000;
  const ground = 54;
  c.rect(0, 0, 240, 66, C.panel).rect(0, ground, 240, 12, "#1B2230").rect(0, ground, 240, 0.8, "#39445A");
  c.text("CONTAINER YARD", 8, 6, { scale: 0.6 });
  c.text(`${num(weeks.reduce((n, w) => n + w.count, 0))} contributions in a year. One box is ${unit}.`, 8, 13, { scale: 0.45, fill: C.muted });
  // Gantry crane working the newest stack
  const end = 8 + (weeks.length - 1) * 3.9;
  const steel = "#E0A030";
  c.rect(end - 7, 11, 1.5, ground - 11, steel).rect(end + 13, 11, 1.5, ground - 11, steel).rect(end - 22, 10, 42, 2, steel).rect(end - 22, 12, 42, 0.6, "#8C6218");
  c.rect(end - 8, ground - 1.5, 3.5, 1.5, "#5B6478").rect(end + 12, ground - 1.5, 3.5, 1.5, "#5B6478");
  // Its own viewport, so the cable never shows above the gantry
  c.add([end - 2, 8, 16, 46], `<svg x="${end - 2}" y="8" width="16" height="46" viewBox="${end - 2} 8 16 46"><g class="hoist"><rect x="${end + 6.3}" y="-26" width=".5" height="40" fill="${C.muted}"/><rect x="${end + 4.8}" y="14" width="3.5" height="2.9" fill="${C.red}"/></g><rect x="${end + 4}" y="8" width="5" height="4.6" fill="${C.cream}"/></svg>`);
  let lastMonth = null;
  let labelled = -99;
  weeks.forEach((w, i) => {
    const x = 8 + i * 3.9;
    const month = new Date(`${w.start}T00:00:00Z`).getUTCMonth();
    const boxes = w.count ? Math.max(1, Math.round(w.count / unit)) : 0;
    for (let b = 0; b < boxes; b++) {
      const y = ground - (b + 1) * 3.2;
      c.rect(x, y, 3.5, 2.9, LIVERY[month % 4]).rect(x + 1, y + 0.6, 0.35, 1.7, C.ink, 'opacity=".35"').rect(x + 2.1, y + 0.6, 0.35, 1.7, C.ink, 'opacity=".35"');
    }
    if (month !== lastMonth && x - labelled > 13) {
      c.text(MONTHS[month], x, ground + 4, { scale: 0.45, fill: C.muted });
      labelled = x;
    }
    lastMonth = month;
  });
  return c.tile(0, 0, 240, 66, {
    title: `${num(weeks.reduce((n, w) => n + w.count, 0))} contributions in the last year, drawn as stacked containers by week`,
    css: `.hoist{animation:hoist 9s ease-in-out infinite}@keyframes hoist{0%,12%{transform:none}50%,62%{transform:translateY(36px)}100%{transform:none}}`,
    defs: "",
  });
}

export function drawShip(data) {
  const c = new Canvas();
  const langs = data.languages;
  const total = langs.reduce((n, l) => n + l.size, 0);
  c.rect(0, 0, 240, 66, C.panel);
  c.text("CARGO MANIFEST", 8, 6, { scale: 0.6 });
  c.text("What the code is made of, by size", 8, 13, { scale: 0.45, fill: C.muted });
  // 3 rows of 40 boxes: one box is a bit under 1%
  const boxes = shares(langs, 120).flatMap((count, i) => Array(count).fill(langs[i].color));
  let ship = "";
  boxes.forEach((color, i) => {
    const x = 24 + Math.floor(i / 3) * 4.1;
    const y = 35.5 - (i % 3) * 3.4;
    ship += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="3.8" height="3.1" fill="${color}"/><rect x="${(x + 1.7).toFixed(1)}" y="${(y + 0.7).toFixed(1)}" width=".4" height="1.7" fill="${C.ink}" opacity=".3"/>`;
  });
  ship += `<g transform="translate(170.5 0)"><path d="M22 24h14v15H22zM24 21h9v3h-9zM27 17h3v4h-3z" fill="${C.cream}"/><path d="M27 17h3v1.5h-3z" fill="${C.red}"/><path d="M24 26h2v2h-2zM28 26h2v2h-2zM32 26h2v2h-2zM24 31h2v2h-2zM28 31h2v2h-2zM32 31h2v2h-2z" fill="#2F6F8F"/></g>`;
  ship += `<path d="M10 39H222L218 50H19z" fill="#8E1F26"/><path d="M10 39H222L221.5 40.5H11.5z" fill="${C.cream}"/>`;
  c.add([10, 15, 215, 36], `<g class="ship">${ship}</g>`);
  c.text("OLD PORT", 24, 42.5, { scale: 0.5, attrs: 'class="ship"' });
  let waves = "";
  for (let x = -12; x < 252; x += 12) waves += `M${x} 48h6v-1h3v1h3v3h-12z`;
  c.add([0, 46, 240, 8], `<path class="sea1" d="${waves}" fill="#24587A"/>`);
  c.rect(0, 50, 240, 16, "#1B4562");
  const items = langs.map((l) => [l.color, `${l.name} ${((l.size / total) * 100).toFixed(1)}%`]);
  const widths = items.map(([, t]) => textWidth(t, 0.48) + 5);
  const gap = (224 - widths.reduce((a, b) => a + b, 0)) / Math.max(1, items.length - 1);
  let x = 8;
  items.forEach(([color, t], i) => {
    c.rect(x, 56.2, 3.4, 3.4, color).text(t, x + 5, 56.2, { scale: 0.48 });
    x += widths[i] + Math.min(gap, 12);
  });
  return c.tile(0, 0, 240, 66, {
    title: `Languages: ${items.map(([, t]) => t).join(", ")}`,
    css: `.ship{animation:bob 4s ease-in-out infinite}@keyframes bob{50%{transform:translateY(.9px)}}.sea1{animation:sea 3s linear infinite}@keyframes sea{to{transform:translateX(12px)}}`,
  });
}
