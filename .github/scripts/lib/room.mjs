// Draws the harbour office: one 240 x 126 scene, cut into tiles so each object can be its own link.
import { Canvas, textSvg, spriteSvg, textWidth, fit } from "./pixel.mjs";

export const C = {
  ink: "#0B0D14", panel: "#10141F", line: "#262D3D",
  wallA: "#182233", wallB: "#1B263A", seam: "#131B29",
  cream: "#F1EDE3", muted: "#98A2B5", red: "#E5242B",
  teak: "#7A4B2E", teakDark: "#56331F", teakLight: "#96603C",
  floor: "#3A2A22", floorDark: "#2E211B",
  brass: "#D9A441", brassDark: "#9C6F22", lamp: "#FFD56B",
  leaf: "#3E9B5B", leafDark: "#2C7344", pot: "#B4532F", potDark: "#8C3E22",
};
const DAY = 80; // seconds for one day outside the window

// International maritime signal flags, 10 x 8
function flag(letter, x, y, i) {
  const r = (fx, fy, w, h, c) => `<rect x="${fx}" y="${fy}" width="${w}" height="${h}" fill="${c}"/>`;
  const blue = "#2458B8", white = C.cream, yellow = "#F2C230";
  const tail = `<path d="M10 0V8L7.5 4z" fill="$"/>`; // swallowtail cut, painted in the wall colour
  const art = {
    A: r(0, 0, 5, 8, white) + r(5, 0, 5, 8, blue) + tail,
    I: r(0, 0, 10, 8, yellow) + r(4, 2, 2, 4, C.ink) + r(3, 3, 4, 2, C.ink),
    J: r(0, 0, 10, 8, blue) + r(0, 2.67, 10, 2.67, white),
    C: r(0, 0, 10, 8, blue) + r(0, 1.6, 10, 4.8, white) + r(0, 3.2, 10, 1.6, C.red),
    O: r(0, 0, 10, 8, C.red) + `<path d="M0 0V8H10z" fill="${yellow}"/>`,
    B: r(0, 0, 10, 8, C.red) + tail,
  }[letter].replace("$", C.wallA);
  return `<g transform="translate(${x} ${y})"><g class="flag" style="animation-delay:${-i * 0.45}s">${art}</g></g>`;
}

const CAT_SLEEP = [
  "..................o..o....",
  ".................oowwoo...",
  "........wwwwwww..owwwwo...",
  ".....wwwwwoooowwwwwwwww...",
  "...wwwwwwoooooowweeweew...",
  "..wwooowwwooooowwwwwpww...",
  ".wwooooowwwwwwwwwwwwwww...",
  ".wwooooowwwwwwwwwwwwwwwww.",
  "gwwwooowwwwwwwwwwwwwwwwwww",
  "ggwwwwwwwwwwwwwwwwwwwwwww.",
  ".ggggggggggggwwwwwwwww....",
];
const CAT_SIT = [
  "....o....o......",
  "...oow..woo.....",
  "...owwwwwwo.....",
  "...wwwwwwww.....",
  "...wkwwwwkw.....",
  "...wkwwwwkw.....",
  "...wwwppwww.....",
  "....wwwwww......",
  "....rrrryr......",
  "...wwwwwwwww....",
  "..wwwwwwwwwww...",
  "..wwwwwwwooowww.",
  "..wwwwwwoooooww.",
  "..wwwwwwoooooww.",
  "..wwgwwwwooowww.",
  "..wwgwwwwwwwwww.",
  "..wwgwwwwwwwwww.",
  ".wwwgwwwwwwwwww.",
];
const CAT = { w: "#EFE6D6", o: "#D98A45", g: "#C9BCA6", k: "#20242E", e: "#8B7B68", p: "#D9827A", r: C.red, y: C.lamp };

