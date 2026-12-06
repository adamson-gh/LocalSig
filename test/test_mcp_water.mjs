// (Dec 6, owner: "your pick") agents get the water data: open breaks now and the river heads-up in get_signals / get_zip, break
// history in the history tools - Montgomery and Prince George's only. Made-up rows in an in-memory D1. node test/test_mcp_water.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import W from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(typeof got === "string" ? got : JSON.stringify(got)).slice(0, 400)); } };
const sql = new DatabaseSync(":memory:"); sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const stmt = (q, a) => ({ run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
const DB = { prepare: q => ({ bind: (...a) => stmt(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }), batch: async ss => { for (const x of ss) await x.run(); } };
const ins = sql.prepare("INSERT INTO water_wo (id, kind, zip, county, reported, fixed, open) VALUES (?, ?, ?, ?, ?, ?, ?)");
ins.run("1", "break", "20850", "montgomery", "2026-12-06T10:00:00Z", null, 1);
ins.run("2", "leak", "20850", "montgomery", "2026-12-05T10:00:00Z", null, 1);
ins.run("3", "break", "20814", "montgomery", "2026-12-04T00:00:00Z", "2026-12-04T06:00:00Z", 0);
sql.prepare("INSERT INTO collector_runs (ts, name, status) VALUES ('2026-12-06T12:00:00Z', 'water', 'ok')").run();
const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const day = n => new Date(Date.parse(today + "T12:00:00Z") - n * 864e5).toISOString().slice(0, 10);
for (const [d, c] of [[day(20), 15], [day(10), 10], [day(1), 7]]) sql.prepare("INSERT INTO river_day (day, min_c) VALUES (?, ?)").run(d, c);
const env = { DB };
const fake = async u => (u.includes("opendata") ? new Response(JSON.stringify([{ area: "Montgomery", outages: "0", customers: "391084", percent_out: "0", dt_stamp: "2026-12-06T08:31:00.000" }])) : new Response("{}"));
const call = async (name, args) => (await (await W.fetch(new Request("https://ls.test/mcp", { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) }), env, { waitUntil: () => {} }, fake)).json()).result;
const gs = await call("get_signals", { county: "Montgomery" });
const t = gs && gs.content && gs.content[0].text || "";
check("get_signals: open breaks and leaks in the county", /1 main break and 1 leak open in Montgomery County right now/.test(t), t);
check("get_signals: the river heads-up while a new low is fresh", /Water main breaks likely to rise: the Potomac hit a new low for the season \(45°F/.test(t) && gs.structuredContent && gs.structuredContent.water_heads_up, t);
const gz = await call("get_zip", { zip: "20850" });
check("get_zip: open ones in that ZIP", /1 main break and 1 leak open in ZIP 20850/.test(gz.content[0].text), gz.content[0].text);
const zh = await call("get_zip_history", { zip: "20814" });
check("get_zip_history: breaks and typical repair time", /1 main break and 0 leaks in ZIP 20814; a typical main break took 6 h/.test(zh.content[0].text) && zh.structuredContent.water.breaks === 1, zh.content[0].text.slice(-260));
const so = await call("get_signals", { county: "Somerset" });
check("outside WSSC's area: nothing about water mains", so && !/Water mains|water main breaks likely/i.test(so.content[0].text), so && so.content[0].text);
const tl = (await (await W.fetch(new Request("https://ls.test/mcp", { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
  body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }) }), env, { waitUntil: () => {} }, fake)).json()).result.tools;
check("tool descriptions tell agents about the water data", /WSSC Water's area/.test(tl.find(x => x.name === "get_signals").description) && /water main breaks/.test(tl.find(x => x.name === "get_zip_history").description));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("MCP WATER TESTS FAILED"); process.exit(1); }
