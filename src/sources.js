// Local Signals' sources: each parser takes what the source sent and returns plain records. Fetching is separate (fetchAll), so the
// parsers are tested on made-up copies. Public data only; each record keeps its source and link.
import { COUNTIES, key } from "./counties.js";

export const SRC = {
  outages: { name: "Maryland Department of Emergency Management (via Maryland Open Data)", url: "https://opendata.maryland.gov/resource/uxq4-6wxf.json?$order=dt_stamp%20DESC&$limit=60",
             page: "https://mdgeodata.md.gov/PowerOutages/", credit: "Power outage data: State of Maryland (MDEM, DoIT)" },
  zips: { name: "Maryland power outages by ZIP code (MD iMAP)", url: "https://services.arcgis.com/njFNhDsUCentVYJW/arcgis/rest/services/PowerOutage_ZIP_Codes_5_DigitDEV_Join/FeatureServer/0/query?where=outages%3E0&outFields=ZIPCODE1,ZIPName,outages,dt_stamp&returnGeometry=false&f=json&resultRecordCount=2000",
          page: "https://mdgeodata.md.gov/PowerOutages/", credit: "Power outage data: State of Maryland (MDEM, DoIT)" },
  weather: { name: "National Weather Service", url: "https://api.weather.gov/alerts/active?area=MD,DC", page: "https://www.weather.gov/" },
  // (Dec 14, owner: "Go" - add DC) Pepco's outages by ZIP code in the District, published by DC GIS. (Dec 21) DC GIS approved this
  // layer: every 15 minutes, 2,000 records a call at most (its own limit is 1,000), with this credit. Read by src/dc.js.
  dc: { name: "District of Columbia power outages by ZIP code (DC GIS, from Pepco)",
        url: "https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_APPS/PepcoPowerOutages2020/MapServer/1/query?where=1%3D1&outFields=ZIP,CUST_AFFECT,TOT_ZIP_CUSTS,KUBRA_TIMESTAMP&returnGeometry=false&f=json&resultRecordCount=1000",
        page: "https://opendata.dc.gov", credit: "Data retrieved from Open Data DC catalog (https://opendata.dc.gov)" },
  water: { name: "WSSC Water", url: "https://www.wsscwater.com/news", page: "https://www.wsscwater.com/news" },
  grid: { name: "PJM Inside Lines", url: "https://insidelines.pjm.com/feed/", page: "https://insidelines.pjm.com/" },
};

