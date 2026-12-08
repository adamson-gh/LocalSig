// Local Signals core on made-up copies of each source (no network). node test/test_core.mjs
import { parseOutages, parseZips, parseWeather, parseWater, parseGrid, fetchAll, when } from "../src/sources.js";
import { forCounty, forZip, statewide, outageLevel } from "../src/signals.js";
import { COUNTIES, findCounty } from "../src/counties.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) { pass++; } else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };

check("when(): one format", when("2026-11-27T08:31") === "Fri Nov 27, 8:31 AM" && when("2026-11-27T13:05") === "Fri Nov 27, 1:05 PM" && when("2026-11-27T00:10") === "Fri Nov 27, 12:10 AM" && when("2026-11-26", true) === "Thu Nov 26" && when("") === "");
check("24 areas: 23 counties and Baltimore City", COUNTIES.length === 24 && COUNTIES.every(c => /^024\d{3}$/.test(c.same)));
check("county names found loosely", findCounty("Prince Georges").slug === "prince-georges" && findCounty("st marys").slug === "st-marys" &&
      findCounty("montgomery").slug === "montgomery" && findCounty("Baltimore").slug === "baltimore-county" && findCounty("baltimore city").slug === "baltimore-city" && !findCounty("narnia"));

const ROWS = [
  { area: "Montgomery", outages: "9847", customers: "391084", percent_out: "2.518", dt_stamp: "2026-11-27T08:31:00.000" },
  { area: "Montgomery", outages: "12000", customers: "391084", percent_out: "3.07", dt_stamp: "2026-11-27T08:16:00.000" },
  { area: "Prince Georges", outages: "12", customers: "330000", percent_out: "0.004", dt_stamp: "2026-11-27T08:31:00.000" },
  { area: "Baltimore City", outages: "40000", customers: "300000", percent_out: "13.3", dt_stamp: "2026-11-27T08:31:00.000" },
  { area: "Nowhere", outages: "5", customers: "10", percent_out: "50", dt_stamp: "2026-11-27T08:31:00.000" },
];
const o = parseOutages(ROWS);
check("outages: the newest row per county wins", o.montgomery.out === 9847 && o.montgomery.as_of === "2026-11-27T08:31", o.montgomery);
check("outages: unknown areas are skipped; names map", !o.nowhere && o["prince-georges"].out === 12 && o["baltimore-city"].out === 40000, Object.keys(o));
check("levels: normal / notable / major", outageLevel(o["prince-georges"]) === "ok" && outageLevel(o.montgomery) === "notable" && outageLevel(o["baltimore-city"]) === "major");

const z = parseZips({ features: [{ attributes: { ZIPCODE1: "21201", ZIPName: "Baltimore", outages: 310, dt_stamp: Date.UTC(2026, 10, 27, 13, 31) } },
                                 { attributes: { ZIPCODE1: "00000", ZIPName: "Assateague", outages: null } }] });
check("ZIPs: one with customers out, the island without a ZIP skipped", z["21201"] && z["21201"].out === 310 && !z["00000"], z);
check("ZIPs: the time is Maryland time (13:31 UTC is 8:31 AM in November)", z["21201"].as_of === "2026-11-27T08:31", z["21201"]);

const W = { features: [
  { id: "a1", properties: { event: "Wind Advisory", status: "Actual", ends: "2026-11-27T18:00:00-05:00", geocode: { SAME: ["024031", "024021"] } } },
  { id: "a2", properties: { event: "Winter Storm Warning", status: "Actual", ends: "2026-11-28T06:00:00-05:00", geocode: { SAME: ["024023"] } } },
  { id: "a3", properties: { event: "Test Message", status: "Test", geocode: { SAME: ["024031"] } } }] };
const w = parseWeather(W);
check("weather: advisories and warnings kept with their counties, tests left out", w.length === 2 && w[0].kind === "advisory" && w[1].kind === "warning" && w[1].same[0] === "024023", w);

const HTML = `<div class="alert-item alert-8252 color-red"><div><div><a href="/news/2026/november/update-6"><div class="message-banner__title">Essential Water Use Only <div class="time">1764200000</div></div></a></div></div></div>
<div class="alert-item alert-8300"><div><div><a href="/holiday"><div class="message-banner__title">Thanksgiving Holiday Schedule <div class="time">1764200000</div></div></a></div></div></div>`;
const wa = parseWater(HTML);
check("water: the red notice is kept, the holiday banner is not", wa.length === 1 && wa[0].title === "Essential Water Use Only" && wa[0].url === "https://www.wsscwater.com/news/2026/november/update-6", wa);

const now = new Date("2026-11-27T13:00:00Z");
const RSS = `<rss><channel><item><title>PJM Issues Cold Weather Alert for Nov. 27</title><link>https://insidelines.pjm.com/a</link><pubDate>Thu, 26 Nov 2026 20:00:00 GMT</pubDate></item>
<item><title>PJM Board elects officers</title><link>https://insidelines.pjm.com/b</link><pubDate>Thu, 26 Nov 2026 20:00:00 GMT</pubDate></item>
<item><title>Hot Weather Alert</title><link>https://insidelines.pjm.com/c</link><pubDate>Mon, 03 Aug 2026 20:00:00 GMT</pubDate></item></channel></rss>`;
const g = parseGrid(RSS, now);
check("grid: a recent alert kept; news and old alerts left out", g.length === 1 && /Cold Weather Alert/.test(g[0].title), g);

