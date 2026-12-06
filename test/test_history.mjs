// (Dec 4) a ZIP's outage history read back from the archive, and the "get access" sign-up - made-up readings in an in-memory
// SQLite standing in for D1. node test/test_history.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { summarize, zipHistory, isZip, readSignup } from "../src/history.js";
import W from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };

const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const stmt = (q, args) => ({ run: async () => sql.prepare(q).run(...args), first: async () => sql.prepare(q).get(...args) ?? null,
                             all: async () => ({ results: sql.prepare(q).all(...args) }) });
const DB = { prepare: q => ({ bind: (...a) => stmt(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }) };
const env = { DB, STATS_KEY: "made-up-key" };

// made-up readings: every 15 min for 3 days ending now-ish; ZIP 21201 out twice (1 h, then 2.5 h with a peak of 40); a 2-hour gap
const t0 = Date.parse(new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 13) + ":00:00Z");
const T = [];
for (let i = 0; i < 3 * 96; i++) if (i < 100 || i >= 108) T.push(new Date(t0 + i * 9e5).toISOString().slice(0, 19) + "Z");
for (const t of T) sql.prepare("INSERT INTO outage_time (ts_utc, ts_src, set_id, status) VALUES (?, ?, null, 'ok')").run(t, t);
const out = (from, n, v) => T.slice(from, from + n).forEach((t, k) => sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, '21201', ?)").run(t, typeof v === "function" ? v(k) : v));
out(10, 4, 12);                          // 4 readings = 1 h
out(150, 10, k => (k === 5 ? 40 : 7));   // 10 readings = 2.5 h, peak 40
sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, '21201', 3)").run(T[98]);   // right before the gap
sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, '21201', 5)").run(T[100]);  // right after it - a new outage

const h = await zipHistory(env, "21201");
check("every reading counted", h.readings === T.length, h.readings);
check("outages: separate stretches; a gap in the archive splits one", h.outages === 4, h.outages);
check("longest: 2.5 h with its peak", h.longest && h.longest.hours === 2.5 && h.longest.peak === 40, h.longest);
check("worst reading: 40", h.worst && h.worst.outages === 40, h.worst);
check("hours without power add up (1 + 2.5 + 0.25 + 0.25)", h.hours_out === 4, h.hours_out);
check("daily: one entry per Maryland day, worst reading each", h.daily.length >= 3 && Math.max(...h.daily.map(d => d.max)) === 40, h.daily);
check("recent: newest first", h.recent[0].start > h.recent[h.recent.length - 1].start);
check("a quiet ZIP: no outages, still its readings", (await zipHistory(env, "20601")).outages === 0 && (await zipHistory(env, "20601")).readings === T.length);
check("empty archive -> zeros, no crash", summarize("21201", [], []).readings === 0);
check("ZIP check: Maryland only", isZip("21201") && isZip("20601") && !isZip("20001") && !isZip("2120") && !isZip("abcde"));

const get = async (path, init) => W.fetch(new Request("https://ls.test" + path, init), env, { waitUntil: () => {} }, async () => new Response("[]"));
let r = await get("/history/21201"), body = await r.text();
check("history page: title, numbers, chart, sign-up", r.status === 200 && body.includes("Power outage history · ZIP 21201") && body.includes("<svg") && body.includes('action="https://ls.test/access"') && body.includes(">4<"), body.slice(0, 200));
check("history page: says it's new and credits the state", body.includes("The history is new") && body.includes("State of Maryland"));
check("no doubled dot in the footer when there's no live check", !body.includes("· ·"));
sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, '21224', 1)").run(T[20]);
const one = await (await get("/history/21224")).text();
check("one customer is 'customer', not 'customers'", one.includes("1 customer") && !one.includes("1 customers"), one.match(/1 customers?[^<]{0,30}/g));
check("?zip= works too", (await (await get("/history?zip=21201")).text()).includes("ZIP 21201"));
check("not a Maryland ZIP -> the ask form", (await (await get("/history/20001")).text()).includes("isn't a Maryland ZIP code"));
r = await get("/api/history?zip=21201"); const j = await r.json();
check("JSON: the same summary, with units and credit", j.outages === 4 && j.unit === "customers without power" && /Maryland/.test(j.credit), j);
check("JSON: bad ZIP -> 400", (await get("/api/history?zip=99999")).status === 400);
check("the ZIP page links to its history", (await (await get("/zip?zip=21201")).text()).includes("/history/21201"));

