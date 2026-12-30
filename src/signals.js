// The answer for one county or ZIP code: each signal with its level, what to do, its source and link. General advice only - nothing
// about the person asking is known or kept.
import { COUNTIES, findCounty } from "./counties.js";
import { SRC, when } from "./sources.js";
import { dcOld, ageOf } from "./dc.js";
import { gridAlerts, EP } from "./grid_ep.js";

const fmt = n => Number(n || 0).toLocaleString("en-US");

export const ADVICE = {
  // (Nov 27, owner: "is there advice to give when power is already out?") before and after it goes out - from ready.gov (FEMA)
  power: "If you still have power: charge phones and power banks, fill a few water containers, and find flashlights. Stay well away from downed lines and report them.",
  power_out: "If your power is out: report it to your power company (numbers below). Keep the fridge and freezer shut - a fridge keeps food cold about 4 hours, a full freezer about 48. Unplug electronics and appliances, since power can come back with surges. Use flashlights, not candles. Run a generator, camp stove or grill only outdoors, at least 20 feet from the house. If someone relies on power for a medical device or refrigerated medicine, follow its plan. Check on neighbors if it's safe. When power is back, throw out refrigerated food that sat at 40°F or warmer for more than 4 hours.",
  tornado: "Go to an inside room on the lowest floor, away from windows, now.",
  flood: "Don't drive or walk through water on the road. Move valuables off the floor in low spots.",
  wind: "Charge phones and power banks, bring in or tie down loose things outside, and stay away from downed lines.",
  winter: "Charge devices, fill the gas tank, keep flashlights handy, and let faucets drip if it gets very cold.",
  heat: "Drink water, stay out of the midday sun, check on older neighbors, and never leave anyone in a parked car.",
  cold: "Dress in layers, bring pets inside, let faucets drip, and never heat a home with a stove, oven or grill.",
  weather: "Charge your phone and follow the National Weather Service's instructions for this alert.",
  water_boil: "Boil tap water for a full minute before drinking, cooking or brushing teeth - or use bottled water. Skip ice made from tap water.",
  water_essential: "Use water for drinking, cooking and hygiene only. Hold off on laundry, the dishwasher, long showers and watering.",
  water_out: "Keep some drinking water on hand and hold off on laundry until pressure is back.",
  water_lifted: "Normal water use is back.",
  grid: "The grid operator is asking for care: run big loads like the dryer and dishwasher outside the evening peak, and keep devices charged.",
};

function weatherTip(ev) {
  const e = ev.toLowerCase();
  if (/tornado/.test(e)) return ADVICE.tornado;
  if (/flood/.test(e)) return ADVICE.flood;
  if (/wind|thunderstorm|hurricane|tropical/.test(e)) return ADVICE.wind;
  if (/winter|ice|snow|blizzard|freez/.test(e)) return ADVICE.winter;
  if (/heat/.test(e)) return ADVICE.heat;
  if (/cold|chill/.test(e)) return ADVICE.cold;
  return ADVICE.weather;
}
function waterTip(t) {
  if (/lifted|rescinded|ended|resumes?|back to normal/i.test(t)) return ADVICE.water_lifted;
  if (/boil/i.test(t)) return ADVICE.water_boil;
  if (/essential|conserv|restriction/i.test(t)) return ADVICE.water_essential;
  return ADVICE.water_out;
}
// where to report an outage - the Maryland Public Service Commission's list (psc.maryland.gov); the power company is on the bill
export const UTILITIES = [
  { name: "BGE", phone: "1-877-778-2222", link: "http://outagemap.bge.com/" },
  { name: "Pepco", phone: "1-877-737-2662", link: "https://www.pepco.com/Outages/CheckOutageStatus/Pages/ViewOutageMap.aspx" },
  { name: "Potomac Edison", phone: "1-888-544-4877", link: "https://outages.firstenergycorp.com/" },
  { name: "Delmarva Power", phone: "1-800-898-8045 (Eastern Shore); 1-800-898-8042 (Cecil and Harford)", link: "http://www.delmarva.com/home/emergency/maps/stormcenter/" },
  { name: "SMECO", phone: "1-877-74-SMECO", link: "https://outagemap.smeco.coop/" },
  { name: "Choptank Electric", phone: "1-800-410-4790", link: "http://choptank.maps.sienatech.com/" },
  { name: "Easton Utilities", phone: "410-822-6110", link: "https://eastonutilities.com/outage-map/" },
];
export const DC_REPORT = UTILITIES.filter(u => u.name === "Pepco");   // (Dec 21) the District's only power company
const DC_NOTE = "To report an outage in Washington, DC, call Pepco at 1-877-737-2662.";
/** (Dec 21) the District's extra lines for an answer: who to report to, and how old the numbers are when they aren't current */
const dcMore = snap => { const at = dcOld(snap); return { note: DC_NOTE, ...(at ? { last_good_reading: at, age: ageOf(at) } : {}) }; };
const dcAge = snap => { const at = dcOld(snap); return at ? ` These are the last good numbers, ${ageOf(at)} old: DC's feed isn't updating right now.` : ""; };
export const REPORT_SRC = "Maryland Public Service Commission: https://psc.maryland.gov/?p=219";

