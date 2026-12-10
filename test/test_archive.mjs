// The outage archive on made-up feed rows and an in-memory SQLite standing in for D1. node test/test_archive.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { utcOf, setId, shape, rebuild, changes, statements, collect, status, feedUrl, pull } from "../src/archive.js";
import { fetchAll } from "../src/sources.js";
import W from "../src/worker.js";
let pass = 0, fail = 0;
const dec = u => decodeURIComponent(String(u).replace(/\+/g, " "));   // URLSearchParams writes spaces as +
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };

// times: Maryland clock -> UTC (EST and EDT), unreadable -> ""
check("EST stamp to UTC", utcOf("2026-12-03T00:16:05.000") === "2026-12-03T05:16:05Z", utcOf("2026-12-03T00:16:05.000"));
check("EDT stamp to UTC", utcOf("2026-07-04T12:00:00.000") === "2026-07-04T16:00:00Z", utcOf("2026-07-04T12:00:00.000"));
check("spring-forward gap hour is unreadable, not guessed", utcOf("2026-03-08T02:30:00.000") === "");
check("junk stamp", utcOf("yesterday") === "");
check("set ids are stable and order-free once sorted", setId(["20601", "21201"]) === setId(["20601", "21201"]) && setId(["20601"]) !== setId(["20602"]) && /-2$/.test(setId(["a", "b"])));
check("feed url asks from a time on, oldest first", dec(feedUrl("zip", "2026-12-03T00:16:05")).includes("dt_stamp >= '2026-12-03T00:16:05'") && feedUrl("county").includes("uxq4-6wxf"));

// made-up readings: 3 times; ZIP lists change between readings; the last reading is missing from the ZIP feed
const T = ["2026-12-01T10:01:05.000", "2026-12-01T10:16:05.000", "2026-12-01T10:31:05.000"];
const AREAS = ["Montgomery", "Prince Georges", "Allegany"];
const C = T.flatMap((t, i) => AREAS.map((a, j) => ({ area: a, outages: String(i * j * 7), customers: "1000", percent_out: "0", dt_stamp: t, uid: t + a })));
const ZL = [{ "20850": 0, "20901": 12, "21201": 0 }, { "20850": 3, "20901": 0, "21201": 0, "20601": 40 }];
const Z = ZL.flatMap((m, i) => Object.entries(m).map(([z, o]) => ({ area: z, outages: String(o), dt_stamp: T[i], uid: T[i] + z })));
const s = shape(C, Z);
check("one row per reading, statuses right", s.times.map(t => t.status).join() === "ok,ok,county_only", s.times);
check("every county row kept (zeros too)", s.county.length === 9 && s.county.some(r => r.outages === 0));
check("only ZIPs with outages are stored", s.zip.length === 3 && s.zip.every(r => r.outages > 0), s.zip);
check("a ZIP set per distinct list", Object.keys(s.sets).length === 2 && s.times[2].set_id === null);
const back = rebuild(s.times, s.sets, s.zip);
const want = Object.fromEntries(ZL.map((m, i) => [utcOf(T[i]), m]));
check("implied zeros rebuild the state's readings exactly", JSON.stringify(back) === JSON.stringify(Object.fromEntries(Object.entries(want).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).sort())]))), back);
check("bad rows skipped (no stamp, not a ZIP)", shape([{ area: "X" }], [{ area: "ABCDE", outages: "4", dt_stamp: T[0] }]).zip.length === 0);
check("4-digit ZIP from a number gets its leading zero", shape([], [{ area: "6120", outages: "1", dt_stamp: T[0] }]).zip[0].zip === "06120");

// changes between a stored reading and a re-read
const s2 = shape(C.map(r => r.area === "Allegany" && r.dt_stamp === T[1] ? { ...r, outages: "99" } : r), Z.filter(r => !(r.area === "20601")));
const ch = changes(s, s2);
check("changes: a changed county count, a vanished ZIP, a changed ZIP set", ch.some(c => c.what === "county" && c.key === "Allegany" && c.new === "99/1000") &&
      ch.some(c => c.what === "zip" && c.key === "20601" && c.new === null) && ch.some(c => c.what === "zip_set"), ch);
check("no changes for the same data", changes(s, shape(C, Z)).length === 0);

