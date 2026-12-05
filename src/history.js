// (Dec 4, 2026, owner: "Yes" - a public history page per ZIP, with a "get access" sign-up) the outage archive (src/archive.js) read
// back as a ZIP code's history: how often it lost power, for how long, its worst readings. Free; the sign-up asks who'd want more.
// Readings are every 15 minutes; a ZIP with no row in a reading had 0 outages (implied zeros, see schema.sql).

import { key } from "./counties.js";
import { ZIPS_BY_COUNTY } from "./zipcounty.js";

export const STEP_MS = 15 * 60 * 1000;
export const GAP_MS = 50 * 60 * 1000;          // readings further apart than this break an outage (the archive had a gap)
const median = xs => { const v = xs.slice().sort((a, b) => a - b); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2 * 10) / 10) : 0; };
export const isZip = z => /^2[01]\d{3}$/.test(String(z || "")) && +String(z).slice(0, 3) >= 206 && +String(z).slice(0, 3) <= 219;

// UTC stamp -> Maryland calendar day (YYYY-MM-DD)
const MD_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
export const mdDay = ts => MD_DAY.format(new Date(ts));
const MD_TIME = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
export const mdWhen = ts => MD_TIME.format(new Date(ts));

/** Pure: reading times (UTC, sorted) + this ZIP's rows -> the summary. Exported for tests. */
export function summarize(zip, times, rows, now = Date.now(), all = false) {
  const out = new Map(rows.map(r => [r.ts_utc, +r.outages || 0]));
  const res = { zip, readings: times.length, from: times[0] || null, to: times[times.length - 1] || null, days: 0,
                readings_out: 0, share_pct: 0, outages: 0, hours_out: 0, longest: null, worst: null, recent: [], daily: [] };
  if (!times.length) return res;
  res.days = Math.max(1, Math.round((Date.parse(res.to) - Date.parse(res.from)) / 864e5));
  const events = [];
  let cur = null, prevT = null;
  const close = () => { if (cur) { cur.hours = Math.round(((Date.parse(cur.end) - Date.parse(cur.start)) + STEP_MS) / 36e5 * 10) / 10; events.push(cur); cur = null; } };
  const daily = new Map();
  for (const t of times) {
    const v = out.get(t) || 0, tm = Date.parse(t), d = mdDay(t);
    if (!daily.has(d)) daily.set(d, 0);
    if (prevT !== null && tm - prevT > GAP_MS) close();
    if (v > 0) {
      res.readings_out++;
      daily.set(d, Math.max(daily.get(d), v));
      if (!res.worst || v > res.worst.outages) res.worst = { ts: t, outages: v };
      if (!cur) cur = { start: t, end: t, peak: v };
      else { cur.end = t; cur.peak = Math.max(cur.peak, v); }
    } else close();
    prevT = tm;
  }
  close();
  res.share_pct = Math.round(1000 * res.readings_out / times.length) / 10;
  res.outages = events.length;
  res.hours_out = Math.round(res.readings_out * STEP_MS / 36e5 * 10) / 10;   // each reading with an outage stands for 15 minutes
  res.longest = events.reduce((a, e) => (!a || e.hours > a.hours ? e : a), null);
  res.typical_hours = median(events.map(e => e.hours));   // (Dec 4, owner: restoration times) once it's out, how long it usually lasts
  res.recent = events.slice(-5).reverse();
  res.daily = [...daily.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([d, max]) => ({ d, max }));
  if (all) res.events = events;   // (Dec 4) every outage, for an evidence record (src/evidence.js)
  return res;
}

/** The ZIP's history from D1 over the last `days` days. */
export async function zipHistory(env, zip, days = 90) {
  if (!env || !env.DB) return null;
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 19) + "Z";
  const times = ((await env.DB.prepare("SELECT ts_utc FROM outage_time WHERE status IN ('ok','zip_only') AND ts_utc >= ? ORDER BY ts_utc")
    .bind(since).all()).results || []).map(r => r.ts_utc);
  const rows = (await env.DB.prepare("SELECT ts_utc, outages FROM outage_zip WHERE zip = ? AND ts_utc >= ? ORDER BY ts_utc")
    .bind(String(zip), since).all()).results || [];
  return summarize(String(zip), times, rows);
}

