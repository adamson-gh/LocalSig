// (Dec 30, owner tapped "Yes - minor flood stage or higher forecast in the next 3 days" on the rule: "when NOAA forecasts a Maryland
// river gauge to reach minor flood stage within 3 days, that county's page and its ZIP pages show a Flood heads-up card (which river,
// when, how high) with two steps; it goes away when the forecast drops.") Small first: one read of NOAA's gauge list every 6 hours.
// Source: NOAA National Water Prediction Service (NWPS) gauges API - public domain US government data. Each gauge's status.forecast
// is its highest forecast stage, with that stage's flood category and time (the same value NWPS colors its map by).
import { findCounty } from "./counties.js";
export const API = "https://api.water.noaa.gov/nwps/v1/gauges";
export const PAGE = lid => `https://water.noaa.gov/gauges/${String(lid).toLowerCase()}`;
export const BBOX = { xmin: -79.5, ymin: 37.85, xmax: -75.0, ymax: 39.75 };   // Maryland and a little around it; the state field decides
export const AHEAD_H = 72, PAST_H = 6;   // the crest within the next 3 days (a crest a few hours past still shows until the next read)
export const CATS = ["minor", "moderate", "major"];
const WORD = { minor: "Minor flooding", moderate: "Moderate flooding", major: "Major flooding" };

/** Pure: the NWPS gauge list -> { md, counted, ahead: [{lid, name, county, cat, stage, unit, at}] }. */
export function parseGauges(j, now = Date.now()) {
  const list = Array.isArray(j) ? j : (j && j.gauges) || [];
  let md = 0, counted = 0;
  const ahead = [];
  for (const g of list) {
    if (!g || !g.state || g.state.abbreviation !== "MD") continue;
    md++;
    const c = findCounty(g.county || "");
    if (!c || c.dc) continue;
    counted++;
    const f = (g.status && g.status.forecast) || {};
    if (!CATS.includes(f.floodCategory)) continue;
    const t = Date.parse(f.validTime || "");
    if (!Number.isFinite(t) || t < now - PAST_H * 36e5 || t > now + AHEAD_H * 36e5) continue;
    const stage = Number(f.primary);
    ahead.push({ lid: String(g.lid || ""), name: String(g.name || "a river gauge").slice(0, 120), county: c.slug, cat: f.floodCategory,
      stage: Number.isFinite(stage) && stage > -900 ? stage : null, unit: String(f.primaryUnit || "ft").slice(0, 8), at: new Date(t).toISOString() });
  }
  return { md, counted, ahead };
}

/** Pure: a county's rows -> the one to show (worst category, then soonest) plus how many more, or null. */
export function pickFlood(rows, now = Date.now()) {
  const ok = (rows || []).filter(r => CATS.includes(r.cat) && Date.parse(r.at) >= now - PAST_H * 36e5 && Date.parse(r.at) <= now + AHEAD_H * 36e5);
  if (!ok.length) return null;
  ok.sort((a, b) => CATS.indexOf(b.cat) - CATS.indexOf(a.cat) || Date.parse(a.at) - Date.parse(b.at));
  return { ...ok[0], more: ok.length - 1 };
}

/** Every 6 hours: NOAA's gauge list -> flood_ahead (replaced whole, so a dropped forecast goes away). */
export async function updateFlood(env, { fetcher = fetch, now = new Date() } = {}) {
  if (!env || !env.DB) return { error: "no database" };
  const url = API + "?" + new URLSearchParams({ "bbox.xmin": BBOX.xmin, "bbox.ymin": BBOX.ymin, "bbox.xmax": BBOX.xmax, "bbox.ymax": BBOX.ymax, srid: "EPSG_4326" });
  const r = await fetcher(url, { headers: { "User-Agent": "Local Signals (public Maryland signals archive)", Accept: "application/json" } });
  if (!r.ok) throw new Error("NWPS HTTP " + r.status);
  const p = parseGauges(await r.json(), now.getTime());
  const res = { md: p.md, counted: p.counted, ahead: p.ahead.length };
  // no Maryland gauges at all means the answer changed shape - log an error and keep the last rows (they age out by time)
  const status = p.md === 0 ? "error" : "ok";
  if (status === "ok") {
    const read = now.toISOString().slice(0, 19) + "Z";
    await env.DB.batch([env.DB.prepare("DELETE FROM flood_ahead"), ...p.ahead.map(a => env.DB.prepare(
      "INSERT OR REPLACE INTO flood_ahead (lid, name, county, cat, stage, unit, at, read) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(a.lid, a.name, a.county, a.cat, a.stage, a.unit, a.at, read))]);
  }
  try { await env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'flood', ?, ?)").bind(now.toISOString().slice(0, 19) + "Z", status, JSON.stringify(res)).run(); } catch (e) {}
  return res;
}

/** For a county's pages: the flood heads-up to show, or null. */
export async function floodAhead(env, county, now = Date.now()) {
  try {
    const rows = (await env.DB.prepare("SELECT lid, name, county, cat, stage, unit, at FROM flood_ahead WHERE county = ?").bind(county).all()).results || [];
    return pickFlood(rows, now);
  } catch (e) { return null; }
}

const dayWord = (iso, now) => {
  const d = x => new Date(x).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  if (d(iso) === d(now)) return "today";
  if (d(iso) === d(now + 864e5)) return "tomorrow";
  return new Date(iso).toLocaleDateString("en-US", { weekday: "long", timeZone: "America/New_York" });
};
const ftText = f => f.stage === null ? "" : `${Math.round(f.stage * 10) / 10} ${f.unit === "ft" ? "feet" : f.unit}`;
/** The Be ready alert: { type, t, fy, s }, or null. */
export function floodAlert(f, now = Date.now()) {
  if (!f || !CATS.includes(f.cat)) return null;
  const when = dayWord(f.at, now), high = ftText(f);
  return { type: "Flooding", t: `${WORD[f.cat]} forecast · ${f.name}, ${when}`,
    fy: `NOAA forecasts the ${f.name} to reach ${f.cat} flood stage${high ? ` (${high})` : ""} ${when === "today" || when === "tomorrow" ? when : "on " + when}.${f.more > 0 ? ` ${f.more} more river ${f.more === 1 ? "gauge" : "gauges"} in this county too.` : ""} Low roads and yards near the river can flood.`,
    s: ["Never drive or walk through water on a road - turn around and find another way.", "Move cars and anything you need out of low spots near the river before then."] };
}
