// (Dec 6, owner: "yes") "how long will this one last?" - past outages of similar size, already this long, begun while the county was
// similarly busy; the ZIP's own first, then Maryland-wide; nothing under 20 matches. Made-up readings in in-memory SQLite. node test/test_restore.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { storeEvents, restoreEstimate, restoreFor, busyBin, RESTORE_MIN } from "../src/reliability.js";
import { restoreLine } from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };

// ---- pure
check("busy levels: under 0.5, 0.5-2, 2-5, 5+", [0, 0.49, 0.5, 1.9, 2, 4.9, 5, 30].map(busyBin).join() === "0,0,1,1,2,2,3,3");
const calm = h => ({ hours: h, peak: 40, busy: 0.1 });
const evs = [...Array(30)].map((_, i) => calm(1 + (i % 6) * 0.5));   // 1 to 3.5 h, calm days
check("under 20 matches: nothing", restoreEstimate(evs.slice(0, RESTORE_MIN - 1), { out: 40, elapsed: 0, busy: 0.1 }) === null);
const e1 = restoreEstimate(evs, { out: 40, elapsed: 0, busy: 0.1 });
check("typical = the median length, quarter hours; none over 8 h", e1 && e1.n === 30 && e1.typical === 2.25 && e1.over8 === 0, e1);
check("size: half to double the number out now", restoreEstimate(evs, { out: 100, elapsed: 0, busy: 0.1 }) === null && restoreEstimate(evs, { out: 20, elapsed: 0, busy: 0.1 }) !== null);
check("only those that had already lasted this long", restoreEstimate(evs, { out: 40, elapsed: 3, busy: 0.1 }) === null);
check("a storm (county 6% out) isn't judged by calm days", restoreEstimate(evs, { out: 40, elapsed: 0, busy: 6 }) === null);
const storm = [...Array(24)].map((_, i) => ({ hours: i < 8 ? 12 : 4, peak: 40, busy: 7 }));
const e2 = restoreEstimate(storm, { out: 40, elapsed: 0, busy: 6 });
check("storm outages matched with storm outages: longer, 1 in 3 over 8 h", e2 && e2.typical === 4 && Math.abs(e2.over8 - 1 / 3) < 1e-9, e2);
const l = restoreLine({ ...e2, scope: "maryland" }, { name: "Montgomery County" });
check("the line: within, 1 in N, the count and what it matched on, not a promise", /usually over within 4 h of starting; 1 in 3 took over 8 h/.test(l) && /Based on 24 past outages/.test(l) && /Montgomery County had a similar share/.test(l) && /not a promise/.test(l) && /in Maryland/.test(l), l);
check("none over 8 h said; when long ones are common, no contradicting 'most took over 8 h' (owner, Dec 7)", /none took over 8 h/.test(restoreLine({ n: 20, typical: 1, over8: 0, scope: "zip" })) && !/over 8 h/.test(restoreLine({ n: 20, typical: 9, over8: 0.6, scope: "zip" })) && /usually over within 9 h of starting\./.test(restoreLine({ n: 20, typical: 9, over8: 0.6, scope: "zip" })) && /in this ZIP/.test(restoreLine({ n: 20, typical: 1, over8: 0, scope: "zip" })));

// ---- from the archive
const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const st = (q, a) => ({ run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
const DB = { prepare: q => ({ bind: (...a) => st(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }),
             batch: async xs => { for (const x of xs) await x.run(); } };
const env = { DB };
const NOW = Date.parse("2026-12-06T17:00:00Z"), t0 = NOW - 2 * 864e5, iso = t => new Date(t).toISOString().slice(0, 19) + "Z";
const T = []; for (let i = 0; i < 2 * 96; i++) T.push(iso(t0 + i * 9e5));
T.slice(10, 14).forEach(t => sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, '20850', 30)").run(t));
T.slice(100, 104).forEach(t => sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, '20850', 30)").run(t));
T.forEach((t, i) => sql.prepare("INSERT INTO outage_county (ts_utc, area, outages, customers) VALUES (?, 'Montgomery', ?, 400000)").run(t, i >= 100 && i < 110 ? 12000 : 400));
await storeEvents(env, iso(t0), iso(NOW), { rebuild: true });
const rows = sql.prepare("SELECT start, busy FROM outage_event WHERE kind = 'zip' ORDER BY start").all();
check("each ZIP outage keeps how busy its county was when it began", rows.length === 2 && rows[0].busy === 0.1 && rows[1].busy === 3, rows);

// restoreFor: own ZIP under 20 -> Maryland-wide; ongoing (ended within the hour) and stale reports left out
const add = (k, end, hours, peak, busy, flat = 0) => sql.prepare("INSERT OR REPLACE INTO outage_event (kind, k, start, end, hours, peak, flat, busy) VALUES ('zip', ?, ?, ?, ?, ?, ?, ?)").run(k, iso(Date.parse(end) - hours * 36e5), end, hours, peak, flat, busy);
// 25 made-up calm 2 h outages elsewhere + the calm one stored above from 20850
for (let i = 0; i < 25; i++) add("2" + String(1000 + i), iso(NOW - (i + 2) * 36e5), 2, 30, 0.2);
for (let i = 0; i < 5; i++) add("2" + String(1100 + i), iso(NOW - 600 * 1e3), 20, 30, 0.2);            // ended 10 minutes ago - may still be going
for (let i = 0; i < 5; i++) add("2" + String(1200 + i), iso(NOW - 5 * 36e5), 30, 30, 0.2, 200);       // stale reports
const r = await restoreFor(env, "20850", NOW, { out: 30, elapsed: 0, busy: 0.3 });
check("Maryland-wide when the ZIP has too few; still-going and stale ones left out", r && r.scope === "maryland" && r.n === 26 && r.typical === 2 && r.over8 === 0, r);
check("nothing when 20+ don't match", await restoreFor(env, "20850", NOW, { out: 30, elapsed: 0, busy: 8 }) === null);
for (let i = 0; i < 20; i++) add("20850", iso(NOW - (i + 30) * 36e5), 1, 25, 0.1);
const own = await restoreFor(env, "20850", NOW, { out: 30, elapsed: 0, busy: 0.3 });
check("the ZIP's own outages first when it has 20+", own && own.scope === "zip" && own.typical === 1, own);
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("RESTORE TESTS FAILED"); process.exit(1); }
