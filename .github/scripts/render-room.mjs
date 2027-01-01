// Draws every picture on the profile from room/data.json (GitHub numbers) and room/state.json
// (what visitors did). No network, no dependencies:  node .github/scripts/render-room.mjs
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { drawRoom, TILES } from "./lib/room.mjs";
import { drawLink, drawShip, drawStats, drawYard, LINKS } from "./lib/cards.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const json = async (f) => JSON.parse(await readFile(path.join(root, "room", f), "utf8"));

export async function render(now = new Date()) {
  const [data, state] = [await json("data.json"), await json("state.json")];
  const out = path.join(root, "assets", "room");
  await mkdir(out, { recursive: true });
  const room = drawRoom(data, state, now);
  const titles = {
    sign: "Athul Iyju Jacob. Marketer who ships code.",
    window: "A window over Dubai, where a day passes every 80 seconds",
    lamp: `A desk lamp, switched ${state.lamp.on ? "on" : "off"}`,
    screen: `A screen with the latest commits: ${data.commits.slice(0, 6).map((c) => `${c.repo}, ${c.message}`).join("; ")}`,
    shelf: `Twenty books coloured by programming language, a ship in a bottle and ${data.stars} stars`,
    plant: "A potted plant that grows when visitors water it",
    log: `The ship's log, signed by ${state.log.total} visitors`,
    cat: "The office cat",
  };
  for (const { id, box, css } of TILES) {
    await writeFile(path.join(out, `${id}.svg`), room.tile(...box, { title: titles[id], css: css + (id === "screen" ? room.screenCss : "") }));
  }
  for (const [id, label] of LINKS) await writeFile(path.join(out, `link-${id}.svg`), drawLink(label));
  await writeFile(path.join(out, "stats.svg"), drawStats(data));
  await writeFile(path.join(out, "yard.svg"), drawYard(data));
  await writeFile(path.join(out, "ship.svg"), drawShip(data));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await render();
  console.log("Room drawn.");
}
