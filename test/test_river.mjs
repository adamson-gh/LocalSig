// (Dec 6, owner: "yes") the Potomac's new seasonal low -> "water main breaks likely to rise" on Montgomery and Prince George's pages
// for 5 days; Local Signals' own break records say how often it held. Made-up readings and breaks. node test/test_river.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { seasonStart, dailyLows, newLows, warningFor, updateRiver, riverStatus, riverCard } from "../src/river.js";
import W from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };
check("the season starts Oct 1 (and Jan belongs to the Oct before)", seasonStart("2026-12-02") === "2026-10-01" && seasonStart("2027-01-15") === "2026-10-01" && seasonStart("2026-09-30") === "2025-10-01");
const lows = dailyLows([{ time: "2026-12-02T09:00:00Z", value: 8 }, { time: "2026-12-02T15:00:00Z", value: 7.4 }, { time: "2026-12-03T14:00:00Z", value: 7.9 }, { time: "2026-12-03T04:00:00Z", value: 7.2 }, { time: "x", value: "bad" }]);
check("daily lows by Maryland day (04:00 UTC Dec 3 is 11 PM Dec 2); junk skipped", lows["2026-12-02"] === 7.2 && lows["2026-12-03"] === 7.9 && Object.keys(lows).length === 2, lows);
const D = (day, c) => ({ day, min_c: c });
const season = [D("2026-10-01", 18), D("2026-10-20", 15), D("2026-11-20", 9), D("2026-11-25", 9.5), D("2026-11-28", 8.7), D("2026-11-29", 7.8), D("2026-12-01", 7.8), D("2026-12-02", 7.4), D("2026-12-05", 9.1)];
const nl = newLows(season);
check("new lows: each beats every earlier day of the season; the first day doesn't count; a tie doesn't count", nl.map(x => x.day).join() === "2026-10-20,2026-11-20,2026-11-28,2026-11-29,2026-12-02", nl);
check("in Fahrenheit too (7.4 C -> 45.3 F)", nl[nl.length - 1].f === 45.3);
check("shown for 5 days: day 0 to day 4", warningFor(season, "2026-12-02").age === 0 && warningFor(season, "2026-12-06").age === 4 && warningFor(season, "2026-12-07") === null);
check("a new season starts fresh: Oct 1 sets the bar, it isn't a warning", warningFor([...season, D("2027-10-01", 17)], "2027-10-02") === null);
check("the card: the low, WSSC's pattern, what to do", /new low for the season \(45°F on Dec 2\)/.test(riverCard({ warning: warningFor(season, "2026-12-03"), held: 0, checked: 0 })) && /shut-off valve/.test(riverCard({ warning: warningFor(season, "2026-12-03"), held: 0, checked: 0 })));
check("no 'how often it held' until 3 new lows are checked", !/So far/.test(riverCard({ warning: { day: "2026-12-02", f: 45.3 }, held: 1, checked: 2 })) && /2 of 3 new lows/.test(riverCard({ warning: { day: "2026-12-02", f: 45.3 }, held: 2, checked: 3 })));
{ const rc = riverCard({ warning: warningFor(season, "2026-12-03"), held: 0, checked: 0 });   // (Dec 13, owner)
  check("the card: no source line; two action steps, each with an icon", !/Source:/.test(rc) && !/USGS/.test(rc) && (rc.match(/class="rv-i"/g) || []).length === 2 && /Find your main water shut-off valve/.test(rc) && /Keep some drinking water on hand/.test(rc)); }
check("no warning: no card", riverCard({ warning: null }) === "" && riverCard(null) === "");
// the collector + status on an in-memory D1
const sql = new DatabaseSync(":memory:"); sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const stmt = (q, a) => ({ run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
const DB = { prepare: q => ({ bind: (...a) => stmt(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }), batch: async ss => { for (const x of ss) await x.run(); } };
const env = { DB };
let asked = [];
const pages = [{ features: season.slice(0, 5).map(d => ({ properties: { time: d.day + "T15:00:00Z", value: d.min_c } })), links: [{ rel: "next", href: "https://api.waterdata.usgs.gov/next" }] },
               { features: season.slice(5).map(d => ({ properties: { time: d.day + "T15:00:00Z", value: d.min_c } })), links: [] }];
const fetcher = async u => { asked.push(u); return new Response(JSON.stringify(pages[asked.length - 1] || { features: [] })); };
const u1 = await updateRiver(env, { fetcher, now: new Date("2026-12-06T13:00:00Z") });
check("first run reads the whole season, following the pages", /time=2026-10-01T00%3A00%3A00Z/.test(asked[0]) && asked.length === 2 && u1.days === 9, [u1, asked[0]]);
asked = []; pages.length = 0;
await updateRiver(env, { fetcher, now: new Date("2026-12-06T19:00:00Z") });
check("later runs read from the day before the last stored day", /time=2026-12-04/.test(asked[0]), asked[0]);
const st = await riverStatus(env, new Date("2026-12-06T13:00:00Z"));
check("status: today's warning from the stored days", st.warning && st.warning.day === "2026-12-02" && st.warning.age === 4, st);
// pages: Montgomery shows it, Somerset doesn't
const fake = async u => { if (u.includes("opendata")) return new Response("[]"); return new Response("{}"); };
const get = p => W.fetch(new Request("https://ls.test" + p), env, { waitUntil: () => {} }, fake);
const cnow = Date.now; // the pages use today's date: warn only if today is within 5 days of Dec 2, so check the card helper above instead
const mo = await (await get("/county/montgomery")).text(), so = await (await get("/county/somerset")).text();
check("pages render with the river status wired in (Montgomery), never on Somerset", !/likely to rise/.test(so) && mo.includes("<h1>"), so.slice(0, 80));
// (Dec 6, the owner's paste: Montgomery's page had no card on Dec 6) a fresh low DOES show on Montgomery's county page and a Montgomery ZIP page
const sql2 = new DatabaseSync(":memory:"); sql2.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const st2 = (q, a) => ({ run: async () => sql2.prepare(q).run(...a), first: async () => sql2.prepare(q).get(...a) ?? null, all: async () => ({ results: sql2.prepare(q).all(...a) }) });
const env2 = { DB: { prepare: q => ({ bind: (...a) => st2(q, a), first: async () => sql2.prepare(q).get() ?? null, all: async () => ({ results: sql2.prepare(q).all() }), run: async () => sql2.prepare(q).run() }), batch: async ss => { for (const x of ss) await x.run(); } } };
const today2 = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const dd = n => new Date(Date.parse(today2 + "T12:00:00Z") - n * 864e5).toISOString().slice(0, 10);
for (const [d, c] of [[dd(30), 15], [dd(10), 10], [dd(2), 7]]) sql2.prepare("INSERT INTO river_day (day, min_c) VALUES (?, ?)").run(d, c);
const get2 = p => W.fetch(new Request("https://ls.test" + p), env2, { waitUntil: () => {} }, fake);
const mo2 = await (await get2("/county/montgomery")).text(), pg2 = await (await get2("/county/prince-georges")).text(), zp2 = await (await get2("/zip/20850")).text();
check("a fresh low shows on Montgomery's and Prince George's county pages", /Water main breaks likely to rise/.test(mo2) && /Water main breaks likely to rise/.test(pg2), mo2.slice(mo2.indexOf("<h1>"), mo2.indexOf("<h1>") + 200));
check("...and on a Montgomery ZIP page", /Water main breaks likely to rise/.test(zp2));
check("...never on Somerset's", !/likely to rise/.test(await (await get2("/county/somerset")).text()));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("RIVER TESTS FAILED"); process.exit(1); }
