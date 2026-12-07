// (Dec 4, 2026, owner: "Yes" - a public history page per ZIP, with a "get access" sign-up) the outage archive (src/archive.js) read
// back as a ZIP code's history: how often it lost power, for how long, its worst readings. Free; the sign-up asks who'd want more.
// Readings are every 15 minutes; a ZIP with no row in a reading had 0 outages (implied zeros, see schema.sql).

import { key } from "./counties.js";
import { ZIPS_BY_COUNTY } from "./zipcounty.js";

export const STEP_MS = 15 * 60 * 1000;
export const STALE_READINGS = 96;   // (Dec 5, owner: "Yes") the same count for 24 hours of readings or more: possibly a stale report
export const isStale = e => !!e && (e.flat || 0) >= STALE_READINGS;
const tidyEv = e => { delete e.last; delete e.run; return e; };
export const GAP_MS = 50 * 60 * 1000;          // readings further apart than this break an outage (the archive had a gap)
const median = xs => { const v = xs.slice().sort((a, b) => a - b); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2 * 4) / 4) : 0; };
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
  const close = () => { if (cur) { cur.hours = Math.round(((Date.parse(cur.end) - Date.parse(cur.start)) + STEP_MS) / 36e5 * 4) / 4; events.push(tidyEv(cur)); cur = null; } };
  const daily = new Map();
  for (const t of times) {
    const v = out.get(t) || 0, tm = Date.parse(t), d = mdDay(t);
    if (!daily.has(d)) daily.set(d, 0);
    if (prevT !== null && tm - prevT > GAP_MS) close();
    if (v > 0) {
      res.readings_out++;
      daily.set(d, Math.max(daily.get(d), v));
      if (!res.worst || v > res.worst.outages) res.worst = { ts: t, outages: v };
      if (!cur) cur = { start: t, end: t, peak: v, flat: 1, last: v, run: 1 };
      else { cur.end = t; cur.peak = Math.max(cur.peak, v); cur.run = v === cur.last ? cur.run + 1 : 1; cur.last = v; cur.flat = Math.max(cur.flat, cur.run); }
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

/** The ZIP's history from D1 over the last `days` days.
 *  (Dec 5, the D1 read limit) Reading this ZIP's raw rows scans every ZIP's rows (outage_zip is keyed by time), ~15,000 a day of
 *  archive per view. So: the outages the daily run stored (outage_event, keyed by place - a few rows), plus this ZIP's readings
 *  since that run (under a day of rows). With no daily run yet (a fresh archive, the tests) it falls back to the raw rows. */
export async function zipHistory(env, zip, days = 90, now = Date.now()) {
  if (!env || !env.DB) return null;
  try {
    const since = new Date(now - days * 864e5).toISOString().slice(0, 19) + "Z";
    const run = await env.DB.prepare("SELECT MAX(ts) c FROM collector_runs WHERE name = 'outage_events'").first().catch(() => null);   // the last events run (hourly)
    const tailFrom = run && run.c ? new Date(Math.max(Date.parse(run.c) - 30 * 6e4, Date.parse(since))).toISOString().slice(0, 19) + "Z" : since;
    const times = ((await env.DB.prepare("SELECT ts_utc FROM outage_time WHERE status IN ('ok','zip_only') AND ts_utc >= ? ORDER BY ts_utc")
      .bind(tailFrom).all()).results || []).map(r => r.ts_utc);
    const rows = (await env.DB.prepare("SELECT ts_utc, outages FROM outage_zip WHERE ts_utc >= ? AND zip = ? ORDER BY ts_utc")
      .bind(tailFrom, String(zip)).all()).results || [];
    const tail = summarize(String(zip), times, rows, now, true);
    if (tailFrom === since) return byReadings(tail, rows);
    const span = (await env.DB.prepare("SELECT COUNT(*) n, MIN(ts_utc) a, MAX(ts_utc) b FROM outage_time WHERE status IN ('ok','zip_only') AND ts_utc >= ? AND ts_utc < ?").bind(since, tailFrom).first()) || {};
    let ev = ((await env.DB.prepare("SELECT start, end, hours, peak, flat FROM outage_event WHERE kind = 'zip' AND k = ? AND start >= ? AND start < ? ORDER BY start")
      .bind(String(zip), since, tailFrom).all()).results || []).map(e => ({ start: e.start, end: e.end, hours: e.hours, peak: e.peak, flat: e.flat || 0 }));
    const te = (tail.events || []).slice();
    const last = ev[ev.length - 1], first = te[0];   // an outage running across the daily run: one outage, not two
    if (last && first && Date.parse(first.start) - Date.parse(last.end) <= 20 * 6e4) {
      last.end = first.end; last.peak = Math.max(last.peak, first.peak); last.flat = Math.max(last.flat || 0, first.flat || 0);
      last.hours = Math.round(((Date.parse(last.end) - Date.parse(last.start)) / 36e5 + 0.25) * 4) / 4; te.shift();
    }
    const res = fromEvents(String(zip), ev.concat(te), (span.n || 0) + times.length, span.a || times[0] || null, times[times.length - 1] || span.b || null);
    // (Dec 5, owner: "Yes on chart fix") each day's bar is that day's largest reading, and each outage says how many were out for
    // most of it - from this ZIP's own readings (the (zip, ts_utc) index reads only this ZIP's rows)
    try {
      const own = (await env.DB.prepare("SELECT ts_utc, outages FROM outage_zip WHERE zip = ? AND ts_utc >= ? ORDER BY ts_utc").bind(String(zip), since).all()).results || [];
      byReadings(res, own);
    } catch (e) { /* the outage-wide numbers stay */ }
    return res;
  } catch (e) { return null; }
}

/** Pure: a history summary from outage events (the shape summarize gives). daily = each day's largest outage. */
export function fromEvents(zip, events, readings, from, to) {
  const res = { zip, readings, from, to, days: 0, readings_out: 0, share_pct: 0, outages: events.length, hours_out: 0, longest: null, worst: null, recent: [], daily: [], events };
  if (!from || !to) return res;
  res.days = Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 864e5));
  res.hours_out = Math.round(events.reduce((a, e) => a + e.hours, 0) * 10) / 10;
  res.readings_out = Math.round(res.hours_out * 4);
  res.share_pct = readings ? Math.round(1000 * res.readings_out / readings) / 10 : 0;
  res.longest = events.reduce((a, e) => (!a || e.hours > a.hours ? e : a), null);
  const w = events.reduce((a, e) => (!a || e.peak > a.peak ? e : a), null);
  res.worst = w ? { ts: w.start, outages: w.peak } : null;
  res.typical_hours = median(events.map(e => e.hours));
  res.recent = events.slice(-5).reverse();
  const daily = new Map();
  for (let t = Date.parse(mdDay(from) + "T12:00:00Z"); mdDay(t) <= mdDay(to); t += 864e5) daily.set(mdDay(t), 0);
  for (const e of events) for (let t = Date.parse(e.start); t <= Date.parse(e.end) + 1; t += 864e5) { const d = mdDay(Math.min(t, Date.parse(e.end))); if (daily.has(d)) daily.set(d, Math.max(daily.get(d), e.peak)); }
  res.daily = [...daily.entries()].map(([d, max]) => ({ d, max }));
  return res;
}