// ---- the sign-up ("get access")
const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[A-Za-z]{2,24}$/;
export function readSignup(f) {
  const email = String(f.get("email") || "").trim(), use = String(f.get("use") || "").trim().slice(0, 400);
  const zip = String(f.get("zip") || "").trim(), trap = String(f.get("website") || "");
  if (trap) return { spam: true };
  if (!EMAIL.test(email)) return { error: "That email address doesn't look right." };
  return { email: email.toLowerCase(), use, zip3: isZip(zip) ? zip.slice(0, 3) : null };
}
export async function saveSignup(env, s) {
  if (!env || !env.DB) return { error: "Sign-ups aren't open right now." };
  const hour = new Date(Date.now() - 36e5).toISOString();
  const n = (await env.DB.prepare("SELECT count(*) n FROM access_requests WHERE ts >= ?").bind(hour).first()) || {};
  if ((n.n || 0) >= 30) return { error: "Too many sign-ups this hour - please try again later." };
  const dup = await env.DB.prepare("SELECT 1 x FROM access_requests WHERE email = ?").bind(s.email).first();
  if (dup) return { ok: true, again: true };
  await env.DB.prepare("INSERT INTO access_requests (ts, email, use, zip3) VALUES (?, ?, ?, ?)")
    .bind(new Date().toISOString(), s.email, s.use, s.zip3).run();
  return { ok: true };
}

// ---- (Dec 4, owner: "yes") a county's outage history. A county always has a few customers out somewhere, so an "outage" here is a
// stretch at the site's notable level or worse - 1% of the county's customers or 1,000 customers out (src/signals.js outageLevel).
export const NOTABLE = r => r.customers > 0 && (100 * r.outages / r.customers >= 1 || r.outages >= 1000);

/** Pure: one county's readings [{ts_utc, outages, customers}] (sorted) -> the summary. Exported for tests. */
export function countySummary(slug, name, rows, all = false) {
  const res = { county: slug, name, readings: rows.length, from: rows[0] ? rows[0].ts_utc : null, to: rows.length ? rows[rows.length - 1].ts_utc : null,
                days: 0, customers: 0, typical_out: 0, outages: 0, hours_out: 0, typical_hours: 0, longest: null, worst: null, recent: [], daily: [] };
  if (!rows.length) return res;
  res.days = Math.max(1, Math.round((Date.parse(res.to) - Date.parse(res.from)) / 864e5));
  res.customers = rows[rows.length - 1].customers || Math.max(...rows.map(r => r.customers || 0));
  const outs = rows.map(r => r.outages || 0).sort((a, b) => a - b);
  res.typical_out = outs[Math.floor(outs.length / 2)];
  const events = [], daily = new Map();
  let cur = null, prevT = null, notable = 0;
  const pct = r => r.customers ? Math.round(1000 * r.outages / r.customers) / 10 : 0;
  const close = () => { if (cur) { cur.hours = Math.round(((Date.parse(cur.end) - Date.parse(cur.start)) + STEP_MS) / 36e5 * 10) / 10; events.push(cur); cur = null; } };
  for (const r of rows) {
    const tm = Date.parse(r.ts_utc), d = mdDay(r.ts_utc), v = r.outages || 0;
    daily.set(d, Math.max(daily.get(d) || 0, v));
    if (prevT !== null && tm - prevT > GAP_MS) close();
    if (!res.worst || v > res.worst.outages) res.worst = { ts: r.ts_utc, outages: v, percent: pct(r) };
    if (NOTABLE(r)) {
      notable++;
      if (!cur) cur = { start: r.ts_utc, end: r.ts_utc, peak: v, peak_percent: pct(r) };
      else { cur.end = r.ts_utc; if (v > cur.peak) { cur.peak = v; cur.peak_percent = pct(r); } }
    } else close();
    prevT = tm;
  }
  close();
  res.outages = events.length;
  res.hours_out = Math.round(notable * STEP_MS / 36e5 * 10) / 10;
  res.longest = events.reduce((a, e) => (!a || e.hours > a.hours ? e : a), null);
  res.typical_hours = median(events.map(e => e.hours));   // (Dec 4, owner: restoration times) once it's out, how long it usually lasts
  res.recent = events.slice(-5).reverse();
  res.daily = [...daily.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([d, max]) => ({ d, max }));
  if (all) res.events = events;
  return res;
}

