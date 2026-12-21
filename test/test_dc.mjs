// (Dec 21, owner) DC's approved terms and failover: one stored read every 15 minutes, 2,000 records a call at most, the credit, Pepco for
// reports, the last good numbers with their age, errors logged and never a zero. Made-up copies, no network. node test/test_dc.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import W from "../src/worker.js";
import { SRC, fetchAll, parseDc, dcStamp, frozenSince } from "../src/sources.js";
import { collectDc, readDc, liveDc, dcOld, ageOf } from "../src/dc.js";
import { forZip, forCounty } from "../src/signals.js";
import { status } from "../src/alerts.js";
import { judge } from "../src/health.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(typeof got === "string" ? got : JSON.stringify(got)).slice(0, 400)); } };
const db = () => { const sql = new DatabaseSync(":memory:"); sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
  const st = (q, a) => ({ run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
  return { sql, env: { DB: { prepare: q => ({ bind: (...a) => st(q, a), ...st(q, []) }), batch: async l => { for (const s of l) await s.run(); } } } }; };
const MIN = 6e4, now = Math.floor(Date.now() / 9e5) * 9e5;
const skew = ms => { const d = new Date(ms).toLocaleString("sv-SE", { timeZone: "America/New_York" }).replace(" ", "T"); return ms + (ms - Date.parse(d + "Z")); };   // the layer's stamp: UTC clock time kept as Eastern
const reply = (rows, at) => async () => new Response(JSON.stringify({ features: rows.map(([ZIP, CUST_AFFECT]) => ({ attributes: { ZIP, CUST_AFFECT, TOT_ZIP_CUSTS: 1000, KUBRA_TIMESTAMP: skew(at) } })) }));
const text = o => async () => new Response(o);

check("one call asks for 2,000 records at most, from the approved layer", /DCGIS_APPS\/PepcoPowerOutages2020\/MapServer\/1\/query/.test(SRC.dc.url) && +/resultRecordCount=(\d+)/.exec(SRC.dc.url)[1] <= 2000);
check("the credit, word for word", SRC.dc.credit === "Data retrieved from Open Data DC catalog (https://opendata.dc.gov)");
check("the layer's stamp runs 5 hours ahead in winter, 4 in summer: put right", dcStamp(1797886806000, Date.parse("2026-12-21T16:04:00Z")) === "2026-12-21T11:00" && dcStamp(Date.parse("2026-07-01T20:00:00Z"), Date.parse("2026-07-01T16:05:00Z")) === "2026-07-01T12:00");
check("a stamp DC has since fixed is used as it is", dcStamp(Date.parse("2026-12-21T16:00:00Z"), Date.parse("2026-12-21T16:04:00Z")) === "2026-12-21T11:00");

// every way it can fail: logged, nothing stored, the last good reading kept
const bad = { "no answer": async () => { throw new Error("down"); }, "HTTP 500": async () => new Response("x", { status: 500 }), "a web page": text("<html>moved</html>"), "an ArcGIS error": text('{"error":{"code":400,"message":"Invalid URL"}}'),
  "a renamed column": text('{"features":[{"attributes":{"ZIPCODE":"20020","CUSTOMERS":9}}]}'), "an empty count": text('{"features":[{"attributes":{"ZIP":"20020","CUST_AFFECT":null}}]}'), "a cut-off list": text('{"features":[],"exceededTransferLimit":true}'),
  "an empty list": text('{"features":[]}'), "no reply in time": () => new Promise(() => {}) };
for (const [k, f] of Object.entries(bad)) {
  const { sql, env } = db();
  await collectDc(env, { fetcher: reply([["20020", 46], ["20001 20002 20004", 12]], now - 60 * MIN), now: now - 60 * MIN });
  const r = await collectDc(env, { fetcher: f, now, timeoutMs: 50 });
  const run = sql.prepare("SELECT status, detail FROM collector_runs WHERE name = 'dc' ORDER BY ts DESC").get();
  const d = await readDc(env, now);
  check(`${k}: logged, not stored, the last good numbers kept with their time`, r.error && !r.v && run.status !== "ok" && run.detail && sql.prepare("SELECT count(*) n FROM dc_time").get().n === 1 && d.v.total.out === 58 && d.v.zips["20002"].out === 12 && d.stale_at, { r, run, d });
}
{ const { env } = db(); await collectDc(env, { fetcher: bad["no answer"], now });
  check("never read and down: can't read, not zero", (await readDc(env, now)).error === "no reading yet"); }

// an empty list: no outages only once four reads in a row agree
{ const { sql, env } = db(); const t = i => now + i * 15 * MIN;
  await collectDc(env, { fetcher: reply([["20020", 5]], t(0)), now: t(0) });
  const got = []; for (const i of [1, 2, 3, 4, 5]) got.push(!!(await collectDc(env, { fetcher: bad["an empty list"], now: t(i) })).v);
  check("an empty list is believed on the fourth read in a row, then stays believed", got.join() === "false,false,false,true,true" && (await readDc(env, t(5))).v.total.out === 0, got); }

// age and freezing
{ const { env } = db(); await collectDc(env, { fetcher: reply([["20020", 5]], now), now });
  check("one missed read: still current; two: the last good, with its time", !dcOld({ dc: await readDc(env, now + 30 * MIN) }) && dcOld({ dc: await readDc(env, now + 45 * MIN) }));
  check("two days on, the numbers are still kept", (await readDc(env, now + 48 * 60 * MIN)).v.total.out === 5);
  for (let i = 1; i <= 13; i++) await collectDc(env, { fetcher: reply([["20020", 5]], now), now: now + i * 15 * MIN });
  const z = await readDc(env, now + 13 * 15 * MIN);
  check("answering but Pepco's time unmoved for 3 hours: said, from when it stopped", z.frozen_at && !z.stale_at, z); }
{ const { env } = db(); for (let i = 0; i <= 13; i++) await collectDc(env, { fetcher: reply([["20020", 5]], now + i * 15 * MIN), now: now + i * 15 * MIN });
  check("the same count with a moving time isn't frozen", !(await readDc(env, now + 13 * 15 * MIN)).frozen_at); }

// what people, agents and alerts get from old numbers
const md = async u => u.includes("opendata") ? new Response('[{"area":"Montgomery","outages":"9","customers":"391084","percent_out":"0.002","dt_stamp":"2026-01-01T08:31:00.000"}]') : new Response('{"features":[]}');
const snapOf = dc => fetchAll(md, { dc });
const mk = async (rows, ago) => { const { env } = db(); await collectDc(env, { fetcher: reply(rows, now - ago), now: now - ago }); return snapOf(() => readDc(env, now)); };
const old = await mk([["20020", 46]], 2 * 60 * MIN), live = await mk([["20020", 46]], 0), oldZero = { ...old, dc: { ...old.dc, v: { zips: {}, total: { ...old.dc.v.total, out: 0, percent: 0 } } } };
const z20 = forZip("20020", old), z11 = forZip("20011", old), cz = forCounty("dc", oldZero);
check("old numbers, API and agents: the count, its age, Pepco only, the credit", /^46 customers without power/.test(z20.answer) && /last good numbers, 2 hours old/.test(z20.answer) && z20.last_good_reading && z20.report.length === 1 && z20.report[0].name === "Pepco" && z20.credit === SRC.dc.credit && /call Pepco/.test(z20.note), z20);
check("a ZIP with none out in an old reading: not 'right now'", !/right now\.$|right now\. T/.test(z11.answer.replace(/DC's feed isn't updating right now\./, "")) && /last good reading/.test(z11.answer), z11.answer);
check("an old zero never says all clear", cz.status === "can't tell" && forCounty("dc", live).status !== "can't tell", cz.answer);
check("current numbers: no age, a Maryland ZIP unchanged", !forZip("20020", live).age && forZip("21201", live).report.length === 7 && !forZip("21201", live).note);
check("alerts: DC down or old changes nothing (no false 'Power back')", status({ kind: "zip", key: "20020" }, old) === null && status({ kind: "county", key: "dc" }, old) === null && status({ kind: "zip", key: "20020" }, await snapOf(async () => ({ error: "HTTP 500" }))) === null && status({ kind: "zip", key: "20020" }, live).out === true);
check("old DC numbers aren't mixed in with Maryland's live ones", !old.zips.v["20020"] && !old.outages.v.dc && live.zips.v["20020"].out === 46);
check("a stuck Maryland feed is still noticed while DC's moves", frozenSince(live) === "2026-01-01T08:31");

// the pages, through the site's own path (stored readings; no visit reads DC)
{ const real = globalThis.fetch, asked = []; globalThis.fetch = async u => { asked.push(String(u)); return md(String(u)); };
  const pageOf = async (env, p) => (await (await W.fetch(new Request("https://localsignals.org" + p), env, { waitUntil: () => {} })).text());
  const now2 = Date.now(), mkEnv = async (rows, ago) => { const { env } = db(); await collectDc(env, { fetcher: reply(rows, now2 - ago), now: now2 - ago }); return env; };
  const o = await mkEnv([["20020", 46], ["20001 20002 20004", 12]], 3 * 36e5), l = await mkEnv([["20020", 46], ["20001 20002 20004", 12]], 0), oz = await mkEnv([["20020", 0]], 3 * 36e5);
  for (const p of ["/county/dc", "/zip/20020"]) { const h = await pageOf(o, p);
    check(`${p}, feed down: the age, Pepco to report, the numbers kept`, /DC's outage feed isn't answering right now\. Outage numbers here are the last good ones, from [^<]+\(3 hours ago\)/.test(h) && /report it to Pepco: <a href="tel:18777372662">/.test(h) && /46/.test(h) && /Last good reading \w{3} \w{3} \d/.test(h) && !/Updated \d/.test(h), (h.match(/class="stale"[^]{0,300}/) || ["none"])[0]); }
  for (const p of ["/county/dc", "/zip/20011"]) { const h = (await pageOf(oz, p)).replace(/<script[^]*?<\/script>/g, "");
    check(`${p}, an old zero: never 'power is on' or 'no outages reported'`, !/No outages reported|Power is on (all|across)|No, no customers|No ZIP code here has an outage/i.test(h) && /can(&#39;|')t (be )?read/i.test(h), (h.match(/No outages reported|Power is on (all|across)|No, no customers|No ZIP code here has an outage/i) || ["no can't-read line"])[0]); }
  const c = await pageOf(l, "/county/dc"), m = await pageOf(l, "/zip/21201"), a = await pageOf(l, "/about"), h = await pageOf(o, "/");
  check("current: no notice, one row naming three ZIPs counted once, share of customers", !/class="stale"[^>]*>DC/.test(c) && /58 homes out · 0\.02% of customers/.test(c) && !/82/.test((c.match(/\d+ customers without power across/) || [""])[0]), (c.match(/[^>]*homes out[^<]*/) || [""])[0]);
  check("the credit and the Pepco note on every page and About", [c, m, a].every(x => x.includes("Data retrieved from Open Data DC catalog (https://opendata.dc.gov)") && /To report an outage(?: in DC)?, call Pepco/.test(x)));
  check("a Maryland page carries no DC notice", !/DC's outage feed isn't/.test(await pageOf(o, "/zip/21201")));
  check("home: DC's row says how old it is", /3 hours old: <\/small>/.test(h));
  check("no page visit reads DC", asked.length > 0 && !asked.some(u => /dcgis/.test(u)), asked);
  globalThis.fetch = real; }
// the 15-minute job reads DC once
{ const { sql, env } = db(), asked = [], jobs = [];
  const f = async u => { asked.push(String(u)); return /dcgis/.test(String(u)) ? reply([["20020", 46]], Date.now())() : md(String(u)); };
  await W.scheduled({ cron: "*/15 * * * *", scheduledTime: Date.parse("2026-12-21T16:15:00Z") }, env, { waitUntil: p => jobs.push(p) }, f); await Promise.all(jobs);
  check("the 15-minute job: one DC read, stored and logged", asked.filter(u => /dcgis/.test(u)).length === 1 && sql.prepare("SELECT total FROM dc_time").get().total === 46 && sql.prepare("SELECT status FROM collector_runs WHERE name='dc'").get().status === "ok"); }
{ let n = 0; const f = async () => { n++; return n > 1 ? Promise.reject(new Error("down")) : reply([["20020", 7]], now)(); };
  await liveDc({ fetcher: f, now }); await liveDc({ fetcher: f, now: now + 5 * MIN }); const r = await liveDc({ fetcher: f, now: now + 20 * MIN });
  check("without a database: held 15 minutes, then the held copy with its time", n === 2 && r.v.total.out === 7 && r.stale_at); }
{ const base = { last_reading: null, runs: {}, alert_subs: 0, email_subs: 0, calls_rows: 0 }, j = t => judge({ ...base, runs: { dc: t }, dc_why: "HTTP 500" }, now).find(i => i.name === "dc");
  check("health report: an hour without a good DC read is flagged with why", j(new Date(now - 30 * MIN).toISOString()).ok && !j(new Date(now - 90 * MIN).toISOString()).ok && /HTTP 500/.test(j(new Date(now - 90 * MIN).toISOString()).detail)); }
check("ages in plain words", ageOf("2026-12-21T11:00", Date.parse("2026-12-21T16:25:00Z")) === "25 min" && ageOf("2026-12-21T11:00", Date.parse("2026-12-21T17:00:00Z")) === "1 hour" && ageOf("2026-12-18T11:00", Date.parse("2026-12-21T16:00:00Z")) === "3 days");
console.log(fail ? `${fail} failed, ${pass} passed` : `all ${pass} passed`);
process.exit(fail ? 1 : 0);
