// (Dec 6, owner: "It was the recent outages that didn't match") the ZIP page's short list says it's the latest few, with a link to all.
// node test/test_recent_note.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import W from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 300)); } };
const sql = new DatabaseSync(":memory:"); sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const st = (q, a) => ({ run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
const env = { DB: { prepare: q => ({ bind: (...a) => st(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }), batch: async ss => { for (const x of ss) await x.run(); } } };
const t0 = Date.parse(new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 13) + ":00:00Z"), T = [];
for (let i = 0; i < 2 * 96; i++) T.push(new Date(t0 + i * 9e5).toISOString().slice(0, 19) + "Z");
for (const t of T) sql.prepare("INSERT INTO outage_time (ts_utc, ts_src, set_id, status) VALUES (?, ?, null, 'ok')").run(t, t);
for (const i of [5, 20, 40, 60, 80]) sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, '20850', 3)").run(T[i]);   // 5 short outages
const fake = async u => (u.includes("opendata") ? new Response("[]") : new Response("{}"));
const zp = await (await W.fetch(new Request("https://ls.test/zip/20850"), env, { waitUntil: () => {} }, fake)).text();
check("the ZIP page says it shows the latest 3 of all 5, with a link", /The 3 most recent(?: [-\u2013]|:) all 5 are in the <a href="[^"]*\/history\/20850">outage history<\/a>/.test(zp), zp.slice(zp.indexOf("<table>"), zp.indexOf("<table>") + 600));
const home = await (await W.fetch(new Request("https://ls.test/"), env, { waitUntil: () => {} }, fake)).text();
check("home: the heading (Dec 11, owner: MARYLAND POWER OUTAGE MAP, no subheading)", /<h1 class="map-banner">MARYLAND POWER OUTAGE MAP<\/h1>/.test(home) && !/Maryland only: power outages/.test(home), home.slice(0, 400));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("RECENT NOTE TESTS FAILED"); process.exit(1); }
