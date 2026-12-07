// (Dec 6, owner: "yes" to: "Local Signals reads WSSC's public break map every 30 minutes and keeps each break's ZIP, kind (break or leak),
// and when it was reported and fixed - never names, account numbers or addresses. Pages show water main breaks by ZIP and county next
// to power.") WSSC's "Reported Water Main Breaks and Leaks" map lists what's open now plus about 4 weeks of finished repairs; nobody
// keeps the history. Layers (WSSC's Trimble Unity GIS): 105 open main breaks, 108 open leaks on mains, 110 finished work orders
// (WOCategory EMG = an emergency break, CM = a leak). Only the ZIP is read out of the address; the address itself is never stored.
import { ZIPS_BY_COUNTY } from "./zipcounty.js";

export const WSSC = "https://maintain.unity.trimble.com/CLIENT_WSSCWaterMD/gis/1/1/rest/services/qe/FeatureServer/";
export const WSSC_MAP = "https://gisportal.wsscwater.com/portal/apps/dashboards/34c39e5c42e94d04bbd90421dacd8aa2";
export const LAYERS = [{ id: 105, kind: "break", open: true }, { id: 108, kind: "leak", open: true }, { id: 110, kind: null, open: false }];
const FIELDS = "WorkOrderSid,WOCategory,Priority,InitiateDate,ActualFinishDate,DateWOClosed,WOAddress";
export const ZIP_LAYER = "https://services.arcgis.com/njFNhDsUCentVYJW/arcgis/rest/services/PowerOutage_ZIP_Codes_5_DigitDEV_Join/FeatureServer/0/query";
export const WATER_COUNTIES = ["montgomery", "prince-georges"];
const COUNTY_OF = Object.fromEntries(Object.entries(ZIPS_BY_COUNTY).flatMap(([c, a]) => a.map(([z]) => [z, c])));
export const countyOfZip = z => COUNTY_OF[z] || null;

/** The ZIP in an address - the last 20xxx/21xxx in it; nothing else of the address is kept. */
export function zipOf(addr) {
  const m = String(addr || "").match(/\b2[01]\d{3}\b/g);
  return m ? m[m.length - 1] : null;
}
/** Web Mercator (WSSC's map, wkid 102100) -> longitude/latitude. */
export function toLonLat(x, y) {
  const R = 6378137;
  return [x / R * 180 / Math.PI, (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) * 180 / Math.PI];
}
const iso = ms => (Number.isFinite(+ms) && +ms > 0 ? new Date(+ms).toISOString().slice(0, 19) + "Z" : null);

/** Pure: one map feature -> the row Local Signals keeps (no address, no names). */
export function shapeWO(f, layer) {
  const a = (f && f.attributes) || {};
  if (a.WorkOrderSid == null) return null;
  const cat = String(a.WOCategory || "").toUpperCase();
  const kind = layer.kind || (cat === "EMG" ? "break" : "leak");
  const zip = zipOf(a.WOAddress);
  return { id: String(a.WorkOrderSid), kind, priority: Number.isFinite(+a.Priority) ? +a.Priority : null, zip, county: zip ? countyOfZip(zip) : null,
           reported: iso(a.InitiateDate), fixed: iso(a.ActualFinishDate), closed: iso(a.DateWOClosed), open: layer.open ? 1 : 0,
           ...(zip ? {} : { _pt: f.geometry && f.geometry.x != null ? toLonLat(f.geometry.x, f.geometry.y) : null }) };
}