const CSS = `
.flag{animation:wave 3.2s ease-in-out infinite;transform-origin:5px 0}
@keyframes wave{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(4deg)}}
`;
const WINDOW_CSS = `
.sky{fill:#7FC3EE;animation:sky ${DAY}s linear infinite}
@keyframes sky{0%,30%{fill:#7FC3EE}40%{fill:#E58A6B}50%,80%{fill:#101A3A}90%{fill:#D98F8A}100%{fill:#7FC3EE}}
.low{fill:#B7DFF3;animation:low ${DAY}s linear infinite}
@keyframes low{0%,30%{fill:#B7DFF3}40%{fill:#F6B26B}50%,80%{fill:#1B2750}90%{fill:#F0B49A}100%{fill:#B7DFF3}}
.far{fill:#7FA3C0;animation:far ${DAY}s linear infinite}
@keyframes far{0%,30%{fill:#7FA3C0}40%{fill:#A0607A}50%,80%{fill:#18224A}90%{fill:#8E6A8A}100%{fill:#7FA3C0}}
.near{fill:#4F7596;animation:near ${DAY}s linear infinite}
@keyframes near{0%,30%{fill:#4F7596}40%{fill:#6B3F60}50%,80%{fill:#0B1230}90%{fill:#5E4A70}100%{fill:#4F7596}}
.sea{fill:#2F7FA8;animation:sea ${DAY}s linear infinite}
@keyframes sea{0%,30%{fill:#2F7FA8}40%{fill:#8C5068}50%,80%{fill:#0E1A42}90%{fill:#6F5F86}100%{fill:#2F7FA8}}
.night{opacity:0;animation:night ${DAY}s linear infinite}
@keyframes night{0%,42%{opacity:0}52%,78%{opacity:1}88%,100%{opacity:0}}
.sun{transform:translate(20px,46px);animation:sun ${DAY}s linear infinite}
@keyframes sun{0%{transform:translate(20px,46px)}20%{transform:translate(38px,45px)}42%{transform:translate(58px,72px)}43%,86%{transform:translate(4px,74px)}100%{transform:translate(20px,46px)}}
.moon{transform:translate(0,80px);animation:moon ${DAY}s linear infinite}
@keyframes moon{0%,44%{transform:translate(8px,76px)}60%{transform:translate(24px,46px)}84%{transform:translate(60px,76px)}100%{transform:translate(60px,80px)}}
.dhow{transform:translateX(18px);animation:sail 46s linear infinite}
@keyframes sail{0%{transform:translateX(18px)}52%{transform:translateX(66px)}52.01%{transform:translateX(-14px)}100%{transform:translateX(18px)}}
.bob{animation:bob 2.6s ease-in-out infinite}
@keyframes bob{50%{transform:translateY(.6px)}}
.cloud{animation:drift 70s linear infinite}
@keyframes drift{0%{transform:translateX(0)}60%{transform:translateX(60px)}60.01%{transform:translateX(-30px)}100%{transform:translateX(0)}}
.glint{animation:glint 2.4s steps(2) infinite}
@keyframes glint{50%{transform:translateX(2px)}}
`;
const DIAL_CSS = `
.dial{animation:dial ${DAY}s linear infinite;transform-origin:82.5px 44.5px;transform:rotate(-40deg)}
@keyframes dial{from{transform:rotate(-40deg)}to{transform:rotate(320deg)}}
.cord{animation:cord 4s ease-in-out infinite;transform-origin:88px 64px}
@keyframes cord{50%{transform:rotate(5deg)}}
`;
const SCREEN_CSS = `
.cur{animation:blink 1.1s steps(1) infinite}
@keyframes blink{50%{opacity:0}}
.steam{animation:steam 3s linear infinite}
@keyframes steam{0%{opacity:0;transform:translateY(1px)}40%{opacity:.5}100%{opacity:0;transform:translateY(-4px)}}
`;
const CAT_CSS = `
.z{opacity:.9;animation:z 3.6s linear infinite}
@keyframes z{0%{opacity:0;transform:translate(0,2px)}30%{opacity:.9}100%{opacity:0;transform:translate(4px,-8px)}}
.breath{animation:breath 3.6s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}
@keyframes breath{50%{transform:scaleY(.95)}}
.tail{animation:tail 1.8s ease-in-out infinite;transform-box:fill-box;transform-origin:0 100%}
@keyframes tail{50%{transform:rotate(14deg)}}
.lid{opacity:0;animation:lid 5s steps(1) infinite}
@keyframes lid{94%{opacity:1}}
`;
const PLANT_CSS = `
.sway{animation:sway 5s ease-in-out infinite;transform-origin:25px 104px}
@keyframes sway{0%,100%{transform:rotate(-1.2deg)}50%{transform:rotate(1.6deg)}}
`;

