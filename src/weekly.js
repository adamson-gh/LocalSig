// (Dec 6, 2026, owner: "Yes") "Local Signals Weekly": a 60-second script for a short video report, written from the archive each week -
// the week's numbers, the outages that stood out, water and the river, and the days ahead. Numbers and context only: no blame, no
// politics (the same impartial rule as the rank wording). Owner-only (/weekly/script with the stats key); the owner records it.
import { COUNTIES } from "./counties.js";
import { slugOfArea, STALE } from "./reliability.js";
import { ZIPS_BY_COUNTY } from "./zipcounty.js";
import { zipNames } from "./history.js";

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
export async function weeklyData(env, now = Date.now(), fetcher = null) {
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
  // (Dec 7, owner: "build the three beat") the good news and the storm base rate come from the archive
  d.quick3 = (await one(`SELECT count(*) n FROM outage_event WHERE ${big} AND start >= ? AND start < ? AND hours <= 3`, STALE, a, b)).n || 0;
  const hs = (await q(`SELECT hours FROM outage_event WHERE ${big} AND start >= ? AND start < ? ORDER BY hours`, STALE, iso(now - 90 * 864e5), b)).map(r => r.hours);
  d.usual = hs.length >= 20 ? { n: hs.length, p75: hs[Math.floor(hs.length * 0.75)] } : null;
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
  try { const n = await zipNames(fetcher); d.names = {}; for (const k of [d.longest && d.longest.k, d.largest && d.largest.k]) if (k && n[k]) d.names[k] = n[k]; } catch (e) { d.names = {}; }
  return d;
}

