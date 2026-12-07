// (Dec 6, owner: "Yes") Local Signals Weekly: a 60-second script from the week's numbers, owner-only; ?ref=weekly visits counted.
// Made-up readings in in-memory SQLite. node test/test_weekly.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import W from "../src/worker.js";
import { weeklyData, weeklyScript, spokenCount, spokenHours, spokenLong, pickDemo, goodThing, stormWarnings, DEMOS } from "../src/weekly.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 400)); } };
const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const st = (q, a) => ({ run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
const DB = { prepare: q => ({ bind: (...a) => st(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }),
             batch: async xs => { for (const x of xs) await x.run(); } };
const env = { DB, STATS_KEY: "made-up-key" };
const NOW = Date.now(), iso = t => new Date(t).toISOString().slice(0, 19) + "Z";
const ev = (k, daysAgo, hours, peak, flat = 0) => sql.prepare("INSERT INTO outage_event (kind, k, start, end, hours, peak, flat, busy) VALUES ('zip', ?, ?, ?, ?, ?, ?, 0)").run(k, iso(NOW - daysAgo * 864e5), iso(NOW - daysAgo * 864e5 + hours * 36e5), hours, peak, flat);
ev("20850", 2, 31.75, 327); ev("20850", 3, 1, 40); ev("20852", 4, 2, 30); ev("20877", 5, 3, 1200); ev("20877", 1, 0.5, 26);
ev("21201", 2, 50, 40, 200);   // a stale report: left out
ev("20850", 3.1, 5, 3);          // under 25: left out
ev("20850", 10, 2, 60); ev("20850", 11, 2, 60);   // the week before
sql.prepare("INSERT INTO outage_county (ts_utc, area, outages, customers) VALUES (?, 'Montgomery', 9000, 391000), (?, 'Frederick', 1000, 120000)").run(iso(NOW - 2 * 864e5), iso(NOW - 2 * 864e5));
sql.prepare("INSERT INTO water_wo (id, kind, zip, county, reported, open) VALUES ('a', 'break', '20850', 'montgomery', ?, 0), ('b', 'break', '20852', 'montgomery', ?, 1), ('c', 'leak', '20852', 'montgomery', ?, 1)").run(iso(NOW - 864e5), iso(NOW - 2 * 864e5), iso(NOW - 3 * 864e5));
sql.prepare("INSERT INTO river_day (day, min_c) VALUES ('2026-12-05', 7.4)").run();
sql.prepare("INSERT INTO forecast_day (county, day, issued, gust_mph, ice_in, snow_in, low_f) VALUES ('garrett', '2026-12-07', 'X', 48, 0, 3, 18), ('montgomery', '2026-12-07', 'X', 25, 0, 0, 27)").run();
const names = async () => new Response(JSON.stringify({ features: [{ attributes: { ZIPCODE1: "20850", ZIPName: "ROCKVILLE" } }, { attributes: { ZIPCODE1: "20877", ZIPName: "GAITHERSBURG" } }, ...Array.from({ length: 120 }, (_, i) => ({ attributes: { ZIPCODE1: String(21500 + i), ZIPName: "X" } }))] }));
const d = await weeklyData(env, NOW, names);
check("this week's neighborhood-size outages, stale and under-25 left out; the week before", d.big === 5 && d.big_before === 2, d);
const s = weeklyScript(d, "https://ls.test");
const t = s.text;
check("opens with the dates", /^This is Local Signals Weekly, for [A-Z][a-z]+ \d+(st|nd|rd|th) to [A-Z][a-z]+ \d+(st|nd|rd|th)\./.test(t), t);
check("the count, with the week before", /Maryland homes and businesses had 5 significant power outages\.\nThat's up from the prior week's 2\./.test(t), t);
check("the statewide worst moment", /10,000 homes and businesses statewide were without power at once/.test(t), t);
check("the longest, with the place and county", /The longest: about 32 hours - in Rockville, ZIP 20850, Montgomery County\./.test(t), t);
check("impartial: no blame words", !/\b(fail|blame|should have|negligen|poor job|outrage)/i.test(t));
check("water in one sentence; the river when it's cold; no shut-off line in the numbers", /WSSC reported 2 water main breaks, and 1 leak on water mains\./.test(t) && /The Potomac is down to 45 degrees, and water main breaks tend to rise/.test(t), t);
check("coming up: the forecast in one line", /Coming up, the forecast has gusts up to 48 miles an hour in Garrett County, lows near 18 in Garrett County, and up to 3 inches of snow\./.test(t), t);
// (Dec 7, owner: "build the three beat") the week in numbers, one thing to do, one good thing
check("three beats, in order", s.sections.map(x => x.label).join() === "Open,The week in numbers,Coming up,One thing to do,One good thing,Close", s.sections.map(x => x.label));
check("a storm in the forecast picks the get-ready demo", s.demo === "Get ready before a storm" && /Charge your phones and power banks\./.test(t), s.demo);
check("the camera notes are for the presenter, not the transcript", Array.isArray(s.film) && s.film.length >= 2 && !s.film.some(f => t.includes(f)), s.film);
check("the good news from the archive: 4 of 5 back within 3 hours", /Here's the good news: 8 in 10 outages this week were fixed within three hours\./.test(t), t);
check("ends with the address said aloud; about 90 seconds", /at Local Signals dot org\. Link below\. See you next week\.$/.test(t) && /see how long outages there usually last/.test(t) && s.seconds >= 50 && s.seconds <= 110 && s.link === "https://ls.test/?ref=weekly", [s.seconds, s.words]);
const calm = { from: iso(Date.UTC(2026, 11, 7)), to: iso(Date.UTC(2026, 11, 14)), big: 3, big_before: 4, ahead: { gust: 20, low: 30, snow: 0, ice: 0 } };
const seen = new Set(); for (let w = 0; w < 8; w++) seen.add(pickDemo({ ...calm, to: iso(Date.UTC(2026, 11, 14) + w * 7 * 864e5) }).id);
check("calm weeks rotate through the season's demos, never the storm one", seen.size >= 4 && !seen.has("charge"), [...seen]);
check("a hard freeze picks keeping pipes from freezing", pickDemo({ ...calm, ahead: { gust: 10, low: 12 } }).id === "drip");
check("no sump pump demo in December", !DEMOS.find(x => x.id === "sump").months.includes(12));
check("good thing: fewer than the week before, thanks after a long one, a quiet-week line", /fewer outages than the week before/.test(goodThing(calm)) && /thank-you to the line crews/.test(goodThing({ big: 2, quick3: 0, longest: { hours: 20 } })) && /check on a neighbor/.test(goodThing({ big: 0 })));
check("demo lines: no dash before a number, never the electrical panel cover", DEMOS.every(x => !/ - \d/.test(x.say.join(" "))) && /never the cover/.test(DEMOS.find(x => x.id === "breaker").film.join(" ")));
const storm = weeklyScript({ ...d, warnings: [{ event: "High Wind Warning", until: "Tue Dec 8, 6:00 AM", counties: ["Garrett County", "Allegany County"] }] }, "https://ls.test");
check("a storm warning: the short storm version - what we know, tonight, how long it may last", storm.mode === "storm" && /The National Weather Service has a High Wind Warning for Garrett County and Allegany County, until Tue Dec 8, 6:00 AM\./.test(storm.text) && /tie down anything loose/.test(storm.text) && /We'll know more as it arrives/.test(storm.text) && !/One thing to do/.test(storm.sections.map(x => x.label).join()) && storm.seconds <= 60, storm.text);
check("storm warnings: only real storm warnings count", stormWarnings([{ kind: "warning", event: "Winter Storm Warning" }, { kind: "advisory", event: "Wind Advisory" }, { kind: "warning", event: "Severe Thunderstorm Warning" }]).length === 1);
const quiet = weeklyScript({ from: iso(NOW - 7 * 864e5), to: iso(NOW), big: 0, big_before: 0 }, "https://ls.test").text;
check("a quiet week says so", /A quiet week: no significant power outages in Maryland/.test(quiet), quiet);
const get = (p, init) => W.fetch(new Request("https://ls.test" + p, init), env, { waitUntil: x => x }, async () => new Response("[]"));
check("owner only", (await get("/weekly/script")).status === 403);
const j = await (await get("/weekly/script", { headers: { authorization: "Bearer made-up-key" } })).json();
check("with the key: the script and its numbers", /^This is Local Signals Weekly/.test(j.text) && j.data && j.data.big === 5, j.text);
await get("/?ref=weekly"); await new Promise(r => setTimeout(r, 50));
check("a visit from the video's link is counted as ref weekly", sql.prepare("SELECT count(*) n FROM calls WHERE kind = 'ref' AND tool = 'weekly'").get().n === 1);
check("crawlers stay off it", /Disallow: \/weekly\//.test(await (await get("/robots.txt")).text()));
// (Dec 6, owner's marked-up printout) numbers and hours the way they're said aloud
check("big numbers rounded: nearly 29,000; small ones as they are", spokenCount(28808) === "about 29,000" && spokenCount(7254) === "about 7,300" && spokenCount(12340) === "about 12,000" && spokenCount(1400) === "1,400" && spokenCount(159) === "159");
check("hours said: 47 and three-quarter, 9 and a half, 45 minutes", spokenHours(47.75) === "47 and three-quarter hours" && spokenHours(9.5) === "9 and a half hours" && spokenHours(0.75) === "45 minutes" && spokenHours(1) === "1 hour");
check("long outages: about 48 hours - two full days; about 12 hours; short ones in quarters", spokenLong(47.75) === "about 48 hours - two full days" && spokenLong(12.2) === "about 12 hours" && spokenLong(9.5) === "9 and a half hours");
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("WEEKLY TESTS FAILED"); process.exit(1); }