// A small cream tag with a pointer, used for everything a visitor can do
function tag(c, label, x, y, point = "down", px = 0) {
  const w = textWidth(label, 0.5) + 5;
  c.rect(x, y, w, 7.5, C.cream);
  if (point === "down") c.add([x, y + 7, w, 3], `<path d="M${x + px} ${y + 7.5}h3l-1.5 2z" fill="${C.cream}"/>`);
  if (point === "left") c.add([x - 2, y, 3, 8], `<path d="M${x} ${y + 2.2}v3l-2-1.5z" fill="${C.cream}"/>`);
  c.text(label, x + 2.5, y + 2, { scale: 0.5, fill: C.ink });
}

export function drawRoom(data, state, now = new Date()) {
  const c = new Canvas();
  const lit = state.lamp.on;
  const hoursSince = (iso) => (iso ? (now - new Date(iso)) / 36e5 : Infinity);
  const fed = hoursSince(state.cat.fedAt) < 24;
  const thirsty = hoursSince(state.plant.wateredAt) >= 24;

  // Wall, skirting, floor
  for (let x = 0; x < 240; x += 12) {
    c.rect(x, 0, 12, 105, (x / 12) % 2 ? C.wallB : C.wallA);
    c.rect(x, 0, 0.6, 105, C.seam);
  }
  c.rect(0, 105, 240, 3, C.teakDark);
  c.rect(0, 108, 240, 18, C.floor);
  for (const [y, off] of [[113, 0], [119, 26], [124.5, 12]]) {
    for (let x = -off; x < 240; x += 52) c.rect(Math.max(0, x), y, Math.min(49, 240 - x, x + 49), 0.8, C.floorDark);
  }
  if (lit) {
    c.add([40, 46, 90, 62], `<path d="M75 64H90L104 105H61z" fill="${C.lamp}" opacity=".09"/>`);
    c.add([64, 48, 40, 38], `<path d="M74.5 64H90.5L97 86H68z" fill="${C.lamp}" opacity=".2"/>`);
  }

  // Name board on two ropes
  c.rect(74, 0, 0.8, 6, C.brassDark).rect(165.2, 0, 0.8, 6, C.brassDark);
  c.rect(52, 5, 136, 26, C.teakDark).rect(53.5, 6.5, 133, 23, C.cream);
  for (const x of [55, 184]) for (const y of [8, 27]) c.rect(x, y, 1, 1, C.brassDark);
  const nameScale = Math.min(1.5, 122 / textWidth("ATHUL IYJU JACOB"));
  c.text("ATHUL IYJU JACOB", 120, 9.5, { scale: nameScale, fill: C.ink, align: "center" });
  c.text("MARKETER WHO SHIPS CODE", 120, 23, { scale: 0.55, fill: "#B3161D", align: "center" });

  // Bunting: A I J on the left, A C O B on the right
  c.add([0, 0, 52, 14], `<path d="M0 5Q26 12 52 7" fill="none" stroke="${C.brassDark}" stroke-width=".6" shape-rendering="auto"/>`);
  c.add([188, 0, 52, 14], `<path d="M188 7Q214 12 240 5" fill="none" stroke="${C.brassDark}" stroke-width=".6" shape-rendering="auto"/>`);
  [["A", 5, 7.2], ["I", 20, 8.9], ["J", 35, 8.9], ["A", 190, 7.6], ["C", 202.3, 8.9], ["O", 214.6, 8.8], ["B", 226.9, 7.2]].forEach(([l, x, y], i) =>
    c.add([x - 2, y - 1, 14, 11], flag(l, x, y, i))
  );

  drawWindow(c);

  // Day dial: sun half up by day, moon half up by night, in step with the window
  c.add([74, 36, 17, 17], `<g shape-rendering="geometricPrecision"><circle cx="82.5" cy="44.5" r="7.5" fill="${C.brassDark}"/><circle cx="82.5" cy="44.5" r="6.6" fill="${C.brass}"/>
<g class="dial"><path d="M76.8 44.5a5.7 5.7 0 0 1 11.4 0z" fill="#8CCBF0"/><path d="M76.8 44.5a5.7 5.7 0 0 0 11.4 0z" fill="#141D40"/><circle cx="82.5" cy="41.7" r="1.5" fill="${C.lamp}"/><circle cx="82.5" cy="47.3" r="1.4" fill="${C.cream}"/><circle cx="83.2" cy="46.9" r="1.2" fill="#141D40"/></g><path d="M81.5 37h2l-1 2.6z" fill="${C.red}"/></g>`);

  drawShelves(c, data);
  drawPlant(c, state, thirsty);

  // Desk, crate and the ship's log
  c.rect(142.5, 100, 21, 16, C.teak).rect(142.5, 100, 21, 1.5, C.teakLight).rect(142.5, 108, 21, 0.8, C.teakDark).rect(142.5, 114.5, 21, 1.5, C.teakDark);
  c.add([150, 102, 6, 6], `<path transform="translate(.6 0)" d="M152 103h1v3.8h-1zM150.5 104h4v.7h-4zM149.5 105.5h.8v1h1.7v.800h-2.5zM154.7 105.5h.8v1.8h-2.5v-.800h1.7z" fill="${C.cream}" opacity=".8"/>`);
  c.text("OLD PORT", 153, 110.1, { scale: 0.4, fill: C.cream, align: "center" });
  c.rect(74, 90, 3.5, 26, C.teakDark).rect(164.5, 90, 3.5, 26, C.teakDark);
  c.rect(70, 86, 102, 2.8, C.teakLight).rect(70, 88.8, 102, 2.6, C.teak);

  c.rect(82, 93.5, 56, 27, C.teakDark).rect(83.2, 94.7, 53.6, 24.6, "#121A26");
  c.text("SHIP'S LOG", 85.5, 96.5, { scale: 0.5, fill: C.lamp });
  c.text(state.log.total > 99 ? `${state.log.total}` : `${state.log.total} SIGNED`, 134.5, 96.9, { scale: 0.4, fill: C.muted, align: "right" });
  const names = state.log.recent.slice(0, 3);
  for (let i = 0; i < 3; i++) {
    const y = 102.8 + i * 5.3;
    c.rect(85.5, y + 3.9, 49, 0.3, "#2C3A4E");
    if (names[i]) c.text(fit(`@${names[i]}`, 49, 0.45), 85.5, y, { scale: 0.45 });
    else if (i === names.length) c.text("your name here", 85.5, y, { scale: 0.45, fill: C.muted });
  }

  // Lamp
  c.rect(77, 84, 11, 2, C.brassDark).rect(81.7, 64, 1.6, 20, C.brass);
  c.add([73, 53, 19, 12], `<path d="M78 54H87L91 64H74z" fill="${lit ? C.lamp : "#6E6654"}"/><path d="M74.4 63H90.6L91 64H74z" fill="${lit ? "#FFF2C4" : "#4E483B"}"/>`);

  drawCat(c, fed);

  // With the lamp off the room goes dim, but the screen and the window keep their own light
  if (!lit) {
    c.add([0, 0, 240, 126], `<path d="M0 0H240V126H0zM8 40V79H64V40zM99 42V77H161V42z" fill-rule="evenodd" fill="#05070F" opacity=".47"/>`);
  }
  drawMonitor(c, data, lit);

  // Cord and tags sit on top so they stay readable in the dark
  c.add([85, 64, 6, 12], `<g class="cord"><rect x="87.7" y="64" width=".6" height="7" fill="${C.brassDark}"/><rect x="87" y="71" width="2" height="2" fill="${C.red}"/></g>`);
  if (!lit) tag(c, "LIGHT", 73.5, 75, "none");
  if (thirsty) tag(c, "WATER ME", 31, 95, "left");
  if (!fed) tag(c, "FEED ME", 205, 93.5, "down", 4);

  // Notched corners
  const k = (x, y, w, h) => c.rect(x, y, w, h, C.ink);
  k(0, 0, 240, 1); k(0, 125, 240, 1); k(0, 0, 1, 126); k(239, 0, 1, 126);
  return c;
}