/** Pure: the 60-second script (about 150 words) from the numbers. */
// (Dec 6, owner's marked-up printout) said the way a person reads it aloud
export const SHOW = "Local Signals Weekly";
const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
const spokenDay = t => { const p = mdParts(t); return `${MON[p.month - 1]} ${ord(p.day)}`; };
// "nearly 29,000" for 28,808; "about 7,300"-style for thousands; small numbers as they are
export function spokenCount(n) {
  n = Math.round(Number(n) || 0);
  if (n < 1000) return fmt(n);
  const step = n >= 10000 ? 1000 : 100, r = Math.round(n / step) * step;
  return r === n ? fmt(n) : `about ${fmt(r)}`;   // (Dec 6, owner: "About.") always true, whichever way it rounds
}
// (Dec 6, owner) 10 hours and up said "about 48 hours", and whole days when it's close: "about 48 hours - two full days"
const DAYS = ["", "one", "two", "three", "four", "five", "six", "seven"];
export function spokenLong(h) {
  const x = Number(h || 0);
  if (x < 10) return spokenHours(x);
  const r = Math.round(x), n = Math.round(x / 24);
  const days = x >= 23 && Math.abs(x - 24 * n) <= 2 && n < DAYS.length ? ` - ${n === 1 ? "a full day" : DAYS[n] + " full days"}` : "";
  return `${r === x ? "" : "about "}${r} hours${days}`;
}
// "47 and three-quarter hours", "9 and a half hours", "45 minutes"
export function spokenHours(h) {
  const q = Math.round(Number(h || 0) * 4) / 4, w = Math.floor(q), f = q - w;
  if (q < 1) return `${Math.max(15, Math.round(q * 60))} minutes`;
  const frac = f === 0.25 ? " and a quarter" : f === 0.5 ? " and a half" : f === 0.75 ? " and three-quarter" : "";
  return `${w}${frac} ${w === 1 && !frac ? "hour" : "hours"}`;
}
const sameAsCounty = (place, county) => place && county && countyName(county).toLowerCase().startsWith(String(place).toLowerCase());
// (Dec 7, owner: "build the three beat") three beats: the week in numbers, one thing to do (a short demonstration that fits the
// season), one good thing (a reassuring number from the archive, or thanks) - and a shorter storm version when a warning is out.
// The demo's camera notes ("film") are for the presenter only: they're not in the text, so they never reach the transcript.
// (Dec 12, owner) each `film` shot goes with the spoken step at the same place (clip 1 = step 1), never more shots than steps, no
// "Optional" shots - a shot that doesn't match its step puts the wrong caption on the clip. test/test_demos_match.mjs
// (Dec 12, owner: "name the clips so that the video maker can select from them in the future automatically") `shots` names each
// film shot in one word; a clip in the library named "<id> <shot> ..." (e.g. "drip faucet kitchen.mov") is used for that step
export const DEMOS = [
  { id: "shutoff", months: [11, 12, 1, 2, 3], title: "Find your main water shut-off valve",
    say: ["Here's one thing to do this week: find your home's main water shut-off valve.", "It's usually where the water line comes in - in the basement, a utility closet, or near the water heater.", "Turn it clockwise to close it. If a pipe ever bursts, this is what stops the water.", "Show everyone at home where it is."],
    film: ["The valve where the water line comes in (basement, utility room or closet)", "A hand turning it clockwise to close it, then back open", "Showing someone at home where the valve is"], shots: ["valve", "turn", "show"] },
  { id: "drip", months: [12, 1, 2], title: "Keep pipes from freezing",
    say: ["Here's one thing to do on freezing nights: keep your pipes from freezing.", "Let a faucet on an outside wall drip, just a little.", "And open the cabinet doors under the sink, so warm air reaches the pipes."],
    film: ["A faucet with a slow, steady drip", "Opening the cabinet doors under a kitchen or bathroom sink"], shots: ["faucet", "cabinet"] },
  { id: "co", months: [10, 11, 12, 1, 2, 3], title: "Test your carbon monoxide alarm",
    say: ["Here's one thing to do this week: test your carbon monoxide alarm.", "Press and hold the test button until it beeps.", "Carbon monoxide has no smell. Never run a generator, a grill or a camp stove indoors or in a garage."],
    film: ["Pressing the test button on a carbon monoxide alarm until it beeps"], shots: ["test"] },
  { id: "fridge", months: [], title: "Know if your food is still safe",
    say: ["Here's one thing to do this week: put a thermometer in your fridge.", "Set it on a middle shelf, where you'll see it when you open the door.", "After an outage, 40 degrees or colder means your food is fine. Warmer than that for more than two hours: throw out the meat, milk and leftovers."],
    film: ["Setting a thermometer on a fridge shelf", "A close-up of it reading 40 degrees or less"], shots: ["thermometer", "reading"] },
  { id: "garage", months: [], title: "Open your garage door without power",
    say: ["Here's one thing to do this week: learn to open your garage door when the power's out.", "Pull the red cord that hangs from the opener. That lets you lift the door by hand.", "Do it once now, with the door closed, so you're not figuring it out in the dark."],
    film: ["The red release cord hanging from the garage door opener", "Pulling it with the door closed, then lifting the door by hand"], shots: ["cord", "lift"] },
  { id: "breaker", months: [], title: "Reset a tripped breaker",
    say: ["Here's one thing to do this week: learn to reset a tripped breaker.", "If only part of your home goes dark, open the breaker panel door.", "A tripped switch sits in the middle. Push it all the way off, then back on.", "If it trips again, leave it off and call an electrician."],
    film: ["Opening the breaker panel door - the door only, never the cover behind it", "A switch pushed all the way off, then back on"], shots: ["door", "switch"] },
  { id: "gfci", months: [], title: "Reset an outlet that stopped working",
    // (Dec 12, owner: the clips "weren't labeled correctly with the video overlays") each spoken step now matches its shot, one to one:
    // the first caption had described the buttons while his first clip showed Reset being pressed
    say: ["Here's one thing to do this week: fix an outlet that stopped working.", "On a kitchen, bathroom or outdoor outlet, press the Reset button firmly.", "If a lamp or charger works again, you're done."],
    film: ["Pressing Reset on a kitchen or bathroom outlet", "A lamp or charger working again"], shots: ["reset", "lamp"] },
  { id: "charge", months: [], title: "Get ready before a storm",
    say: ["Here's one thing to do before a storm: get your home ready the night before.", "Charge your phones and power banks.", "Fill a few bottles with water and put them in the freezer - a full freezer stays cold longer.", "And find your flashlights before you need them."],
    film: ["Phones and a power bank charging", "Water bottles going into the freezer", "A flashlight in a drawer, switched on"], shots: ["phones", "bottles", "flashlight"] },
  { id: "sump", months: [3, 4, 5, 6, 7, 8, 9], title: "Test your sump pump",
    say: ["Here's one thing to do this week: test your sump pump, if you have one.", "Slowly pour a bucket of water into the pit.", "The pump should turn on and empty it. If it doesn't, get it fixed before the next heavy rain."],
    film: ["Pouring a bucket of water into the sump pit", "The pump switching on and the water level dropping"], shots: ["pour", "pump"] },
  { id: "drain", months: [3, 4, 5, 9, 10, 11], title: "Clear your storm drain",
    say: ["Here's one thing to do this week: clear the storm drain near your home.", "Rake away leaves and trash from the grate - it keeps your street from flooding in heavy rain.", "Never reach inside, and stay out of the street when there's traffic."],
    film: ["Raking leaves off a storm drain grate from the curb"], shots: ["rake"] },
];
const weekNo = t => Math.floor((Date.parse(t) - Date.UTC(2026, 0, 4)) / (7 * 864e5));
export function pickDemo(d) {
  const a = d.ahead || {}, m = mdParts(d.to).month;
  if (a.gust >= 40 || a.snow >= 1 || a.ice >= 0.1) return DEMOS.find(x => x.id === "charge");
  if (a.low != null && a.low <= 20 && [12, 1, 2].includes(m)) return DEMOS.find(x => x.id === "drip");
  const season = DEMOS.filter(x => (!x.months.length || x.months.includes(m)) && x.id !== "charge");
  return season[((weekNo(d.to) % season.length) + season.length) % season.length];
}
export function goodThing(d) {
  if (d.big >= 5 && d.quick3 / d.big >= 0.6) {
    const n = Math.round(10 * d.quick3 / d.big);
    return n >= 10 ? `Here's the good news: every outage this week was fixed within three hours.` : `Here's the good news: ${n} in 10 outages this week were fixed within three hours.`;
  }
  if (d.longest && d.longest.hours >= 12) return `And a thank-you to the line crews and water crews who worked through the nights to get things back.`;
  if (d.big_before && d.big < d.big_before) return `Here's the good news: fewer outages than the week before.`;
  return `A quiet week is a good time to get ready - and to check on a neighbor who might need help if the power goes out.`;
}
const CLOSE = `Check your own ZIP code, see how long outages there usually last, and get an alert when the power goes out, at Local Signals dot org. Link below. See you next week.`;
const STORM_RX = /winter storm warning|ice storm warning|blizzard warning|high wind warning|extreme cold warning|hurricane warning|tropical storm warning|flood warning/i;
export const stormWarnings = weather => (weather || []).filter(w => w.kind === "warning" && STORM_RX.test(w.event));
function tonight(events) {
  const e = events.join(" "), out = ["Charge your phones and power banks tonight."];
  if (/wind|hurricane|tropical/i.test(e)) out.push("Bring in or tie down anything loose outside, and stay far away from downed lines.");
  if (/winter|ice|blizzard|cold/i.test(e)) out.push("Let a faucet drip on freezing nights, and never run a generator or grill indoors or in a garage.");
  if (/flood|hurricane|tropical/i.test(e)) out.push("Never drive through water on a road - turn around.");
  out.push("And check on a neighbor who might need help.");
  return out;
}
function stormScript(d, origin) {
  const ws = d.warnings, byEvent = {};
  for (const w of ws) (byEvent[w.event] = byEvent[w.event] || { until: w.until, counties: new Set() }), (w.counties || []).forEach(c => byEvent[w.event].counties.add(c));
  const known = Object.entries(byEvent).slice(0, 2).map(([ev, x]) => {
    const cs = [...x.counties], list = cs.length > 3 ? `${cs.slice(0, 3).join(", ")} and ${cs.length - 3} more counties` : cs.length > 1 ? cs.slice(0, -1).join(", ") + " and " + cs[cs.length - 1] : cs[0] || "parts of Maryland";
    return `The National Weather Service has a ${ev} for ${list}${x.until ? `, until ${x.until}` : ""}.`;
  });
  const sections = [
    { label: "Open", lines: [`This is ${SHOW}, with a storm update for ${spokenDay(d.to)}.`] },
    { label: "What we know", lines: [...known, `How many homes lose power depends on where trees and lines come down. We'll know more as it arrives.`] },
    { label: "Tonight", lines: tonight(Object.keys(byEvent)) },
    ...(d.usual ? [{ label: "How long it may last", lines: [`Over the last three months, 3 in 4 outages here were fixed within ${spokenLong(d.usual.p75)}.`, `Plan for that, and a little more.`] }] : []),
    { label: "Close", lines: [`Check your ZIP code, and get an alert when the power goes out, at Local Signals dot org. Stay safe.`] },
  ];
  const text = sections.map(x => x.lines.join("\n")).join("\n\n"), words = text.split(/\s+/).length;
  return { mode: "storm", text, sections, words, seconds: Math.round(words / 2.5), link: `${origin}/?ref=weekly`, show: SHOW, demo: null,
           film: ["Optional: your own storm kit on a table - a charged power bank, a flashlight, water"] };
}
export function weeklyScript(d, origin) {
  if (d.warnings && d.warnings.length) return stormScript(d, origin);
  const open = [], numbers = [], ahead = [];
  const names = d.names || {};
  const placeOf = k => { const s = names[k] || (PLACE[k] || {}).place; return s ? title(s) : ""; };
  const cmp = (now, before) => !before ? "" : now === before ? `That's the same as the prior week.` : `That's ${now > before ? "up" : "down"} from the prior week's ${spokenCount(before)}.`;
  open.push(`This is ${SHOW}, for ${spokenDay(Date.parse(d.from) + 864e5)} to ${spokenDay(d.to)}.`);
  if (d.big) {
    numbers.push(`Maryland homes and businesses had ${spokenCount(d.big)} significant power outage${d.big === 1 ? "" : "s"}.`);
    if (d.big_before) numbers.push(cmp(d.big, d.big_before));
  } else numbers.push(`A quiet week: no significant power outages in Maryland.`);
  if (d.peak && d.peak.n) numbers.push(`At the worst moment, on ${spokenDay(d.peak.ts_utc)}, ${spokenCount(d.peak.n)} homes and businesses statewide were without power at once.`);
  if (d.longest && d.longest.hours >= 2) {
    const p = PLACE[d.longest.k] || {}, pl = placeOf(d.longest.k), pl2 = pl && !sameAsCounty(pl, p.county) ? pl + ", " : "";
    numbers.push(`The longest: ${spokenLong(d.longest.hours)} - in ${pl2}ZIP ${d.longest.k}${p.county ? ", " + countyName(p.county) : ""}.`);
  }
  if (d.breaks && (d.breaks.b || d.breaks.l)) {
    const b = d.breaks.b || 0, before = d.breaks_before || 0, l = d.breaks.l || 0;
    numbers.push(`WSSC reported ${spokenCount(b)} water main break${b === 1 ? "" : "s"}${before ? (b === before ? ", the same as the prior week" : `, ${b > before ? "up" : "down"} from the prior week's ${spokenCount(before)}`) : ""}${l ? `, and ${spokenCount(l)} leak${l === 1 ? "" : "s"} on water mains` : ""}.`);
  }
  if (d.river && d.river.latest_f && d.river.latest_f <= 45) numbers.push(`The Potomac is down to ${d.river.latest_f} degrees, and water main breaks tend to rise a few days after the river's coldest point.`);
  if (d.ahead) {
    const bits = [];
    if (d.ahead.gust >= 30) bits.push(`gusts up to ${Math.round(d.ahead.gust)} miles an hour in ${countyName(d.ahead.gust_county)}`);
    if (d.ahead.low != null && d.ahead.low <= 32) bits.push(`lows near ${Math.round(d.ahead.low)} in ${countyName(d.ahead.low_county)}`);
    if (d.ahead.snow >= 1) bits.push(`up to ${Math.round(d.ahead.snow)} inches of snow`);
    if (d.ahead.ice >= 0.1) bits.push(`some ice`);
    const list = bits.length > 1 ? bits.slice(0, -1).join(", ") + ", and " + bits[bits.length - 1] : bits[0];
    ahead.push(bits.length ? `Coming up, the forecast has ${list}.` : `The next few days look calm.`);
  }
  const demo = pickDemo(d);
  const sections = [["Open", open], ["The week in numbers", numbers], ["Coming up", ahead], ["One thing to do", demo.say], ["One good thing", [goodThing(d)]], ["Close", [CLOSE]]]
    .filter(([, l]) => l.length).map(([label, l]) => ({ label, lines: l }));
  const text = sections.map(x => x.lines.join("\n")).join("\n\n");
  const words = text.split(/\s+/).length;
  return { mode: "weekly", text, sections, words, seconds: Math.round(words / 2.5), link: `${origin}/?ref=weekly`, show: SHOW, demo: demo.title, film: demo.film, demo_id: demo.id, shots: demo.shots };
}