// against SQLite (D1 stand-in) - the schema file is the real one
const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const stmt = (q, args) => ({ q, args, run: async () => sql.prepare(q).run(...args), first: async () => sql.prepare(q).get(...args) ?? null,
                             all: async () => ({ results: sql.prepare(q).all(...args) }) });
const DB = { prepare: q => ({ bind: (...a) => stmt(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }),
             batch: async list => { sql.exec("BEGIN"); try { for (const x of list) sql.prepare(x.q).run(...x.args); sql.exec("COMMIT"); } catch (e) { sql.exec("ROLLBACK"); throw e; } } };
const env = { DB };
const count = t => sql.prepare(`SELECT count(*) n FROM ${t}`).get().n;

let feed = { county: [], zip: [] }, calls = [];
const fetcher = async u => { calls.push(dec(u)); const rows = u.includes("uxq4-6wxf") ? feed.county : feed.zip;
  const since = (/dt_stamp >= '([^']+)'/.exec(dec(u)) || [])[1] || "";
  return new Response(JSON.stringify(rows.filter(r => r.dt_stamp.slice(0, 19) >= since))); };

check("empty archive: the Worker waits for the backfill, fetching nothing", (await collect(env, { fetcher })).status === "waiting" && calls.length === 0);
// backfill = the first two readings, as the PC script writes them
const first = shape(C.filter(r => r.dt_stamp !== T[2]), Z);
for (const [q, a] of statements(first)) sql.prepare(q).run(...a);
check("backfill rows", count("outage_time") === 2 && count("outage_county") === 6 && count("outage_zip") === 3 && count("zip_set") === 2);
for (const [q, a] of statements(first)) sql.prepare(q).run(...a);
check("backfill is safe to run twice", count("outage_county") === 6 && count("outage_zip") === 3);

// hourly pull: the newest complete reading is read again; the state has since changed it; a new reading arrives (ZIPs not yet)
feed = { county: C.map(r => r.area === "Allegany" && r.dt_stamp === T[1] ? { ...r, outages: "99" } : r), zip: Z.filter(r => r.area !== "20601") };
calls = [];
let r = await collect(env, { fetcher });
check("pull asks from the newest complete reading", r.status === "ok" && calls.every(c => c.includes(`dt_stamp >= '${T[1].slice(0, 19)}'`)), calls);
check("pull adds the new reading (county only for now)", r.readings === 1 && sql.prepare("SELECT status FROM outage_time WHERE ts_src = ?").get(T[2].slice(0, 19)).status === "county_only");
check("the change is kept (newest) and logged", sql.prepare("SELECT outages FROM outage_county WHERE area='Allegany' AND ts_utc=?").get(utcOf(T[1])).outages === 99 &&
      sql.prepare("SELECT count(*) n FROM outage_fix WHERE what='county' AND key='Allegany'").get().n === 1, sql.prepare("SELECT * FROM outage_fix").all());
check("a ZIP that dropped out of the re-read is gone and logged", !sql.prepare("SELECT 1 x FROM outage_zip WHERE zip='20601'").get() &&
      sql.prepare("SELECT count(*) n FROM outage_fix WHERE what='zip' AND key='20601'").get().n === 1);
// the ZIPs for the newest reading arrive late: a fill, not a change
feed.zip = [...feed.zip, { area: "20901", outages: "5", dt_stamp: T[2] }, { area: "21201", outages: "0", dt_stamp: T[2] }];
const fixesBefore = count("outage_fix");
r = await collect(env, { fetcher });
// note: the newest complete reading is still T[1], so T[2] is re-read and completed
check("late ZIPs complete the reading without logging a change", sql.prepare("SELECT status FROM outage_time WHERE ts_src = ?").get(T[2].slice(0, 19)).status === "ok" &&
      count("outage_fix") === fixesBefore && sql.prepare("SELECT outages FROM outage_zip WHERE ts_utc=? AND zip='20901'").get(utcOf(T[2])).outages === 5, sql.prepare("SELECT * FROM outage_fix").all());
