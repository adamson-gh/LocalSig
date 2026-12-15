// (Dec 4, owner: "Go") evidence records: dates in Maryland time, the gaps, the fingerprint matches the CSV byte for byte, the limits
// are always printed, one link per record - made-up readings in an in-memory SQLite standing in for D1. node test/test_evidence.mjs
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { parseRange, mdMidnight, gapsIn, readingsCsv, MAX_DAYS } from "../src/evidence.js";
import { mdDay } from "../src/history.js";
import W from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };

// ---- dates
check("midnight in Maryland: EDT and EST days", mdMidnight("2026-07-04") === "2026-07-04T04:00:00Z" && mdMidnight("2026-12-01") === "2026-12-01T05:00:00Z", [mdMidnight("2026-07-04"), mdMidnight("2026-12-01")]);
check("the fall-back day starts at EDT midnight", mdMidnight("2026-11-01") === "2026-11-01T04:00:00Z" && mdMidnight("2026-11-02") === "2026-11-02T05:00:00Z");
check("not a day -> null", mdMidnight("2026-02-30") === null && mdMidnight("Nov 1") === null);
const NOW = Date.parse("2026-12-04T20:00:00Z");
const d = parseRange("", "", NOW);
check("no dates: the last 30 days up to today", d.from === "2026-11-05" && d.to === "2026-12-04" && d.days === 30, d);
const nov = parseRange("2026-11-01", "2026-11-30", NOW);
check("November: 30 days, the extra fall-back hour counted in the span", nov.days === 30 && nov.start === "2026-11-01T04:00:00Z" && nov.end === "2026-12-01T05:00:00Z", nov);
check("future end -> error", /future/.test(parseRange("2026-12-01", "2026-12-25", NOW).error || ""));
check("reversed -> error", /after/.test(parseRange("2026-11-20", "2026-11-01", NOW).error || ""));
check(`over ${MAX_DAYS} days -> error`, /at most/.test(parseRange("2026-01-01", "2026-11-30", NOW).error || ""));
check("bad date -> error", /YYYY-MM-DD/.test(parseRange("11/01/2026", "", NOW).error || ""));

// ---- pure parts
const g = gapsIn(["2026-11-01T04:00:00Z", "2026-11-01T04:15:00Z", "2026-11-01T06:00:00Z"], "2026-11-01T04:00:00Z", "2026-11-01T06:15:00Z", NOW);
check("a missing stretch is a gap, with its length", g.length === 1 && g[0].from === "2026-11-01T04:30:00Z" && g[0].to === "2026-11-01T05:45:00Z" && g[0].hours === 1.5, g);
check("no readings at all: the whole range is one gap", gapsIn([], "2026-11-01T04:00:00Z", "2026-11-02T04:00:00Z", NOW)[0].hours === 24);
const csv = readingsCsv("zip", "21201", ["2026-11-01T04:00:00Z", "2026-11-01T04:15:00Z"], [{ ts_utc: "2026-11-01T04:15:00Z", outages: 7 }]);
check("CSV: every reading, 0 when none out", csv === "ts_utc,zip,customers_out\n2026-11-01T04:00:00Z,21201,0\n2026-11-01T04:15:00Z,21201,7\n", csv);

// ---- from the archive (same made-up readings as test_history: 3 days, 2 h gap, ZIP 21201 out 4 times, Montgomery twice)
const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const stmt = (q, args) => ({ run: async () => sql.prepare(q).run(...args), first: async () => sql.prepare(q).get(...args) ?? null, all: async () => ({ results: sql.prepare(q).all(...args) }) });
const DB = { prepare: q => ({ bind: (...a) => stmt(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }) };
const env = { DB };
const t0 = Date.parse(new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 13) + ":00:00Z");
const T = [];
for (let i = 0; i < 3 * 96; i++) if (i < 100 || i >= 108) T.push(new Date(t0 + i * 9e5).toISOString().slice(0, 19) + "Z");
for (const t of T) sql.prepare("INSERT INTO outage_time (ts_utc, ts_src, set_id, status) VALUES (?, ?, null, 'ok')").run(t, t);
const out = (from, n, v) => T.slice(from, from + n).forEach((t, k) => sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, '21201', ?)").run(t, typeof v === "function" ? v(k) : v));
out(10, 4, 12); out(150, 10, k => (k === 5 ? 40 : 7));
sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, '21201', 3)").run(T[98]);
sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, '21201', 5)").run(T[100]);
for (const [i, t] of T.entries()) {
  const v = i >= 40 && i < 52 ? (i === 45 ? 9000 : 5000) : i >= 200 && i < 204 ? 1200 : 300;
  sql.prepare("INSERT INTO outage_county (ts_utc, area, outages, customers) VALUES (?, 'Montgomery', ?, 400000)").run(t, v);
}
const get = async (path, init) => W.fetch(new Request("https://ls.test" + path, init), env, { waitUntil: () => {} }, async () => new Response("[]"));
const today = mdDay(Date.now()), from = mdDay(t0 - 864e5), q = `?from=${from}&to=${today}`;

