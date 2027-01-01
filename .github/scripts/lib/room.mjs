// Draws the harbour office: one 240 x 126 scene, cut into tiles so each object can be its own link.
import { Canvas, textSvg, spriteSvg, textWidth, fit } from "./pixel.mjs";
import { mix, skyNow } from "./sky.mjs";
import { BINDING, C } from "./palette.mjs";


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
.dhow{transform:translateX(18px);animation:sail 46s linear infinite}
@keyframes sail{0%{transform:translateX(18px)}52%{transform:translateX(66px)}52.01%{transform:translateX(-14px)}100%{transform:translateX(18px)}}
.bob{animation:bob 2.6s ease-in-out infinite}
@keyframes bob{50%{transform:translateY(.6px)}}
@keyframes drift{0%{transform:translateX(0)}60%{transform:translateX(64px)}60.01%{transform:translateX(-42px)}100%{transform:translateX(0)}}
.glint{animation:glint 2.4s steps(2) infinite}
@keyframes glint{50%{transform:translateX(2px)}}
.haze{animation:haze 24s ease-in-out infinite}
@keyframes haze{50%{transform:translateX(6px)}}
@keyframes fall{to{transform:translate(-6px,39px)}}
.bolt{opacity:0;animation:bolt 9s linear infinite}
@keyframes bolt{0%,60%{opacity:0}61%,63%{opacity:.9}66%,100%{opacity:0}}
`;
const DIAL_CSS = `
.cord{animation:cord 4s ease-in-out infinite;transform-origin:88px 64px}
@keyframes cord{50%{transform:rotate(5deg)}}
`;
const SCREEN_CSS = `
.cur{animation:blink 1.1s steps(1) infinite}
@keyframes blink{50%{opacity:0}}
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
const PHONE_CSS = `
.ring{animation:ring 7s linear infinite;transform-box:fill-box;transform-origin:50% 100%}
@keyframes ring{0%,80%,100%{transform:none}82%,86%,90%,94%{transform:translateY(-.6px) rotate(-5deg)}84%,88%,92%,96%{transform:translateY(-.6px) rotate(5deg)}}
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

export function drawRoom(data, state, books, now = new Date(), weather = null) {
  const c = new Canvas();
  const sky = skyNow(now, weather);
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
    c.add([40, 46, 90, 62], `<path d="M75 64H90L104 105H61z" fill="${C.lamp}" opacity="${(0.07 + sky.night * 0.08).toFixed(3)}"/>`);
    c.add([64, 48, 40, 38], `<path d="M74.5 64H90.5L97 86H68z" fill="${C.lamp}" opacity="${(0.16 + sky.night * 0.14).toFixed(3)}"/>`);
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

  // Weather plate under the flags
  if (sky.temp !== null) {
    c.rect(11, 20, 38, 14, C.brassDark).rect(11.8, 20.8, 36.4, 12.4, "#121A26");
    const t = String(sky.temp);
    const w = textWidth(t, 0.8);
    c.text(t, 14, 22.2, { scale: 0.8 }).text("C", 14 + w + 2.9, 22.2, { scale: 0.8 });
    c.add([14 + w, 22, 3, 3], `<path fill-rule="evenodd" d="M${14 + w + 0.7} 22.2h1.6v1.6h-1.6zM${14 + w + 1.2} 22.7v.6h.6v-.6z" fill="${C.cream}"/>`);
    c.text("DUBAI", 46, 23.6, { scale: 0.45, fill: C.muted, align: "right" });
    c.text(sky.label, 14, 29.4, { scale: 0.42, fill: C.lamp });
  }

  drawWindow(c, sky);

  // Day dial: points at the real hour in Dubai, sun half up by day, moon half up by night
  c.add([74, 36, 17, 17], `<g shape-rendering="geometricPrecision"><circle cx="82.5" cy="44.5" r="7.5" fill="${C.brassDark}"/><circle cx="82.5" cy="44.5" r="6.6" fill="${C.brass}"/>
