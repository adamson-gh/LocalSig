// (Dec 9, 2026, owner: "offer the summary and sample for free so they know what they'd be signing up for ... determine which data
// is more valuable so to keep that data behind payment" -> rule said back -> "Yes") /data: free CSV downloads, CC BY 4.0 -
// reliability by ZIP and county, the last 30 days of outage events and of each ZIP's daily figures, monthly electricity prices, and
// one fixed week of Montgomery County's raw 15-minute ZIP readings as a sample. The full raw history, and events and daily figures
// older than 30 days, stay behind "get access" (bulk, over time is what businesses and researchers pay for; one place stays free on
// the ZIP pages and printable records). Each file is built once a day and kept at the edge (the database's daily read limit).
import { ZIPS_BY_COUNTY } from "./zipcounty.js";
import { COUNTIES } from "./counties.js";

export const LICENSE = { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/", credit: "Source: Local Signals (localsignals.org), from State of Maryland outage data" };
export const SAMPLE_WEEK = ["2026-11-30T05:00:00Z", "2026-12-07T05:00:00Z"];   // Sun Nov 30 - Sat Dec 6, Maryland time
const PLACE = {}, COUNTY_OF = {};
for (const [slug, zs] of Object.entries(ZIPS_BY_COUNTY)) for (const [z, n] of zs) { PLACE[z] = n; COUNTY_OF[z] = slug; }
const cname = s => (COUNTIES.find(c => c.slug === s) || { name: s || "" }).name;
const since30 = now => new Date(now - 30 * 864e5).toISOString().slice(0, 19) + "Z";
const MONTGOMERY = (ZIPS_BY_COUNTY.montgomery || []).map(z => z[0]);

export const FILES = [
  { name: "reliability_zip", title: "Reliability by ZIP code",
    about: "Each ZIP code's significant outages (25 or more customers out) over the period the archive covers, the hours they added up to, and how long the typical one lasted.",
    cols: [["zip", "ZIP code"], ["place", "place name (Census)"], ["county", "county"], ["days", "days covered"], ["outages", "significant outages"], ["hours_out", "hours with 25 or more out, added up"], ["typical_hours", "middle outage length, hours"], ["small_outages", "outages under 25 customers, counted apart"], ["computed", "when the numbers were worked out (UTC)"]],
    rows: async env => (await all(env, "SELECT k, days, outages, hours, typical, small, computed FROM reliability WHERE kind = 'zip' ORDER BY k"))
      .map(r => [r.k, PLACE[r.k] || "", cname(COUNTY_OF[r.k]), r.days, r.outages, r.hours, r.typical, r.small, r.computed]) },
  { name: "reliability_county", title: "Reliability by county",
    about: "The same numbers for each county; a county's outage counts when 1% or more of its customers are out.",
    cols: [["county", "county"], ["days", "days covered"], ["outages", "notable outages"], ["hours_out", "hours out, added up"], ["typical_hours", "middle outage length, hours"], ["computed", "when worked out (UTC)"]],
    rows: async env => (await all(env, "SELECT k, days, outages, hours, typical, computed FROM reliability WHERE kind = 'county' ORDER BY k"))
      .map(r => [cname(r.k), r.days, r.outages, r.hours, r.typical, r.computed]) },
  { name: "outage_events_30d", title: "Outage events, last 30 days",
    about: "Every outage the archive found in the last 30 days, by ZIP code and county: when it began and ended, how long it lasted, and the most customers out at once.",
    cols: [["kind", "zip or county"], ["place", "ZIP code or county"], ["county", "county (ZIP rows)"], ["start_utc", "first reading with customers out (UTC)"], ["end_utc", "last reading with customers out (UTC)"], ["hours", "length, hours"], ["peak", "most customers out at once"], ["possibly_stale", "1 if the count sat unchanged 24 hours or more"]],
    rows: async (env, now) => (await all(env, "SELECT kind, k, start, end, hours, peak, flat FROM outage_event WHERE start >= ? ORDER BY start, kind, k", since30(now)))
      .map(r => [r.kind, r.kind === "zip" ? r.k : cname(r.k), r.kind === "zip" ? cname(COUNTY_OF[r.k]) : "", r.start, r.end, r.hours, r.peak, r.flat >= 96 ? 1 : 0]) },
  { name: "zip_daily_30d", title: "Each ZIP code's day, last 30 days",
    about: "For each ZIP code and day with anyone out: the most customers out at once, and the hours with anyone out (readings every 15 minutes).",
    cols: [["date", "date, Eastern Standard Time (UTC-5)"], ["zip", "ZIP code"], ["county", "county"], ["most_out", "most customers out at once"], ["hours_with_outage", "hours with anyone out"]],
    rows: async (env, now) => (await all(env, "SELECT date(datetime(ts_utc, '-5 hours')) d, zip, MAX(outages) m, COUNT(*) n FROM outage_zip WHERE ts_utc >= ? GROUP BY d, zip ORDER BY d, zip", since30(now)))
      .map(r => [r.d, r.zip, cname(COUNTY_OF[r.zip]), r.m, r.n / 4]) },
  { name: "electricity_prices", title: "Electricity prices by month",
    about: "Maryland's and the U.S. average residential electricity price, cents per kilowatt-hour, from the U.S. Energy Information Administration (public domain).",
    cols: [["month", "month"], ["area", "MD or US"], ["cents_per_kwh", "average residential price"]],
    rows: async env => (await all(env, "SELECT month, area, cents FROM energy_price ORDER BY month, area")).map(r => [r.month, r.area, r.cents]) },
  { name: "sample_raw_montgomery_week", title: "Sample: raw readings, one week of Montgomery County",
    about: "What the full history looks like: every 15-minute reading for Montgomery County's ZIP codes, Nov 30 to Dec 6, 2026, rows with customers out only (no row = nobody out).",
    cols: [["ts_utc", "reading time (UTC)"], ["zip", "ZIP code"], ["customers_out", "customers out"]],
    rows: async env => (await all(env, `SELECT ts_utc, zip, outages FROM outage_zip WHERE ts_utc >= ? AND ts_utc < ? AND zip IN (${MONTGOMERY.map(() => "?").join(",")}) ORDER BY ts_utc, zip`, ...SAMPLE_WEEK, ...MONTGOMERY))
      .map(r => [r.ts_utc, r.zip, r.outages]) },
];
async function all(env, sql, ...args) {
  if (!env || !env.DB) return [];
  try { return (await env.DB.prepare(sql).bind(...args).all()).results || []; } catch (e) { return []; }
}
const cell = v => v == null ? "" : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
export const toCsv = (cols, rows) => [cols.map(c => c[0]).join(","), ...rows.map(r => r.map(cell).join(","))].join("\n") + "\n";
export async function fileCsv(env, name, now = Date.now()) {
  const f = FILES.find(x => x.name === name);
  return f ? toCsv(f.cols, await f.rows(env, now)) : null;
}

/** /data: each file, what's in it, its columns; what's behind access, and why. */
export function dataBody(origin, esc) {
  return `<h1>Free data</h1>
<p class="sub">Maryland power outages by ZIP code and county, from the State's outage readings every 15 minutes - kept by Local Signals since November 12, 2026. Free to use under <a href="${LICENSE.url}" rel="noopener">${LICENSE.name}</a>: credit "${esc(LICENSE.credit)}". Updated daily.</p>
${FILES.map(f => `<div class="card"><b>${esc(f.title)}</b> · <a href="${origin}/data/files/${f.name}.csv" download>${esc(f.name)}.csv</a>
<p style="margin:6px 0">${esc(f.about)}</p><details><summary>Columns</summary><table>${f.cols.map(([c, d]) => `<tr><td><code>${esc(c)}</code></td><td>${esc(d)}</td></tr>`).join("")}</table></details></div>`).join("\n")}
<h2>The full history</h2>
<p>Every 15-minute reading for every Maryland ZIP code since November 12, 2026, updated daily, plus every outage event and daily figure beyond 30 days - in the same columns as the sample. For research, risk models, and planning where backup power and service are needed most. <a href="${origin}/access">Ask for access</a>.</p>
<p class="src">Free for reporters and nonprofits on request. One ZIP code's history and a printable outage record are always free on its own page. Outage numbers: State of Maryland (MDEM, DoIT), as the utilities report them; prices: U.S. Energy Information Administration.</p>`;
}
