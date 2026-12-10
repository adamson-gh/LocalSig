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
// (Dec 10, owner: "use opendata as an example ... make our data look and feel professional" -> rule said back -> "yes") each file has
// its own page like a state open-data portal's: a summary card, a column guide with types, a 10-row preview, CSV/JSON downloads
// and a citation; /data is a catalog of dataset cards. Plain words and the site's own look, not a copy of their portal.
export const slugOf = name => name.replace(/_/g, "-");
export const bySlug = s => FILES.find(f => slugOf(f.name) === s) || null;
const META = {
  reliability_zip: { short: "How many significant outages each ZIP code had, the hours they added up to, and the typical length.", who: "Home buyers, insurers, reporters and researchers comparing places", freq: "Daily", range: null },
  reliability_county: { short: "The same numbers for each of Maryland's 24 counties.", who: "Reporters, county staff and anyone comparing counties", freq: "Daily", range: null },
  outage_events_30d: { short: "Every outage in the last 30 days: when it began and ended, and the most customers out.", who: "Reporters, insurers and analysts looking at recent outages", freq: "Daily (a rolling 30 days)", range: "start_utc" },
  zip_daily_30d: { short: "Each ZIP code's day: the most customers out and the hours with anyone out.", who: "Analysts and researchers who want a day-by-day view", freq: "Daily (a rolling 30 days)", range: "date" },
  electricity_prices: { short: "Maryland and U.S. average home electricity prices, cents per kWh, by month.", who: "Anyone tracking what electricity costs in Maryland", freq: "Monthly (checked daily)", range: "month" },
  sample_raw_montgomery_week: { short: "One week of the full history: every 15-minute reading for Montgomery County.", who: "Anyone deciding whether the full history is worth asking for", freq: "Fixed - this week does not change", range: "ts_utc" },
};
const TYPE = { zip: "text", place: "text", county: "text", kind: "text", area: "text", days: "number", outages: "number", hours_out: "number",
  typical_hours: "number", small_outages: "number", hours: "number", peak: "number", most_out: "number", hours_with_outage: "number",
  cents_per_kwh: "number", customers_out: "number", possibly_stale: "0 or 1", computed: "date and time (UTC)", start_utc: "date and time (UTC)",
  end_utc: "date and time (UTC)", ts_utc: "date and time (UTC)", date: "date", month: "month (YYYY-MM)" };
export const typeOf = c => TYPE[c] || "text";
export async function fileRows(env, name, now = Date.now()) { const f = FILES.find(x => x.name === name); return f ? f.rows(env, now) : null; }
export const toJson = (cols, rows) => rows.map(r => Object.fromEntries(cols.map((c, i) => [c[0], r[i] ?? null])));
/** Pure: rows -> { rows, from, to } for a file (the date range from its range column, when it has one). */
export function statsOf(f, rows) {
  if (!Array.isArray(rows)) return null;
  const i = META[f.name] && META[f.name].range ? f.cols.findIndex(c => c[0] === META[f.name].range) : -1;
  const v = i < 0 ? [] : rows.map(r => r[i]).filter(Boolean).map(String).sort();
  return { rows: rows.length, from: v[0] || null, to: v[v.length - 1] || null };
}
const DAY = s => { const m = /^(\d{4})-(\d\d)(?:-(\d\d))?/.exec(s || ""); if (!m) return s || "";
  const mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+m[2] - 1]; return m[3] ? `${mon} ${+m[3]}, ${m[1]}` : `${mon} ${m[1]}`; };
const LONG = ms => new Date(ms).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });
const DATA_CSS = `<style>.dsgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px;margin:14px 0}.ds{display:block;background:#fff;border:1px solid var(--line);border-radius:8px;padding:14px 16px;color:inherit;text-decoration:none}.ds:hover{border-color:#1a4480}.ds b{display:block;color:#1a4480;font-size:18px;margin-bottom:4px}.ds p{margin:4px 0}.ds .meta{color:#565c65;font-size:14px}.ds.paid{background:var(--band)}
.facts{display:grid;grid-template-columns:max-content 1fr;gap:6px 16px;margin:0}.facts dt{color:#565c65}.facts dd{margin:0}.dl{display:flex;flex-wrap:wrap;gap:10px;margin:8px 0}.dl a{font-weight:700;min-height:44px;display:inline-flex;align-items:center;padding:0 18px;border-radius:6px;border:2px solid #1a4480;text-decoration:none}.dl a.main{background:#1a4480;color:#fff}.dl a.alt{background:#fff;color:#1a4480}
.cols td:first-child{white-space:nowrap}.ty{color:#565c65;font-size:13px}.api code{word-break:break-all}.scroll{overflow-x:auto}.scroll table{font-size:14px;white-space:nowrap}.cite{width:100%;font:14px/1.4 ui-monospace,monospace;box-sizing:border-box}.cbtn{font:inherit;font-weight:700;min-height:44px;padding:0 18px;border-radius:6px;border:2px solid #1a4480;background:#fff;color:#1a4480;cursor:pointer;margin-top:6px}</style>`;
const COPY = `<script>document.querySelectorAll("[data-copy]").forEach(function(b){b.addEventListener("click",function(){var t=document.getElementById(b.dataset.copy);(navigator.clipboard?navigator.clipboard.writeText(t.value):Promise.reject()).then(function(){b.textContent="Copied"},function(){t.select();document.execCommand("copy");b.textContent="Copied"});setTimeout(function(){b.textContent="Copy"},2500)})})</script>`;
const rowsWord = n => `${n.toLocaleString("en-US")} ${n === 1 ? "row" : "rows"}`;
const rangeLine = s => s && s.from ? (s.from.slice(0, 10) === s.to.slice(0, 10) ? DAY(s.from) : `${DAY(s.from)} to ${DAY(s.to)}`) : "";

