// (Dec 4, owner: "Yes") Reliability: outages per year, hours out per year and the typical outage length for each Maryland ZIP code
// and county, ranked against the others. The rule: no letter grades and no blended score - the plain numbers and a rank - and
// marked early until there are 6 months of data (a few storm-free weeks shouldn't make a place look reliable). (Dec 5, owner: "Yes")
// An outage whose count stays exactly the same for 24 hours or more is possibly a stale report: left out of the numbers and ranks,
// still shown (with a note) in history and records, never deleted.
// How: once a day (the :17 run at 10 UTC) the last week's new or changed readings become outage events (one row each, outage_event), then every
// place's numbers are worked out from the events of the last 365 days into the reliability table. Pages read one row.
// An outage ends at the first reading with nobody out (ZIP) or below the notable level (county), or at a missing reading.
import { ZIPS_BY_COUNTY } from "./zipcounty.js";
import { hm } from "./hours.js";
import { COUNTIES, key } from "./counties.js";

export const EARLY_DAYS = 182, YEAR = 365;
const iso = t => new Date(t).toISOString().slice(0, 19) + "Z";
// an outage: a run of readings with someone out (no missing reading, no reading with nobody out between); flat = its longest run of the
// exact same count, in readings - (Dec 5, owner: "Yes") 96 or more (24 hours) marks it possibly a stale report
const EV = (table, kcol, where) => `WITH r AS (SELECT ${kcol} AS k, ts_utc, outages, CASE WHEN (julianday(ts_utc) - julianday(LAG(ts_utc) OVER (PARTITION BY ${kcol} ORDER BY ts_utc))) * 1440 <= 20 THEN 0 ELSE 1 END AS brk
  FROM ${table} WHERE ts_utc >= ? AND ts_utc < ?${where}),
g AS (SELECT k, ts_utc, outages, SUM(brk) OVER (PARTITION BY k ORDER BY ts_utc ROWS UNBOUNDED PRECEDING) AS grp FROM r),
v AS (SELECT k, ts_utc, outages, grp, CASE WHEN outages = LAG(outages) OVER (PARTITION BY k, grp ORDER BY ts_utc) THEN 0 ELSE 1 END AS vb FROM g),
w AS (SELECT k, grp, SUM(vb) OVER (PARTITION BY k, grp ORDER BY ts_utc ROWS UNBOUNDED PRECEDING) AS vg FROM v),
runs AS (SELECT k, grp, MAX(n) AS flat FROM (SELECT k, grp, vg, COUNT(*) AS n FROM w GROUP BY k, grp, vg) GROUP BY k, grp)
SELECT g.k AS k, MIN(g.ts_utc) AS start, MAX(g.ts_utc) AS end, MAX(g.outages) AS peak, MAX(runs.flat) AS flat, SUM(CASE WHEN g.outages >= 25 THEN 1 ELSE 0 END) AS big_n FROM g JOIN runs ON runs.k = g.k AND runs.grp = g.grp GROUP BY g.k, g.grp`;
export const STALE = 96;
const COUNTY_OF_ZIP = {};
for (const [slug, zs] of Object.entries(ZIPS_BY_COUNTY)) for (const z of zs) COUNTY_OF_ZIP[z[0]] = slug;
// (Dec 6, owner: "yes" to the rule said back) "how long will this one last?" - past outages of similar size (half to double the
// number out now), that had already lasted as long as this one has, begun while the county was similarly busy; the ZIP's own first,
// then Maryland-wide; nothing under 20 matches. Busy = % of the county's customers out: under 0.5, 0.5-2, 2-5, 5 or more.
export const RESTORE_MIN = 20;
export const busyBin = p => [0.5, 2, 5].filter(x => (Number(p) || 0) >= x).length;
const sizeOk = (peak, out) => peak >= Math.max(1, Math.floor(out / 2)) && peak <= Math.max(2, out * 2);
export function restoreEstimate(evs, { out, elapsed = 0, busy = 0 }) {
  const m = evs.filter(e => sizeOk(e.peak, out) && e.hours >= elapsed - 1e-9 && busyBin(e.busy) === busyBin(busy)).map(e => e.hours).sort((x, y) => x - y);
  if (m.length < RESTORE_MIN) return null;
  const med = m.length % 2 ? m[(m.length - 1) / 2] : (m[m.length / 2 - 1] + m[m.length / 2]) / 2;
  return { n: m.length, typical: Math.round(med * 4) / 4, over8: m.filter(h => h > 8).length / m.length };
}
/** The estimate for a ZIP out now - from D1, its own outages first. Stale reports and outages that may still be going are left out. */
export async function restoreFor(env, zip, now, { out, elapsed, busy }) {
  const done = iso(now - 36e5);
  const own = (await env.DB.prepare("SELECT hours, peak, busy FROM outage_event WHERE kind = 'zip' AND k = ? AND flat < ? AND end < ?").bind(zip, STALE, done).all()).results || [];
  const z = restoreEstimate(own, { out, elapsed, busy });
  if (z) return { ...z, scope: "zip" };
  const all = (await env.DB.prepare("SELECT hours, peak, busy FROM outage_event WHERE kind = 'zip' AND flat < ? AND end < ? AND peak BETWEEN ? AND ? AND hours >= ?")
    .bind(STALE, done, Math.max(1, Math.floor(out / 2)), Math.max(2, out * 2), elapsed - 1e-9).all()).results || [];
  const m = restoreEstimate(all, { out, elapsed, busy });
  return m ? { ...m, scope: "maryland" } : null;
}
export const ZIP_EVENTS = EV("outage_zip", "zip", "");
export const COUNTY_EVENTS = EV("outage_county", "area", " AND customers > 0 AND (outages * 100.0 / customers >= 1 OR outages >= 1000)");
export const slugOfArea = a => (COUNTIES.find(c => c.slug === "baltimore-county" ? key(a) === "baltimore" || key(a) === key(c.name) : key(a) === key(c.name)) || {}).slug || null;
// (Dec 6, owner: "the outages of these two pages aren't consistent") outage lengths round to the nearest quarter hour everywhere - readings come every 15 minutes
const hoursOf = e => Math.round(((Date.parse(e.end) - Date.parse(e.start)) / 36e5 + 0.25) * 4) / 4;