function drawWindow(c) {
  c.rect(5, 37, 62, 45, C.teakDark).rect(6.5, 38.5, 59, 42, C.teak).rect(3, 80.5, 66, 3, C.teakLight).rect(3, 83.5, 66, 1.2, C.teakDark);
  const lights = [];
  for (const [x, y] of [[11, 66], [13, 63], [19, 67], [22, 64], [27, 61], [27, 66], [32, 60], [33, 65], [39, 66], [45.5, 60], [47, 64], [46, 55], [47, 50], [52, 66], [56, 63], [58, 67], [61, 65], [16, 60]]) {
    lights.push(`<rect x="${x}" y="${y}" width=".9" height=".9"/>`);
  }
  const stars = [[12, 44], [19, 49], [25, 42], [33, 52], [40, 44], [52, 47], [57, 42], [61, 53], [30, 46], [55, 55]]
    .map(([x, y]) => `<rect x="${x}" y="${y}" width=".7" height=".7"/>`).join("");
  c.add([8, 40, 56, 39], `<svg x="8" y="40" width="56" height="39" viewBox="8 40 56 39">
<rect class="sky" x="8" y="40" width="56" height="31"/><rect class="low" x="8" y="63" width="56" height="8" opacity=".8"/>
<g class="night" fill="${C.cream}">${stars}</g>
<g class="sun"><path d="M-3-2h1v-1h4v1h1v4h-1v1h-4v-1h-1z" fill="#FFE08A"/></g>
<g class="moon"><path d="M-2-3h4v1h-2v1h-1v2h1v1h2v1h-4v-1h-1v-4h1z" fill="${C.cream}"/></g>
<g class="cloud" fill="#fff" opacity=".85"><path d="M12 47h9v-1h-2v-1h-4v1h-3zM44 51h7v-1h-2v-1h-3v1h-2z"/></g>
<path class="far" d="M8 71V65h3v-2h4v4h3v-5h3v3h3v6zM36 71v-7h3v-2h4v9zM50 71v-8h4v2h3v-4h3v5h4v5z"/>
<path class="near" d="M25 71V60l3.5-4v15zM30.5 71V58.5l3.5-4V71zM43.5 71v-9h1v-6h1v-6h.8v-5h.4v-3h.5v3h.4v5h.800v6h1v6h1v9zM12 71c0-6 1-11 5-15 .8 5 1 10 1 15zM17.8 56v-2h.5v17h-.5zM53 71v-4h6v4z"/>
<g class="night" fill="#FFD98A">${lights.join("")}</g>
<rect class="sea" x="8" y="71" width="56" height="8"/>
<g class="glint" fill="#fff" opacity=".28"><path d="M10 73h5v.5h-5zM24 74.5h7v.5h-7zM40 72.8h4v.5h-4zM50 75.5h8v.5h-8zM14 77h6v.5h-6zM34 77.2h5v.5h-5z"/></g>
<g class="dhow"><g class="bob"><path d="M4.5 65.5v7h.6v-7z" fill="#4A2C1B"/><path d="M5.3 65.3L11 72H5.3zM4.3 66.5V72H1.5z" fill="#F4EBD8"/><path d="M0 72.5h12.5l-1.8 2.6H2z" fill="#6B3E24"/><path d="M.3 72.5h12v.6H.3z" fill="${C.red}"/></g></g>
</svg>`);
  c.rect(35.2, 40, 1.6, 39, C.teak).rect(8, 57.7, 56, 1.3, C.teak);
}

