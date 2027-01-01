// Draws every picture on the profile. No dependencies.
//   node .github/scripts/render-room.mjs          cards and books into assets/, from room/*.json
//   node .github/scripts/render-room.mjs live     the room itself into live/, with Dubai's time and weather
// live/ is not committed here. The workflow puts it on the "live" branch, replacing the last one,
// so the history stays clean however often the sky changes.
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { roomTiles } from "./lib/live.mjs";
import { drawLink, drawShip, drawStats, drawYard, LINKS } from "./lib/cards.mjs";
import { drawBook, drawRest, drawSign, PER_SHELF } from "./lib/library.mjs";
import { fetchWeather } from "./lib/sky.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const json = async (f) => JSON.parse(await readFile(path.join(root, f), "utf8"));

export async function renderCards() {
  const [data, config] = [await json("room/data.json"), await json("profile.config.json")];
  const out = path.join(root, "assets", "room");
  await mkdir(out, { recursive: true });
  for (const [id, label] of LINKS) await writeFile(path.join(out, `link-${id}.svg`), drawLink(label));
  await writeFile(path.join(out, "stats.svg"), drawStats(data));
  await writeFile(path.join(out, "yard.svg"), drawYard(data));
  await writeFile(path.join(out, "ship.svg"), drawShip(data));

  const books = await json("room/books.json");
  const shelf = path.join(root, "assets", "library");
  await mkdir(shelf, { recursive: true });
  const keep = new Set(["_sign.svg", "_rest.svg", ...books.map((b) => `${b.name}.svg`)]);
  for (const f of await readdir(shelf)) if (!keep.has(f)) await rm(path.join(shelf, f));
  for (const b of books) await writeFile(path.join(shelf, `${b.name}.svg`), drawBook(b));
  const used = config.categories.filter((c) => books.some((b) => b.category === c.id));
  await writeFile(path.join(shelf, "_sign.svg"), drawSign(used, books.length));
  await writeFile(path.join(shelf, "_rest.svg"), drawRest(PER_SHELF - (books.length % PER_SHELF)));
}

// The last reading stays good for three hours, in case the weather service is down
async function weatherNow(now) {
  const fresh = await fetchWeather();
  if (fresh) return fresh;
  try {
    const res = await fetch(`https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY}/live/weather.json`, { signal: AbortSignal.timeout(8000) });
    const last = await res.json();
    return now - new Date(last.at) < 3 * 36e5 ? last : null;
  } catch {
    return null;
  }
}

export async function renderLive(now = new Date(), weather, out = path.join(root, "live")) {
  if (weather === undefined) weather = await weatherNow(now);
  const [data, state, books] = [await json("room/data.json"), await json("room/state.json"), await json("room/books.json")];
  await mkdir(out, { recursive: true });
  const { tiles, report } = roomTiles({ data, state, books }, now, weather);
  for (const [id, svg] of Object.entries(tiles)) await writeFile(path.join(out, `${id}.svg`), svg);
  if (weather) await writeFile(path.join(out, "weather.json"), `${JSON.stringify(weather)}\n`);
  return report;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === "live") console.log(`Room drawn: ${await renderLive()}.`);
  else {
    await renderCards();
    console.log("Cards and books drawn.");
  }
}