/** Pure: from one place's readings, each day's largest reading (res.daily) and each outage's most common count (e.mostly). In place. */
export function byReadings(res, rows) {
  if (!res || !rows || !rows.length) return res;
  const day = new Map((res.daily || []).map(x => [x.d, 0]));
  for (const r of rows) { const d = mdDay(r.ts_utc), v = +r.outages || 0; if (day.has(d)) day.set(d, Math.max(day.get(d), v)); }
  res.daily = [...day.entries()].map(([d, max]) => ({ d, max }));
  const w = res.daily.reduce((a, b) => (b.max > (a ? a.max : 0) ? b : a), null);
  for (const e of res.events || []) {
    const n = new Map();
    for (const r of rows) if (r.ts_utc >= e.start && r.ts_utc <= e.end) { const v = +r.outages || 0; if (v > 0) n.set(v, (n.get(v) || 0) + 1); }
    let best = 0, cnt = 0;
    for (const [v, c] of n) if (c > cnt || (c === cnt && v < best)) { best = v; cnt = c; }
    if (best) e.mostly = best;
  }
  return res;
}
// (Dec 6, a tester's screenshot: "1,400 (mostly 1)" read as 1,400 homes out for 12.5 h) said plainly: the peak, then the usual count
export const mostlyTag = e => (e && e.mostly && e.peak && e.mostly * 2 <= e.peak ? ` at peak; ${e.mostly.toLocaleString("en-US")} for most of it` : "");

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
  const close = () => { if (cur) { cur.hours = Math.round(((Date.parse(cur.end) - Date.parse(cur.start)) + STEP_MS) / 36e5 * 4) / 4; events.push(tidyEv(cur)); cur = null; } };
  for (const r of rows) {
    const tm = Date.parse(r.ts_utc), d = mdDay(r.ts_utc), v = r.outages || 0;
    daily.set(d, Math.max(daily.get(d) || 0, v));
    if (prevT !== null && tm - prevT > GAP_MS) close();
    if (!res.worst || v > res.worst.outages) res.worst = { ts: r.ts_utc, outages: v, percent: pct(r) };
    if (NOTABLE(r)) {
      notable++;
      if (!cur) cur = { start: r.ts_utc, end: r.ts_utc, peak: v, peak_percent: pct(r), flat: 1, last: v, run: 1 };
      else { cur.end = r.ts_utc; if (v > cur.peak) { cur.peak = v; cur.peak_percent = pct(r); } cur.run = v === cur.last ? cur.run + 1 : 1; cur.last = v; cur.flat = Math.max(cur.flat, cur.run); }
    } else close();
    prevT = tm;
  }
  close();
  res.outages = events.length;
  res.hours_out = Math.round(notable * STEP_MS / 36e5 * 4) / 4;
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
  try { return await countyHistory0(env, county, days); } catch (e) { return null; }
}
async function countyHistory0(env, county, days) {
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
    const r = await (fetcher || fetch)(NAMES_URL, { headers: { "user-agent": "Local Signals (Maryland outage guidance)" } });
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
  try { return await countyZips0(env, zips, days, fetcher); } catch (e) { return []; }
}
async function countyZips0(env, zips, days, fetcher) {
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 19) + "Z";
  const list0 = zips.map(([z]) => z);
  // (Dec 5, the D1 read limit) from the stored outages - a few rows per ZIP - not every ZIP's raw rows
  const have = await env.DB.prepare("SELECT 1 x FROM outage_event WHERE kind = 'zip' LIMIT 1").first().catch(() => null);
  if (have) {
    const ev = (await env.DB.prepare(`SELECT k, COUNT(*) n, SUM(hours) h, MAX(peak) p FROM outage_event WHERE kind = 'zip' AND k IN (${list0.map(() => "?").join(",")}) AND start >= ? GROUP BY k`)
      .bind(...list0, since).all()).results || [];
    const by = Object.fromEntries(ev.map(r => [r.k, r])), names = await zipNames(fetcher);
    const tidy = s0 => String(s0 || "").toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());
    return zips.map(([z, census]) => ({ zip: z, place: tidy(names[z]) || census, outages: by[z] ? by[z].n : 0, hours_out: by[z] ? Math.round(by[z].h * 10) / 10 : 0, peak: by[z] ? by[z].p : 0 }))
      .sort((a, b) => b.hours_out - a.hours_out || b.outages - a.outages || (a.zip < b.zip ? -1 : 1));
  }
  const times = ((await env.DB.prepare("SELECT ts_utc FROM outage_time WHERE status IN ('ok','zip_only') AND ts_utc >= ? ORDER BY ts_utc")
    .bind(since).all()).results || []).map(r => r.ts_utc);
  const list = zips.map(([z]) => z);
  const rows = (await env.DB.prepare(`SELECT ts_utc, zip, outages FROM outage_zip WHERE ts_utc >= ? AND zip IN (${list.map(() => "?").join(",")}) ORDER BY ts_utc`)
    .bind(since, ...list).all()).results || [];
  return rankZips(times, rows, zips, await zipNames(fetcher));
}
