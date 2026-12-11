// (Dec 9, owner: "Yes") /data: free CSVs (summaries, the last 30 days, prices, a one-week raw sample); the full history behind access.
// An in-memory database with made-up readings. node test/test_data.mjs
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import W from "../src/worker.js";
import { FILES, fileCsv, toCsv, slugOf } from "../src/data.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 400)); } };
const sql = new DatabaseSync(":memory:"); sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
const now = Date.now(), iso = ms => new Date(ms).toISOString().slice(0, 19) + "Z";
// (Dec 10: failed late at night - the 8 readings crossed Maryland midnight and split into two days) they start at 11 AM Maryland time
const noon2 = Date.parse(new Date(now - 2 * 864e5).toISOString().slice(0, 10) + "T16:00:00Z");
for (let i = 0; i < 8; i++) sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, ?, ?)").run(iso(noon2 + i * 9e5), "20874", 30 + i);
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
check("/data: a card per dataset page, the license and credit, the full history offered", FILES.every(f => pg.includes(`/data/${slugOf(f.name)}"`)) && /CC BY 4.0/.test(pg) && /Source: Local Signals \(localsignals.org\)/.test(pg) && /class="ds paid" href="https:\/\/localsig.test\/access"/.test(pg) && /1 rows|rows/.test(pg));
// (Dec 10, owner: "yes") a page per dataset like a state portal's: summary, downloads, columns with types, a preview, a citation
const dp = await (await get("/data/reliability-zip")).text();
check("dataset page: summary facts, CSV and JSON, column types, a preview row, a citation", /Who it's for/.test(dp) && /<dt>Rows<\/dt><dd>1<\/dd>/.test(dp) && /\/data\/files\/reliability_zip\.csv/.test(dp) && /\/data\/files\/reliability_zip\.json/.test(dp) && /<code>typical_hours<\/code><br><span class="ty">number/.test(dp) && /<td>20874<\/td>/.test(dp) && /Local Signals\. &quot;Reliability by ZIP code\.&quot;/.test(dp), dp.slice(dp.indexOf("<main"), dp.indexOf("<main") + 800));
const ep = await (await get("/data/outage-events-30d")).text();
check("dataset page: the date range from its own column", /<dt>Covers<\/dt><dd>[A-Z][a-z]{2} \d+, 20\d\d<\/dd>/.test(ep));
check("the sample page points to the full history", /Want every ZIP code, every 15 minutes\?/.test(await (await get("/data/sample-raw-montgomery-week")).text()));
check("an unknown dataset page isn't a dataset page", !/Who it's for/.test(await (await get("/data/everything")).text()));
const js = await get("/data/files/electricity_prices.json");
check("JSON download: objects named by column", /application\/json/.test(js.headers.get("content-type")) && JSON.stringify(await js.json()) === '[{"month":"2026-09","area":"MD","cents_per_kwh":21.54}]');
check("no database: the dataset page still answers", /preview isn't available/.test(await (await get("/data/reliability-zip", {})).text()));
const r = await get("/data/files/reliability_zip.csv");
check("a file downloads as CSV with a filename", r.status === 200 && /text\/csv/.test(r.headers.get("content-type")) && /localsignals_reliability_zip\.csv/.test(r.headers.get("content-disposition")) && (await r.text()).startsWith("zip,place,county,"));
check("an unknown file isn't served", !/text\/csv/.test((await get("/data/files/everything.csv")).headers.get("content-type") || ""));
check("no database: says so, doesn't break", (await get("/data/files/reliability_zip.csv", {})).status === 503);
const rb = await (await get("/robots.txt")).text();
check("crawlers stay off the files, not the page", /Disallow: \/data\/files\//.test(rb) && !/Disallow: \/data\n/.test(rb));
{ const sm2 = await (await get("/sitemap.xml")).text(); check("the sitemap lists /data and each dataset page", /\/data<\/loc>/.test(sm2) && /\/data\/reliability-zip<\/loc>/.test(sm2)); }
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("DATA TESTS FAILED"); process.exit(1); }
