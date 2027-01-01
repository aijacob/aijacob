// Draws the harbour office at the moment somebody opens the profile, on Cloudflare Workers.
//   /sign.svg, /window.svg ...  the pictures in the README
//   /health                     what it sees right now, as JSON
// It only reads public files and public weather, so it needs no keys and no settings.
import { roomTiles } from "../.github/scripts/lib/live.mjs";
import { TILES } from "../.github/scripts/lib/room.mjs";
import { fetchWeather } from "../.github/scripts/lib/sky.mjs";

const RAW = "https://raw.githubusercontent.com/aijacob/aijacob";
const PROFILE = "https://github.com/aijacob";
const IDS = new Set(TILES.map((t) => t.id));
const MINUTE = 60e3;

async function json(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(4000), cf: { cacheTtl: 60, cacheEverything: true } });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.json();
}

// Keeps a finished value for a while. Only finished values are shared: on Workers one request
// may not wait for a download that another request started. A failed refresh keeps the last
// good value and waits a minute before the next try.
function remember(ttl, load) {
  let value = null, until = 0;
  return async () => {
    if (Date.now() < until) return value;
    try {
      const next = await load();
      if (next) value = next;
      until = Date.now() + (next ? ttl : Math.min(ttl, MINUTE));
    } catch (e) {
      console.log(e.message);
      until = Date.now() + (value ? Math.min(ttl, MINUTE) : 0);
    }
    return value;
  };
}

// GitHub itself serves these up to five minutes old
const files = remember(MINUTE, async () => {
  const [data, state, books] = await Promise.all(["data", "state", "books"].map((f) => json(`${RAW}/main/room/${f}.json`)));
  return { data, state, books };
});
const readWeather = remember(10 * MINUTE, async () => {
  const fresh = await fetchWeather({ tries: 1, timeout: 2500 });
  return fresh || json(`${RAW}/live/weather.json`);
});
// A reading older than three hours says nothing about now
const weatherNow = async () => {
  const w = await readWeather();
  return w && Date.now() - new Date(w.at) < 180 * MINUTE ? w : null;
};
// One drawing serves all ten pictures of a page view
const room = remember(MINUTE, async () => {
  const [source, weather] = await Promise.all([files(), weatherNow()]);
  if (!source) throw new Error("No room files yet");
  return { ...roomTiles(source, new Date(), weather), weather };
});

const svg = (body, seconds) =>
  new Response(body, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": `public, max-age=${seconds}`,
      "X-Content-Type-Options": "nosniff",
    },
  });

export default {
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
    const { pathname } = new URL(request.url);
    if (pathname === "/health") {
      const now = await room();
      return Response.json({ ok: Boolean(now), room: now?.report ?? null, weather: now?.weather ?? null }, { status: now ? 200 : 503, headers: { "Cache-Control": "no-store" } });
    }
    const id = pathname.match(/^\/([a-z]+)\.svg$/)?.[1];
    if (!IDS.has(id)) return Response.redirect(PROFILE, 302);
    const now = await room();
    if (now) return svg(now.tiles[id], 60);
    // Nothing could be drawn, so pass on the last picture from the live branch
    const last = await fetch(`${RAW}/live/${id}.svg`);
    return last.ok ? svg(await last.text(), 30) : new Response("The room is not available", { status: 503 });
  },
};