function drawMonitor(c, data, lit) {
  c.rect(127, 80, 6, 4, "#39404F").rect(119, 84, 22, 2, "#4A5263");
  c.rect(96.5, 39.5, 67, 41, "#4A5263").rect(97.5, 40.5, 65, 39, "#2B313E").rect(99, 42, 62, 35, "#0A101C");
  c.text("$", 101, 44, { scale: 0.45, fill: C.red }).text("git log --all", 105, 44, { scale: 0.45 });
  const rows = data.commits.slice(0, 6);
  const cycle = 22;
  let css = "";
  rows.forEach(({ repo, message }, i) => {
    const y = 49 + i * 4.6;
    const name = fit(repo, 27, 0.42);
    const x = 101 + textWidth(name, 0.42) + 2;
    const from = ((0.4 + i * 0.7) / cycle) * 100;
    css += `.l${i}{animation:l${i} ${cycle}s steps(1) infinite}@keyframes l${i}{0%{opacity:0}${from.toFixed(1)}%{opacity:1}98%{opacity:0}}`;
    c.add([99, y, 62, 4], `<g class="l${i}">${textSvg(name, 101, y, 0.42, C.lamp)}${textSvg(fit(message, 159.5 - x, 0.42), x, y, 0.42, "#8FD3A8")}</g>`);
  });
  c.screenCss = css;
  c.rect(105 + textWidth("git log --all", 0.45) + 1.5, 44, 1.8, 3.2, C.cream, 'class="cur"');
  if (!lit) c.add([92, 80, 76, 8], `<path d="M100 81H160L168 86H92z" fill="#8FD3A8" opacity=".07"/>`);
  // Mug
  const mug = lit ? [C.cream, "#CFC8B8", C.red] : ["#6F6E70", "#5B5A5E", "#701A22"];
  c.rect(146, 78, 7, 8, mug[0]).rect(146, 80.5, 7, 2, mug[2]);
  c.add([153, 79, 3, 6], `<path d="M153 79.5h2.5v4.5h-2.5v-1h1.5v-2.5h-1.5z" fill="${mug[1]}"/>`);
  c.add([147, 70, 6, 8], `<path class="steam" d="M148 76v-2h1v-2h1v2h-1v2zM151 75v-2h.8v2z" fill="${C.cream}" opacity=".3"/>`);
}

