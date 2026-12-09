// (Dec 9, owner: "Yes") /data: free CSVs (summaries, the last 30 days, prices, a one-week raw sample); the full history behind access.
// An in-memory database with made-up readings. node test/test_data.mjs
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import W from "../src/worker.js";
import { FILES, fileCsv, toCsv } from "../src/data.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 400)); } };
const sql = new DatabaseSync(":memory:"); sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
const now = Date.now(), iso = ms => new Date(ms).toISOString().slice(0, 19) + "Z";
for (let i = 0; i < 8; i++) sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, ?, ?)").run(iso(now - 2 * 864e5 + i * 9e5), "20874", 30 + i);
sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, ?, ?)").run(iso(now - 40 * 864e5), "20874", 99);   // older than 30 days
sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, ?, ?)").run("2026-12-02T15:00:00Z", "20874", 12);   // in the sample week
sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, ?, ?)").run("2026-12-02T15:00:00Z", "21201", 40);   // not Montgomery
sql.prepare("INSERT INTO outage_event (kind, k, start, end, hours, peak, flat) VALUES ('zip', '20874', ?, ?, 1.75, 37, 1)").run(iso(now - 2 * 864e5), iso(now - 2 * 864e5 + 63e5));
sql.prepare("INSERT INTO outage_event (kind, k, start, end, hours, peak, flat) VALUES ('zip', '20874', ?, ?, 5, 99, 1)").run(iso(now - 40 * 864e5), iso(now - 40 * 864e5 + 18e6));
sql.prepare("INSERT INTO reliability (kind, k, days, outages, hours, typical, small, computed) VALUES ('zip', '20874', 27, 2, 6.75, 1.75, 3, '2026-12-09T10:17:51Z')").run();
sql.prepare("INSERT INTO energy_price (month, area, cents, fetched) VALUES ('2026-09', 'MD', 21.54, 'x')").run();
const DB = { prepare: s => { const st = sql.prepare(s); let a = []; const o = { bind: (...x) => { a = x; return o; }, all: async () => ({ results: st.all(...a) }), first: async () => st.get(...a) || null, run: async () => st.run(...a) }; return o; } };
const env = { DB };
check("CSV: header from the columns, commas and quotes escaped", toCsv([["a"], ["b"]], [[1, 'say "hi", ok']]) === 'a,b\n1,"say ""hi"", ok"\n');
const rz = await fileCsv(env, "reliability_zip", now);
check("reliability by ZIP: place and county named", rz.split("\n")[1] === "20874,Germantown,Montgomery County,27,2,6.75,1.75,3,2026-12-09T10:17:51Z" || /^20874,[^,]+,Montgomery County,27,2,6.75,1.75,3,/.test(rz.split("\n")[1]), rz);
const ev = await fileCsv(env, "outage_events_30d", now);
check("events: the last 30 days only (the 40-day-old one is behind access)", ev.trim().split("\n").length === 2 && /,37,0$/.test(ev.trim().split("\n")[1]), ev);
const dz = await fileCsv(env, "zip_daily_30d", now);
const dl = dz.trim().split("\n").slice(1);
check("daily: the most out and hours with anyone out (8 readings = 2 hours), the 40-day-old day left out", dl.every(l => !/,99,/.test(l)) && dl.some(l => /,20874,Montgomery County,37,2$/.test(l)), dz);
const sm = await fileCsv(env, "sample_raw_montgomery_week", now);
check("sample: the fixed week, Montgomery only, the full file's columns", sm === "ts_utc,zip,customers_out\n2026-12-02T15:00:00Z,20874,12\n", sm);
check("prices", (await fileCsv(env, "electricity_prices", now)) === "month,area,cents_per_kwh\n2026-09,MD,21.54\n");
const get = (p, e = env) => W.fetch(new Request("https://localsig.test" + p), e, { waitUntil: () => {} }, async () => new Response("{}"));
const pg = await (await get("/data")).text();
check("/data: every file linked, the license and credit, the full history offered", FILES.every(f => pg.includes(`/data/files/${f.name}.csv`)) && /CC BY 4.0/.test(pg) && /Source: Local Signals \(localsignals.org\)/.test(pg) && /href="https:\/\/localsig.test\/access">Ask for access/.test(pg));
const r = await get("/data/files/reliability_zip.csv");
check("a file downloads as CSV with a filename", r.status === 200 && /text\/csv/.test(r.headers.get("content-type")) && /localsignals_reliability_zip\.csv/.test(r.headers.get("content-disposition")) && (await r.text()).startsWith("zip,place,county,"));
check("an unknown file isn't served", !/text\/csv/.test((await get("/data/files/everything.csv")).headers.get("content-type") || ""));
check("no database: says so, doesn't break", (await get("/data/files/reliability_zip.csv", {})).status === 503);
const rb = await (await get("/robots.txt")).text();
check("crawlers stay off the files, not the page", /Disallow: \/data\/files\//.test(rb) && !/Disallow: \/data\n/.test(rb));
check("the sitemap lists /data", /\/data<\/loc>/.test(await (await get("/sitemap.xml")).text()));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("DATA TESTS FAILED"); process.exit(1); }
