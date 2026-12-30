// (Dec 30, owner: "Yes - minor flood stage or higher forecast in the next 3 days") a Maryland river gauge forecast to reach minor
// flood stage or higher within 3 days -> a Flood heads-up on that county's pages. Made-up gauges. node test/test_flood.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { parseGauges, pickFlood, floodAlert, updateFlood, floodAhead } from "../src/flood.js";
import * as H from "../src/home_base.js";
import W from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };
const NOW = Date.parse("2026-12-30T15:00:00Z"), H1 = 36e5;
const G = (lid, st, county, cat, hrs, primary = 14.2) => ({ lid, name: lid + " River at Town", state: { abbreviation: st }, county,
  status: { observed: { floodCategory: "no_flooding" }, forecast: { primary, primaryUnit: "ft", floodCategory: cat, validTime: hrs === null ? "0001-01-01T00:00:00Z" : new Date(NOW + hrs * H1).toISOString() } } });
const list = { gauges: [G("AAA", "MD", "Prince George's", "minor", 30), G("BBB", "MD", "St. Mary's", "moderate", 10), G("CCC", "MD", "Frederick", "action", 20),
  G("DDD", "MD", "Frederick", "minor", 80), G("EEE", "VA", "Loudoun", "major", 5), G("FFF", "MD", "Washington", "no_flooding", 5), G("GGG", "MD", "Allegany", "fcst_not_current", null),
  G("HHH", "MD", "Nowhere", "minor", 5), G("III", "MD", "Montgomery", "major", -3, -999)] };
const p = parseGauges(list, NOW);
check("Maryland gauges only; counties matched loosely (Prince George's, St. Mary's)", p.md === 8 && p.counted === 7, p);
check("minor or higher, crest within 3 days (a few hours past still counts); action stage and 80 h out don't", p.ahead.map(a => a.lid).join() === "AAA,BBB,III", p.ahead);
check("county slugs", p.ahead[0].county === "prince-georges" && p.ahead[1].county === "st-marys" && p.ahead[2].county === "montgomery");
check("a missing stage (-999) is null, not a number", p.ahead[2].stage === null && p.ahead[0].stage === 14.2);
check("an empty or odd answer counts nothing", parseGauges(null, NOW).md === 0 && parseGauges({}, NOW).ahead.length === 0);
const rows = [{ lid: "a", name: "A", cat: "minor", stage: 10, unit: "ft", at: new Date(NOW + 5 * H1).toISOString() }, { lid: "b", name: "B", cat: "moderate", stage: 12, unit: "ft", at: new Date(NOW + 40 * H1).toISOString() },
  { lid: "c", name: "C", cat: "major", stage: 15, unit: "ft", at: new Date(NOW - 20 * H1).toISOString() }];
