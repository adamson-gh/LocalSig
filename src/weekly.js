// (Dec 6, 2026, owner: "Yes") "Local Signal Weekly": a 60-second script for a short video report, written from the archive each week -
// the week's numbers, the outages that stood out, water and the river, and the days ahead. Numbers and context only: no blame, no
// politics (the same impartial rule as the rank wording). Owner-only (/weekly/script with the stats key); the owner records it.
import { COUNTIES } from "./counties.js";
import { slugOfArea, STALE } from "./reliability.js";
import { ZIPS_BY_COUNTY } from "./zipcounty.js";

const iso = t => new Date(t).toISOString().slice(0, 19) + "Z";
const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const mdParts = t => Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "numeric", day: "numeric" })
  .formatToParts(new Date(t)).filter(p => p.type !== "literal").map(p => [p.type, +p.value]));
const dayName = t => { const p = mdParts(t); return `${MON[p.month - 1]} ${p.day}`; };
const fmt = n => Number(n || 0).toLocaleString("en-US");
const hrs = h => { const q = Math.round(Number(h || 0) * 4) / 4; return q === 1 ? "1 hour" : q < 1 ? Math.max(15, Math.round(q * 60)) + " minutes" : `${q} hours`; };
const PLACE = {};
for (const [slug, zs] of Object.entries(ZIPS_BY_COUNTY)) for (const z of zs) PLACE[z[0]] = { county: slug, place: z[1] };
const countyName = slug => (COUNTIES.find(c => c.slug === slug) || { name: slug }).name;
const title = s => String(s || "").toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
const change = (a, b) => !b ? "" : a === b ? ", the same as the week before" : a > b ? `, up from ${fmt(b)} the week before` : `, down from ${fmt(b)} the week before`;

/** The week's numbers from D1: the 7 days up to `now` and the 7 before them. */
export async function weeklyData(env, now = Date.now()) {
  const a = iso(now - 7 * 864e5), b = iso(now), a0 = iso(now - 14 * 864e5);
  const q = (sql, ...v) => env.DB.prepare(sql).bind(...v).all().then(r => r.results || []);
  const one = async (sql, ...v) => (await q(sql, ...v))[0] || {};
  const big = "kind = 'zip' AND flat < ? AND peak >= 25";   // outages a neighborhood would notice (the alerts' line)
  const d = { from: a, to: b };
  d.big = (await one(`SELECT count(*) n FROM outage_event WHERE ${big} AND start >= ? AND start < ?`, STALE, a, b)).n || 0;
  d.big_before = (await one(`SELECT count(*) n FROM outage_event WHERE ${big} AND start >= ? AND start < ?`, STALE, a0, a)).n || 0;
  d.longest = (await q(`SELECT k, start, hours, peak FROM outage_event WHERE ${big} AND start >= ? AND start < ? ORDER BY hours DESC LIMIT 1`, STALE, a, b))[0] || null;
  d.largest = (await q(`SELECT k, start, hours, peak FROM outage_event WHERE ${big} AND start >= ? AND start < ? ORDER BY peak DESC LIMIT 1`, STALE, a, b))[0] || null;
  d.peak = (await q("SELECT ts_utc, sum(outages) n FROM outage_county WHERE ts_utc >= ? AND ts_utc < ? GROUP BY ts_utc ORDER BY n DESC LIMIT 1", a, b))[0] || null;
  const byCounty = {};
  for (const r of await q(`SELECT k, hours FROM outage_event WHERE ${big} AND start >= ? AND start < ?`, STALE, a, b)) {
    const c = (PLACE[r.k] || {}).county; if (c) byCounty[c] = (byCounty[c] || 0) + 1;
  }
  d.top_county = Object.entries(byCounty).sort((x, y) => y[1] - x[1])[0] || null;
  try {
    d.breaks = (await one("SELECT sum(kind = 'break') b, sum(kind = 'leak') l FROM water_wo WHERE reported >= ? AND reported < ?", a, b));
    d.breaks_before = (await one("SELECT sum(kind = 'break') b FROM water_wo WHERE reported >= ? AND reported < ?", a0, a)).b || 0;
  } catch (e) { d.breaks = null; }
  try {
    const lows = await q("SELECT day, min_c FROM river_day ORDER BY day DESC LIMIT 14");
    d.river = lows.length ? { latest_f: Math.round(lows[0].min_c * 9 / 5 + 32), day: lows[0].day } : null;
  } catch (e) { d.river = null; }
  try {
    const f = await q("SELECT county, day, max(gust_mph) g, min(low_f) lo, max(snow_in) sn, max(ice_in) ice FROM forecast_day WHERE issued = (SELECT max(issued) FROM forecast_day) GROUP BY county, day");
    if (f.length) {
      const g = f.reduce((m, r) => (r.g || 0) > (m.g || 0) ? r : m, f[0]), lo = f.filter(r => r.lo != null).reduce((m, r) => !m || r.lo < m.lo ? r : m, null);
      d.ahead = { gust: g.g, gust_county: g.county, low: lo ? lo.lo : null, low_county: lo ? lo.county : null,
                  snow: Math.max(...f.map(r => r.sn || 0)), ice: Math.max(...f.map(r => r.ice || 0)) };
    }
  } catch (e) { d.ahead = null; }
  return d;
}