export function outageLevel(o) {
  if (!o) return "unknown";
  if (o.percent >= 5 || o.out >= 20000) return "major";
  if (o.percent >= 1 || o.out >= 1000) return "notable";
  return "ok";
}

export function forCounty(q, snap) {
  const c = typeof q === "object" ? q : findCounty(q);
  if (!c) return null;
  const sig = [];
  const o = c.dc ? snap.dc && snap.dc.v && snap.dc.v.total : snap.outages.v && snap.outages.v[c.slug];   // (Dec 21) the District stands on its own feed
  const lvl0 = !c.dc && snap.outages.error ? "unknown" : outageLevel(o), lvl = c.dc && lvl0 === "ok" && dcOld(snap) ? "unknown" : lvl0;   // old numbers never say "all clear"
  sig.push({ kind: "power", level: lvl,
    text: lvl0 === "unknown" ? "Power outage numbers couldn't be read right now." :
      `${fmt(o.out)} of ${fmt(o.customers)} customers without power (${o.percent}%) as of ${when(o.as_of)}` + (lvl === "ok" ? ", which is normal." : ".") + (c.dc ? dcAge(snap) : ""),
    what_to_do: lvl === "notable" || lvl === "major" ? ADVICE.power : "", if_out: ADVICE.power_out, report: c.dc ? DC_REPORT : UTILITIES,
    source: c.dc ? SRC.dc.name : SRC.outages.name, link: c.dc ? SRC.dc.page : SRC.outages.page, as_of: o ? o.as_of : "",
    out: o ? o.out : null, customers: o ? o.customers : null, percent: o ? o.percent : null });
  for (const w of (snap.weather.v || []).filter(w => w.same.includes(c.same)).slice(0, 4))
    sig.push({ kind: "weather", level: w.kind === "warning" ? "major" : w.kind === "watch" ? "notable" : "minor",
      text: `${w.event}${w.until ? " until " + when(w.until) : ""}.`, what_to_do: weatherTip(w.event), source: SRC.weather.name, link: w.url, as_of: "" });
  if (!snap.weather.error && !sig.some(s => s.kind === "weather"))
    sig.push({ kind: "weather", level: "ok", text: "No weather warnings, watches or advisories for this county.", what_to_do: "", source: SRC.weather.name, link: SRC.weather.page, as_of: "" });
  if (snap.weather.error) sig.push({ kind: "weather", level: "unknown", text: "Weather alerts couldn't be read right now.", what_to_do: "", source: SRC.weather.name, link: SRC.weather.page, as_of: "" });
  if (c.wssc) {
    for (const w of (snap.water.v || []).slice(0, 2))
      sig.push({ kind: "water", level: w.lifted ? "minor" : /boil|do not drink/i.test(w.title) ? "major" : "notable",
        text: `WSSC Water: ${w.title}.`, what_to_do: waterTip(w.title), source: SRC.water.name, link: w.url, as_of: "" });
    if (!snap.water.error && !sig.some(s => s.kind === "water"))
      sig.push({ kind: "water", level: "ok", text: "No WSSC Water notices.", what_to_do: "", source: SRC.water.name, link: SRC.water.page, as_of: "" });
    if (snap.water.error) sig.push({ kind: "water", level: "unknown", text: "WSSC Water's notices couldn't be read right now.", what_to_do: "", source: SRC.water.name, link: SRC.water.page, as_of: "" });
  }
  // (Dec 29, owner: "Add grid warnings") PJM's official postings when the site's record is at hand; its news blog otherwise
  if (snap.ep && snap.ep.v) {
    for (const g of gridAlerts(snap.ep.v.posts).slice(0, 2))
      sig.push({ kind: "grid", level: g.level, text: `PJM (the regional grid): ${g.t}.`, what_to_do: g.s.join(" "), fy: g.fy, steps: g.s, title: g.t, source: EP.name, link: g.link, as_of: g.start || "" });
    if (!sig.some(s => s.kind === "grid"))
      sig.push({ kind: "grid", level: "ok", text: "No grid alerts from PJM right now - outages here are local (lines and equipment), not a strained grid.", what_to_do: "", source: EP.name, link: EP.page, as_of: "" });
  } else {
  for (const g of (snap.grid.v || []).slice(0, 2))
    sig.push({ kind: "grid", level: "notable", text: `PJM (the regional grid): "${g.title}" (${when(g.at, true)}).`, what_to_do: ADVICE.grid, source: SRC.grid.name, link: g.url, as_of: g.at });
  if (!snap.grid.error && !(snap.grid.v || []).length)
    sig.push({ kind: "grid", level: "ok", text: "No grid alerts from PJM in the last 3 days - outages here are local (lines and equipment), not a strained grid.", what_to_do: "", source: SRC.grid.name, link: SRC.grid.page, as_of: "" });
  }
  const rank = { major: 3, notable: 2, minor: 1, ok: 0, unknown: 0 };
  sig.sort((a, b) => rank[b.level] - rank[a.level]);
  const top = Math.max(0, ...sig.map(s => rank[s.level]));
  // a source that couldn't be read is never reported as clear: with nothing to act on, the status is "can't tell"
  const unread = sig.filter(s => s.level === "unknown").map(s => s.kind);
  const status = top >= 3 ? "act now" : top === 2 ? "heads up" : unread.length ? "can't tell" : "all clear";
  const lead = sig.filter(s => rank[s.level] >= 2).map(s => s.text.replace(/\.$/, "")).slice(0, 2).join("; ");
  const quiet = sig.filter(s => s.level !== "unknown");
  return { county: { slug: c.slug, name: c.name, ...(c.dc ? { dc: true } : {}) }, status, unread,
    answer: status === "all clear" ? `All clear in ${c.name}: ${sig[0].text.replace(/\.$/, "")}; no weather alerts or notices that need action.`
          : status === "can't tell" ? `Local Signals can't tell for ${c.name} right now: it couldn't read ${unread.join(" and ")} data${quiet.length ? "; " + quiet.map(s => s.text.replace(/\.$/, "")).join("; ") : ""}. Check the sources linked below.`
          : `${status === "act now" ? "Act now" : "Heads up"} in ${c.name}: ${lead}.`,
    signals: sig, checked: snap.fetched, timezone: "America/New_York", credit: c.dc ? SRC.dc.credit : SRC.outages.credit, ...(c.dc ? dcMore(snap) : {}) };
}