/** The outage events that begin in [since, until), stored one row each. The readings are read a day either side, so an outage that
 *  crosses the edge is whole (an outage over a day long at the edge is the exception). rebuild: clear the range first;
 *  changedAfter: only events that ended after it (new or still changing - the rest are stored already). */
export async function storeEvents(env, since, until, { rebuild = false, changedAfter = null, margin = 864e5 } = {}) {
  if (rebuild) await env.DB.prepare("DELETE FROM outage_event WHERE start >= ? AND start < ?").bind(since, until).run();
  const out = [], a = iso(Date.parse(since) - margin), b = iso(Date.parse(until) + margin);
  for (const [kind, q] of [["zip", ZIP_EVENTS], ["county", COUNTY_EVENTS]]) {
    for (const r of (await env.DB.prepare(q).bind(a, b).all()).results || []) {
      const k = kind === "zip" ? r.k : slugOfArea(r.k);
      if (!k || r.start < since || r.start >= until || (changedAfter && r.end < changedAfter)) continue;
      out.push([kind, k, r.start, r.end, hoursOf(r), r.peak, r.flat || 0, Math.round((r.big_n || 0) * 0.25 * 4) / 4]);   // (Dec 7, owner: "Yes") big_hours: the readings with 25+ out
    }
  }
  // (Dec 6, owner: "yes") how busy the ZIP's county was when each ZIP outage began (% of its customers out) - storm outages last longer
  const busy = new Map();
  for (const r of (await env.DB.prepare("SELECT ts_utc, area, outages, customers FROM outage_county WHERE ts_utc >= ? AND ts_utc < ? AND customers > 0 AND outages > 0").bind(a, b).all()).results || [])
    busy.set(slugOfArea(r.area) + "|" + r.ts_utc, Math.round(r.outages * 10000 / r.customers) / 100);
  for (const e of out) e.push(e[0] === "zip" ? (busy.get(COUNTY_OF_ZIP[e[1]] + "|" + e[2]) || 0) : null);
  for (let i = 0; i < out.length; i += 100)
    await env.DB.batch(out.slice(i, i + 100).map(e => env.DB.prepare("INSERT OR REPLACE INTO outage_event (kind, k, start, end, hours, peak, flat, big_hours, busy) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(...e)));
  return out.length;
}

/** Pure: per-place numbers + the peers -> rows with ranks. stats: {k: {outages, hours, typical}}; a peer with no events had none. */
export function rank(stats, peers, days) {
  const all = peers.map(k => ({ k, outages: 0, hours: 0, typical: 0, ...(stats[k] || {}) }));
  const n = Math.max(1, all.length - 1);
  return all.map(r => ({ ...r, days, peers: all.length,
    better_hours_pct: Math.round(100 * all.filter(o => o.hours > r.hours).length / n),
    better_outages_pct: Math.round(100 * all.filter(o => o.outages > r.outages).length / n) }));
}

/** Work out every place's numbers from the last 365 days of events and store them. */
// (Dec 7, owner: "Yes", twice) rank on outages a neighborhood notices, counting only the hours a neighborhood-sized number was out
// (big_hours) - not the days one home with its own damage waited after the rest came back. Histories and records keep the full length.
// (Dec 7, owner: "Yes") rank on outages a neighborhood notices - 25 or more customers at the peak, the alerts' line. Smaller ones
// (one home, one street, often the same few homes over and over) are counted on their own as "small" and don't move the rank.
export const SIGNIFICANT = 25;
export async function buildReliability(env, now = Date.now()) {
  const since = iso(now - YEAR * 864e5);
  const first = (await env.DB.prepare("SELECT MIN(ts_utc) m FROM outage_time WHERE ts_utc >= ?").bind(since).first()) || {};
  if (!first.m) return 0;
  const days = Math.max(1, Math.min(YEAR, Math.round((now - Date.parse(first.m)) / 864e5)));
  const stats = { zip: {}, county: {} };
  for (const r of (await env.DB.prepare("SELECT kind, k, COUNT(*) n, SUM(COALESCE(big_hours, hours)) h FROM outage_event WHERE start >= ? AND COALESCE(flat, 0) < " + STALE + " AND peak >= " + SIGNIFICANT + " GROUP BY kind, k").bind(since).all()).results || [])
    if (stats[r.kind]) stats[r.kind][r.k] = { outages: r.n, hours: Math.round(r.h * 4) / 4, typical: 0 };
  const small = { zip: {}, county: {} };
  for (const r of (await env.DB.prepare("SELECT kind, k, COUNT(*) n FROM outage_event WHERE start >= ? AND COALESCE(flat, 0) < " + STALE + " AND peak < " + SIGNIFICANT + " GROUP BY kind, k").bind(since).all()).results || [])
    if (small[r.kind]) small[r.kind][r.k] = r.n;
  const mid = {};
  for (const r of (await env.DB.prepare(`SELECT kind, k, hours FROM (SELECT kind, k, COALESCE(big_hours, hours) hours, ROW_NUMBER() OVER (PARTITION BY kind, k ORDER BY COALESCE(big_hours, hours)) rn, COUNT(*) OVER (PARTITION BY kind, k) c
      FROM outage_event WHERE start >= ? AND COALESCE(flat, 0) < ${STALE} AND peak >= ${SIGNIFICANT}) WHERE rn = (c + 1) / 2 OR rn = (c + 2) / 2`).bind(since).all()).results || [])
    (mid[r.kind + ":" + r.k] = mid[r.kind + ":" + r.k] || []).push(r.hours);
  for (const kind of ["zip", "county"]) for (const [k, s] of Object.entries(stats[kind])) {
    const m = mid[kind + ":" + k] || [];
    s.typical = m.length ? Math.round(m.reduce((a, b) => a + b, 0) / m.length * 4) / 4 : 0;
  }
  // peers: the ZIPs the State lists (they have customers) - not every ZIP code, so PO-box ZIPs don't pad the ranks
  const set = await env.DB.prepare("SELECT zips FROM zip_set WHERE set_id = (SELECT set_id FROM outage_time WHERE set_id IS NOT NULL ORDER BY ts_utc DESC LIMIT 1)").first();
  const zipPeers = [...new Set([...(set && set.zips ? set.zips.split(",") : []), ...Object.keys(stats.zip)])];
  const rows = [...rank(stats.zip, zipPeers, days).map(r => ["zip", r]), ...rank(stats.county, COUNTIES.map(c => c.slug), days).map(r => ["county", r])];
  const at = iso(now);
  for (let i = 0; i < rows.length; i += 100)
    await env.DB.batch(rows.slice(i, i + 100).map(([kind, r]) => env.DB.prepare(
      "INSERT OR REPLACE INTO reliability (kind, k, days, outages, hours, typical, better_hours_pct, better_outages_pct, peers, computed, small) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(kind, r.k, r.days, r.outages, r.hours, r.typical, r.better_hours_pct, r.better_outages_pct, r.peers, at, small[kind][r.k] || 0)));
  return rows.length;
}

// (Dec 5, the D1 read limit) pages read a ZIP's outages from outage_event plus its raw rows since the last events run - so that run is
// hourly (the last day's events that changed in the last 2 hours, ~20k rows read) and pages read about an hour of raw rows.
export async function markEvents(env, now) {
  await env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'outage_events', 'ok', null)").bind(iso(now)).run();
}
export async function lastEvents(env) {
  const r = await env.DB.prepare("SELECT MAX(ts) t FROM collector_runs WHERE name = 'outage_events'").first().catch(() => null);
  return r && r.t ? r.t : null;
}
export async function hourly(env, now = Date.now()) {
  if (!env || !env.DB) return null;
  const n = await storeEvents(env, iso(now - 25 * 36e5), iso(now + 6e4), { changedAfter: iso(now - 2 * 36e5), margin: 6 * 36e5 });
  await markEvents(env, now);
  return { events: n };
}

/** The daily run: the last week's events that are new or still changing, then the numbers. */
export async function daily(env, now = Date.now()) {
  if (!env || !env.DB) return null;
  const n = await storeEvents(env, iso(now - 7 * 864e5), iso(now + 6e4), { changedAfter: iso(now - 26 * 36e5) });
  await markEvents(env, now);
  return { events: n, places: await buildReliability(env, now) };
}

export async function reliabilityOf(env, kind, k) {
  if (!env || !env.DB) return null;
  try { return await env.DB.prepare("SELECT * FROM reliability WHERE kind = ? AND k = ?").bind(kind, String(k)).first(); } catch (e) { return null; }
}
export async function allReliability(env, kind) {
  if (!env || !env.DB) return [];
  try { return (await env.DB.prepare("SELECT * FROM reliability WHERE kind = ? ORDER BY hours DESC, outages DESC").bind(kind).all()).results || []; } catch (e) { return []; }
}

// (Dec 7, owner: "it mentions only 26 days recording... we were gonna try to avoid that type of language") the period is said
// as recent weeks, then months, then a year - never a day count that reads as "just started"; the early note says the numbers settle.
export const periodText = days => days < 60 ? "in recent weeks" : days < 365 ? `in the last ${Math.floor(days / 30)} months` : "a year";
export const EARLY_NOTE = "Early numbers: they settle as more weeks are counted. A quiet stretch can make anywhere look reliable; a full year takes in storms and every season.";
export const hrsText = h => hm(h, { long: true });   // (Dec 7) 10 hours and up whole: "32 hours", not "31.75 hours"
// (Dec 6, owner: "reads like a positive - i guess we need to stay impartial?") "Fewer outage hours than 20% of ZIP codes" meant 80% had
// fewer - a bad record read as good news. (Dec 7, owner: "The -65 looks like a negative") a colon before the number, not a dash. The rank said plainly either way: more than most, fewer than most, or about the middle.
export function rankText(pct, val, what, noun = "outage hours") {
  if (!(Number(val) > 0)) return `No ${noun} here so far`;
  const p = Math.round(Number(pct) || 0);
  if (p <= 35) return `More ${noun} than most Maryland ${what}: only ${p}% had more`;
  if (p >= 65) return `Fewer ${noun} than most Maryland ${what}: ${p}% had more`;
  return `About the middle for ${noun} among Maryland ${what}: ${p}% had more`;
}
export function rankShort(pct, val, noun = "outages") {
  if (!(Number(val) > 0)) return `no ${noun}`;
  const p = Math.round(Number(pct) || 0);
  return p <= 35 ? `more ${noun} than most (only ${p}% had more)` : p >= 65 ? `fewer ${noun} than most (${p}% had more)` : `about the middle for ${noun} (${p}% had more)`;
}
/** Plain words for one place's row (pages, agents). Early: the counts over the days there are; later: per year. */
export function describe(r, what) {
  if (!r) return null;
  const early = r.days < EARLY_DAYS, f = early ? 1 : YEAR / r.days, one = x => Math.round(x * f * 10) / 10;
  const span = early ? periodText(r.days) : "a year";   // past 6 months the counts are per year
  const o = one(r.outages), h = one(r.hours);
  return {
    early, span, outages: o, hours: h, typical: r.typical,
    small: Number(r.small) || 0,
    text: `${o} significant outage${o === 1 ? "" : "s"} and ${hrsText(h)} with one ${span}` + (Number(r.small) ? `, plus ${r.small} small outage${r.small == 1 ? "" : "s"}` : "") + (r.outages ? `; a typical outage lasts ${hrsText(r.typical)}` : "") +
      `. ${rankText(r.better_hours_pct, r.hours, what)}; ${rankShort(r.better_outages_pct, r.outages)}` +
      (early ? ` - early numbers: they settle as more weeks are counted, and a full year takes in storms and every season.` : "."),
  };
}
