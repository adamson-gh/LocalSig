// (Dec 4, owner: "Yes") reliability: outages and hours with an outage, the typical (median) length, a rank against the other places,
// no grades, "early" until 6 months - made-up readings in an in-memory SQLite standing in for D1. node test/test_reliability.mjs
import { BROWSER_JS } from "../src/errors.js";   // (Dec 11) the error script also uses sendBeacon - left out of this count
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { rank, storeEvents, buildReliability, describe, daily, slugOfArea, hrsText } from "../src/reliability.js";
import W from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };

// ---- pure
const rk = rank({ a: { outages: 3, hours: 5, typical: 1 }, b: { outages: 1, hours: 1, typical: 1 } }, ["a", "b", "c", "d"], 10);
const by = Object.fromEntries(rk.map(r => [r.k, r]));
check("rank: share of the other places with more", by.a.better_hours_pct === 0 && by.b.better_hours_pct === 33 && by.c.better_hours_pct === 67 && by.c.outages === 0 && by.a.peers === 4, rk);
check("the State's area names map to counties", slugOfArea("Prince Georges") === "prince-georges" && slugOfArea("Baltimore") === "baltimore-county" && slugOfArea("Baltimore City") === "baltimore-city" && slugOfArea("Narnia") === null);
const early = describe({ days: 30, outages: 4, hours: 6, typical: 1.5, better_hours_pct: 40, better_outages_pct: 35 }, "ZIP codes");
check("under 6 months: counts for the days so far, marked early", early.early && early.outages === 4 && /in recent weeks/.test(early.text) && /early numbers, still settling\./.test(early.text) && !/30 days/.test(early.text), early.text);
const year = describe({ days: 200, outages: 4, hours: 6, typical: 1.5, better_hours_pct: 40, better_outages_pct: 35 }, "ZIP codes");
check("6 months on: per year, not early", !year.early && year.outages === 7.3 && /a year/.test(year.text) && !/early/.test(year.text), year.text);
check("no grades in the words", !/\b(grade|score|[A-F][+-]?\s*rating)\b/i.test(early.text + year.text));
check("hours read plainly", hrsText(0) === "0 hours" && hrsText(0.25) === "15 min" && hrsText(1) === "1 hour" && hrsText(2.5) === "2 hours 30 min");

