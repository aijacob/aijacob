// What the sky over Dubai looks like right now: sun position from the clock, weather from Open-Meteo.
export const DUBAI = { lat: 25.2, lon: 55.27 };
const rad = Math.PI / 180;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Solar position to about a quarter of a degree (US Naval Observatory's short formula)
export function sun(now, { lat, lon } = DUBAI) {
  const d = (now - Date.UTC(2000, 0, 1, 12)) / 864e5;
  const g = (357.529 + 0.98560028 * d) * rad;
  const L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const tilt = 23.439 * rad;
  const decl = Math.asin(Math.sin(tilt) * Math.sin(L));
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(L), Math.cos(L)) / rad;
  const turn = (v) => ((((v + 180) % 360) + 360) % 360) - 180;
  const hour = turn((18.697374558 + 24.06570982441908 * d) * 15 + lon - ra); // 0 at solar noon, negative in the morning
  const [sf, cf] = [Math.sin(lat * rad), Math.cos(lat * rad)];
  const elevation = Math.asin(sf * Math.sin(decl) + cf * Math.cos(decl) * Math.cos(hour * rad)) / rad;
  const half = Math.acos((Math.sin(-0.833 * rad) - sf * Math.sin(decl)) / (cf * Math.cos(decl))) / rad;
  const up = Math.abs(hour) < half;
  // How far through the day or the night it is, 0 to 1
  const progress = up ? (hour + half) / (2 * half) : ((hour - half + 360) % 360) / (360 - 2 * half);
  return { elevation, hour, up, progress, light: clamp((elevation + 7) / 13) };
}

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, t) =>
  `#${hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * clamp(t)).toString(16).padStart(2, "0")).join("")}`;

// Colours by height of the sun in degrees
const STOPS = [-14, -6, -0.5, 7, 22];
const PALETTE = {
  sky: ["#101A3A", "#34386A", "#DD866E", "#8FC4E4", "#7FC3EE"],
  low: ["#1B2750", "#A85F7C", "#F6B26B", "#E6DCC4", "#B7DFF3"],
  far: ["#18224A", "#45436F", "#A0607A", "#8BA3BC", "#7FA3C0"],
  near: ["#0B1230", "#27264E", "#6B3F60", "#587592", "#4F7596"],
  sea: ["#0E1A42", "#37386A", "#8C5068", "#3F82A6", "#2F7FA8"],
};
function atElevation(colors, e) {
  const i = STOPS.findIndex((s) => e < s);
  if (i === 0) return colors[0];
  if (i === -1) return colors.at(-1);
  return mix(colors[i - 1], colors[i], (e - STOPS[i - 1]) / (STOPS[i] - STOPS[i - 1]));
}

// WMO weather codes, plus dust, which Dubai has and the codes from Open-Meteo do not
export function condition(w) {
  if (!w) return "clear";
  const { code, dust } = w;
  if (code >= 95) return "storm";
  if (code >= 61) return "rain";
  if (code >= 51) return "drizzle";
  if (dust >= 200) return "dust";
  if (code === 45 || code === 48) return "fog";
  if (code === 3) return "cloudy";
  if (code === 2) return "partly";
  return "clear";
}
const LABEL = { storm: "THUNDERSTORM", rain: "RAIN", drizzle: "DRIZZLE", dust: "DUSTY", fog: "FOG", cloudy: "CLOUDY", partly: "PARTLY CLOUDY" };

export function skyNow(now = new Date(), weather = null) {
  const s = sun(now);
  const kind = condition(weather);
  const night = 1 - s.light;
  const veil = { storm: 0.75, rain: 0.6, drizzle: 0.45, cloudy: 0.5, fog: 0.6, dust: 0.65, partly: 0.1, clear: 0 }[kind];
  const veilColor = kind === "dust" ? mix("#D2AC78", "#33291F", night) : mix(kind === "storm" ? "#6F7B88" : "#A3AFB9", "#1C2233", night);
  const colors = Object.fromEntries(
    Object.entries(PALETTE).map(([k, c]) => [k, mix(atElevation(c, s.elevation), veilColor, veil * (k === "sky" || k === "low" ? 1 : 0.5))])
  );
  return {
    ...s, kind, night, colors, veilColor,
    clouds: { storm: 6, rain: 6, drizzle: 5, cloudy: 6, partly: 3, dust: 0, fog: 0, clear: 0 }[kind],
    cloudColor: mix(mix("#FFFFFF", s.elevation < 6 ? "#F2B8A0" : "#FFFFFF", s.light), kind === "storm" ? "#232A3C" : "#46506B", Math.max(night * 0.85, { storm: 0.7, rain: 0.45, drizzle: 0.3, cloudy: 0.2 }[kind] || 0)),
    drops: { storm: 34, rain: 26, drizzle: 12 }[kind] || 0,
    haze: { fog: 0.55, dust: 0.5, drizzle: 0.12, rain: 0.18, storm: 0.2 }[kind] || 0,
    wind: weather?.wind ?? 12,
    temp: weather ? Math.round(weather.temp) : null,
    label: LABEL[kind] || (Math.abs(s.elevation) < 6 ? (s.hour < 0 ? "SUNRISE" : "SUNSET") : s.up ? "SUNNY" : "CLEAR NIGHT"),
  };
}

// Live reading, no keys needed. Open-Meteo first, MET Norway if it does not answer. Null when both are down.
const AGENT = { "User-Agent": "aijacob-profile-readme github.com/aijacob/aijacob" };
async function get(url, tries, timeout) {
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(url, { headers: AGENT, signal: AbortSignal.timeout(timeout) });
      if (res.ok) return await res.json();
      console.log(`${new URL(url).host} answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    } catch (e) {
      console.log(`${new URL(url).host} failed: ${e.cause?.code || e.message}`);
    }
    if (i < tries) await new Promise((r) => setTimeout(r, 2000 * i));
  }
  return null;
}

// MET Norway names its conditions, for example "lightrainshowers_day" or "heavyrainandthunder"
export function codeFromSymbol(symbol = "") {
  if (symbol.includes("thunder")) return 95;
  if (/heavyrain|^rain|sleet|snow/.test(symbol)) return 63;
  if (symbol.includes("rain")) return 51;
  return { fog: 45, cloudy: 3, partlycloudy: 2, fair: 1 }[symbol.split("_")[0]] ?? 0;
}

export async function fetchWeather({ tries = 3, timeout = 10000 } = {}) {
  const { lat, lon } = DUBAI;
  const at = new Date().toISOString();
  const [open, air] = await Promise.all([
    get(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m`, tries, timeout),
    get(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=dust`, 1, timeout),
  ]);
  const dust = air?.current?.dust ?? 0;
  const w = open?.current;
  if (Number.isFinite(w?.temperature_2m) && Number.isFinite(w?.weather_code)) {
    return { temp: w.temperature_2m, code: w.weather_code, wind: w.wind_speed_10m ?? 12, dust, at, source: "Open-Meteo" };
  }
  const met = await get(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`, tries, timeout);
  const now = met?.properties?.timeseries?.findLast((t) => new Date(t.time) <= new Date()) ?? met?.properties?.timeseries?.[0];
  const m = now?.data?.instant?.details;
  if (!Number.isFinite(m?.air_temperature)) return null;
  return { temp: m.air_temperature, code: codeFromSymbol(now.data.next_1_hours?.summary?.symbol_code), wind: (m.wind_speed ?? 3) * 3.6, dust, at, source: "MET Norway" };
}