/** The state's own spelling of a county's area name, read from recent rows and matched loosely (counties.js key); null if none. */
export async function countyArea(env, county) {
  const recent = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 19) + "Z";
  const areas = ((await env.DB.prepare("SELECT DISTINCT area FROM outage_county WHERE ts_utc >= ?").bind(recent).all()).results || []).map(r => r.area);
  const want = county.slug === "baltimore-county" ? a => key(a) === "baltimore" || key(a) === key(county.name) : a => key(a) === key(county.name);
  return areas.find(want) || null;
}

/** A county's history from D1 over the last `days` days; `areaOf(slug)` -> the state's own area names for that county. */
export async function countyHistory(env, county, days = 90) {
  if (!env || !env.DB) return null;
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 19) + "Z";
  const area = await countyArea(env, county);
  if (!area) return countySummary(county.slug, county.name, []);
  const rows = (await env.DB.prepare("SELECT ts_utc, outages, customers FROM outage_county WHERE area = ? AND ts_utc >= ? ORDER BY ts_utc")
    .bind(area, since).all()).results || [];
  return countySummary(county.slug, county.name, rows);
}

/** (Dec 4) history answers are cached an hour at Cloudflare's edge, so page views don't each read the database. */
export async function cached(request, ctx, make) {
  const c = typeof caches !== "undefined" && caches.default;
  if (!c || request.method !== "GET") return make();
  const hit = await c.match(request);
  if (hit) return hit;
  const r = await make();
  if (r.status === 200) {
    const keep = new Response(r.body, r);
    keep.headers.set("cache-control", "public, max-age=3600");
    if (ctx && ctx.waitUntil) ctx.waitUntil(c.put(request, keep.clone()));
    return keep;
  }
  return r;
}

// ---- (Dec 4, owner: "Yes") a county's ZIP codes ranked by hours without power - which neighborhoods are hit hardest.
const NAMES_URL = "https://services.arcgis.com/njFNhDsUCentVYJW/arcgis/rest/services/PowerOutage_ZIP_Codes_5_DigitDEV_Join/FeatureServer/0/query?where=1%3D1&outFields=ZIPCODE1%2CZIPName&returnGeometry=false&f=json";
let NAMES = null;   // kept for the Worker's life; the cached pages mean this runs rarely
/** The state's own ZIP place names (its outage layer lists every Maryland ZIP); {} when unreadable - the Census names stand in. */
export async function zipNames(fetcher) {
  if (NAMES) return NAMES;
  try {
    const r = await (fetcher || fetch)(NAMES_URL, { headers: { "user-agent": "LocalSig (Maryland outage guidance)" } });
    const j = await r.json(), out = {};
    for (const f of j.features || []) { const a = f.attributes || {}; const z = String(a.ZIPCODE1 || "").padStart(5, "0"); if (a.ZIPName) out[z] = String(a.ZIPName).trim(); }
    if (Object.keys(out).length > 100) NAMES = out;
    return out;
  } catch (e) { return {}; }
}

/** Pure: reading times + rows for many ZIPs + [[zip, census name]] + the state's names -> ranked rows. Exported for tests. */
export function rankZips(times, rows, zips, names = {}) {
  const by = new Map(zips.map(([z]) => [z, []]));
  for (const r of rows) if (by.has(r.zip)) by.get(r.zip).push(r);
  const tidy = s => String(s || "").toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());
  const out = zips.map(([z, census]) => {
    const s = summarize(z, times, by.get(z));
    return { zip: z, place: tidy(names[z]) || census, outages: s.outages, hours_out: s.hours_out, peak: s.worst ? s.worst.outages : 0 };
  });
  return out.sort((a, b) => b.hours_out - a.hours_out || b.outages - a.outages || (a.zip < b.zip ? -1 : 1));
}

/** The county's ZIPs from D1 over the last `days` days, ranked. */
export async function countyZips(env, county, days = 90, fetcher) {
  const zips = ZIPS_BY_COUNTY[county.slug] || [];
  if (!env || !env.DB || !zips.length) return [];
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 19) + "Z";
  const times = ((await env.DB.prepare("SELECT ts_utc FROM outage_time WHERE status IN ('ok','zip_only') AND ts_utc >= ? ORDER BY ts_utc")
    .bind(since).all()).results || []).map(r => r.ts_utc);
  const list = zips.map(([z]) => z);
  const rows = (await env.DB.prepare(`SELECT ts_utc, zip, outages FROM outage_zip WHERE ts_utc >= ? AND zip IN (${list.map(() => "?").join(",")}) ORDER BY ts_utc`)
    .bind(since, ...list).all()).results || [];
  return rankZips(times, rows, zips, await zipNames(fetcher));
}