/** Pure: the 60-second script (about 150 words) from the numbers. */
// (Dec 6, owner's marked-up printout) said the way a person reads it aloud
export const SHOW = "Local Signal Weekly";
const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
const spokenDay = t => { const p = mdParts(t); return `${MON[p.month - 1]} ${ord(p.day)}`; };
// "nearly 29,000" for 28,808; "about 7,300"-style for thousands; small numbers as they are
export function spokenCount(n) {
  n = Math.round(Number(n) || 0);
  if (n < 1000) return fmt(n);
  const step = n >= 10000 ? 1000 : 100, r = Math.round(n / step) * step;
  return r === n ? fmt(n) : `${r > n ? "nearly" : "over"} ${fmt(r > n ? r : Math.floor(n / step) * step)}`;
}
// "47 and three-quarter hours", "9 and a half hours", "45 minutes"
export function spokenHours(h) {
  const q = Math.round(Number(h || 0) * 4) / 4, w = Math.floor(q), f = q - w;
  if (q < 1) return `${Math.max(15, Math.round(q * 60))} minutes`;
  const frac = f === 0.25 ? " and a quarter" : f === 0.5 ? " and a half" : f === 0.75 ? " and three-quarter" : "";
  return `${w}${frac} ${w === 1 && !frac ? "hour" : "hours"}`;
}
const sameAsCounty = (place, county) => place && county && countyName(county).toLowerCase().startsWith(String(place).toLowerCase());
export function weeklyScript(d, origin) {
  // (Dec 6, owner: "Break up the script") beats: open, power, water, coming up, close - one sentence a line
  // (Dec 6, owner's edits) "Local Signal Weekly"; ordinal dates; rounded big numbers; the week before in its own sentence;
  // place before ZIP; no "Water:" or "Coming up:" read aloud; the Potomac line explained
  const open = [], power = [], water = [], ahead = [], close = [];
  open.push(`This is ${SHOW}, for ${spokenDay(Date.parse(d.from) + 864e5)} to ${spokenDay(d.to)}.`);
  if (d.big) {
    power.push(`Maryland had ${spokenCount(d.big)} power outage${d.big === 1 ? "" : "s"} that hit 25 or more customers at once.`);
    if (d.big_before) power.push(`The week before, there ${d.big_before === 1 ? "was" : "were"} ${spokenCount(d.big_before)}.`);
  } else power.push(`A quiet week: no outage hit 25 or more customers in any Maryland ZIP code.`);
  if (d.peak && d.peak.n) power.push(`At the worst moment, on ${spokenDay(d.peak.ts_utc)}, ${spokenCount(d.peak.n)} customers statewide were without power at once.`);
  if (d.longest && d.longest.hours >= 2) {
    const p = PLACE[d.longest.k] || {}, pl = p.place && !sameAsCounty(p.place, p.county) ? title(p.place) + ", " : "";
    power.push(`The longest: ${spokenHours(d.longest.hours)} in ${pl}ZIP ${d.longest.k}${p.county ? ", " + countyName(p.county) : ""}, on ${spokenDay(d.longest.start)}.`);
  }
  if (d.largest && d.longest && d.largest.k !== d.longest.k && d.largest.peak >= 100) {
    const p = PLACE[d.largest.k] || {};
    power.push(`The largest: ${spokenCount(d.largest.peak)} customers out at once in ${p.place ? title(p.place) + ", " : ""}ZIP ${d.largest.k}.`);
  }
  if (d.top_county && d.top_county[1] >= 3) power.push(`${countyName(d.top_county[0])} had the most, with ${spokenCount(d.top_county[1])} outages.`);
  if (d.breaks && (d.breaks.b || d.breaks.l)) {
    water.push(`WSSC reported ${spokenCount(d.breaks.b || 0)} water main break${d.breaks.b === 1 ? "" : "s"}.`);
    if (d.breaks_before) water.push(`The week before, there ${d.breaks_before === 1 ? "was" : "were"} ${spokenCount(d.breaks_before)}.`);
    if (d.breaks.l) water.push(`There ${d.breaks.l === 1 ? "was" : "were"} also ${spokenCount(d.breaks.l)} leak${d.breaks.l === 1 ? "" : "s"} on water mains.`);
  }
  if (d.river && d.river.latest_f) {
    water.push(`Most of our tap water comes from the Potomac, and it's down to ${d.river.latest_f} degrees.`);
    water.push(`When the river hits its coldest point of the season, the cold water makes old water mains more likely to crack - so breaks tend to rise a few days later.`);
  }
  if (d.ahead) {
    const bits = [];
    if (d.ahead.gust >= 30) bits.push(`gusts up to ${Math.round(d.ahead.gust)} miles an hour in ${countyName(d.ahead.gust_county)}`);
    if (d.ahead.low != null && d.ahead.low <= 32) bits.push(`lows near ${Math.round(d.ahead.low)} in ${countyName(d.ahead.low_county)}`);
    if (d.ahead.snow >= 1) bits.push(`up to ${Math.round(d.ahead.snow)} inches of snow`);
    if (d.ahead.ice >= 0.1) bits.push(`some ice`);
    if (bits.length) { ahead.push(`The forecast has ${bits.join(", ")}.`); ahead.push(`Charge your phones and power banks ahead of it.`); }
    else ahead.push(`The next few days look calm.`);
  }
  close.push(`Check your own ZIP code, and get an alert when the power goes out, at Local Signal. Link below. See you next week.`);
  const sections = [["Open", open], ["Power", power], ["Water", water], ["Coming up", ahead], ["Close", close]]
    .filter(([, l]) => l.length).map(([label, l]) => ({ label, lines: l }));
  const text = sections.map(x => x.lines.join("\n")).join("\n\n");
  const words = text.split(/\s+/).length;
  return { text, sections, words, seconds: Math.round(words / 2.5), link: `${origin}/?ref=weekly`, show: SHOW };
}
