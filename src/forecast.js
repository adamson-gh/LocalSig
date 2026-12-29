// (Dec 6, 2026, owner: "start forecast recording") The National Weather Service's forecast for each county - strongest gust, ice and
// snow for today and the next two days (Maryland days) - recorded every 6 hours next to the outage readings. Nothing is shown yet:
// once the archive holds a winter of storms, each ZIP's odds of losing power in a storm like the one forecast can be measured
// (the "Outages likely" card), instead of guessed from a fixed threshold. Public data; no key.
import { COUNTIES } from "./counties.js";

const UA = { "User-Agent": "Local Signals (public Maryland signals archive)", Accept: "application/geo+json" };
// a point inside each county, near its middle (the forecast grid is 2.5 km, so near enough)
export const POINTS = {
  "allegany": [39.62, -78.70], "anne-arundel": [39.00, -76.60], "baltimore-county": [39.45, -76.63], "baltimore-city": [39.30, -76.61],
  "calvert": [38.53, -76.53], "caroline": [38.87, -75.83], "carroll": [39.56, -77.02], "cecil": [39.56, -75.94], "charles": [38.48, -77.02],
  "dorchester": [38.45, -76.05], "frederick": [39.47, -77.40], "garrett": [39.53, -79.27], "harford": [39.54, -76.30], "howard": [39.25, -76.93],
  "kent": [39.24, -76.10], "montgomery": [39.14, -77.20], "prince-georges": [38.83, -76.85], "queen-annes": [39.04, -76.05],
  "st-marys": [38.25, -76.55], "somerset": [38.10, -75.80], "talbot": [38.78, -76.10], "washington": [39.60, -77.81],
  "wicomico": [38.37, -75.63], "worcester": [38.22, -75.33],
};
const iso = t => new Date(t).toISOString().slice(0, 19) + "Z";
const mdDay = t => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
const toMph = (v, uom) => /km_h/.test(uom || "") ? v * 0.621371 : /m_s/.test(uom || "") ? v * 2.23694 : v;
const toIn = (v, uom) => /mm/.test(uom || "") ? v / 25.4 : /:m$/.test(uom || "") ? v * 39.3701 : v;

/** Pure: the gridpoint forecast -> {day: {gust_mph, ice_in, snow_in}} for the given Maryland days (a period counts on the day it starts). */
export function byDay(props, days) {
  const out = Object.fromEntries(days.map(d => [d, { gust_mph: null, ice_in: 0, snow_in: 0, low_f: null }]));
  const each = (field, fn) => { const f = props && props[field]; for (const v of (f && f.values) || []) {
    const start = Date.parse(String(v.validTime || "").split("/")[0]);
    if (!Number.isFinite(start) || v.value == null) continue;
    const d = mdDay(start); if (out[d]) fn(out[d], v.value, f.uom);
  } };
  each("windGust", (o, v, u) => { const m = toMph(v, u); o.gust_mph = o.gust_mph == null ? m : Math.max(o.gust_mph, m); });
  each("iceAccumulation", (o, v, u) => { o.ice_in += toIn(v, u); });
  each("snowfallAmount", (o, v, u) => { o.snow_in += toIn(v, u); });
  // (Dec 6) tonight's low: the overnight period starts in the evening, so it counts on that day
  each("minTemperature", (o, v, u) => { const f = /degC/.test(u || "") ? v * 9 / 5 + 32 : v; o.low_f = o.low_f == null ? f : Math.min(o.low_f, f); });
  for (const o of Object.values(out)) {
    if (o.gust_mph != null) o.gust_mph = Math.round(o.gust_mph);
    o.ice_in = Math.round(o.ice_in * 100) / 100; o.snow_in = Math.round(o.snow_in * 10) / 10;
    if (o.low_f != null) o.low_f = Math.round(o.low_f);
  }
  return out;
}