const num = v => (v === null || v === undefined || v === "" ? 0 : Number(v) || 0);
const unesc = s => String(s || "").replace(/&amp;/g, "&").replace(/&#0?39;|&#x27;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&#8211;|&ndash;/g, "-");

// the newest row per county: {slug: {out, customers, percent, as_of}}
export function parseOutages(rows) {
  const by = {};
  for (const r of Array.isArray(rows) ? rows : []) {
    const c = COUNTIES.find(x => key(x.name) === key(r.area)) || (key(r.area) === "baltimore" ? COUNTIES.find(x => x.slug === "baltimore-county") : null);
    const at = String(r.dt_stamp || "").slice(0, 16);
    if (!c || (by[c.slug] && by[c.slug].as_of >= at)) continue;
    by[c.slug] = { out: Math.round(num(r.outages)), customers: Math.round(num(r.customers)), percent: Math.round(num(r.percent_out) * 100) / 100, as_of: at };
  }
  return by;
}

// (Nov 27, owner: "inconsistent date and time formats") every time Local Signals keeps is a Maryland clock time, "YYYY-MM-DDTHH:MM";
// MD iMAP's stamps, the Weather Service's end times and PJM's dates are converted; the county data's stamps already are
export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// "Fri Nov 27, 9:00 AM" (or "Thu Nov 26" with date only) - the one way a time is written on pages and in answers
export function when(s, dateOnly = false) {
  const m = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?/.exec(s || "");
  if (!m) return "";
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  const day = `${DAYS[d.getUTCDay()]} ${MONTHS[+m[2] - 1]} ${+m[3]}`;
  if (dateOnly || m[4] === undefined) return day;
  const h = +m[4];
  return `${day}, ${h % 12 || 12}:${m[5]} ${h < 12 ? "AM" : "PM"}`;
}
export const eastern = d => isNaN(d) ? "" : d.toLocaleString("sv-SE", { timeZone: "America/New_York", hour12: false }).replace(" ", "T").slice(0, 16);

// ZIP codes with customers out: {"21201": {out, name, as_of}}
/** (Dec 16, the "what if the feeds break" test) the state's feed answers but its numbers stopped changing: the newest county reading
 (Maryland time "YYYY-MM-DDTHH:MM") when it's 3 hours or more old, else "". */
export function frozenSince(snap, now = Date.now()) {
  const v = snap && snap.outages && snap.outages.v;
  if (!v || snap.outages.stale_at) return "";
  const newest = Object.entries(v).filter(([k]) => k !== "dc").map(([, c]) => c.as_of || "").sort().pop();
  if (!newest) return "";
  return (Date.parse(eastern(new Date(now)) + "Z") - Date.parse(newest + "Z")) >= 3 * 36e5 ? newest : "";
}
export function parseZips(d) {
  // (Dec 16, the "what if the feeds break" test) an ArcGIS error ({error: ...}) or any reply without a features list is a failed
  // read, not "no outages anywhere"
  if (!d || !Array.isArray(d.features)) throw new Error("ZIP feed: no features list");
  const by = {};
  for (const f of (d && d.features) || []) {
    const a = f.attributes || {};
    const z = String(a.ZIPCODE1 || "").padStart(5, "0");
    if (!/^2\d{4}$/.test(z) || !num(a.outages)) continue;
    const at = a.dt_stamp ? eastern(new Date(typeof a.dt_stamp === "number" ? a.dt_stamp : String(a.dt_stamp))) : "";
    by[z] = { out: Math.round(num(a.outages)), name: a.ZIPName || "", as_of: at };
  }
  return by;
}

// (Dec 14) the District: {zips: {"20020": {out, name, as_of}}, total: {out, customers, percent, as_of}}. A row's ZIP can name more than one
// ("20001, 20002"): each gets the row's count, the total counts it once. Customers: the DC Public Service Commission's count (Dec 2023).
export const DC_CUSTOMERS = 345579;
// (Dec 21) the layer's stamps are UTC clock times stored as Eastern ones, so they arrive 4-5 hours ahead (4:00 PM for 11:00 AM); a stamp
// that is already within the last 10 minutes means DC fixed that, and is used as it is
export function dcStamp(ms, now = Date.now()) {
  if (!Number(ms)) return "";
  const raw = Number(ms), real = Date.parse(eastern(new Date(raw)) + "Z");
  return eastern(new Date(raw <= now + 6e4 && raw > now - 6e5 ? raw : real));
}
export function parseDc(d, now = Date.now()) {
  if (!d || !Array.isArray(d.features)) throw new Error("DC feed: " + (d && d.error ? "error " + (d.error.code || "") + " " + (d.error.message || "") : "no features list"));   // (Dec 16) same as parseZips
  if (d.exceededTransferLimit) throw new Error("DC feed: more rows than one call returns");
  const zips = {}; let out = 0, at = "";
  for (const f of (d && d.features) || []) {
    const a = f.attributes || {};
    // (Dec 21) a renamed or missing column is a changed layer, not "nobody out"
    if (!("ZIP" in a) || a.CUST_AFFECT === undefined || a.CUST_AFFECT === null || !Number.isFinite(Number(a.CUST_AFFECT))) throw new Error("DC feed: the ZIP or customer column is missing");
    const n = Math.round(num(a.CUST_AFFECT)), t = dcStamp(a.KUBRA_TIMESTAMP, now);
    if (t > at) at = t;
    if (!n) continue;
    out += n;
    for (const z of String(a.ZIP || "").split(/[^0-9]+/).filter(x => /^20[05]\d\d$/.test(x))) zips[z] = { out: n, name: "Washington", as_of: t };
  }
  return { zips, rows: d.features.length, total: { out, customers: DC_CUSTOMERS, percent: Math.round(out / DC_CUSTOMERS * 10000) / 100, as_of: at } };
}

// active alerts, each with the counties it covers (SAME codes) - warnings, watches and advisories
export function parseWeather(d) {
  if (!d || !Array.isArray(d.features)) throw new Error("weather: no features list");   // (Dec 16) a broken reply isn't "no alerts"
  const out = [];
  for (const f of (d && d.features) || []) {
    const p = f.properties || {};
    const ev = String(p.event || "");
    const kind = /warning/i.test(ev) ? "warning" : /watch/i.test(ev) ? "watch" : /advisory|statement/i.test(ev) ? "advisory" : "";
    if (!kind || p.status && p.status !== "Actual") continue;
    out.push({ event: ev, kind, same: ((p.geocode || {}).SAME || []).map(String), until: p.ends || p.expires ? eastern(new Date(p.ends || p.expires)) : "",
               headline: String(p.headline || "").slice(0, 200), url: p["@id"] || f.id || SRC.weather.page });
  }
  return out;
}

const WATER_RX = /\b(?:water use|essential|boil|outage|low pressure|no water|main break|water main|service interruption|advisory|restriction|conserv|emergency|discolou?red|contamina|do not drink|lifted)\b/i;
const WEBSITE_RX = /\b(?:portal|log ?in|sign ?in|website|web site|online|payment|pay my bill|billing|my account|account|app|system maintenance|scheduled maintenance|password|supplier|vendor|cashier|window|lobby|office|customer service|hours|holiday|closure|closing|closed)\b/i;
const WATER_SERVICE_RX = /\b(?:water service|boil|low pressure|no water|main break|water main|discolou?red|contamina|do not drink|water use|restriction|conserv)\b/i;
// WSSC's site-wide banners: [{title, url, lifted}] - only red banners or ones about the water itself (not "holiday schedule")
export function parseWater(html) {
  if (typeof html !== "string" || !html.includes("<")) throw new Error("water: not a web page");   // (Dec 16) a broken reply isn't "no notices"
  const out = [], rx = /<div class="alert-item alert-(\d+)([^"]*)">([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/g;
  let m;
  while ((m = rx.exec(html || ""))) {
    const [, , cls, body] = m;
    const tm = /message-banner__title">([\s\S]*?)<div class="time">(\d+)<\/div>/.exec(body);
    if (!tm) continue;
    const title = unesc(tm[1].replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
    // (Dec 16, owner: "early cashier window closing? that's an alert we're relaying?") only notices about the water itself, red or not
    if (!WATER_RX.test(title)) continue;
    // (Dec 7, owner: "Both") the site's own notices - "Supplier Portal Login Temporarily Unavailable" - aren't about the water,
    // even in red, unless they also name the water itself
    if (WEBSITE_RX.test(title) && !WATER_SERVICE_RX.test(title)) continue;
    const href = (/href="([^"]+)"/.exec(body) || [])[1] || "/news";
    out.push({ title, url: href.startsWith("http") ? href : "https://www.wsscwater.com" + href,
               lifted: /\b(?:lifted|rescinded|ended|over|resumes?|back to normal)\b/i.test(title) });
  }
  return out;
}