const post = fields => get("/access", { method: "POST", body: new URLSearchParams(fields) });
r = await post({ email: "Someone@Example.com", use: "generator installs", zip: "21201" });
check("sign-up: thanks", r.status === 200 && (await r.text()).includes("Thanks"));
let rows = sql.prepare("SELECT * FROM access_requests").all();
check("sign-up kept: email lowercased, what for, only 3 ZIP digits", rows.length === 1 && rows[0].email === "someone@example.com" && rows[0].use === "generator installs" && rows[0].zip3 === "212", rows);
await post({ email: "someone@example.com", use: "again" });
check("the same email twice is kept once", sql.prepare("SELECT count(*) n FROM access_requests").get().n === 1);
r = await post({ email: "not-an-email", use: "x" });
check("a bad email: says so, keeps nothing", r.status === 400 && (await r.text()).includes("doesn't look right") && sql.prepare("SELECT count(*) n FROM access_requests").get().n === 1);
r = await post({ email: "bot@example.com", website: "http://spam.test" });
check("a bot (hidden field filled): thanked, nothing kept", r.status === 200 && sql.prepare("SELECT count(*) n FROM access_requests").get().n === 1);
check("readSignup: a script tag in 'use' is just text (escaped on output)", readSignup(new URLSearchParams({ email: "a@example.com", use: "<script>" })).use === "<script>");
check("owner list: needs the key", (await get("/access/list")).status === 403);
r = await get("/access/list", { headers: { authorization: "Bearer made-up-key" } });
check("owner list: with the key", (await r.json()).signups.length === 1);
r = await get("/archive/status", { headers: { authorization: "Bearer made-up-key" } });
check("archive status: the sign-up count for the owner", ((await r.json()).signups || {}).count === 1);
check("GET /access: the form", (await (await get("/access?zip=21201")).text()).includes("Request access"));
check("about page: says what the sign-up keeps", (await (await get("/about")).text()).includes("keeps the email you give it"));

// (Dec 4) a county's history: "outage" = 1% or 1,000 customers out; the state's spelling of the area is matched loosely
const C0 = 400000;
for (const [i, t] of T.entries()) {
  const out = i >= 40 && i < 52 ? (i === 45 ? 9000 : 5000) : i >= 200 && i < 204 ? 1200 : 300;   // 3 h at 5,000 (peak 9,000), 1 h at 1,200
  sql.prepare("INSERT INTO outage_county (ts_utc, area, outages, customers) VALUES (?, 'Montgomery', ?, ?)").run(t, out, C0);
  sql.prepare("INSERT INTO outage_county (ts_utc, area, outages, customers) VALUES (?, 'Prince Georges', 0, 300000)").run(t);
}
const { countyHistory, countySummary } = await import("../src/history.js");
const { findCounty } = await import("../src/counties.js");
const ch = await countyHistory(env, findCounty("montgomery"));
check("county: two outages at the notable level, the usual few out don't count", ch.outages === 2, ch.outages);
check("county: longest 3 h, worst 9,000 (2.3%)", ch.longest && ch.longest.hours === 3 && ch.worst.outages === 9000 && ch.worst.percent === 2.3, [ch.longest, ch.worst]);
check("county: typical reading 300 out, customers 400,000", ch.typical_out === 300 && ch.customers === C0, [ch.typical_out, ch.customers]);
check("county: the state's 'Prince Georges' matches prince-georges", (await countyHistory(env, findCounty("prince-georges"))).readings === T.length);
check("county: no rows -> zeros", countySummary("x", "X", []).readings === 0);
let cp = await (await get("/history/county/montgomery")).text();
check("county history page: title, stats, chart, ZIP box, sign-up", cp.includes("Power outage history · Montgomery County") && cp.includes("<svg") && cp.includes("A ZIP code in Montgomery County") && cp.includes("Request access") && cp.includes("(2.3%)"), cp.slice(0, 200));
check("unknown county -> the ask page with county links", (await (await get("/history/county/narnia")).text()).includes("By county"));
const cj = await (await get("/api/history?county=montgomery")).json();
check("county JSON: the summary and what 'outage' means", cj.outages === 2 && /1%/.test(cj.outage_means), cj);
check("county JSON: unknown -> 404", (await get("/api/history?county=narnia")).status === 404);
// (Dec 4) hardest-hit ZIPs in a county: 21201 is Baltimore City's; Montgomery's made-up ZIP rows
const { rankZips } = await import("../src/history.js");
const rk = rankZips(T, [{ ts_utc: T[1], zip: "21209", outages: 4 }, { ts_utc: T[2], zip: "21209", outages: 6 }, { ts_utc: T[9], zip: "21210", outages: 2 }],
                    [["21209", "Darnestown"], ["21210", "Gaithersburg"], ["20850", "Rockville"]], { "21209": "GAITHERSBURG" });
