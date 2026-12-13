// (Dec 12, 2026, owner: "keep weekly. add auto daily short. make it relevant and important to the watchers.") the numbers behind a
// 30-second vertical video each morning: what matters today comes first - power out right now, a storm warning, a hard freeze tonight
// - then the last 24 hours set against a usual day, and one thing to do that fits today's weather. Owner-only (/daily/data, same key
// as /stats); Morty renders it (video/daily_short.py). Numbers and context only - the same impartial rules as the weekly.
import { COUNTIES } from "./counties.js";
import { STALE } from "./reliability.js";
import { ZIPS_BY_COUNTY } from "./zipcounty.js";
import { zipNames } from "./history.js";
import { DEMOS, stormWarnings } from "./weekly.js";
import { riverStatus } from "./river.js";   // (Dec 13) the water main heads-up picks the shut-off tip

const iso = t => new Date(t).toISOString().slice(0, 19) + "Z";
const mdDay = t => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
const mdMonth = t => +new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "numeric" }).format(new Date(t));
const PLACE = {};
for (const [slug, zs] of Object.entries(ZIPS_BY_COUNTY)) for (const z of zs) PLACE[z[0]] = { county: slug, place: z[1] };

/** Pure: the most important thing today, in order - the video opens with it. */
export function headline(d) {
  const n = d.now || {};
  if (n.out >= 1000 || (n.top && n.top.percent >= 1)) return { kind: "out_now", out: n.out, county: n.top ? n.top.name : "", percent: n.top ? n.top.percent : 0 };
  if (d.warnings && d.warnings.length) return { kind: "warning", event: d.warnings[0].event, counties: d.warnings[0].counties || [], until: d.warnings[0].until || "" };
  const t = d.tonight || {};
  if (t.hard_freeze >= 1) return { kind: "hard_freeze", counties: t.hard_freeze, low: t.coldest_low, county: t.coldest_name };
  if ((d.ahead || {}).gust >= 40) return { kind: "wind", gust: d.ahead.gust, county: d.ahead.gust_name };
  if (t.freeze >= 3) return { kind: "freeze", counties: t.freeze + t.hard_freeze, low: t.coldest_low, county: t.coldest_name };
  return { kind: "recap", big: d.big, avg: d.avg_day };
}

/** Pure: today's one thing to do - it fits the weather first, then rotates by day through what's in season. */
export function pickTip(d, now = Date.now()) {
  const a = d.ahead || {}, t = d.tonight || {}, m = mdMonth(now), by = id => DEMOS.find(x => x.id === id);
  // (Dec 12, the first real Short: "Hard freeze tonight" then a storm-prep tip, from gusts at the beach) the tip follows the opener
  const k = (d.headline || headline(d)).kind;
  if (k === "out_now") return by("fridge");   // power out for many right now: is the food still safe
  if (k === "warning" || k === "wind") return by("charge");
  if (k === "hard_freeze") return by("drip");
  if (a.snow >= 1 || a.ice >= 0.1) return by("charge");
  if (d.river) return by("shutoff");   // (Dec 13) the water main heads-up is up: the shut-off valve is today's one thing to do
  return seasonTips(d, now)[0];
}
/** (Dec 13, owner: "the daily short didn't use any of our library media") a quiet day's rotation, starting with today's pick - the
 * rest go out as alt_tips so the video maker can choose the first one the owner has filmed. */
export function seasonTips(d, now = Date.now()) {
  const m = mdMonth(now);
  const season = DEMOS.filter(x => (!x.months.length || x.months.includes(m)) && !["charge", "drip"].includes(x.id));
  const day = Math.floor((now - Date.UTC(2026, 0, 1)) / 864e5);
  const i = ((day % season.length) + season.length) % season.length;
  return [...season.slice(i), ...season.slice(0, i)];
}