const PJM_ALERT = /\b(?:hot weather alert|cold weather alert|maximum generation|max gen|load management|emergency|conservative operations|energy emergency|load shed|voltage reduction|(?:hot|cold) weather operations)\b/i;
// PJM posts from the last 3 days that are grid alerts: [{title, url, at}]
export function parseGrid(xml, now = new Date()) {
  const out = [];
  for (const it of String(xml || "").match(/<item>[\s\S]*?<\/item>/g) || []) {
    const t = unesc(((/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/.exec(it) || [])[1] || "").replace(/\s+/g, " ").trim());
    const d = new Date(((/<pubDate>([\s\S]*?)<\/pubDate>/.exec(it) || [])[1] || "").trim());
    if (isNaN(d) || now - d > 3 * 864e5 || !PJM_ALERT.test(t)) continue;
    out.push({ title: t.slice(0, 160), url: ((/<link>([\s\S]*?)<\/link>/.exec(it) || [])[1] || SRC.grid.page).trim(), at: eastern(d) });
  }
  return out.slice(0, 3);
}

// fetch every source (Cloudflare keeps each answer 5 minutes, so a busy minute costs one request per source)
// (Dec 8, owner: "like a 30 second delay from when i refreshed and clicked the zip lookup") every page waited for all five
// sources, with no limit - one slow feed held the whole page. Each source now gets SOURCE_TIMEOUT_MS; a slow or failed one
// falls back to its last good copy (kept by the worker for an hour) instead of holding the page.
export const SOURCE_TIMEOUT_MS = 6000;
// (Dec 8, owner's screenshot: every county "?" at 2:07 PM) when the live feed fails and no last good copy is at hand, `fallback`
// can supply the source's data in its own shape (the worker builds it from the latest stored reading); it is marked stale with its time
export async function fetchAll(fetcher = fetch, { timeoutMs = SOURCE_TIMEOUT_MS, lastGood = null, fallback = {}, appToken = "", dc = null, ep = null } = {}) {
  const UA = { "User-Agent": "Local Signals (public Maryland signals)", "Accept": "application/json, application/geo+json, text/xml, text/html, */*" };
  const get = async (k, as) => {
    let timer;
    try {
      const limit = new Promise((_, no) => { timer = setTimeout(() => no(Object.assign(new Error("timeout"), { name: "TimeoutError" })), timeoutMs); });
      const data = await Promise.race([(async () => {
        const tok = String(appToken || "").trim(), md = /^https:\/\/opendata\.maryland\.gov\//.test(SRC[k].url);
        let r = await fetcher(SRC[k].url, { headers: tok && md ? { ...UA, "X-App-Token": tok } : UA, cf: { cacheTtl: 300, cacheEverything: true } });   // (Dec 10) the state portal's own allowance
        if (tok && md && r.status === 403) r = await fetcher(SRC[k].url, { headers: UA, cf: { cacheTtl: 300, cacheEverything: true } });   // a rejected token never blanks the live numbers
        if (!r.ok) throw Object.assign(new Error("HTTP " + r.status), { name: "HTTP " + r.status });
        return as === "json" ? await r.json() : await r.text();
      })(), limit]);
      if (lastGood) { try { await lastGood.put(k, data); } catch {} }
      return { data };
    } catch (e) {
      const err = String(e && e.name || e).slice(0, 60);
      if (lastGood) { try { const old = await lastGood.get(k); if (old != null) return { data: old, stale: err }; } catch {} }
      if (fallback[k]) { try { const f = await fallback[k](); if (f && f.data != null) return { data: f.data, stale: err, stale_at: f.at }; } catch {} }
      return { error: err };
    } finally { clearTimeout(timer); }
  };
  const [o, z, w, wa, g, dcr, epr] = await Promise.all([get("outages", "json"), get("zips", "json"), get("weather", "json"), get("water", "text"), get("grid", "text"),
    // (Dec 21) the site passes its own DC reader (src/dc.js): the stored reading for pages, the live read for the 15-minute job
    dc ? Promise.resolve().then(dc).catch(e => ({ error: String((e && e.message) || e).slice(0, 60) })) : get("dc", "json"),
    // (Dec 29) PJM's official emergency postings, from the site's own record (src/grid_ep.js) - only when the caller passes its reader
    ep ? Promise.resolve().then(ep).then(v => ({ v })).catch(e => ({ error: String((e && e.message) || e).slice(0, 60) })) : null]);
  const safe = (r, fn) => { if (r.error) return { error: r.error }; try { return { v: fn(r.data), ...(r.stale_at ? { stale_at: r.stale_at } : {}) }; } catch (e) { return { error: "unreadable" }; } };
  const snap = { outages: safe(o, parseOutages), zips: safe(z, parseZips), weather: safe(w, parseWeather), water: safe(wa, parseWater), grid: safe(g, parseGrid),
           dc: dc ? dcr : safe(dcr, parseDc), ...(epr ? { ep: epr } : {}), fetched: eastern(new Date()) };
  // (Dec 14) the District rides along: its ZIPs beside Maryland's, its total as the "dc" area. If DC can't be read, Maryland is untouched.
  // (Dec 21) old DC numbers stay on DC's own pages, marked with their age - never mixed in with live ones (nearby ZIPs, /api/outages)
  if (snap.dc.v && !snap.dc.stale_at && !snap.dc.frozen_at) {
    if (snap.zips.v) Object.assign(snap.zips.v, snap.dc.v.zips);
    if (snap.outages.v) snap.outages.v.dc = snap.dc.v.total;
  }
  return snap;
}
