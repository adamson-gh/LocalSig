// (Dec 6, owner: "yes") what someone needs while their power is out, worked out once for the ZIP page and for AI agents (get_zip,
// /api/zip): how long outages like this lasted (reliability.restoreFor), the food clock (CDC/USDA: fridge 4 h, full freezer 48 h,
// half full 24 h), and in cold weather tonight's low with the carbon monoxide and staying-warm steps.
import { zipHistory } from "./history.js";
import { busyBin, restoreFor } from "./reliability.js";

export const FRIDGE_H = 4, FREEZER_FULL_H = 48, FREEZER_HALF_H = 24;
export const COLD_STEPS = [
  "Never run a generator, grill, camp stove or charcoal indoors or in a garage - carbon monoxide can kill. Keep a generator outside, at least 20 feet from doors, windows and vents.",
  "Don't heat your home with the oven or stove.",
  "Gather in one room, close off the rest, and layer up; cover the windows with blankets at night.",
  "In a hard freeze, let a faucet drip so the pipes don't freeze.",
  "If it gets too cold, go to a friend's or a warming center - dial 211 to find one. Check on older neighbors.",
];
export const COLD_SOURCES = [["CDC: carbon monoxide", "https://www.cdc.gov/natural-disasters/psa-toolkit/avoiding-carbon-monoxide-poisoning.html"], ["Ready.gov: power outages", "https://www.ready.gov/power-outages"]];
const mdDay = t => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));

/** Pure: hours left on the food-safety clock (0 once passed), from when the outage began. */
export function foodTimes(start, now = Date.now()) {
  const h = (now - Date.parse(start)) / 36e5;
  if (!(h >= 0)) return null;
  const left = x => Math.max(0, Math.round((x - h) * 4) / 4);
  return { since: start, hours_out: Math.round(h * 4) / 4, fridge_hours_left: left(FRIDGE_H), freezer_full_hours_left: left(FREEZER_FULL_H), freezer_half_hours_left: left(FREEZER_HALF_H),
           rule: "CDC/USDA: a closed fridge keeps food safe about 4 hours, a full freezer about 48 (24 if half full). After 4 hours throw out the fridge's meat, poultry, fish, eggs, milk and leftovers. When in doubt, throw it out." };
}

/** Pure: is it cold-weather season for this card - November to March, or a forecast low of 50°F or less. */
export const coldSeason = (now, low) => [10, 11, 0, 1, 2].includes(new Date(now).getUTCMonth()) || (low != null && low <= 50);

/** Tonight's low (°F) for a county from the latest forecast Local Signals recorded, or null. */
export async function tonightLow(env, county, now = Date.now()) {
  try {
    const r = await env.DB.prepare("SELECT low_f FROM forecast_day WHERE county = ? AND day = ? AND low_f IS NOT NULL ORDER BY issued DESC LIMIT 1").bind(county, mdDay(now)).first();
    return r ? r.low_f : null;
  } catch (e) { return null; }
}

/** Everything above for a ZIP that's out now (r from signals.forZip). Each part can be missing; nothing throws. */
export async function outageHelp(env, r, county, snap, now = Date.now(), hist = null) {
  if (!r || !(r.out > 0) || !env || !env.DB) return null;
  let since = null;
  try {
    const h = hist || await zipHistory(env, r.zip, 3, now);
    const on = h && h.recent && h.recent[0] && h.recent[0].end === h.to ? h.recent[0] : null;
    since = on ? on.start : null;
    // (Dec 7, the owner's 20871 page: 1 out from 11:31, 88 from 3:16) when a few were out before most of the ZIP went dark, count
    // from when it reached the significant line - the food clock, the estimate's "already lasted" and "out since" all use it
    if (since && r.out >= 25) {
      const b = await env.DB.prepare("SELECT MIN(ts_utc) t FROM outage_zip WHERE zip = ? AND ts_utc >= ? AND outages >= 25").bind(r.zip, since).first();
      if (b && b.t && b.t > since) since = b.t;
    }
  } catch (e) {}
  const out = { since };
  if (county) {
    const o = snap && snap.outages && snap.outages.v && snap.outages.v[county.slug], busy = o ? o.percent : 0;
    const el = since ? Math.floor(Math.max(0, (now - Date.parse(since)) / 36e5) * 2) / 2 : 0;
    try { out.restore = await restoreFor(env, r.zip, now, { out: r.out, elapsed: el, busy }); } catch (e) { out.restore = null; }
    out.busy_level = busyBin(busy);
    const low = await tonightLow(env, county.slug, now);
    if (coldSeason(now, low)) out.cold = { tonight_low_f: low, county: county.name, steps: COLD_STEPS };
  }
  if (since) out.food = foodTimes(since, now);
  return out;
}
