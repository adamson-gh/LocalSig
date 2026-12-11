// (Dec 10, owner: "start potholes layer") open pothole reports from two public 311 feeds, for the home map's Potholes layer:
// - Baltimore City (Open Baltimore, ArcGIS: SRType 'TRM-Potholes', SRStatus 'Open'): each report with its address and location -> a dot
// - Montgomery County (dataMontgomery s6aq-s5u8, open MC311 requests, sub-area 'Pothole Repair'): ZIP code only, no location -> a count
// Reports older than 60 days are left out (some stay "in progress" for years). Kept in D1 (potholes); read every 3 hours.
// Nothing about the people who reported them is read or kept.
import { project, onMap } from "./geo.js";
import { ZIPS_BY_COUNTY } from "./zipcounty.js";

export const BALT = "https://services1.arcgis.com/UWYHeuuJISiGmgXx/ArcGIS/rest/services/311_Customer_Service_Requests_current/FeatureServer/0/query";
export const MONT = "https://data.montgomerycountymd.gov/resource/s6aq-s5u8.json";
export const BALT_PAGE = "https://data.baltimorecity.gov/", MONT_PAGE = "https://data.montgomerycountymd.gov/d/s6aq-s5u8";
export const MAX_DAYS = 60;
const UA = "LocalSignals/1.0 (+https://localsignals.org/about)";
// "6719 HOLABIRD AVE, Baltimore City, 21222" -> "6719 HOLABIRD AVE": the street or intersection only (owner: intersection info is fine)
export const street = a => String(a || "").split(",")[0].trim().slice(0, 80);
const countyOfZip = z => (Object.entries(ZIPS_BY_COUNTY).find(([, zs]) => zs.some(x => x[0] === z)) || [null])[0];

export function readBalt(j, nowMs = Date.now()) {
  return (j && j.features || []).map(f => f.attributes || {}).filter(a => a.ServiceRequestNum && a.CreatedDate && nowMs - a.CreatedDate <= MAX_DAYS * 864e5)
    .map(a => ({ id: "balt:" + a.ServiceRequestNum, src: "baltimore", created: new Date(a.CreatedDate).toISOString(), zip: String(a.ZipCode || "").slice(0, 5) || null,
      county: "baltimore-city", lat: Number(a.Latitude) || null, lon: Number(a.Longitude) || null, address: street(a.Address) }));
}
export function readMont(rows, nowMs = Date.now()) {
  return (rows || []).filter(r => r.sr_num && r.created && nowMs - Date.parse(r.created + "Z") <= MAX_DAYS * 864e5)
    .map(r => ({ id: "mont:" + r.sr_num, src: "montgomery", created: new Date(Date.parse(r.created + "Z") || Date.parse(r.created)).toISOString(), zip: String(r.x_zipcode || "").slice(0, 5) || null,
      county: countyOfZip(String(r.x_zipcode || "").slice(0, 5)) || "montgomery", lat: null, lon: null, address: "" }));
}

export async function collectPotholes(env, { fetcher = fetch, nowMs = Date.now(), appToken = "" } = {}) {
  const got = [];
  const bq = new URLSearchParams({ where: "SRType = 'TRM-Potholes' AND SRStatus = 'Open'", outFields: "ServiceRequestNum,CreatedDate,Address,ZipCode,Latitude,Longitude", returnGeometry: "false", resultRecordCount: "2000", f: "json" });
  const b = await fetcher(BALT + "?" + bq, { headers: { "user-agent": UA } });
  if (!b.ok) throw new Error("baltimore " + b.status);
  got.push(...readBalt(await b.json(), nowMs));
  const mq = new URLSearchParams({ "$where": "sr_sub_area = 'Pothole Repair'", "$select": "sr_num,created,x_zipcode", "$limit": "2000" });
  const m = await fetcher(MONT + "?" + mq, { headers: { "user-agent": UA, ...(appToken ? { "X-App-Token": appToken } : {}) } });
  if (!m.ok) throw new Error("montgomery " + m.status);
  got.push(...readMont(await m.json(), nowMs));
  const at = new Date(nowMs).toISOString();
  await env.DB.batch([env.DB.prepare("UPDATE potholes SET open = 0, closed_seen = ? WHERE open = 1").bind(at),
    ...got.map(r => env.DB.prepare(`INSERT INTO potholes (id, src, created, zip, county, lat, lon, address, open, first_seen, last_seen) VALUES (?,?,?,?,?,?,?,?,1,?,?)
      ON CONFLICT(id) DO UPDATE SET open = 1, closed_seen = NULL, last_seen = excluded.last_seen`).bind(r.id, r.src, r.created, r.zip, r.county, r.lat, r.lon, r.address, at, at))]);
  return got.length;
}

/** For /api/layers: dots (map x, y, address, day) where the feed gives a location; counts by county for the rest. */
export async function potholesData(env, nowMs = Date.now()) {
  const since = new Date(nowMs - MAX_DAYS * 864e5).toISOString();
  const rows = (await env.DB.prepare("SELECT src, created, zip, county, lat, lon, address FROM potholes WHERE open = 1 AND created >= ?").bind(since).all()).results || [];
  const dots = [], counts = {};
  for (const r of rows) {
    const p = r.lat && r.lon ? project(r.lon, r.lat) : null;
    if (p && onMap(p)) dots.push([p[0], p[1], street(r.address), r.created.slice(0, 10)]);
    else if (r.county) counts[r.county] = (counts[r.county] || 0) + 1;
  }
  return { dots, counts, total: rows.length };
}
