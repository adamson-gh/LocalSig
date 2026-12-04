// Writes each LocalSig page (made-up sources) to a folder for the phone test: p0.html ... first line "<!-- /path -->".
import W from "../src/worker.js";
import { writeFileSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
const dir = process.argv[2];
const ROWS = [{ area: "Montgomery", outages: "9847", customers: "391084", percent_out: "2.518", dt_stamp: "2026-11-27T08:31:00.000" }];
const W1 = { features: [{ id: "https://api.weather.gov/alerts/urn:oid:2.49.0.1.840.0.0b2b1f0a8c9a1d4e2f3b4c5d6e7f8091a2b3c4d5.001.1", properties: { event: "Winter Storm Warning", status: "Actual", ends: "2026-11-28T06:00:00-05:00", geocode: { SAME: ["024031"] } } }] };
const HTML = `<div class="alert-item alert-8252 color-red"><div><div><a href="/news/2026/november/a-very-long-notice-address-that-could-push-the-page-wider-than-a-phone"><div class="message-banner__title">Essential Water Use Only Request Due to Power Outages at the Potomac Water Filtration Plant <div class="time">1</div></div></a></div></div></div>`;
const fake = async u => u.includes("opendata") ? new Response(JSON.stringify(ROWS)) : u.includes("arcgis") ? new Response(JSON.stringify({ features: [{ attributes: { ZIPCODE1: "21201", ZIPName: "Baltimore", outages: 310, dt_stamp: 0 } }] }))
  : u.includes("weather.gov") ? new Response(JSON.stringify(W1)) : u.includes("wssc") ? new Response(HTML) : new Response("<rss></rss>");
const paths = ["/", "/county/montgomery", "/county/frederick", "/zip?zip=21201", "/zip?zip=21740", "/zip?zip=90210", "/about", "/agents", "/county/prince-georges", "/county/narnia"];
// (Dec 4) the history pages need the archive: made-up readings (40 days, a few outages) in an in-memory SQLite standing in for D1
const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const t0 = Date.now() - 40 * 864e5;
for (let i = 0; i < 40 * 96; i++) {
  const t = new Date(t0 + i * 9e5).toISOString().slice(0, 19) + "Z";
  sql.prepare("INSERT INTO outage_time (ts_utc, ts_src, set_id, status) VALUES (?, ?, null, 'ok')").run(t, t);
  if (i % 500 < 6) sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, '21201', ?)").run(t, 1234 + i);
}
const st = (q, a) => ({ run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
const env = { DB: { prepare: q => ({ bind: (...a) => st(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }) } };
for (let i = 0; i < 40 * 96; i++) { const t = new Date(t0 + i * 9e5).toISOString().slice(0, 19) + "Z"; sql.prepare("INSERT INTO outage_county (ts_utc, area, outages, customers) VALUES (?, 'Montgomery', ?, 391084)").run(t, i % 700 < 8 ? 6000 + i : 250); }
paths.push("/history/21201", "/history", "/history/20601", "/access?zip=21201", "/history/county/montgomery");
let i = 0;
for (const p of paths) writeFileSync(`${dir}/p${i++}.html`, `<!-- ${p} -->\n` + await (await W.fetch(new Request("https://localsig.adamson-cf.workers.dev" + p), env, { waitUntil: () => {} }, fake)).text());