/** The last 24 hours from D1, against the 7 days before; tonight's lows; the next two days' wind. snapRows: statewide(snap). */
export async function dailyData(env, now = Date.now(), { snapRows = [], weather = [], fetcher = null } = {}) {
  const a = iso(now - 864e5), b = iso(now), a7 = iso(now - 8 * 864e5);
  const q = (sql, ...v) => env.DB.prepare(sql).bind(...v).all().then(r => r.results || []);
  const one = async (sql, ...v) => (await q(sql, ...v))[0] || {};
  const big = "kind = 'zip' AND flat < ? AND peak >= 25";
  const d = { from: a, to: b, day: mdDay(now) };
  const rows = snapRows.filter(r => r.out != null);
  const top = rows.slice().sort((x, y) => (y.out || 0) - (x.out || 0))[0];
  d.now = { out: rows.reduce((s, r) => s + (r.out || 0), 0), counties_out: rows.filter(r => r.out > 0).length,
            top: top && top.out > 0 ? { slug: top.slug, name: top.name, out: top.out, percent: top.percent } : null };
  d.big = (await one(`SELECT count(*) n FROM outage_event WHERE ${big} AND start >= ? AND start < ?`, STALE, a, b)).n || 0;
  d.avg_day = Math.round(((await one(`SELECT count(*) n FROM outage_event WHERE ${big} AND start >= ? AND start < ?`, STALE, a7, a)).n || 0) / 7);
  d.longest = (await q(`SELECT k, start, hours, peak FROM outage_event WHERE ${big} AND start >= ? AND start < ? ORDER BY hours DESC LIMIT 1`, STALE, a, b))[0] || null;
  d.largest = (await q(`SELECT k, start, hours, peak FROM outage_event WHERE ${big} AND start >= ? AND start < ? ORDER BY peak DESC LIMIT 1`, STALE, a, b))[0] || null;
  for (const e of [d.longest, d.largest]) if (e) { const p = PLACE[e.k] || {}; e.county = p.county || ""; e.place = p.place || ""; }
  try { d.breaks = (await one("SELECT sum(kind = 'break') b FROM water_wo WHERE reported >= ? AND reported < ?", a, b)).b || 0; } catch (e) { d.breaks = null; }
  try {
    const lows = await q("SELECT county, min(low_f) lo FROM forecast_day WHERE issued = (SELECT max(issued) FROM forecast_day) AND day = ? GROUP BY county", d.day);
    const by = {}; for (const r of lows) if (r.lo != null) by[r.county] = r.lo;
    const cold = Object.entries(by).sort((x, y) => x[1] - y[1])[0];
    d.tonight = { lows: by, hard_freeze: Object.values(by).filter(v => v <= 28).length, freeze: Object.values(by).filter(v => v > 28 && v <= 32).length,
                  coldest_low: cold ? cold[1] : null, coldest_name: cold ? (COUNTIES.find(c => c.slug === cold[0]) || {}).name || cold[0] : "" };
  } catch (e) { d.tonight = null; }
  try {
    const f = await q("SELECT county, max(gust_mph) g, max(snow_in) sn, max(ice_in) ice FROM forecast_day WHERE issued = (SELECT max(issued) FROM forecast_day) AND day >= ? GROUP BY county", d.day);
    if (f.length) {
      const g = f.reduce((m, r) => (r.g || 0) > (m.g || 0) ? r : m, f[0]);
      d.ahead = { gust: g.g || 0, gust_name: (COUNTIES.find(c => c.slug === g.county) || {}).name || g.county, snow: Math.max(...f.map(r => r.sn || 0)), ice: Math.max(...f.map(r => r.ice || 0)) };
    }
  } catch (e) { d.ahead = null; }
  d.warnings = stormWarnings(weather).map(w => ({ event: w.event, until: w.until, counties: COUNTIES.filter(c => w.same.includes(c.same)).map(c => c.name) }));
  try { const n = await zipNames(fetcher); for (const e of [d.longest, d.largest]) if (e && n[e.k]) e.place = n[e.k]; } catch (e) {}
  try { const rs = await riverStatus(env, new Date(now)); d.river = rs && rs.warning ? { f: Math.round(rs.warning.f), day: rs.warning.day } : null; } catch (e) { d.river = null; }
  d.headline = headline(d);
  const tip = pickTip(d, now);   // after the headline: the tip follows it
  const shape = t => ({ id: t.id, title: t.title, steps: t.say.slice(1), film: t.film, shots: t.shots || [] });
  d.tip = tip ? shape(tip) : null;
  // a rotation day (nothing urgent): the other seasonal tips, in order, for the video maker to fall back on when this one has no clips
  const rot = seasonTips(d, now);
  d.alt_tips = tip && rot[0] && rot[0].id === tip.id ? rot.slice(1).map(shape) : [];
  return d;
}