/** Every county's forecast for today and the next 2 days, stored with the hour it was read. Returns {counties, rows, failed}. */
export async function updateForecast(env, { fetcher = fetch, now = Date.now() } = {}) {
  const issued = iso(Math.floor(now / 36e5) * 36e5);
  const days = [0, 1, 2].map(i => mdDay(now + i * 864e5));
  const known = Object.fromEntries(((await env.DB.prepare("SELECT county, url FROM forecast_point").all()).results || []).map(r => [r.county, r.url]));
  let rows = 0, failed = 0, done = 0;
  for (const c of COUNTIES) {
    try {
      let url = known[c.slug];
      if (!url) {   // the county's forecast grid cell, looked up once
        const [la, lo] = POINTS[c.slug];
        const p = await fetcher(`https://api.weather.gov/points/${la},${lo}`, { headers: UA });
        if (!p.ok) throw new Error("points " + p.status);
        url = ((await p.json()).properties || {}).forecastGridData;
        if (!url) throw new Error("no grid");
        await env.DB.prepare("INSERT OR REPLACE INTO forecast_point (county, url) VALUES (?, ?)").bind(c.slug, url).run();
      }
      const g = await fetcher(url, { headers: UA });
      if (!g.ok) throw new Error("grid " + g.status);
      const per = byDay((await g.json()).properties, days);
      await env.DB.batch(days.map(d => env.DB.prepare("INSERT OR REPLACE INTO forecast_day (county, day, issued, gust_mph, ice_in, snow_in, low_f) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(c.slug, d, issued, per[d].gust_mph, per[d].ice_in, per[d].snow_in, per[d].low_f)));
      rows += days.length; done++;
    } catch (e) { failed++; }
  }
  const res = { counties: done, rows, failed };
  await env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'forecast', ?, ?)").bind(iso(now), failed ? (done ? "partial" : "error") : "ok", JSON.stringify(res)).run().catch(() => null);
  return res;
}

// (Dec 14, owner: "start sky and temp archive") each county's sky and temperature every hour, from the same NWS grid cell, kept
// for the Weather Desk banner (its color and icon follow the area's weather) and for later. Nothing about visitors is involved.
const toF = (v, uom) => /degC/.test(uom || "") ? v * 9 / 5 + 32 : v;
const WX_RANK = ["thunderstorms", "freezing_rain", "freezing_drizzle", "ice_pellets", "snow", "snow_showers", "sleet", "rain", "rain_showers", "drizzle", "fog", "haze", "smoke"];
/** Pure: the gridpoint forecast -> the hour holding `now`: {temp_f, sky_pct, wx, pop}; wx is the strongest weather named then, or null. */
export function skyNow(props, now) {
  const at = field => { const f = props && props[field]; for (const v of (f && f.values) || []) {
    const [s, dur] = String(v.validTime || "").split("/"), start = Date.parse(s);
    const m = /P(?:(\d+)D)?T?(?:(\d+)H)?/.exec(dur || ""), len = ((+(m && m[1]) || 0) * 24 + (+(m && m[2]) || 0) || 1) * 36e5;
    if (Number.isFinite(start) && now >= start && now < start + len) return { v: v.value, uom: f.uom };
  } return null; };
  const t = at("temperature"), sk = at("skyCover"), p = at("probabilityOfPrecipitation"), w = at("weather");
  const kinds = ((w && w.v) || []).map(x => x && x.weather).filter(Boolean);
  const wx = WX_RANK.find(k => kinds.includes(k)) || kinds[0] || null;
  return { temp_f: t && t.v != null ? Math.round(toF(t.v, t.uom)) : null, sky_pct: sk && sk.v != null ? Math.round(sk.v) : null,
           wx, pop: p && p.v != null ? Math.round(p.v) : null };
}
/** Every county's sky and temperature for this hour, one row each (county, hour). Grid cells come from forecast_point. */
export async function updateSky(env, { fetcher = fetch, now = Date.now() } = {}) {
  const hour = iso(Math.floor(now / 36e5) * 36e5);
  const known = Object.fromEntries(((await env.DB.prepare("SELECT county, url FROM forecast_point").all()).results || []).map(r => [r.county, r.url]));
  let done = 0, failed = 0;
  for (const c of COUNTIES) {
    try {
      const url = known[c.slug]; if (!url) throw new Error("no grid yet");   // the 6-hourly forecast run looks the cell up
      const g = await fetcher(url, { headers: UA }); if (!g.ok) throw new Error("grid " + g.status);
      const s = skyNow((await g.json()).properties, now);
      await env.DB.prepare("INSERT OR REPLACE INTO sky_hour (county, hour, temp_f, sky_pct, wx, pop) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(c.slug, hour, s.temp_f, s.sky_pct, s.wx, s.pop).run();
      done++;
    } catch (e) { failed++; }
  }
  const res = { counties: done, failed };
  await env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'sky', ?, ?)").bind(iso(now), failed ? (done ? "partial" : "error") : "ok", JSON.stringify(res)).run().catch(() => null);
  return res;
}


// (Dec 29, owner: "yes" to ice amounts on the county pages - winter now) the most ice forecast for a county today or the next two
// Maryland days, from the newest reading of each day (recorded every 6 hours since Dec 6). null when under 0.01 inch.
export async function iceAhead(env, county, now = Date.now()) {
  try {
    const d0 = mdDay(now), d2 = mdDay(now + 2 * 864e5);
    const rows = (await env.DB.prepare("SELECT day, ice_in FROM forecast_day f WHERE county = ? AND day >= ? AND day <= ? AND issued = (SELECT MAX(issued) FROM forecast_day g WHERE g.county = f.county AND g.day = f.day)")
      .bind(county, d0, d2).all()).results || [];
    return iceTop(rows, d0);
  } catch (e) { return null; }
}
/** Pure: rows {day, ice_in} -> {day, ice_in, today} for the iciest day (the earliest on a tie), or null under 0.01 inch. */
export function iceTop(rows, today) {
  let best = null;
  for (const r of rows || []) {
    const v = Number(r.ice_in);
    if (!Number.isFinite(v) || v < 0.01) continue;
    if (!best || v > best.ice_in || (v === best.ice_in && r.day < best.day)) best = { day: r.day, ice_in: v };
  }
  return best ? { ...best, today: best.day === today } : null;
}