<g transform="rotate(${sky.hour.toFixed(1)} 82.5 44.5)"><path d="M76.8 44.5a5.7 5.7 0 0 1 11.4 0z" fill="#8CCBF0"/><path d="M76.8 44.5a5.7 5.7 0 0 0 11.4 0z" fill="#141D40"/><circle cx="82.5" cy="41.7" r="1.5" fill="${C.lamp}"/><circle cx="82.5" cy="47.3" r="1.4" fill="${C.cream}"/><circle cx="83.2" cy="46.9" r="1.2" fill="#141D40"/></g><path d="M81.5 37h2l-1 2.6z" fill="${C.red}"/></g>`);

  drawShelves(c, data, books);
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
  drawPhone(c);

  // The room follows the daylight, and goes dim with the lamp off. Screen and window keep their own light.
  const dim = lit ? sky.night * 0.16 : 0.27 + sky.night * 0.2;
  if (dim > 0.01) {
    c.add([0, 0, 240, 126], `<path d="M0 0H240V126H0zM8 40V79H64V40zM99 42V77H161V42z" fill-rule="evenodd" fill="#05070F" opacity="${dim.toFixed(3)}"/>`);
  }
  drawMonitor(c, data, lit);

  // Cord and tags sit on top so they stay readable in the dark
  c.add([85, 64, 6, 12], `<g class="cord"><rect x="87.7" y="64" width=".6" height="7" fill="${C.brassDark}"/><rect x="87" y="71" width="2" height="2" fill="${C.red}"/></g>`);
  if (!lit) tag(c, "LIGHT", 73.5, 75, "none");
  if (thirsty) tag(c, "WATER ME", 31, 95, "left");
  if (!fed) tag(c, "FEED ME", 191, 93.5, "down", 18);
  tag(c, "CALL", 172, 87.8, "down", 6);

  // Notched corners
  const k = (x, y, w, h) => c.rect(x, y, w, h, C.ink);
  k(0, 0, 240, 1); k(0, 125, 240, 1); k(0, 0, 1, 126); k(239, 0, 1, 126);
  return c;
}

function drawWindow(c, sky) {
  const k = sky.colors;
  c.rect(5, 37, 62, 45, C.teakDark).rect(6.5, 38.5, 59, 42, C.teak).rect(3, 80.5, 66, 3, C.teakLight).rect(3, 83.5, 66, 1.2, C.teakDark);
  const lights = [];
  for (const [x, y] of [[11, 66], [13, 63], [19, 67], [22, 64], [27, 61], [27, 66], [32, 60], [33, 65], [39, 66], [45.5, 60], [47, 64], [46, 55], [47, 50], [52, 66], [56, 63], [58, 67], [61, 65], [16, 60]]) {
    lights.push(`<rect x="${x}" y="${y}" width=".9" height=".9"/>`);
  }
  const stars = [[12, 44], [19, 49], [25, 42], [33, 52], [40, 44], [52, 47], [57, 42], [61, 53], [30, 46], [55, 55]]
    .map(([x, y]) => `<rect x="${x}" y="${y}" width=".7" height=".7"/>`).join("");
  const shown = sky.night > 0.35 ? Math.min(1, (sky.night - 0.35) * 2) : 0; // stars and city lights
  const clear = ["clear", "partly"].includes(sky.kind) ? 1 : sky.kind === "dust" || sky.kind === "fog" ? 0.25 : 0;
  const bodyX = (11 + sky.progress * 50).toFixed(1);
  const bodyY = (71 - Math.sin(sky.progress * Math.PI) * 25).toFixed(1);
  const pace = Math.round(Math.min(160, Math.max(24, 1000 / Math.max(sky.wind, 1)))); // clouds cross faster in more wind
  const cloudShapes = ["M12 47h9v-1h-2v-1h-4v1h-3z", "M44 51h7v-1h-2v-1h-3v1h-2z", "M27 44h11v-1h-2v-2h-5v1h-2v1h-2z", "M52 45h12v-2h-3v-1h-5v1h-4z", "M6 42h16v-2H6zM8 44h10v-2H8z", "M34 42h20v-2H34zM38 44h12v-2H38z"];
  const clouds = cloudShapes.slice(0, sky.clouds).map((d, i) => `<path d="${d}" style="animation:drift ${Math.round(pace * (1 + (i % 3) * 0.3))}s linear infinite"/>`).join("");
  const rain = Array.from({ length: sky.drops }, (_, i) => {
    const x = 8 + ((i * 23.7) % 62), dur = (0.9 + (i % 5) * 0.12).toFixed(2);
    return `<path d="M${x.toFixed(1)} 36l-.4 2.6h.5l.4-2.6z" style="animation:fall ${dur}s linear -${((i * 0.37) % 1).toFixed(2)}s infinite"/>`;
  }).join("");
  c.add([8, 40, 56, 39], `<svg x="8" y="40" width="56" height="39" viewBox="8 40 56 39">
<rect fill="${k.sky}" x="8" y="40" width="56" height="31"/><rect fill="${k.low}" x="8" y="63" width="56" height="8" opacity=".8"/>
<g fill="${C.cream}" opacity="${(shown * clear).toFixed(2)}">${stars}</g>
${sky.up
  ? `<path transform="translate(${bodyX} ${bodyY})" d="M-3-2h1v-1h4v1h1v4h-1v1h-4v-1h-1z" fill="${sky.elevation < 8 ? "#FFC061" : "#FFE08A"}" opacity="${clear || 0.15}"/>`
  : `<path transform="translate(${bodyX} ${bodyY})" d="M-2-3h4v1h-2v1h-1v2h1v1h2v1h-4v-1h-1v-4h1z" fill="${C.cream}" opacity="${(clear * Math.max(0.4, sky.night)).toFixed(2)}"/>`}