function drawShelves(c, data) {
  const shelf = (y) => c.rect(171, y, 62, 2, C.teakLight).rect(171, y + 2, 62, 1, C.teakDark).rect(176, y + 3, 1.5, 2, C.brassDark).rect(226.5, y + 3, 1.5, 2, C.brassDark);
  shelf(57);
  // Twenty books, one for every 5% of the code
  const books = shares(data.languages, 20).flatMap((count, i) => Array(count).fill(data.languages[i].color));
  const heights = [13, 15, 12.5, 14, 16, 13.5, 12, 15.5, 14.5, 13];
  books.forEach((color, i) => {
    const h = heights[(i * 7) % 10];
    const x = 174 + i * 2.8;
    c.rect(x, 57 - h, 2.6, h, color).rect(x, 57 - h + 2, 2.6, 1, "#0B0D14", 'opacity=".35"').rect(x + 2.2, 57 - h, 0.4, h, "#0B0D14", 'opacity=".35"');
  });
  shelf(81);
  // Ship in a bottle
  c.add([172, 66, 34, 16], `<path d="M175 69h20v1h2v2.5h5v4h-5V79h-2v1h-20v-1h-1v-9h1z" fill="#A9D3E0" opacity=".22"/><path d="M202 72.8h2.5v3.4H202z" fill="#B98A5A"/><path d="M175.5 77h19.5v2h-19.5z" fill="#2F7FA8" opacity=".8"/><path d="M178 75h13l-2 2.5h-9.5z" fill="#6B3E24"/><path d="M181 70.5h3v4h-3zM185.5 70h3.5v4.5h-3.5z" fill="${C.cream}"/><path d="M182.3 69.5h.5V75h-.5zM187 69.3h.5V75h-.5z" fill="#4A2C1B"/><path d="M176.5 70h14v.6h-14z" fill="#fff" opacity=".45"/><path d="M177 80h3v1h-3zM190 80h3v1h-3z" fill="${C.teakDark}"/>`);
  // A cup for every hundred stars
  const cups = Math.min(3, Math.floor(data.stars / 100));
  for (let i = 0; i < cups; i++) {
    const x = 208 + i * 8;
    c.add([x, 70, 7, 11], `<path d="M${x + 1} 70h5v3h-1v2h-1v3h1v1h1v2h-5v-2h1v-1h1v-3h-1v-2h-1z" fill="${C.brass}"/><path d="M${x} 71h1v2h-1zM${x + 6} 71h1v2h-1z" fill="${C.brass}"/><path d="M${x + 1} 79h5v2h-5z" fill="${C.brassDark}"/>`);
  }
  c.text(`${data.stars} STARS`, 219.5, 64.5, { scale: 0.45, fill: C.muted, align: "center" });
}

