// (Dec 6, owner: "yes") during an outage, the ZIP page and AI agents (get_zip, /api/zip) get how long ones like it lasted, the food
// clock, and in cold weather tonight's low with carbon monoxide first. Made-up feeds, in-memory SQLite. node test/test_outage_help.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import W, { coldCard } from "../src/worker.js";
import { foodTimes, coldSeason, outageHelp, COLD_STEPS } from "../src/outage_help.js";
import { byDay } from "../src/forecast.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 400)); } };

// pure
const T = Date.parse("2026-12-06T18:00:00Z");
const f = foodTimes("2026-12-06T15:00:00Z", T);
check("food times: 3 h out -> fridge 1, full freezer 45, half 21", f.hours_out === 3 && f.fridge_hours_left === 1 && f.freezer_full_hours_left === 45 && f.freezer_half_hours_left === 21, f);
check("food times: 0 once passed", foodTimes("2026-12-06T10:00:00Z", T).fridge_hours_left === 0);
check("cold season: Nov-Mar, or a low of 50°F or less", coldSeason(T, null) && !coldSeason(Date.parse("2026-07-01T12:00:00Z"), 70) && coldSeason(Date.parse("2026-10-20T12:00:00Z"), 45) && !coldSeason(Date.parse("2026-10-20T12:00:00Z"), 55));
check("carbon monoxide comes first", /carbon monoxide/.test(COLD_STEPS[0]) && /20 feet/.test(COLD_STEPS[0]));
const cc = coldCard({ tonight_low_f: 24, county: "Montgomery County", steps: COLD_STEPS });
check("cold card: tonight's low, CO step in bold, CDC source", /tonight's low in Montgomery County: 24°F/.test(cc) && /<li><b>Never run a generator/.test(cc) && /cdc\.gov/.test(cc) && /dial 211/.test(cc), cc);
check("cold card without a low still has the steps", !/tonight's low/.test(coldCard({ tonight_low_f: null, county: "X", steps: COLD_STEPS })) && /carbon monoxide/.test(coldCard({ tonight_low_f: null, county: "X", steps: COLD_STEPS })));
const d = byDay({ minTemperature: { uom: "wmoUnit:degC", values: [{ validTime: "2026-12-06T23:00:00+00:00/PT14H", value: -4.4 }, { validTime: "2026-12-07T23:00:00+00:00/PT14H", value: 2 }] } }, ["2026-12-06", "2026-12-07"]);
check("forecast: tonight's low in °F on the evening's day", d["2026-12-06"].low_f === 24 && d["2026-12-07"].low_f === 36, d);

// the archive
const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const st = (q, a) => ({ run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
const DB = { prepare: q => ({ bind: (...a) => st(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }),
             batch: async xs => { for (const x of xs) await x.run(); } };
const env = { DB };
const NOW = Date.now(), iso = t => new Date(t).toISOString().slice(0, 19) + "Z";
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(NOW));
// this ZIP out for the last 2 hours, readings every 15 minutes (aligned to the quarter hour)
const q0 = Math.floor(NOW / 9e5) * 9e5;
for (let i = 0; i <= 8; i++) { const t = iso(q0 - i * 9e5); sql.prepare("INSERT INTO outage_time (ts_utc, ts_src, set_id, status) VALUES (?, ?, null, 'ok')").run(t, t); sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, '21201', 310)").run(t); }
for (let i = 9; i <= 20; i++) { const t = iso(q0 - i * 9e5); sql.prepare("INSERT INTO outage_time (ts_utc, ts_src, set_id, status) VALUES (?, ?, null, 'ok')").run(t, t); }
for (let i = 0; i < 25; i++) sql.prepare("INSERT INTO outage_event (kind, k, start, end, hours, peak, flat, busy) VALUES ('zip', ?, ?, ?, 4, 300, 0, 0.1)").run("2" + (1500 + i), iso(NOW - (i + 30) * 36e5), iso(NOW - (i + 26) * 36e5));
sql.prepare("INSERT INTO forecast_day (county, day, issued, gust_mph, ice_in, snow_in, low_f) VALUES ('baltimore-city', ?, ?, 20, 0, 0, 24)").run(today, iso(NOW - 36e5));
const snap = { outages: { v: { "baltimore-city": { out: 400, percent: 0.1 } } } };
const h = await outageHelp(env, { zip: "21201", out: 310 }, { slug: "baltimore-city", name: "Baltimore City" }, snap, NOW);
check("outage help: since, food clock, restore from 20+ matches", h && h.since && h.food && h.food.fridge_hours_left > 1.5 && h.food.fridge_hours_left <= 2.25 && h.restore && h.restore.n === 25 && h.restore.typical === 4, h);
const month = new Date(NOW).getUTCMonth();
check("cold card data in cold season, with the recorded low", [10, 11, 0, 1, 2].includes(month) ? h.cold && h.cold.tonight_low_f === 24 : true, h.cold);
// (Dec 7, owner's 20812 page) a few out for hours, then most of the ZIP: count from when it reached the significant line
for (let i = 0; i <= 16; i++) { const t = iso(q0 - i * 9e5); sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, '21202', ?)").run(t, i <= 4 ? 88 : 1); }
{ const g = await outageHelp(env, { zip: "21202", out: 88 }, { slug: "baltimore-city", name: "Baltimore City" }, snap, NOW);
  check("a few out first, then 88: counts from when it reached 25+ (1 hour ago), not from the first home", g && g.since === iso(q0 - 4 * 9e5) && g.food && g.food.fridge_hours_left >= 2.75, g && [g.since, g.food]); }
check("nothing for a ZIP with power", await outageHelp(env, { zip: "21201", out: 0 }, { slug: "baltimore-city" }, snap, NOW) === null);

// through the worker: get_zip for agents and /api/zip
const fake = async u => {
  if (u.includes("opendata")) return new Response(JSON.stringify([{ area: "Baltimore City", outages: "400", customers: "400000", percent_out: "0.1", dt_stamp: "2026-11-27T08:31:00.000" }]));
  if (u.includes("arcgis")) return new Response(JSON.stringify({ features: [{ attributes: { ZIPCODE1: "21201", ZIPName: "Baltimore", outages: 310, dt_stamp: NOW } }] }));
  return new Response("{}");
};
const call = async body => (await W.fetch(new Request("https://localsig.test/mcp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), env, { waitUntil: () => {} }, fake)).json();
const r = await call({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_zip", arguments: { zip: "21201" } } });
const txt = ((r.result || {}).content || []).map(c => c.text).join("\n");
check("get_zip text: how long, food clock, staying warm", /How long it may last: outages like this in Maryland were usually over within 4 h/.test(txt) && /Food clock \(this ZIP out since/.test(txt) && ([10, 11, 0, 1, 2].includes(month) ? /Staying warm \(tonight's low in Baltimore City: 24°F\): Never run a generator/.test(txt) : true), txt);
const sc = (r.result || {}).structuredContent || {};
check("get_zip data: outage_help for agents", JSON.stringify(sc).includes("fridge_hours_left") || /fridge/.test(txt), Object.keys(sc));
const a = await (await W.fetch(new Request("https://localsig.test/api/zip?zip=21201"), env, { waitUntil: () => {} }, fake)).json();
check("/api/zip: outage_help with food and restore", a.outage_help && a.outage_help.food && a.outage_help.restore && a.outage_help.restore.n === 25, a.outage_help);
const pg = await (await W.fetch(new Request("https://localsig.test/zip/21201"), env, { waitUntil: () => {} }, fake)).text();
check("ZIP page: out since and likely back up top (Dec 17), how sure the estimate is, food clock, staying warm (Dec 12: the steps card)", /class="hb-eta"/.test(pg) && /Likely back/.test(pg) && /About "likely back":/.test(pg) && /Who to call/.test(pg) && /Keep an eye on the food clock/.test(pg) && /class="wd-fc"/.test(pg) && /Stay warm tonight(?: [-\u2013]|:) low of 24°F/.test(pg), pg.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 600));
const lst = await call({ jsonrpc: "2.0", id: 2, method: "tools/list" });
check("get_zip's description tells agents about it", /food-safety clock/.test(JSON.stringify(lst)));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("OUTAGE HELP TESTS FAILED"); process.exit(1); }
