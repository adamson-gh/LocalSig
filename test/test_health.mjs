// (Dec 9, owner: "how do we keep it auto maintained?") /health: each daily job judged late or fine; private. node test/test_health.mjs
import W from "../src/worker.js";
import { judge, LATE } from "../src/health.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 400)); } };
const now = Date.parse("2026-12-09T22:00:00Z"), ago = h => new Date(now - h * 36e5).toISOString();
const good = { last_reading: ago(0.3), reliability_computed: ago(12), runs: { water: ago(0.5), river: ago(5), forecast: ago(4), prices: ago(10) }, prices_on: true, email_errors_24h: 0, email_subs: 3, alert_subs: 2, calls_rows: 60000 };
const g = judge(good, now);
check("all fresh -> every item fine", g.every(i => i.ok), JSON.stringify(g.filter(i => !i.ok)));
const bad = judge({ ...good, last_reading: ago(5), runs: { ...good.runs, water: null }, email_errors_24h: 2, email_subs: 75 }, now);
const no = n => bad.find(i => i.name === n);
check("the archive 5 hours behind is late, and says when", !no("outage_archive").ok && /5 hours ago/.test(no("outage_archive").detail));
check("a collector that never succeeded is late", !no("water").ok && /never/.test(no("water").detail));
check("email failures and a near-full email list are flagged", !no("email").ok && !no("email_cap").ok);
check("prices aren't judged without the key", !judge({ ...good, prices_on: false, runs: { ...good.runs, prices: null } }, now).some(i => i.name === "prices"));
check("the civic line is judged by its age", judge(good, Date.parse("2027-03-01T12:00:00Z")).find(i => i.name === "civic_line").ok === false);
check("lateness limits are set for every job", ["outage_archive", "water", "river", "forecast", "prices", "reliability"].every(k => LATE[k] > 0));
const r = await W.fetch(new Request("https://ls.test/health/report"), { STATS_KEY: "k", DB: {} }, { waitUntil: () => {} });
check("private: no key -> refused", r.status === 403);
check("crawlers stay off it", /Disallow: \/health\/report/.test(await (await W.fetch(new Request("https://ls.test/robots.txt"), {}, { waitUntil: () => {} })).text()));
check("the public /health (uptime checks) still answers", (await W.fetch(new Request("https://ls.test/health"), {}, { waitUntil: () => {} })).status === 200);
// (Dec 17) every read failing used to look like "last never" everywhere - now the report says the database reads failed
{ const H = await import("../src/health.js");
  const bad = { prepare() { return { bind() { return { first: async () => { throw new Error("D1_ERROR: test failure"); } }; } }; } };
  const r = await H.health({ DB: bad }), d = r.items.find(i => i.name === "database");
  check("failing reads: a database line first, with the count and the message", r.items[0].name === "database" && !d.ok && /database reads failed/.test(d.detail) && /D1_ERROR: test failure/.test(d.detail)); }
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("HEALTH TESTS FAILED"); process.exit(1); }
