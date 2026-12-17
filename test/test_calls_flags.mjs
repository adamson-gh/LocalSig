// (Dec 17, owner: "Yes") who a logged row was (r, nc, cr, pr) is worked out when it's logged, by the same SQL the counts used, and
// /stats counts those - the totals must match the old way, row for row. Real SQLite in memory. node test/test_calls_flags.mjs
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { logCall, FLAG_SET, stats } from "../src/log.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 400)); } };
const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const D1 = { prepare: q => { const st = sql.prepare(q); let a = []; const o = { bind: (...x) => { a = x; return o; },
  run: async () => st.run(...a), first: async () => st.get(...a) || null, all: async () => ({ results: st.all(...a) }) }; return o; } };
const env = { DB: D1, STATS_KEY: "k" };
const rows = [
  { kind: "seen", ua: "browser", tool: "home" }, { kind: "seen", ua: "browser", tool: "ready", county: "montgomery" },
  { kind: "page", ua: "Mozilla/5.0 (compatible; Googlebot/2.1)", tool: "zip" }, { kind: "page", ua: "Claude-User", tool: "county" },
  { kind: "mcp_call", ua: "python-httpx", client: "mcpbeat 0.1", tool: "get_status" }, { kind: "mcp_call", ua: "node", client: "Cursor", tool: "check" },
  { kind: "api", ua: "browser", tool: "where" }, { kind: "api", ua: "curl", tool: "where" }, { kind: "page", ua: "localsig-self-test", tool: "home" },
  { kind: "seen", ua: "localsig-owner", tool: "home" }, { kind: "page", ua: "auto-burst", tool: "zip" }, { kind: "seen", ua: "BrickBlueBot/0.1", tool: "home" },
  { kind: "click", ua: "browser", tool: "tile" }, { kind: "mcp_init", ua: "node", client: "hostedmcp-liveness 1" }, { kind: "seen", ua: "Claude-User", tool: "zip" }];
for (const r of rows) logCall(env, null, r);
await new Promise(res => setTimeout(res, 20));
check("every logged row has its four answers", sql.prepare("SELECT count(*) n FROM calls WHERE r IS NULL OR nc IS NULL OR cr IS NULL OR pr IS NULL").get().n === 0 && sql.prepare("SELECT count(*) n FROM calls").get().n === rows.length);
// the old way: the same expressions computed now over the rows -> must equal what was kept
sql.exec("CREATE TABLE redo AS SELECT * FROM calls");
sql.exec(`UPDATE redo SET ${FLAG_SET}`);
const diff = sql.prepare("SELECT count(*) n FROM calls c JOIN redo d ON c.id = d.id WHERE c.r <> d.r OR c.nc <> d.nc OR c.cr <> d.cr OR c.pr <> d.pr").get().n;
check("kept answers = the old SQL, row for row", diff === 0, diff);
check("the sorting is right on its face: browsers' seen real, Googlebot a crawler, mcpbeat a probe, the owner not counted",
  (() => { const g = (w) => sql.prepare("SELECT r, nc, cr, pr FROM calls WHERE " + w).get(); return g("ua = 'browser' AND tool = 'home'").r === 1 && g("ua LIKE '%Googlebot%'").cr === 1 && g("client = 'mcpbeat 0.1'").pr === 1 && g("ua = 'localsig-owner'").nc === 0; })());
const res = await stats(new Request("https://ls.test/stats?days=7", { headers: { authorization: "Bearer k" } }), env, (o, s) => new Response(JSON.stringify(o), { status: s || 200 }));
const j = await res.json();
check("stats read with the kept answers: no failed queries, real counts and the daily bars there", j._failed_n === 0 && j.real_questions > 0 && (j.by_hour || []).length > 0 && j.crawl_total >= 1 && j.probe_calls >= 1, JSON.stringify({ f: j._failed, r: j.real_questions, h: j.by_hour, c: j.crawl_total, p: j.probe_calls }));
const bad = { prepare: () => ({ bind: () => ({ all: async () => { throw new Error("D1_ERROR: overloaded"); }, first: async () => { throw new Error("x"); } }) }) };
const j2 = await (await stats(new Request("https://ls.test/stats", { headers: { authorization: "Bearer k" } }), { DB: bad, STATS_KEY: "k" }, o => new Response(JSON.stringify(o)))).json();
check("a failed count is null (couldn't read), not 0", j2.real_questions === null && j2.by_hour === null && j2._failed_n > 0, JSON.stringify(j2).slice(0, 200));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("CALLS FLAGS TESTS FAILED"); process.exit(1); }