let r = await get("/evidence?zip=21201", { redirect: "manual" });
check("a form link redirects to one link per record, with explicit dates", r.status === 302 && /\/evidence\/21201\?from=\d{4}-\d{2}-\d{2}&to=\d{4}-\d{2}-\d{2}$/.test(r.headers.get("location")), r.headers.get("location"));
r = await get("/evidence/21201?to=" + today + "&x=1", { redirect: "manual" });
check("missing from / extra keys redirect too", r.status === 302);
const j = await (await get("/evidence/21201" + q + "&format=json")).json();
check("record: 4 outages, every reading, the gap in the middle", j.summary.outages === 4 && j.readings === T.length && j.outages.length === 4 && j.gaps.list.some(x => x.hours === 2), [j.summary, j.readings, j.gaps]);
check("record: the source, credit and what 'outage' means", /State of Maryland/.test(j.source.credit) && j.source.page.startsWith("https://") && /any customers out/.test(j.outage_means));
check("record: id is the start of the SHA-256; the citation carries both and the link", j.id === j.fingerprint.value.slice(0, 12) && j.citation.includes(j.fingerprint.value) && j.citation.includes(j.links.page) && j.links.page.endsWith(q), j.citation);
check("record: limits always included - not an official certification, not one address", j.limits.some(t => /not an official/.test(t)) && j.limits.some(t => /any one address/.test(t)));
check("record JSON doesn't repeat the CSV", !("csv" in j));
const cr = await get("/evidence/21201" + q + "&format=csv");
const bytes = Buffer.from(await cr.arrayBuffer());
check("CSV download: a file, one line per reading", /attachment; filename="localsig_21201_/.test(cr.headers.get("content-disposition")) && bytes.toString().trim().split("\n").length === T.length + 1);
check("the fingerprint matches the CSV byte for byte (what certutil / shasum would show)", createHash("sha256").update(bytes).digest("hex") === j.fingerprint.value);
const j2 = await (await get("/evidence/21201" + q + "&format=json")).json();
check("same dates, same readings -> same fingerprint", j2.fingerprint.value === j.fingerprint.value);
const pg = await (await get("/evidence/21201" + q)).text();
check("page: title, summary, outages, gaps, source, fingerprint, citation, limits, print button",
  pg.includes("Power outage record · ZIP 21201") && pg.includes("<h2>Outages</h2>") && pg.includes("<h2>Gaps</h2>") && pg.includes("<h2>Source</h2>") && pg.includes(j.fingerprint.value) &&
  pg.includes("How to cite") && pg.includes("not an official record") && pg.includes("print()") && pg.includes("@media print"), pg.slice(0, 200));
check("page: today in range is said plainly", pg.includes("This range includes today"));
const cj = await (await get("/evidence/county/montgomery" + q + "&format=json")).json();
check("county record: 2 notable outages, percent at the worst", cj.summary.outages === 2 && cj.summary.worst.outages === 9000 && cj.summary.worst.percent === 2.3 && /1%/.test(cj.outage_means), cj.summary);
const ccsv = await (await get("/evidence/county/montgomery" + q + "&format=csv")).text();
check("county CSV: customers out and served", ccsv.startsWith("ts_utc,county,customers_out,customers_served\n") && ccsv.includes(",montgomery,9000,400000"));
check("bad ZIP: the form says why; JSON 404", (await (await get("/evidence/90210" + q)).text()).includes("isn't a Maryland ZIP code") && (await get("/evidence/90210" + q + "&format=json")).status === 404);
check("bad dates: the form says why; JSON 400", (await (await get("/evidence/21201?from=2026-12-01&to=2099-01-01")).text()).includes("future") && (await get("/evidence/21201?from=2026-12-01&to=2099-01-01&format=json")).status === 400);
check("the form: ZIP, county, dates", (await (await get("/evidence")).text()).includes('name="county"'));
check("history pages link their record", (await (await get("/history/21201")).text()).includes("/evidence/21201") && (await (await get("/history/county/montgomery")).text()).includes("/evidence/county/montgomery"));
// agents
const mcp = async (name, args) => (await (await get("/mcp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) })).json()).result;
let m = await mcp("get_outage_record", { zip: "21201", from, to: today });
check("MCP get_outage_record: outages, fingerprint, citation, limits", !m.isError && /4 outages/.test(m.content[0].text) && m.content[0].text.includes(j.fingerprint.value) && /Cite as/.test(m.content[0].text) && /not an official certification/.test(m.content[0].text), m.content && m.content[0].text);
check("MCP record for a county", !(await mcp("get_outage_record", { county: "Montgomery" })).isError);
check("MCP record: neither ZIP nor county -> error", (await mcp("get_outage_record", {})).isError && (await mcp("get_outage_record", { county: "Narnia" })).isError);
// (Dec 6, owner on iPhone: "print is unresponsive" and the CSV opened over the home-screen app with no way out)
check("iPhone home-screen app: Print opens the record on print.localsignals.org (a browser sheet with Share -> Print), no window.open, no copy-link steps", /matchMedia\('\(display-mode: standalone\)'\)/.test(pg) && !/window\.open\(/.test(pg) && /location\.href='https:\/\/print\.localsignals\.org'\+location\.pathname\+location\.search/.test(pg) && /else print\(\)/.test(pg) && !/Copy link<\/button>/.test(pg));
check("on the print address an iPhone sees: tap the Share icon, then Print; X goes back; no dead Print button there", /id="pn"[^>]*display:none[^>]*><b>To print:<\/b> tap the <b>Share icon<\/b>/.test(pg) && pg.includes("getElementById('pb')") && /location\.hostname==='print\.localsignals\.org'/.test(pg));
check("CSV and JSON open outside the app (Safari has a way back)", /target="_blank" href="[^"]*format=csv"/.test(pg) && /target="_blank" href="[^"]*format=json"/.test(pg));
// (Dec 6, owner: "yes" to the printing check) on paper: a QR code to the live record, a fill-in box, a fixed range for claims, one outage's record
check("print: a QR code back to this record, with its number", /<div class="printonly qr"><svg[^>]*>/.test(pg) && /Scan to open this record online/.test(pg));
check("print: a fill-in box - name, address, power company and outage report number", /<table class="fill">/.test(pg) && /outage report number/.test(pg) && /not one address/.test(pg));
check("print: the site footer stays off the paper; the summary table may break across pages", pg.includes("footer{display:none}") && !pg.includes(".card,table,tr{break-inside"));
check("a range with today: link to the same record through yesterday, for claims", new RegExp(`for an insurance claim or other proof, use <a href="[^"]*\\?from=${from}&amp;to=${mdDay(Date.now() - 864e5)}">this record through`).test(pg));
check("each outage links to a record of just its day(s)", /record for this outage<\/a>/.test(pg) && /class="noprint src" href="https:\/\/ls\.test\/evidence\/21201\?from=\d{4}-\d\d-\d\d&amp;to=\d{4}-\d\d-\d\d"/.test(pg), (pg.match(/href="[^"]*"[^>]*>record for this outage/) || [])[0]);
// (Dec 6, Glama build failed: "Cannot find package 'qrcode-generator'") the stdio server runs from git without installing
check("no top-level import of the QR library - it loads only for a printable record", !/^import [^;]*qrcode-generator/m.test(readFileSync(new URL("../src/worker.js", import.meta.url), "utf-8")));
check("llms.txt mentions records", (await (await get("/llms.txt")).text()).includes("get_outage_record"));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("EVIDENCE TESTS FAILED"); process.exit(1); }