async function getJson(fetcher, url, params) {
  const u = url + "?" + new URLSearchParams({ f: "json", ...params });
  const r = await fetcher(u, { headers: { "User-Agent": "Local Signals (public Maryland signals archive)" } });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

/** Read the three layers, fill a missing ZIP from the map point (a few a run), and store. -> {seen, new, open, zipless} */
export async function collectWater(env, { fetcher = fetch, now = new Date(), maxPointLookups = 10 } = {}) {
  if (!env || !env.DB) return { error: "no database" };
  const at = now.toISOString().slice(0, 19) + "Z", rows = [];
  for (const L of LAYERS) {
    const j = await getJson(fetcher, WSSC + L.id + "/query", { where: "1=1", outFields: FIELDS, returnGeometry: "true", resultRecordCount: "2000" });
    if (j.error) throw new Error("WSSC layer " + L.id + ": " + (j.error.message || "error"));
    for (const f of j.features || []) { const r = shapeWO(f, L); if (r) rows.push(r); }
  }
  const byId = new Map();
  for (const r of rows) { const o = byId.get(r.id); byId.set(r.id, o ? { ...o, ...Object.fromEntries(Object.entries(r).filter(([, v]) => v != null)), open: Math.max(o.open, r.open) && !r.closed ? 1 : 0 } : r); }
  let lookups = 0;
  for (const r of byId.values()) {
    if (r.zip || !r._pt || lookups >= maxPointLookups) continue;
    lookups++;
    try {
      const z = await getJson(fetcher, ZIP_LAYER, { geometry: r._pt.join(","), geometryType: "esriGeometryPoint", inSR: "4326", spatialRel: "esriSpatialRelIntersects", outFields: "ZIPCODE1", returnGeometry: "false" });
      const zz = String(((((z.features || [])[0] || {}).attributes) || {}).ZIPCODE1 || "");
      if (/^2[01]\d{3}$/.test(zz)) { r.zip = zz; r.county = countyOfZip(zz); }
    } catch (e) { /* stays without a ZIP; tried again next run */ }
  }
  const st = [...byId.values()].map(r => env.DB.prepare(
    `INSERT INTO water_wo (id, kind, priority, zip, county, reported, fixed, closed, open, first_seen, last_seen) VALUES (?,?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(id) DO UPDATE SET kind = excluded.kind, priority = coalesce(excluded.priority, priority), zip = coalesce(zip, excluded.zip),
       county = coalesce(county, excluded.county), reported = coalesce(reported, excluded.reported), fixed = coalesce(excluded.fixed, fixed),
       closed = coalesce(excluded.closed, closed), open = excluded.open, last_seen = excluded.last_seen`)
    .bind(r.id, r.kind, r.priority, r.zip, r.county, r.reported, r.fixed, r.closed, r.open, at, at));
  const before = (await env.DB.prepare("SELECT count(*) n FROM water_wo").first()) || { n: 0 };
  for (let i = 0; i < st.length; i += 50) await env.DB.batch(st.slice(i, i + 50));
  // open before but on no layer now and never finished: cancelled or merged - no longer open (kept, never deleted)
  await env.DB.prepare("UPDATE water_wo SET open = 0 WHERE open = 1 AND last_seen < ?").bind(at).run();
  const after = (await env.DB.prepare("SELECT count(*) n FROM water_wo").first()) || { n: 0 };
  const res = { seen: byId.size, new: (after.n || 0) - (before.n || 0), open: [...byId.values()].filter(r => r.open).length,
                zipless: [...byId.values()].filter(r => !r.zip).length };
  try { await env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'water', 'ok', ?)").bind(at, JSON.stringify(res)).run(); } catch (e) {}
  return res;
}

const median = xs => { const s = xs.filter(x => x != null).sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const hrs = (a, b) => (a && b ? Math.max(0, (Date.parse(b) - Date.parse(a)) / 36e5) : null);

/** A place's water main breaks and leaks from the archive: counts, open now, typical repair time (reported -> fixed), recent ones. */
export async function waterHistory(env, { zip = null, county = null } = {}) {
  if (!env || !env.DB) return null;
  const [col, val] = zip ? ["zip", String(zip)] : ["county", String(county)];
  const rows = (await env.DB.prepare(`SELECT kind, priority, reported, fixed, closed, open FROM water_wo WHERE ${col} = ? ORDER BY reported DESC`).bind(val).all()).results || [];
  const first = (await env.DB.prepare("SELECT min(ts) t FROM collector_runs WHERE name = 'water'").first()) || {};
  return summarizeWater(rows, first.t || null);
}
/** Pure. */
export function summarizeWater(rows, since) {
  const of = k => rows.filter(r => r.kind === k);
  const repair = k => { const m = median(of(k).map(r => hrs(r.reported, r.fixed || r.closed))); return m == null ? null : Math.round(m * 10) / 10; };
  return { since, breaks: of("break").length, leaks: of("leak").length, open_breaks: of("break").filter(r => r.open).length,
           open_leaks: of("leak").filter(r => r.open).length, typical_break_repair_hours: repair("break"), typical_leak_repair_hours: repair("leak"),
           recent: rows.slice(0, 5).map(r => ({ kind: r.kind, reported: r.reported, fixed: r.fixed || r.closed || null, open: !!r.open })) };
}
