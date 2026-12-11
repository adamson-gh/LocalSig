// (Dec 10, owner: "we're collecting different nuggets of data that we can auto generate our news with" -> rule said back -> "yes")
// The Local Signal leads with the day's most notable item from everything Local Signals collects - a first (the first freeze or
// frost of the season), a record (the most open pothole reports since we started counting), or a big change from usual (twice the
// usual water main breaks) - written only from the numbers, with its source. A quiet day: the outage story as before.
// nugget_day keeps one value per Maryland day per key (written hourly) so "since we started counting" and "usual" have a past.
import { frostDue } from "./frost.js";
import { COUNTIES } from "./counties.js";
import { WSSC_MAP } from "./water.js";
import { BALT_PAGE, MONT_PAGE, MAX_DAYS } from "./potholes.js";

export const MIN_DAYS = 7;   // no "record" or "usual" before a week of history
const mdDay = t => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
const NWS = ["National Weather Service forecasts", "https://www.weather.gov/lwx/"];
const names = slugs => { const n = slugs.map(s => (COUNTIES.find(c => c.slug === s) || { name: s }).name); return n.length <= 3 ? n.join(n.length === 2 ? " and " : ", ").replace(/, ([^,]*)$/, ", and $1") : `${n.length} counties, including ${n.slice(0, 2).join(" and ")}`; };

/** Today's values (written hourly). */
export async function recordDay(env, now = Date.now()) {
  const day = mdDay(now), since = new Date(now - MAX_DAYS * 864e5).toISOString();
  const one = async (sql, ...a) => ((await env.DB.prepare(sql).bind(...a).first()) || {}).n || 0;
  const vals = {
    potholes_open: await one("SELECT count(*) n FROM potholes WHERE open = 1 AND created >= ?", since).catch(() => null),
    water_breaks_open: await one("SELECT count(*) n FROM water_wo WHERE open = 1 AND kind = 'break'").catch(() => null),
  };
  const st = Object.entries(vals).filter(([, v]) => Number.isFinite(v)).map(([k, v]) => env.DB.prepare("INSERT OR REPLACE INTO nugget_day (day, key, value) VALUES (?, ?, ?)").bind(day, k, v));
  if (st.length) await env.DB.batch(st);
  return vals;
}

/** Pure: today's value against the past days -> {record, usual, days}. */
export function compare(today, past) {
  const vs = (past || []).filter(Number.isFinite);
  if (vs.length < MIN_DAYS || !Number.isFinite(today)) return { days: vs.length };
  const sorted = [...vs].sort((a, b) => a - b), usual = sorted[Math.floor(sorted.length / 2)];
  return { days: vs.length, record: today > Math.max(...vs), usual };
}

/** Pure: the candidates, best first. f: {freeze, frost, potholes: {today, past, balt, mont}, breaks: {today, past}}. */
export function candidates(f) {
  const out = [];
  const fz = Object.keys(f.freeze || {}), fr = Object.keys(f.frost || {}).filter(s => !fz.includes(s));
  if (fz.length) {
    const low = Math.min(...fz.map(s => f.freeze[s].low));
    out.push({ score: 90, headline: "The season's first freeze comes tonight", line: `Tonight brings the first freeze of the season to ${names(fz)}, with lows down to ${low}°F after ${Math.min(...fz.map(s => f.freeze[s].free))} or more nights above freezing, National Weather Service forecasts show. Bring potted plants in and drain garden hoses.`, source: NWS });
  } else if (fr.length) {
    const low = Math.min(...fr.map(s => f.frost[s].low));
    out.push({ score: 80, headline: "First frost of the season tonight", line: `Frost is possible tonight in ${names(fr)} for the first time in ${Math.min(...fr.map(s => f.frost[s].free))} or more nights, with lows near ${low}°F, National Weather Service forecasts show. Cover tender plants.`, source: NWS });
  }
  const p = f.potholes || {}, pc = compare(p.today, p.past);
  if (pc.record && p.today >= 10)
    out.push({ score: 70, headline: "Most open pothole reports since we started counting", line: `${p.today} pothole reports are open in Baltimore City and Montgomery County, the most since Local Signals started counting ${pc.days} days ago${p.balt ? ` - ${p.balt} of them in Baltimore City` : ""}, the cities' and county's 311 records show.`, source: ["Open Baltimore and dataMontgomery 311 records", BALT_PAGE] });
  const b = f.breaks || {}, bc = compare(b.today, b.past);
  if (bc.usual !== undefined && b.today >= 4 && b.today >= 2 * Math.max(1, bc.usual))
    out.push({ score: 60, headline: "Twice the usual water main breaks", line: `WSSC Water has ${b.today} water main breaks open in Montgomery and Prince George's, against a usual ${bc.usual} over the last ${bc.days} days, WSSC's public map shows.`, source: ["WSSC Water's map of breaks and leaks", WSSC_MAP] });
  return out.sort((a, b2) => b2.score - a.score);
}

export async function lead(env, now = Date.now()) {
  const past = async key => ((await env.DB.prepare("SELECT value FROM nugget_day WHERE key = ? AND day < ? ORDER BY day DESC LIMIT 60").bind(key, mdDay(now)).all()).results || []).map(r => r.value);
  const f = {};
  try { f.freeze = await frostDue(env, now, 32); f.frost = await frostDue(env, now); } catch (e) {}
  try {
    const t = await recordDay(env, now), balt = ((await env.DB.prepare("SELECT count(*) n FROM potholes WHERE open = 1 AND src = 'baltimore' AND created >= ?").bind(new Date(now - MAX_DAYS * 864e5).toISOString()).first()) || {}).n || 0;
    f.potholes = { today: t.potholes_open, past: await past("potholes_open"), balt };
    f.breaks = { today: t.water_breaks_open, past: await past("water_breaks_open") };
  } catch (e) {}
  return candidates(f)[0] || null;
}