function drawPlant(c, state, thirsty) {
  const level = state.plant.level; // 1 to 6
  const top = 103 - level * 3.1;
  const green = thirsty ? ["#7F9A4E", "#617638"] : [C.leaf, C.leafDark];
  let s = `<rect x="24.3" y="${top}" width="1.4" height="${105 - top}" fill="${green[1]}"/>`;
  for (let i = 0; i < level; i++) {
    const y = 100.5 - i * 3.1;
    const w = 7.5 - i * 0.7;
    const droop = thirsty ? 1.2 : -1.2;
    s += i % 2
      ? `<path d="M25.5 ${y}h${w}v${droop}h2v2h-${w + 2}z" fill="${green[0]}"/>`
      : `<path d="M24.5 ${y}h-${w}v${droop}h-2v2h${w + 2}z" fill="${green[i % 4 ? 0 : 1]}"/>`;
  }
  if (level >= 5) s += `<path d="M23 ${top - 3}h4v1h1v2h-1v1h-4v-1h-1v-2h1z" fill="${C.red}"/><rect x="24.2" y="${top - 2}" width="1.6" height="1.6" fill="${C.lamp}"/>`;
  c.add([10, top - 4, 30, 110 - top], `<g class="sway">${s}</g>`);
  c.rect(16, 104.5, 18, 3.5, C.pot);
  c.add([17, 108, 16, 11], `<path d="M17.5 108H32.5L30.5 119H19.5z" fill="${C.pot}"/><path d="M17.5 108H32.5L32.3 109.2H17.7z" fill="${C.potDark}"/>`);
}

function drawCat(c, fed) {
  c.add([220, 113, 14, 7], `<path d="M221 115h12l-1.5 4.5h-9z" fill="${C.red}"/><path d="M221 114.5h12v1h-12z" fill="#F0585D"/>${fed ? `<path d="M222.5 113.5h9v1h-9zM224 112.7h5v1h-5z" fill="#9A6236"/>` : ""}`);
  if (fed) {
    c.add([208, 105, 12, 15], `<path class="tail" d="M210 117h4v-6h1v-3h2v4h-1v7h-6z" fill="${CAT.o}"/>`);
    c.sprite(196, 101.5, CAT_SIT, CAT);
    c.add([199, 105, 8, 3], `<path class="lid" d="M200 105.5h1v2h-1zM205 105.5h1v2h-1z" fill="${CAT.w}"/>`);
  } else {
    c.add([188, 108, 28, 12], `<g class="breath">${spriteSvg(189, 108.5, CAT_SLEEP, CAT)}</g>`);
    c.text("z", 184, 100, { scale: 0.7, fill: C.muted, attrs: "" });
    c.add([180, 90, 14, 14], `<g class="z">${textSvg("Z", 188, 97, 0.8, C.cream)}</g>`);
  }
}

// Whole items per entry that add up to total, every entry getting at least one
export function shares(list, total) {
  const sum = list.reduce((n, l) => n + l.size, 0);
  const exact = list.map((l) => (l.size / sum) * total);
  const out = exact.map((v) => Math.max(1, Math.floor(v)));
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = exact.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
  for (let i = 0; left > 0; i++, left--) out[order[i % order.length]]++;
  while (left++ < 0) out[out.indexOf(Math.max(...out))]--;
  return out;
}

export const TILES = [
  { id: "sign", box: [0, 0, 240, 34], css: CSS },
  { id: "window", box: [0, 34, 70, 52], css: WINDOW_CSS },
  { id: "lamp", box: [70, 34, 25, 52], css: DIAL_CSS },
  { id: "screen", box: [95, 34, 71, 52], css: SCREEN_CSS },
  { id: "shelf", box: [166, 34, 74, 52], css: "" },
  { id: "plant", box: [0, 86, 62, 40], css: PLANT_CSS },
  { id: "log", box: [62, 86, 110, 40], css: "" },
  { id: "cat", box: [172, 86, 68, 40], css: CAT_CSS },
];
