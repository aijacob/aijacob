// The whole room as finished pictures. Used by the workflow and by the Cloudflare worker.
import { drawRoom, TILES } from "./room.mjs";
import { skyNow } from "./sky.mjs";

export function roomTiles({ data, state, books }, now, weather) {
  const room = drawRoom(data, state, books, now, weather);
  const sky = skyNow(now, weather);
  // Dubai is UTC+4 all year. Intl would cost more time than the rest of the drawing.
  const time = new Date(+now + 4 * 36e5).toISOString().slice(11, 16);
  const report = `${weather ? `${sky.temp} degrees and ` : ""}${sky.label.toLowerCase()} at ${time}`;
  const titles = {
    sign: `Athul Iyju Jacob. Marketer who ships code. Dubai: ${report}`,
    window: `A window over Dubai, ${report}`,
    lamp: `A desk lamp, switched ${state.lamp.on ? "on" : "off"}`,
    screen: `A screen with the latest commits: ${data.commits.slice(0, 6).map((c) => `${c.repo}, ${c.message}`).join("; ")}`,
    shelf: `A bookshelf with the most starred repos, a ship in a bottle and ${data.stars} stars`,
    plant: "A potted plant that grows when visitors water it",
    log: `The ship's log, signed by ${state.log.total} visitors`,
    crate: "An Old Port crate",
    phone: "A red telephone",
    cat: "The office cat",
  };
  const tiles = Object.fromEntries(
    TILES.map(({ id, box, css }) => [id, room.tile(...box, { title: titles[id], css: css + (id === "screen" ? room.screenCss : "") })])
  );
  return { tiles, report };
}