const isDc = z => /^20[05]\d\d$/.test(z);   // (Dec 14) the District's ZIP codes: 200xx and 205xx
export function forZip(z, snap) {
  const zip = String(z || "").trim();
  if (!/^2[01]\d{3}$/.test(zip)) return null;   // Maryland ZIP codes start 206-219
  // (Dec 14) a District ZIP reads the District's own feed, so it stands even when Maryland's ZIP feed is down (and the other way round)
  const dc = isDc(zip), feed = dc ? (snap.dc || { error: "unread" }) : snap.zips;
  const r = dc ? feed.v && feed.v.zips[zip] : feed.v && feed.v[zip];
  return { zip, name: r ? r.name : "", out: r ? r.out : 0, as_of: r ? r.as_of : "",
    answer: (feed.error ? `Outage numbers by ZIP code couldn't be read right now.` :
      r ? `${r.out === 4 ? "1 to 4 customers" : fmt(r.out) + (r.out === 1 ? " customer" : " customers")} without power in ZIP ${zip}${r.name ? " (" + r.name + ")" : ""}${r.as_of ? " as of " + when(r.as_of) : ""}.` :
          (dc && dcOld(snap) ? `No customers were reported without power in ZIP ${zip} at the last good reading.` : `No customers reported without power in ZIP ${zip} right now.`)) + (dc && !feed.error ? dcAge(snap) : ""),
    what_to_do: r && r.out >= 50 ? ADVICE.power : "", if_out: ADVICE.power_out, report: dc ? DC_REPORT : UTILITIES, ...(isDc(zip) ? { ...dcMore(snap), source: SRC.dc.name, link: SRC.dc.page, credit: SRC.dc.credit } : { source: SRC.zips.name, link: SRC.zips.page, credit: SRC.zips.credit }), checked: snap.fetched };
}

export function statewide(snap) {
  return COUNTIES.map(c => { const o = snap.outages.v && snap.outages.v[c.slug]; return { slug: c.slug, name: c.name, level: outageLevel(o), out: o ? o.out : null, percent: o ? o.percent : null }; });
}
