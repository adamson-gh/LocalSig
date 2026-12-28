// (Dec 9, owner: "yes yes") Maryland's electricity price by month from EIA, its direction against a year earlier, and The Local Signal's
// sentence. Made-up answers; an in-memory database. node test/test_prices.mjs
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import W from "../src/worker.js";
import { parsePrices, priceTrend, priceLine, collectPrices, priceUrl, PRICES_COLLECT } from "../src/prices.js";
import { newsItem } from "../src/news.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 400)); } };
const EIA = { response: { data: [{ period: "2026-09", stateid: "MD", sectorid: "RES", price: "19.31" }, { period: "2025-09", stateid: "MD", price: "17.62" },
  { period: "2026-09", stateid: "US", price: "17.9" }, { period: "2026-08", stateid: "MD", price: null }, { period: "2026-07", stateid: "VA", price: "15" }] } };
const rows = parsePrices(EIA);
check("parse: Maryland and the U.S. only, rows without a price left out", rows.length === 3 && rows.every(r => r.area === "MD" || r.area === "US"), rows);
const t = priceTrend(rows);
check("trend: the latest month against the same month a year earlier", t.month === "2026-09" && t.pct === 10 && t.us === 17.9, t);
check("the sentence names the month, the price, the direction and whose figures", priceLine(t) === "Maryland homes paid an average of 19.3¢ per kilowatt-hour in September, up 10% from a year earlier, federal figures show.", priceLine(t));
check("down, about the same, no year-ago month", /down 5%/.test(priceLine({ month: "2026-09", cents: 19, pct: -5 })) && /about the same as a year earlier/.test(priceLine({ month: "2026-09", cents: 19, pct: 0 }))
  && priceLine({ month: "2026-09", cents: 19, pct: null }) === "Maryland homes paid an average of 19.0¢ per kilowatt-hour in September, federal figures show." && priceLine(null) === "");
check("the key goes in the request, encoded", /api_key=a%2Bb&/.test(priceUrl("a+b")) && /stateid\]\[\]=MD/.test(priceUrl("k")));
const n = newsItem([{ k: "21215", days: 27, outages: 4, hours: 152.3, peers: 389 }], [{ k: "baltimore-county", hours: 96.8, outages: 13 }, { k: "montgomery", hours: 60.5, outages: 9, typical: 0.25 }], "montgomery", t);
const words = (n.lines.join(" ") + " " + n.civic.text).split(/\s+/).length;
check("The Local Signal: the price sentence last among the numbers, still under 100 words", /kilowatt-hour/.test(n.lines[n.lines.length - 1]) && words < 100, words);
// the collector, with an in-memory database
const sql = new DatabaseSync(":memory:"); sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
const DB = { prepare: s => { const st = sql.prepare(s); let args = []; const o = { bind: (...a) => { args = a; return o; }, run: async () => st.run(...args), all: async () => ({ results: st.all(...args) }), first: async () => st.get(...args) || null, _s: st, _a: () => args }; return o; },
  batch: async stmts => stmts.map(x => x.run()) };
check("no key: nothing is fetched", (await collectPrices({ DB }, { fetcher: async () => { throw new Error("fetched"); } })).status === "no key");
let asked = "";
const r = await collectPrices({ DB, EIA_KEY: "made-up" }, { fetcher: async u => { asked = u; return new Response(JSON.stringify(EIA)); } });
await new Promise(res => setTimeout(res, 20));
check("collect: saved, the run noted", r.rows === 3 && sql.prepare("SELECT count(*) n FROM energy_price").get().n === 3 && sql.prepare("SELECT count(*) n FROM collector_runs WHERE name = 'prices'").get().n === 1 && asked.includes("api_key=made-up"));
await collectPrices({ DB, EIA_KEY: "made-up" }, { fetcher: async () => new Response(JSON.stringify(EIA)) });
check("collect again: the same months are replaced, not doubled", sql.prepare("SELECT count(*) n FROM energy_price").get().n === 3);
const get = p => W.fetch(new Request("https://localsig.test" + p), { DB }, { waitUntil: () => {} }, async () => new Response("{}"));
const pg = await (await get("/prices")).text();
check("/prices: the sentence, a chart, the table, the source", /<title>Maryland electricity prices by month - Local Signals<\/title>/.test(pg) && /up 10% from a year earlier/.test(pg) && /<svg[^>]*aria-label="Average residential electricity price/.test(pg)
  && /<td>September 2026<\/td><td class="num">19.3¢<\/td><td class="num">17.9¢<\/td>/.test(pg) && /eia\.gov/.test(pg), pg.slice(pg.indexOf("<main"), pg.indexOf("<main") + 600));
const empty = await (await W.fetch(new Request("https://localsig.test/prices"), {}, { waitUntil: () => {} }, async () => new Response("{}"))).text();
check("/prices with nothing saved says so", /No prices saved yet/.test(empty));
// (Dec 27) an HTML page instead of JSON: the error names the status and the page's title
{ let msg = ""; try { await collectPrices({ DB, EIA_KEY: "made-up" }, { fetcher: async () => new Response("<HTML><HEAD><TITLE>Access Denied</TITLE></HEAD></HTML>", { status: 403, headers: { "content-type": "text/html" } }) }); } catch (e) { msg = e.message; }
  check("an HTML answer is reported as what it was", /^EIA answered 403 text\/html Access Denied$/.test(msg), msg); }
check("(Dec 28) the daily price pull is retired", PRICES_COLLECT === false);
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("PRICE TESTS FAILED"); process.exit(1); }