const pk = pickFlood(rows, NOW);
check("the worst category first, then the soonest; an old crest is gone", pk.lid === "b" && pk.more === 1, pk);
check("nothing left -> null", pickFlood([], NOW) === null && pickFlood([rows[2]], NOW) === null);
const al = floodAlert({ name: "Potomac River at Point of Rocks", cat: "minor", stage: 18.04, unit: "ft", at: "2026-12-31T20:00:00Z", more: 0 }, NOW);
check("the alert: which river, how high, when; two steps", /Minor flooding forecast/.test(al.t) && /Potomac River at Point of Rocks, tomorrow/.test(al.t) && /\(18 feet\) tomorrow/.test(al.fy) && al.s.length === 2 && /turn around/.test(al.s[0]), al);
check("a later day by name; more gauges counted", /on Saturday/.test(floodAlert({ name: "X", cat: "major", stage: null, unit: "ft", at: "2027-01-02T15:00:00Z", more: 2 }, NOW).fy) && /2 more river gauges/.test(floodAlert({ name: "X", cat: "major", stage: null, unit: "ft", at: "2027-01-02T15:00:00Z", more: 2 }, NOW).fy));
check("no dash right before a number (style rule)", !/ - \d/.test(al.t + " " + al.fy + " " + al.s.join(" ")));
check("no flood -> no alert", floodAlert(null) === null && floodAlert({ cat: "action" }) === null);
// the Be ready card shows it
const sd = H.side({ origin: "", kind: "clear", place: "Upper Marlboro", out: 0, zip: "20772", flood: { name: "Patuxent River at Bowie", cat: "minor", stage: 12, unit: "ft", at: new Date(NOW + 30 * H1).toISOString(), more: 0 } });
check("the Be ready card carries a Flooding box with its steps", /Flooding/.test(sd) && /Patuxent River at Bowie/.test(sd) && /turn around/.test(sd));
check("...and none without one", !/Patuxent/.test(H.side({ origin: "", kind: "clear", place: "X", out: 0, zip: "20772" })));
// the collector on an in-memory D1
const sql = new DatabaseSync(":memory:"); sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const stmt = (q, a) => ({ run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
const DB = { prepare: q => ({ bind: (...a) => stmt(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }), batch: async ss => { for (const x of ss) await x.run(); } };
const env = { DB };
let asked = [], answer = list;
const fetcher = async u => { asked.push(u); return new Response(JSON.stringify(answer)); };
const u1 = await updateFlood(env, { fetcher, now: new Date(NOW) });
check("reads NOAA's gauge list for the Maryland box", asked.length === 1 && /api\.water\.noaa\.gov\/nwps\/v1\/gauges\?bbox\.xmin=/.test(asked[0]) && u1.ahead === 3 && u1.md === 8, [u1, asked[0]]);
check("county pages read their own", (await floodAhead(env, "st-marys", NOW)).lid === "BBB" && (await floodAhead(env, "frederick", NOW)) === null);
answer = { gauges: [G("FFF", "MD", "Washington", "no_flooding", 5)] };
await updateFlood(env, { fetcher, now: new Date(NOW + H1) });
check("the forecast drops -> it goes away", (await floodAhead(env, "st-marys", NOW)) === null);
answer = list; await updateFlood(env, { fetcher, now: new Date(NOW) });
answer = { error: "changed" }; const u3 = await updateFlood(env, { fetcher, now: new Date(NOW + 2 * H1) });
const run = sql.prepare("SELECT status FROM collector_runs WHERE name = 'flood' ORDER BY rowid DESC LIMIT 1").get();
check("no Maryland gauges at all: logged as an error (not quiet), last rows kept", u3.md === 0 && run.status === "error" && (await floodAhead(env, "st-marys", NOW)).lid === "BBB", [u3, run]);
let threw = false; try { await updateFlood(env, { fetcher: async () => new Response("no", { status: 503 }), now: new Date(NOW) }); } catch (e) { threw = /503/.test(e.message); }
check("NOAA refusing throws (the schedule logs it as an error)", threw);
// pages: a flood forecast within 3 days of now shows on the county page and its ZIP pages, not elsewhere
sql.exec("DELETE FROM flood_ahead");
sql.prepare("INSERT INTO flood_ahead (lid, name, county, cat, stage, unit, at, read) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run("PXT", "Patuxent River at Bowie", "prince-georges", "minor", 12.5, "ft", new Date(Date.now() + 24 * H1).toISOString(), "x");
const fake = async u => (u.includes("opendata") ? new Response("[]") : new Response("{}"));
const get = pth => W.fetch(new Request("https://ls.test" + pth), env, { waitUntil: () => {} }, fake);
const pg = await (await get("/county/prince-georges")).text(), zp = await (await get("/zip/20772")).text(), so = await (await get("/county/somerset")).text();
check("Prince George's county page shows the Flood heads-up", /Patuxent River at Bowie/.test(pg) && /Minor flooding forecast/.test(pg));
check("...and a Prince George's ZIP page", /Patuxent River at Bowie/.test(zp));
check("...never Somerset's", !/Patuxent/.test(so));
check("the About page names NOAA's river forecasts", /Flood heads-up<\/b>: NOAA National Water Prediction Service/.test(await (await get("/about")).text()));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("FLOOD TESTS FAILED"); process.exit(1); }