/** /data: the catalog - a card per dataset, then the full history. stats: name -> statsOf() or null. */
export function catalogBody(origin, esc, stats = {}) {
  return `${DATA_CSS}<h1>Free data</h1>
<p class="sub">Maryland power outages by ZIP code and county, from the State's outage readings every 15 minutes - kept by Local Signals since November 12, 2026. Free to use under <a href="${LICENSE.url}" rel="noopener">${LICENSE.name}</a>: credit "${esc(LICENSE.credit)}". Updated daily.</p>
<div class="dsgrid">${FILES.map(f => { const s = stats[f.name], m = META[f.name] || {};
  return `<a class="ds" href="${origin}/data/${slugOf(f.name)}"><b>${esc(f.title)}</b><p>${esc(m.short || f.about)}</p><p class="meta">${esc(m.freq || "")}${s ? ` · ${rowsWord(s.rows)}` : ""} · CSV, JSON</p></a>`; }).join("")}
<a class="ds paid" href="${origin}/access"><b>The full history</b><p>Every 15-minute reading for every Maryland ZIP code since November 12, 2026, and every outage event and daily figure beyond 30 days - in the same columns as the sample.</p><p class="meta">Ask for access · free for reporters and nonprofits</p></a></div>
<p class="src">One ZIP code's history and a printable outage record are always free on its own page. Outage numbers: State of Maryland (MDEM, DoIT), as the utilities report them; prices: U.S. Energy Information Administration. Every file: <a href="${origin}/data/files/reliability_zip.csv">/data/files/&lt;name&gt;.csv</a> or <code>.json</code>.</p>`;
}

/** /data/<slug>: one dataset - summary, downloads, columns, a 10-row preview, how to cite it. rows: the file's rows or null. */
export function datasetBody(origin, esc, f, rows, now = Date.now()) {
  const m = META[f.name] || {}, s = statsOf(f, rows), slug = slugOf(f.name), url = `${origin}/data/${slug}`;
  const cite = `Local Signals. "${f.title}." Maryland power outage data, ${LICENSE.name}. Retrieved ${LONG(now)}, from ${url}`;
  const fact = (k, v) => v ? `<dt>${k}</dt><dd>${v}</dd>` : "";
  return `${DATA_CSS}<p class="src"><a href="${origin}/data">Free data</a> › ${esc(f.title)}</p>
<h1>${esc(f.title)}</h1>
<p class="sub">${esc(f.about)}</p>
<div class="card"><dl class="facts">${fact("Who it's for", esc(m.who || ""))}${fact("Updated", esc(m.freq || "") + (s ? ` · this copy ${esc(DAY(new Date(now).toISOString()))}` : ""))}${fact("Rows", s ? s.rows.toLocaleString("en-US") : "")}${fact("Covers", esc(rangeLine(s) || (m.range ? "" : "the archive, since Nov 12, 2026")))}${fact("Columns", String(f.cols.length))}${fact("Source", f.name === "electricity_prices" ? "U.S. Energy Information Administration (public domain)" : "State of Maryland outage readings (MDEM, DoIT), kept by Local Signals")}${fact("License", `<a href="${LICENSE.url}" rel="noopener">${LICENSE.name}</a> - credit "${esc(LICENSE.credit)}"`)}</dl></div>
<h2>Download</h2>
<div class="dl"><a class="main" href="${origin}/data/files/${f.name}.csv" download>CSV</a><a class="alt" href="${origin}/data/files/${f.name}.json">JSON</a></div>
<p class="src api">For programs: <code>${esc(origin)}/data/files/${f.name}.json</code> - no key, rebuilt once a day.</p>
<h2>Columns</h2>
<table class="cols"><tr><th>Column</th><th>What it means</th></tr>${f.cols.map(([c, d]) => `<tr><td><code>${esc(c)}</code><br><span class="ty">${esc(typeOf(c))}</span></td><td>${esc(d)}</td></tr>`).join("")}</table>
<h2>Preview</h2>
${rows && rows.length ? `<p class="src">The first ${Math.min(10, rows.length)} of ${rowsWord(rows.length)}. Scroll sideways for every column.</p><div class="scroll"><table><tr>${f.cols.map(c => `<th><code>${esc(c[0])}</code></th>`).join("")}</tr>${rows.slice(0, 10).map(r => `<tr>${r.map(v => `<td>${esc(v == null ? "" : String(v))}</td>`).join("")}</tr>`).join("")}</table></div>` : `<p class="src">${rows ? "No rows right now." : "The preview isn't available right now - the download still works later today."}</p>`}
<h2>How to cite it</h2>
<textarea id="cite" class="cite" readonly rows="4" onclick="this.select()">${esc(cite)}</textarea>
<button type="button" class="cbtn" data-copy="cite">Copy</button>${COPY}
${f.name === "sample_raw_montgomery_week" ? `<div class="card"><b>Want every ZIP code, every 15 minutes?</b> The full history has these same columns for all of Maryland since November 12, 2026. <a href="${origin}/access">Ask for access</a>.</div>` : ""}`;
}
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