// ---- from the archive: 4 days of readings
const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const st = (q, a) => ({ run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
const DB = { prepare: q => ({ bind: (...a) => st(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }),
             batch: async xs => { for (const x of xs) await x.run(); } };
const env = { DB, STATS_KEY: "made-up-key" };
const NOW = Date.parse(new Date().toISOString().slice(0, 13) + ":00:00Z"), t0 = NOW - 4 * 864e5;
const T = []; for (let i = 0; i < 4 * 96; i++) T.push(new Date(t0 + i * 9e5).toISOString().slice(0, 19) + "Z");
sql.prepare("INSERT INTO zip_set (set_id, zips) VALUES ('s1', '21201,21202,21205')").run();
for (const t of T) sql.prepare("INSERT INTO outage_time (ts_utc, ts_src, set_id, status) VALUES (?, ?, 's1', 'ok')").run(t, t);
const out = (zip, from, n, v = 5) => T.slice(from, from + n).forEach(t => sql.prepare("INSERT INTO outage_zip (ts_utc, zip, outages) VALUES (?, ?, ?)").run(t, zip, v));
out("21201", 20, 4, 26); out("21201", 200, 12, 30);   // 1 h, then 3 h
out("21201", 300, 2, 26); out("21201", 303, 2, 26);       // a reading with nobody out between: two outages, 30 min each
out("21202", 100, 2, 26);                              // 30 min
for (const [i, t] of T.entries()) sql.prepare("INSERT INTO outage_county (ts_utc, area, outages, customers) VALUES (?, 'Montgomery', ?, 400000)").run(t, i >= 50 && i < 58 ? 6000 : 200);
const iso = t => new Date(t).toISOString().slice(0, 19) + "Z";

const n = await storeEvents(env, iso(t0), iso(NOW + 6e4), { rebuild: true });
const ev = sql.prepare("SELECT * FROM outage_event ORDER BY kind, k, start").all();
check("events: 21201 four (a reading with nobody out splits one), 21202 one, Montgomery one", n === 6 && ev.filter(e => e.k === "21201").length === 4 && ev.filter(e => e.k === "21202").length === 1 && ev.filter(e => e.kind === "county" && e.k === "montgomery").length === 1, ev.map(e => [e.k, e.hours]));
check("event length counts the last reading's 15 minutes", ev.find(e => e.k === "21201" && e.peak === 30).hours === 3 && ev.find(e => e.k === "21202").hours === 0.5);
check("county: only the notable level counts (6,000 of 400,000 = 1.5%), 2 h", ev.find(e => e.kind === "county").hours === 2);
await storeEvents(env, iso(t0 + 50 * 9e5), iso(NOW + 6e4), { rebuild: true });
check("a window edge in the middle of an outage keeps it whole (read a day either side) and doesn't duplicate it", sql.prepare("SELECT count(*) n FROM outage_event").get().n === 6 &&
  sql.prepare("SELECT count(*) n FROM outage_event WHERE kind='county'").get().n === 1);
const places = await buildReliability(env, NOW);
const r1 = sql.prepare("SELECT * FROM reliability WHERE kind='zip' AND k='21201'").get(), r5 = sql.prepare("SELECT * FROM reliability WHERE kind='zip' AND k='21205'").get();
check("21201: 4 outages, 5 h, typical = the median to the quarter hour, 0.75 h (0.5, 0.5, 1, 3)", r1.outages === 4 && r1.hours === 5 && r1.typical === 0.75 && r1.days === 4, r1);
check("peers are the ZIPs the State lists: a quiet one is there with zeros and ranks best", places === 3 + 24 && r5 && r5.outages === 0 && r5.better_hours_pct === 100 && r1.better_hours_pct === 0, [places, r5, r1]);
check("every county ranked, quiet ones too", sql.prepare("SELECT count(*) n FROM reliability WHERE kind='county'").get().n === 24);
// the daily run: only new or changed events get written
sql.prepare("DELETE FROM outage_event WHERE kind='zip' AND k='21202'").run();
const dly = await daily(env, NOW);
check("daily: an event that ended over a day ago isn't rewritten", dly.events < 6 && sql.prepare("SELECT count(*) n FROM outage_event WHERE k='21202'").get().n === (T[101] >= iso(NOW - 26 * 36e5) ? 1 : 0), dly);
await storeEvents(env, iso(t0), iso(NOW + 6e4), { rebuild: true }); await buildReliability(env, NOW);

// ---- pages, JSON, agents
const get = async (path, init) => W.fetch(new Request("https://ls.test" + path, init), env, { waitUntil: () => {} }, async () => new Response("[]"));
const hp = await (await get("/history/21201")).text();
check("ZIP history page: the reliability card, early, the rank, a link to compare", hp.includes("<b>Reliability</b>") && hp.includes(">early<") && hp.includes("More outage hours than most Maryland ZIP codes: only 0% had more") && hp.includes("/reliability"), hp.match(/Reliability[\s\S]{0,300}/));
check("county history page: the card", (await (await get("/history/county/montgomery")).text()).includes("Maryland counties"));
// (Dec 6, owner: "reads like a positive") the rank said plainly either way
import { rankText, rankShort } from "../src/reliability.js";
check("rank: a bad record says so", rankText(20, 5, "ZIP codes") === "More outage hours than most Maryland ZIP codes: only 20% had more" && rankShort(9, 3) === "more outages than most (only 9% had more)");
check("rank: a good record says so", rankText(76, 5, "ZIP codes") === "Fewer outage hours than most Maryland ZIP codes: 76% had more");
check("rank: the middle, and none at all", /^About the middle/.test(rankText(50, 5, "ZIP codes")) && rankText(60, 0, "ZIP codes") === "No outage hours here so far");
check("no 'Fewer outage hours than N%' left on the pages", !/Fewer outage hours than <b>/.test(hp));
const rp = await (await get("/reliability")).text();
check("compare page: counties and ZIPs, most hours first, early said, no grades", rp.includes("<h2>Counties</h2>") && rp.indexOf("/history/21201") < rp.indexOf("/history/21202") && rp.includes(">early<") && !/grade/i.test(rp.replace(/No grades/g, "")), rp.slice(0, 200));
const aj = await (await get("/api/reliability?zip=21201")).json();
check("JSON for a ZIP: the numbers, what they mean", aj.outages === 4 && aj.better_hours_pct === 0 && /no grades/.test(aj.means), aj);
check("JSON for all counties", (await (await get("/api/reliability")).json()).counties.length === 24);
check("JSON: a bad ZIP 400, an unknown county 404", (await get("/api/reliability?zip=90210")).status === 400 && (await get("/api/reliability?county=narnia")).status === 404);
check("history JSON carries reliability", (await (await get("/api/history?zip=21201")).json()).reliability.outages === 4);
check("rebuild: the key is needed", (await get("/reliability/rebuild", { method: "POST" })).status === 403);
const rb = await (await get("/reliability/rebuild?days=10", { method: "POST", headers: { authorization: "Bearer made-up-key" } })).json();
check("rebuild with the key: events and places", rb.events === 6 && rb.places === 27, rb);
const mcp = async (name, args) => (await (await get("/mcp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) })).json()).result;
const m = await mcp("get_zip_history", { zip: "21201" });
check("MCP history answers carry reliability", /Reliability: 4 significant outages and/.test(m.content[0].text) && m.structuredContent.reliability.outages === 4, m.content[0].text.slice(-300));
check("llms.txt mentions reliability", (await (await get("/llms.txt")).text()).includes("/reliability"));
// (Dec 4, owner: "Pick A") the ZIP page as the hub, in the Civic look
const zh = await (await get("/zip/21201")).text();
check("ZIP hub: status banner, county link, reliability, last 30 days, proof and alerts links", (zh.includes('class="status zs"') || zh.includes('<summary>Get alerts</summary>')) && zh.includes('class="hb"') && zh.includes("/county/baltimore-city") && zh.includes("How 21201 stacks up") && zh.includes('class="zc-big"') && zh.includes("Record here") && !zh.includes("How reliable is power here?") &&
  zh.includes(">EARLY<") && zh.includes("Last 30 days") && zh.includes('href="https://ls.test/evidence?for=21201"') && zh.includes('href="https://ls.test/alerts"') && zh.includes("/history/21201"), zh.slice(0, 300));
check("ZIP hub: link-preview picture and no duplicate tiles (Dec 12)", /og:image" content="https:\/\/ls.test\/og\/zip\/21201.png\?v=\d+"/.test(zh) && zh.includes("summary_large_image") && !zh.includes("Other ZIP codes in") && zh.includes("Check another ZIP code"));
check("ZIP hub: /zip?zip= and /zip/ give the same page", (await (await get("/zip?zip=21201")).text()).includes("How 21201 stacks up"));   // (Dec 12) the report card replaced the old heading
const zr = await get("/zip?zip=montgomery", { redirect: "manual" });
check("a county typed in the ZIP box goes to the county page", zr.status === 302 && /\/county\/montgomery$/.test(zr.headers.get("location")), zr.headers.get("location"));
const fr = await get("/font/public-sans-v1.woff2");
check("the font is served by Local Signals itself, cached for a year", fr.headers.get("content-type") === "font/woff2" && (await fr.arrayBuffer()).byteLength === 26832 && /immutable/.test(fr.headers.get("cache-control")));
check("no page loads anything from a font service (nobody else sees visitors)", ![zh, hp, rp, await (await get("/")).text()].some(t => /fonts\.(googleapis|gstatic)/.test(t)));
check("one accent, the wordmark, the footer's privacy line", zh.includes('class="mark"') && zh.includes("Nothing about you is kept"));
// (Dec 5, the D1 read limit) a ZIP's history from the stored outages + today's readings; pages survive the database refusing reads
const { zipHistory, countyZips } = await import("../src/history.js");
const binds = []; const spy = { prepare: q => { const p0 = DB.prepare(q); return { ...p0, bind: (...a) => { if (/FROM outage_zip/.test(q)) binds.push(a); return p0.bind(...a); } }; }, batch: DB.batch };
const zh2 = await zipHistory({ DB: spy }, "21201");
check("ZIP history from stored outages: same 4 outages and 5 hours as the raw readings", zh2 && zh2.outages === 4 && zh2.hours_out === 5 && zh2.longest.hours === 3 && zh2.worst.outages === 30 && zh2.daily.length >= 4, zh2 && [zh2.outages, zh2.hours_out]);
// (Dec 5, chart fix) one more read is allowed: this ZIP's own rows, keyed by ZIP first so the (zip, ts_utc) index reads only them
const recentOnly = a => a.some(v => /^\d{4}-/.test(v) && Date.parse(v) > Date.now() - 1.1 * 864e5), ownZip = a => a[0] === "21201";
check("...and it reads raw ZIP rows only since the daily run, or only this ZIP's own (not every ZIP's archive)", binds.length >= 1 && binds.every(a => recentOnly(a) || ownZip(a)) && binds.filter(ownZip).length === 1, binds);
const cz2 = await countyZips({ DB: spy }, { slug: "baltimore-city" }, 90, async () => new Response("{}"));
check("county ZIP table from stored outages, no raw ZIP rows read", cz2.find(z => z.zip === "21201").outages === 4 && binds.length === 2, [cz2.find(z => z.zip === "21201"), binds.length]);
const broken = { prepare: () => { throw new Error("D1_ERROR: rows read limit"); }, batch: async () => { throw new Error("x"); } };
const getB = async path => W.fetch(new Request("https://ls.test" + path), { DB: broken }, { waitUntil: () => {} }, async () => new Response("[]"));
const zb = await getB("/zip/21201");
check("database refusing reads: the ZIP page still shows the live status", zb.status === 200 && /class="status zs"|<summary>Get alerts<\/summary>/.test(await zb.text()));   // (Dec 15) power on: the Alerts card
check("...the history page says the archive isn't available, not an error", (await (await getB("/history/21201")).text()).includes("archive isn't available"));
check("...a record says so too", (await (await getB("/evidence/21201?from=" + iso(NOW - 3 * 864e5).slice(0, 10) + "&to=" + iso(NOW - 864e5).slice(0, 10))).text()).includes("archive isn't available"));
const rb2 = await (await get("/robots.txt")).text();
check("robots.txt keeps crawlers off records, the API and MCP", /Disallow: \/evidence/.test(rb2) && /Disallow: \/api\//.test(rb2) && /Disallow: \/mcp/.test(rb2));
check("links to records are nofollow", zh.includes('rel="nofollow" href="https://ls.test/evidence?for=21201"'));
const { hourly, lastEvents } = await import("../src/reliability.js");
out("21205", T.length - 3, 3, 40);   // an outage in the last hour
const hr = await hourly(env, NOW + 6e4);
check("hourly: the new outage stored, the run marked; the ZIP page sees it", hr.events >= 1 && sql.prepare("SELECT count(*) n FROM outage_event WHERE k='21205'").get().n === 1 && Date.parse(await lastEvents(env)) >= NOW + 6e4 && sql.prepare("SELECT count(*) n FROM collector_runs WHERE name='outage_events'").get().n >= 2, hr);
// (Dec 5, owner: "Yes") the same count for 24 hours or more: possibly a stale report - out of reliability, noted, never deleted
out("21202", 120, 110, 30);   // 110 readings (27.5 h) at exactly 30
await storeEvents(env, iso(t0), iso(NOW + 6e4), { rebuild: true }); await buildReliability(env, NOW);
const stl = sql.prepare("SELECT flat, hours FROM outage_event WHERE kind='zip' AND k='21202' ORDER BY start").all();
check("stored outages carry their longest same-count run; the long flat one is 110 readings", stl.length === 2 && stl[0].flat === 2 && stl[1].flat === 110, stl);
const r2 = sql.prepare("SELECT outages, hours FROM reliability WHERE kind='zip' AND k='21202'").get();
check("reliability leaves the possibly stale outage out (1 outage, 0.5 h - not 28 h)", r2.outages === 1 && r2.hours === 0.5, r2);
check("...and keeps it stored (never deleted)", sql.prepare("SELECT count(*) n FROM outage_event WHERE k='21202'").get().n === 2);
const hz = await (await get("/history/21202")).text();
check("the history page shows it, marked possibly a stale report, with the explanation", hz.includes("possibly a stale report") && hz.includes("left out of the reliability numbers"), hz.match(/Recent outages[\s\S]{0,400}/));
// (Dec 6, owner: "The printable outage record was a little bit hard to find") Records in the menu, a proof card, a record per outage
check("history page: the proof card near the top and a 'record' link on each recent outage", hz.indexOf("Need proof of an outage?") > 0 && hz.indexOf("Need proof of an outage?") < hz.indexOf("<h2>Recent outages</h2>") && /class="rec noprint" rel="nofollow" href="[^"]*\/evidence\/21202\?from=\d{4}-\d\d-\d\d&amp;to=\d{4}-\d\d-\d\d">record<\/a>/.test(hz));
check("Records in the top menu", /<nav>[^]*?<a href="[^"]*\/evidence">Records<\/a>/.test(hz));
// (Dec 6, owner's phone screenshot) the recent outages table: no "2026," on rows from this year
{ const y = String(new Date().getFullYear()); const rows = (hz.split("<h2>Recent outages</h2>")[1] || "").split("</table>")[0];
  check("recent outages: this year's rows without the year", rows.includes("<td>") && !rows.includes(", " + y + ","), rows.slice(0, 200)); }
const { mdDay: mdd } = await import("../src/history.js");
const ejd = await (await get("/evidence/21202?from=" + mdd(t0 - 864e5) + "&to=" + mdd(Date.now()) + "&format=json")).json();
check("the record keeps it, flagged possibly_stale", (ejd.outages || []).some(o => o.possibly_stale && o.flat >= 96) && (ejd.outages || []).some(o => !o.possibly_stale), (ejd.outages || []).map(o => [o.flat, o.possibly_stale]));
const { summarize: sz } = await import("../src/history.js");
const fl = sz("x", ["2026-11-01T04:00:00Z", "2026-11-01T04:15:00Z", "2026-11-01T04:30:00Z", "2026-11-01T04:45:00Z"], [{ ts_utc: "2026-11-01T04:00:00Z", outages: 3 }, { ts_utc: "2026-11-01T04:15:00Z", outages: 5 }, { ts_utc: "2026-11-01T04:30:00Z", outages: 5 }, { ts_utc: "2026-11-01T04:45:00Z", outages: 5 }], Date.now(), true);
check("from raw readings too: the longest same-count run", fl.events[0].flat === 3 && !("last" in fl.events[0]) && !("run" in fl.events[0]), fl.events);
// (Dec 5, owner: "Yes all") visitors: his own browser apart, unnamed bots not counted, a person's agent still counted, pages and joins
const { ownerToken } = await import("../src/log.js");
const tok = await ownerToken("made-up-key");
const ob = await get("/owner/" + tok);
check("the owner link marks this browser: an HttpOnly cookie, not cached", /ls_owner=[a-f0-9]{32}; Path=\/; Max-Age=63072000; Secure; HttpOnly/.test(ob.headers.get("set-cookie") || "") && ob.headers.get("cache-control") === "no-store");
check("a wrong link marks nothing", !(await get("/owner/0123456789abcdef0123456789abcdef")).headers.get("set-cookie"));
check("forget unmarks it", /ls_owner=; Path=\/; Max-Age=0/.test((await get("/owner/forget")).headers.get("set-cookie") || ""));
sql.prepare("DELETE FROM calls").run();
const ua = (u, c) => ({ headers: { "user-agent": u, ...(c ? { cookie: c } : {}) } });
// (Dec 9, owner: "yes") a browser that shows the page sends its seen signal; the test does what the page's script does
const seen = async (res, init) => { const m = /var d=(\{[^}]*\})/.exec(await res.text()); if (m) await get("/api/seen", { method: "POST", body: m[1], headers: (init || {}).headers }); return m; };
const view = async (p, init) => seen(await get(p, init), init);
await view("/county/montgomery", ua("Mozilla/5.0 (iPhone) Safari", "ls_owner=" + tok));            // him
await view("/county/montgomery", ua("Mozilla/5.0 (iPhone) Safari"));                               // a visitor
await view("/zip/21201", ua("Mozilla/5.0 (Windows) Chrome"));                                       // a visitor
await get("/county/frederick", ua("BrickBlueBot/0.1 (+https://brick.blue/bot)"));                  // an unnamed bot
await get("/county/frederick", ua("KitScout-LiveCheck/0.1 (+https://kitscout.dev)"));              // another
await get("/county/frederick", ua("Mozilla/5.0 ChatGPT-User/1.0; +https://openai.com/bot"));       // a person's agent, asked right now
await new Promise(r => setTimeout(r, 30));
const lg = sql.prepare("SELECT ua, tool FROM calls ORDER BY rowid").all();
check("his visit is logged as his, the others as they are (6 page fetches + 3 seen signals from the browsers)", lg[0].ua === "localsig-owner" && lg.filter(r => r.ua === "browser").length === 4 && lg.length === 9, lg);
await get("/api/click", { method: "POST", body: "jackery-300", headers: { "user-agent": "Mozilla/5.0 (iPhone) Safari" } });   // a tile click
await get("/api/click", { method: "POST", body: "not-a-product", headers: { "user-agent": "Mozilla/5.0 (iPhone) Safari" } });
await new Promise(r => setTimeout(r, 30));
const sv = await (await get("/stats?days=7", { headers: { authorization: "Bearer made-up-key" } })).json();
check("stats: 3 real (2 visitors' browsers + the person's agent); his 1 apart; 2 bots", sv.real_questions === 3 && sv.owner_views === 1 && sv.crawl_total === 2, [sv.real_questions, sv.owner_views, sv.crawl_total]);
check("stats: pages by name; alert phones and sign-ups", (sv.by_page || []).some(r => r.tool === "zip" && r.n === 1) && sv.alert_subscribers === 0 && typeof sv.signups === "number", sv.by_page);
check("stats: Be ready tile clicks by product id, unknown ids not kept", JSON.stringify(sv.clicks) === '[{"tool":"jackery-300","n":1}]', sv.clicks);
check("stats: page views per hour and how many places each page kind covered (people vs something automatic)", Array.isArray(sv.by_hour) && sv.by_hour.reduce((a, r) => a + r.n, 0) === 2 && (sv.page_spread || []).some(r => r.tool === "zip" && r.places === 1), [sv.by_hour, sv.page_spread]);
// (Dec 8, owner: "#2") the HOA cards: views per card and taps through, by ZIP
sql.prepare("DELETE FROM calls").run();
const vis = { headers: { "user-agent": "Mozilla/5.0 (iPhone) Safari", "cf-connecting-ip": "198.51.100.7" } };
await view("/widget/20812", vis); await view("/widget/20812", vis); await view("/widget/20874", vis); await get("/widget/20874", vis); await get("/zip/20812?ref=card-20812", vis);   // the 4th widget: fetched, never shown
await new Promise(r => setTimeout(r, 50));
const sc = await (await get("/stats?days=7", { headers: { authorization: "Bearer made-up-key" } })).json();
await view("/ready?zip=20812", vis); await view("/ready?zip=21701", vis); await view("/ready?zip=20874", vis); await get("/ready?zip=20812", vis);   // the last: fetched, never shown
await new Promise(r => setTimeout(r, 50));
const sr = await (await get("/stats?days=7", { headers: { authorization: "Bearer made-up-key" } })).json();
check("stats: Be ready views by county (Dec 9, the sponsor pitch)", JSON.stringify(sr.ready_by_county) === '[{"county":"montgomery","n":2},{"county":"frederick","n":1}]', sr.ready_by_county);
check("stats: each card's views and taps through, by ZIP", JSON.stringify(sc.cards) === '[{"zip":"20812","n":2},{"zip":"20874","n":1}]' && JSON.stringify(sc.card_taps) === '[{"zip":"20812","n":1}]', [sc.cards, sc.card_taps]);
// (Dec 8, owner: "Yes") a visitor going faster than a person: after 30 views in 10 minutes the rest are logged as automatic
sql.prepare("DELETE FROM calls").run();
const fast = { headers: { "user-agent": "Mozilla/5.0 (X11) Chrome", "cf-connecting-ip": "203.0.113.9" } };
for (let i = 0; i < 35; i++) await view("/county/montgomery", fast);
await view("/county/montgomery", { headers: { "user-agent": "Mozilla/5.0 (iPhone) Safari", "cf-connecting-ip": "198.51.100.4" } });   // someone else, once
await new Promise(r => setTimeout(r, 50));
const sb = await (await get("/stats?days=7", { headers: { authorization: "Bearer made-up-key" } })).json();
check("a burst: the first 30 count as visitors, the rest as automatic; another visitor is unaffected", sb.automatic === 5 && sb.real_questions === 31, [sb.automatic, sb.real_questions]);
check("nothing about the visitor is stored: no address, no tag", !JSON.stringify(sql.prepare("SELECT * FROM calls").all()).includes("203.0.113"));
// (Dec 9, owner: "yes") the seen signal: the page carries the script once; only the site's own pages' signals count; nonsense isn't kept
{ sql.prepare("DELETE FROM calls").run();
  const pv = { headers: { "user-agent": "Mozilla/5.0 (iPhone) Safari", "cf-connecting-ip": "198.51.100.21" } };
  const html = await (await get("/county/montgomery", pv)).text();
  check("seen: the page has the script once, before </body>, saying the page's kind and place", (html.replace(BROWSER_JS, "").match(/sendBeacon/g) || []).length === 1 && /sendBeacon[\s\S]*<\/script><\/body>/.test(html) && /"t":"county","c":"montgomery"/.test(html));
  const post = (body, h = {}) => get("/api/seen", { method: "POST", body, headers: { ...pv.headers, ...h } });
  check("seen: answers 204", (await post('{"t":"county","c":"montgomery"}', { origin: "https://ls.test" })).status === 204);
  await post('{"t":"county","c":"montgomery"}', { origin: "https://elsewhere.example" });
  await post('{"t":"<script>","c":"x"}'); await post("not json");
  await new Promise(r => setTimeout(r, 30));
  const sn = sql.prepare("SELECT tool, county FROM calls WHERE kind = 'seen'").all();
  check("seen: another site's signal and nonsense aren't kept", sn.length === 1 && sn[0].tool === "county" && sn[0].county === "montgomery", sn);
  const ss = await (await get("/stats?days=7", { headers: { authorization: "Bearer made-up-key" } })).json();
  check("seen: one fetch + one signal = 1 real view; the fetch is still in pages_fetched; the start day is given", ss.by_hour.reduce((a, r) => a + r.n, 0) === 1 && ss.pages_fetched === 1 && ss.seen_start === "2026-12-09", [ss.by_hour, ss.pages_fetched]);
  check("seen: a JSON answer gets no script", !(await (await get("/api/zip?zip=21201", pv)).text()).includes("sendBeacon")); }
// (Dec 9, owner: "yes") an API request labeled "browser" or blank is a script; checkers (liveness, catalog, directory...) are probes
{ sql.prepare("DELETE FROM calls").run();
  const api = u => get("/api/zip?zip=21201", { headers: { "user-agent": u, "cf-connecting-ip": "198.51.100.31" } });
  await api("Mozilla/5.0 (Windows) Chrome"); await api(""); await api("hostedmcp-liveness/1"); await api("talaria-catalog/1"); await api("Mozilla/5.0 Claude-User/1.0");
  await new Promise(r => setTimeout(r, 30));
  const sa = await (await get("/stats?days=7", { headers: { authorization: "Bearer made-up-key" } })).json();
  check("API: only the person's assistant counts as real; browser-labeled, blank and checkers don't", sa.real_questions === 1 && sa.probe_calls === 2, [sa.real_questions, sa.probe_calls]); }
// (Dec 9, owner: "Yes") quote requests: stored with the county, counted in stats, removable by their link, gone after 90 days
{ const post = b => get("/quote", { method: "POST", body: JSON.stringify(b), headers: { "content-type": "application/json" } });
  const r1 = await (await post({ name: "Made Up", contact: "made@example.com", method: "email", consent: true, zip: "20812", own: "own", cover: "whole", when: "month" })).json();
  const r0 = await post({ name: "Made Up", contact: "made@example.com", method: "email", zip: "20812" });
  const row = sql.prepare("SELECT county, zip, contact, method, token_hash, details FROM quote_requests").all();
  check("a request with consent is kept with its county; one without is refused", r1.ok && /^[0-9a-f]{32}$/.test(r1.token) && r0.status === 400 && row.length === 1 && row[0].county === "montgomery" && row[0].contact === "made@example.com" && row[0].token_hash !== r1.token && row[0].details === '{"cover":"whole","own":"own","when":"month"}', [r1, r0.status, row]);
  const sq = await (await get("/stats?days=7", { headers: { authorization: "Bearer made-up-key" } })).json();
  check("stats count them by county, nothing personal", JSON.stringify(sq.quotes_by_county) === '[{"county":"montgomery","n":1}]' && !JSON.stringify(sq).includes("made@up"), sq.quotes_by_county);
  check("the list is the owner's only", (await get("/quote/list")).status === 403 && (await (await get("/quote/list", { headers: { authorization: "Bearer made-up-key" } })).json()).quotes.length === 1);
  { const ql = (await (await get("/quote/list", { headers: { authorization: "Bearer made-up-key" } })).json()).quotes, del = (id, k = "made-up-key") => get("/quote/delete", { method: "POST", headers: { authorization: "Bearer " + k }, body: JSON.stringify({ id }) });
    // (Dec 17, owner: a test request "no way of deleting it") the owner deletes one by its number; no key, no delete
    check("owner delete: the list gives each an id; without the key refused; a wrong id refused", ql[0].id > 0 && (await del(ql[0].id, "wrong")).status === 403 && (await del(99999)).status === 400);
    sql.prepare("INSERT INTO quote_requests (ts, county, zip, name, contact, method, token_hash) VALUES (?, 'montgomery', '20812', 'Test', 'test@example.com', 'email', 'z')").run(new Date().toISOString());
    const tid = sql.prepare("SELECT rowid AS id FROM quote_requests WHERE name = 'Test'").get().id;
    check("owner delete removes just that one", (await del(tid)).status === 200 && sql.prepare("SELECT count(*) n FROM quote_requests").get().n === 1); }
  const rm = await get("/quote/remove/" + r1.token, { method: "POST" });
  check("the removal link deletes it, and the page isn't cached", /Your request is removed/.test(await rm.text()) && rm.headers.get("cache-control") === "no-store" && sql.prepare("SELECT count(*) n FROM quote_requests").get().n === 0);
  const { purgeQuotes } = await import("../src/quote.js");
  sql.prepare("INSERT INTO quote_requests (ts, county, zip, name, contact, method, token_hash) VALUES (?, 'montgomery', '20812', 'Old', '3015550100', 'call', 'x')").run(new Date(Date.now() - 91 * 864e5).toISOString());
  sql.prepare("INSERT INTO quote_requests (ts, county, zip, name, contact, method, token_hash) VALUES (?, 'montgomery', '20812', 'New', '3015550101', 'call', 'y')").run(new Date().toISOString());
  check("after 90 days a request is deleted", await purgeQuotes(env) === 1 && sql.prepare("SELECT name FROM quote_requests").all().map(r => r.name).join() === "New"); }
check("robots.txt keeps the owner link out of search", /Disallow: \/owner\//.test(await (await get("/robots.txt")).text()));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { // (Dec 7, owner: "Yes") a small outage (4 customers): counted apart, not ranked
{ const before = sql.prepare("SELECT outages, hours FROM reliability WHERE kind='zip' AND k='21201'").get();
  out("21201", 330, 2, 4);
  await storeEvents(env, iso(t0), iso(NOW + 6e4), { rebuild: true }); await buildReliability(env, NOW);
  const rs = sql.prepare("SELECT outages, hours, small FROM reliability WHERE kind='zip' AND k='21201'").get();
  check("a small outage (under 25) is counted apart and doesn't change the rank's numbers", rs.outages === before.outages && rs.hours === before.hours && rs.small === 1, [before, rs]); }
// (Dec 7, owner: "Yes") a big outage with a long one-home tail: the rank counts only the hours with 25+ out
{ out("21205", 30, 4, 300); out("21205", 34, 40, 1);   // 1 h with 300 out, then 10 h with 1 out - one outage
  await storeEvents(env, iso(t0), iso(NOW + 6e4), { rebuild: true }); await buildReliability(env, NOW);
  const e = sql.prepare("SELECT hours, big_hours, peak FROM outage_event WHERE kind='zip' AND k='21205' AND peak = 300").get();
  const r = sql.prepare("SELECT hours FROM reliability WHERE kind='zip' AND k='21205'").get();
  check("the event keeps its full length (11 h) and its significant hours (1 h); the rank uses the 1 h", e && e.hours === 11 && e.big_hours === 1 && r.hours >= 1 && r.hours < 3, [e, r]); }
console.log("RELIABILITY TESTS FAILED"); process.exit(1); }