check("ranked by hours without power; the state's name wins, tidied", rk[0].zip === "21209" && rk[0].place === "Gaithersburg" && rk[0].hours_out === 0.5 && rk[1].zip === "21210" && rk[2].hours_out === 0, rk);
sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, '20850', 3)").run(T[30]);
const cz = await (await get("/history/county/montgomery")).text();
check("county page: the hardest-hit table, linked ZIPs, the quiet count", cz.includes("Hardest-hit ZIP codes") && cz.includes('href="https://ls.test/history/20850"') && /more ZIP codes? in Montgomery County had no outages/.test(cz), cz.match(/Hardest-hit[\s\S]{0,300}/));
const czj = await (await get("/api/history?county=prince-georges")).json();
check("county JSON carries the ZIP list", Array.isArray(czj.zips) && czj.zips.length > 20, (czj.zips || []).length);
check("under an hour reads as minutes, not '0.3 h'", !/>0\.\d h</.test(cz) && !/>0\.\d h</.test(await (await get("/history/21201")).text()));
check("no outages reads 0 h, not 15 min", (await (await get("/history/20601")).text()).includes(">0 h<"));
const cpage = await (await get("/county/frederick")).text();
check("every county page links its history and has the ZIP box", cpage.includes("/history/county/frederick") && cpage.includes("Or a ZIP code"), cpage.slice(0, 300));
// (Dec 4) agents: the two history tools over MCP, and the typical (median) outage length
const mcpCall = async (name, args) => (await (await get("/mcp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) })).json()).result;
let m = await mcpCall("get_zip_history", { zip: "21201" });
check("MCP get_zip_history: outages, typical length, the page link", !m.isError && /4 outages/.test(m.content[0].text) && /typical outage lasted/.test(m.content[0].text) && /history\/21201/.test(m.content[0].text), m.content && m.content[0].text);
m = await mcpCall("get_county_history", { county: "Montgomery" });
check("MCP get_county_history: notable outages, hardest-hit ZIPs, link", !m.isError && /2 notable outages/.test(m.content[0].text) && /Hardest-hit ZIPs: 208/.test(m.content[0].text) && /history\/county\/montgomery/.test(m.content[0].text), m.content && m.content[0].text);
check("MCP history: a bad ZIP is an error that says why", (await mcpCall("get_zip_history", { zip: "90210" })).isError);
check("typical outage = the median length, to the quarter hour (0.25, 0.25, 1, 2.5 -> 0.625 -> 0.75)", (await zipHistory(env, "21201")).typical_hours === 0.75, (await zipHistory(env, "21201")).typical_hours);
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("HISTORY TESTS FAILED"); process.exit(1); }