const snap = { outages: { v: o }, zips: { v: z }, weather: { v: w }, water: { v: wa }, grid: { v: g }, fetched: "2026-11-27T13:35" };
const m = forCounty("montgomery", snap);
check("Montgomery: heads up, outages first with what to do", m.status === "heads up" && m.signals[0].kind === "power" && /9,847 of 391,084/.test(m.signals[0].text) && /flashlights/.test(m.signals[0].what_to_do), m.signals[0]);
check("power: what to do once yours is out, and where to report it", /^If your power is out: report it/.test(m.signals[0].if_out) && /20 feet/.test(m.signals[0].if_out) && /40°F/.test(m.signals[0].if_out) &&
      m.signals[0].report.some(u => u.name === "Pepco" && u.phone === "1-877-737-2662") && m.signals[0].report.length === 7, m.signals[0]);
check("one time format: county time, weather end, PJM date", /as of Fri Nov 27, 8:31 AM\./.test(m.signals[0].text) &&
      m.signals.some(s => /^Wind Advisory until Fri Nov 27, 6:00 PM\./.test(s.text)) && m.signals.some(s => /\(Thu Nov 26\)\.$/.test(s.text)), m.signals.map(s => s.text));
check("Montgomery: the WSSC notice, the wind advisory and the PJM alert are there, with sources and links",
      ["water", "weather", "grid"].every(k => m.signals.some(s => s.kind === k && s.source && s.link)), m.signals.map(s => s.kind));
check("Montgomery: the answer leads with what matters", /^Heads up in Montgomery County: 9,847 of 391,084 customers without power/.test(m.answer), m.answer);
check("Garrett: the winter storm warning makes it act now, with winter advice", forCounty("garrett", snap).status === "act now" && /gas tank/.test(forCounty("garrett", snap).signals[0].what_to_do), forCounty("garrett", snap).signals[0]);
check("Frederick: no WSSC notice (not WSSC's area)", !forCounty("frederick", snap).signals.some(s => s.kind === "water"));
const pg = { ...snap, grid: { v: [] }, water: { v: [] } };
const p = forCounty("prince-georges", pg);
check("Prince George's on a quiet day: all clear", p.status === "all clear" && /^All clear in Prince George's County: 12 of 330,000 customers without power/.test(p.answer), p.answer);
check("quiet sources say so plainly (no weather alerts, no WSSC notice, no PJM alert - outages are local)", ["weather", "water", "grid"].every(k => p.signals.some(s => s.kind === k && s.level === "ok")) &&
      /not a strained grid/.test(p.signals.find(s => s.kind === "grid").text), p.signals.map(s => s.kind + ":" + s.level));
check("an unknown county is null", forCounty("narnia", snap) === null);
check("power data down on a quiet day: can't tell, not all clear", forCounty("prince-georges", { ...pg, outages: { error: "HTTP 503" } }).status === "can't tell");
check("a source that failed says so, it doesn't say all clear for it", /couldn't be read/.test(forCounty("montgomery", { ...snap, outages: { error: "HTTP 503" } }).signals.find(s => s.kind === "power").text));
const zz = forZip("21201", snap);
check("ZIP 21201: its count and name, with what to do", zz.out === 310 && /310 customers without power in ZIP 21201 \(Baltimore\)/.test(zz.answer) && zz.what_to_do, zz);
check("a ZIP with none out says so; a non-Maryland ZIP is null", /No customers reported/.test(forZip("21740", snap).answer) && forZip("90210", snap) === null);
check("statewide: 24 rows with levels", statewide(snap).length === 24 && statewide(snap).find(r => r.slug === "baltimore-city").level === "major");

// fetchAll with a fake network: one source down, the rest read
const fake = async u => {
  if (u.includes("opendata")) return new Response(JSON.stringify(ROWS));
  if (u.includes("arcgis")) return new Response("busy", { status: 503 });
  if (u.includes("weather.gov")) return new Response(JSON.stringify(W));
  if (u.includes("wssc")) return new Response(HTML);
  return new Response(RSS);
};
const live = await fetchAll(fake);
check("fetchAll: each source read on its own; one down is an error, not a crash", live.outages.v.montgomery && live.zips.error === "HTTP 503" && live.weather.v.length === 2 && live.water.v.length === 1, live.zips);
// (Dec 8, owner: "a 30 second delay") a feed that hangs doesn't hold the page: it times out, and its last good copy is used
{ const store = new Map();
  const lg = { get: async k => store.has(k) ? store.get(k) : null, put: async (k, d) => store.set(k, d) };
  await fetchAll(fake, { lastGood: lg });
  const hang = async (u, o) => /weather|alerts/.test(u) ? new Promise(() => {}) : fake(u, o);
  const t0 = Date.now(), slow = await fetchAll(hang, { timeoutMs: 300, lastGood: lg });
  check("a hanging feed: the page waits only the limit, then uses the last good copy", Date.now() - t0 < 2000 && slow.weather.v && slow.weather.v.length === 2, { ms: Date.now() - t0, w: slow.weather });
  const t1 = Date.now(), none = await fetchAll(hang, { timeoutMs: 300 });
  check("a hanging feed with no last good copy: an error, not a wait", Date.now() - t1 < 2000 && none.weather.error === "TimeoutError", none.weather);
  check("the snapshot survives a trip through the edge cache (plain JSON)", JSON.stringify(JSON.parse(JSON.stringify(live))) === JSON.stringify(live)); }
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