<g fill="${sky.cloudColor}" opacity=".9">${clouds}</g>
${sky.kind === "storm" ? `<path class="bolt" d="M41 45h3l-2 5h2.5l-5 9 1.5-6.5H38.5z" fill="#FFF2C4"/>` : ""}
<path fill="${k.far}" d="M8 71V65h3v-2h4v4h3v-5h3v3h3v6zM36 71v-7h3v-2h4v9zM50 71v-8h4v2h3v-4h3v5h4v5z"/>
<path fill="${k.near}" d="M25 71V60l3.5-4v15zM30.5 71V58.5l3.5-4V71zM43.5 71v-9h1v-6h1v-6h.8v-5h.4v-3h.5v3h.4v5h.800v6h1v6h1v9zM12 71c0-6 1-11 5-15 .8 5 1 10 1 15zM17.8 56v-2h.5v17h-.5zM53 71v-4h6v4z"/>
<g fill="#FFD98A" opacity="${shown.toFixed(2)}">${lights.join("")}</g>
<rect fill="${k.sea}" x="8" y="71" width="56" height="8"/>
<g class="glint" fill="#fff" opacity="${(0.28 - sky.night * 0.16).toFixed(2)}"><path d="M10 73h5v.5h-5zM24 74.5h7v.5h-7zM40 72.8h4v.5h-4zM50 75.5h8v.5h-8zM14 77h6v.5h-6zM34 77.2h5v.5h-5z"/></g>
<g class="dhow"><g class="bob"><path d="M4.5 65.5v7h.6v-7z" fill="#4A2C1B"/><path d="M5.3 65.3L11 72H5.3zM4.3 66.5V72H1.5z" fill="#F4EBD8"/><path d="M0 72.5h12.5l-1.8 2.6H2z" fill="#6B3E24"/><path d="M.3 72.5h12v.6H.3z" fill="${C.red}"/></g></g>
${sky.haze ? `<g class="haze" fill="${sky.veilColor}" opacity="${sky.haze}"><path d="M0 50h74v9H0zM-6 62h80v12H-6z"/><path d="M0 44h74v32H0z" opacity=".5"/></g>` : ""}
<g fill="${mix("#E4F0F7", "#8FA6C4", sky.night)}" opacity=".75">${rain}</g>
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
}

function drawShelves(c, data, repos) {
  const shelf = (y) => c.rect(171, y, 62, 2, C.teakLight).rect(171, y + 2, 62, 1, C.teakDark).rect(176, y + 3, 1.5, 2, C.brassDark).rect(226.5, y + 3, 1.5, 2, C.brassDark);
  shelf(57);
  // The twenty most starred repos, in the bindings they have in the library below
  const top = [...repos].sort((a, b) => b.stars - a.stars || a.name.localeCompare(b.name)).slice(0, 20);
  const books = repos.filter((r) => top.includes(r)).map((r) => BINDING[r.category] || BINDING.more);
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
    c.text("z", 219, 101, { scale: 0.7, fill: C.muted, attrs: "" });
    c.add([218, 86, 14, 20], `<g class="z">${textSvg("Z", 222, 97, 0.8, C.cream)}</g>`);
  }
}

const PHONE = { r: "#D3222A", d: "#8E151B" };
function drawPhone(c) {
  c.rect(173, 108, 2, 11, C.teakDark).rect(183.5, 108, 2, 11, C.teakDark).rect(170.5, 106.5, 17.5, 2, C.teakLight).rect(171.5, 108.5, 15.5, 1, C.teak);
  c.sprite(171.7, 98.5, ["....d.....d....", "...rrrrrrrrr...", "..rrrrrrrrrrr..", "..rrrrrrrrrrr..", ".rrrrrrrrrrrrr.", ".rrrrrrrrrrrrr.", ".rrrrrrrrrrrrr.", "ddddddddddddddd"], PHONE);
  const holes = Array.from({ length: 9 }, (_, i) => `<circle cx="${(179.2 + Math.cos((i * 36 - 30) * (Math.PI / 180)) * 1.75).toFixed(2)}" cy="${(102.6 - Math.sin((i * 36 - 30) * (Math.PI / 180)) * 1.75).toFixed(2)}" r=".42"/>`).join("");
  c.add([176, 99, 7, 7], `<g shape-rendering="geometricPrecision"><circle cx="179.2" cy="102.6" r="2.8" fill="${C.cream}"/><g fill="${C.ink}">${holes}</g><circle cx="179.2" cy="102.6" r=".8" fill="#D3222A"/></g>`);
  c.add([170, 94, 19, 8], `<g class="ring">${spriteSvg(171.7, 97.3, ["..rrrrrrrrrrr..", ".rrrrrrrrrrrrr.", ".ddd.......ddd."], PHONE)}</g>`);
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
  { id: "log", box: [62, 86, 78, 40], css: "" },
  { id: "crate", box: [140, 86, 28, 40], css: "" },
  { id: "phone", box: [168, 86, 21, 40], css: PHONE_CSS },
  { id: "cat", box: [189, 86, 51, 40], css: CAT_CSS },
];