// (Dec 3: the account hit D1's free daily write limit) an unchanged re-read reading is not written again
let writes = 0; const realBatch = DB.batch; DB.batch = async list => { writes += list.length; return realBatch(list); };
r = await collect(env, { fetcher });
DB.batch = realBatch;
check("nothing new: no rows added, nothing logged as changed", r.status === "ok" && count("outage_time") === 3 && count("outage_fix") === fixesBefore, r);
check("an unchanged re-read writes nothing", writes === 0, writes);
// the state's feed is down: logged as failed, nothing lost
r = await collect(env, { fetcher: async () => new Response("err", { status: 503 }) });
check("a failed pull is recorded and keeps what was stored", r.status === "failed" && count("outage_time") === 3 &&
      sql.prepare("SELECT status FROM collector_runs ORDER BY rowid DESC LIMIT 1").get().status === "failed");

// a full page that ends partway through a reading drops that reading (the next run reads it whole)
{ const { pull } = await import("../src/archive.js");
  const rows = [{ area: "1", dt_stamp: "a" }, { area: "2", dt_stamp: "b" }, { area: "3", dt_stamp: "b" }];
  const got = await pull("zip", "", async () => new Response(JSON.stringify(rows)), 3);
  const got2 = await pull("zip", "", async () => new Response(JSON.stringify(rows)), 10);
  check("a cut-off reading is dropped only when the page was full", got.length === 1 && got2.length === 3, [got.length, got2.length]); }

// status: span, gaps, behind
sql.prepare("INSERT INTO outage_time VALUES ('2026-12-01T20:00:00Z', 'x', NULL, 'county_only')").run();
const st = await status(env, new Date("2026-12-02T08:00:00Z"));
check("status: readings, span, partial, a gap found, hours behind", st.readings === 4 && st.first === utcOf(T[0]) && st.partial === 1 && st.gaps.length === 1 && st.hours_behind === 12 && st.runs.length >= 4, st);

// the Worker's doors: owner-only status, and the hourly trigger runs the pull
const call = (path, init) => W.fetch(new Request("https://localsig.test" + path, init), { ...env, STATS_KEY: "k" }, { waitUntil() {} }, fetcher);
check("/archive/status needs the owner's key", (await call("/archive/status")).status === 403);
const ok = await call("/archive/status", { headers: { authorization: "Bearer k" } });
check("/archive/status with the key", ok.status === 200 && (await ok.json()).readings === 4);
let waited = null;
await W.scheduled({}, { ...env }, { waitUntil: p => (waited = p) }, fetcher);
check("the hourly trigger runs the pull", waited && typeof waited.then === "function" && ((await waited) || {}).status !== undefined);

// (Dec 10) the state portal's app token goes in X-App-Token when set, and only to opendata.maryland.gov
{ const seen = []; const f = async (u, o) => { seen.push([u, (o && o.headers) || {}]); return new Response("[]"); };
  await pull("zip", "2026-12-09T00:00:00", f, 2000, "tok123");
  check("pull sends the app token when set", seen[0][1]["X-App-Token"] === "tok123");
  seen.length = 0; await pull("zip", "2026-12-09T00:00:00", f);
  check("pull without a token sends no token header", !("X-App-Token" in seen[0][1]));
  seen.length = 0; await fetchAll(f, { appToken: "tok123", timeoutMs: 500 }).catch(() => null);
  const md = seen.filter(([u]) => u.startsWith("https://opendata.maryland.gov/")), other = seen.filter(([u]) => !u.startsWith("https://opendata.maryland.gov/"));
  check("live fetch: token only to the state portal", md.length > 0 && md.every(([, h]) => h["X-App-Token"] === "tok123") && other.every(([, h]) => !("X-App-Token" in h))); }
{ const seen = []; const f = async (u, o) => { const h = (o && o.headers) || {}; seen.push(h); return h["X-App-Token"] ? new Response('{"code":"permission_denied","error":true,"message":"Invalid app_token specified"}', { status: 403, headers: { "content-type": "application/json" } }) : new Response("[]"); };
  const rows = await pull("zip", "2026-12-09T00:00:00", f, 2000, " bad \n");
  check("a rejected token: the pull tries again without it and still gets the rows; the token is trimmed", Array.isArray(rows) && seen.length === 2 && seen[0]["X-App-Token"] === "bad" && !("X-App-Token" in seen[1])); }
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("ARCHIVE TESTS FAILED"); process.exit(1); }
