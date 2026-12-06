// (Dec 6, owner: "yes") WSSC water main breaks: kept by ZIP, kind and times - never the address - and shown next to power.
// Made-up work orders on a fake map, an in-memory SQLite for D1. node test/test_water.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { zipOf, toLonLat, shapeWO, collectWater, waterHistory, summarizeWater, LAYERS } from "../src/water.js";
import W from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };
const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const stmt = (q, args) => ({ run: async () => sql.prepare(q).run(...args), first: async () => sql.prepare(q).get(...args) ?? null, all: async () => ({ results: sql.prepare(q).all(...args) }) });
const DB = { prepare: q => ({ bind: (...a) => stmt(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }),
             batch: async ss => { for (const s of ss) await s.run(); } };
const env = { DB };

check("the ZIP is the last 20xxx/21xxx in an address", zipOf("123 Made Up Rd, Germantown MD 20874") === "20874" && zipOf("Lot 21234 Somewhere, 20850") === "20850" && zipOf("no zip") === null);
const [lon, lat] = toLonLat(-8588000, 4735000);
check("map points convert to Maryland lon/lat", lon > -78 && lon < -76 && lat > 38 && lat < 40, [lon, lat]);
const T = s => Date.parse(s);
const f = (id, cat, addr, rep, fix, x) => ({ attributes: { WorkOrderSid: id, WOCategory: cat, Priority: 1, WOAddress: addr, InitiateDate: T(rep), ActualFinishDate: fix ? T(fix) : null, DateWOClosed: fix ? T(fix) : null }, geometry: x || null });
const r = shapeWO(f(7, "EMG", "1 Made Up Ct, Rockville MD 20850", "2026-12-06T10:00:00Z", null), LAYERS[0]);
check("a row keeps id, kind, ZIP, county and times", r.id === "7" && r.kind === "break" && r.zip === "20850" && r.county === "montgomery" && r.reported === "2026-12-06T10:00:00Z" && r.open === 1, r);
check("the address itself is never in the row", !JSON.stringify(r).includes("Made Up"), r);
check("finished: EMG is a break, CM a leak", shapeWO(f(8, "EMG", "x 20850", "2026-12-01T00:00:00Z", "2026-12-01T06:00:00Z"), LAYERS[2]).kind === "break" && shapeWO(f(9, "CM", "x 20850", "2026-12-01T00:00:00Z", "2026-12-02T00:00:00Z"), LAYERS[2]).kind === "leak");

let layers = {
  105: [f(1, "EMG", "1 A St, Rockville MD 20850", "2026-12-06T10:00:00Z", null)],
  108: [f(2, "CM", "2 B St, Rockville MD 20850", "2026-12-05T10:00:00Z", null), f(3, "CM", "no zip here", "2026-12-05T11:00:00Z", null, { x: -8588000, y: 4735000 })],
  110: [f(4, "EMG", "4 C St, Rockville MD 20850", "2026-12-04T00:00:00Z", "2026-12-04T08:00:00Z"), f(5, "EMG", "5 D St, Laurel MD 20707", "2026-12-03T00:00:00Z", "2026-12-03T04:00:00Z")],
};
let zipLookups = 0;
const fetcher = async u => {
  if (/PowerOutage_ZIP_Codes/.test(u)) { zipLookups++; return new Response(JSON.stringify({ features: [{ attributes: { ZIPCODE1: "20878" } }] })); }
  const m = /FeatureServer\/(\d+)\/query/.exec(u);
  if (m) return new Response(JSON.stringify({ features: layers[m[1]] || [] }));
  return new Response("{}", { status: 404 });
};
const r1 = await collectWater(env, { fetcher, now: new Date("2026-12-06T12:00:00Z") });
check("first run: 5 kept, 3 open", r1.seen === 5 && r1.new === 5 && r1.open === 3, r1);
check("a work order with no ZIP in its address gets one from its map point", zipLookups === 1 && sql.prepare("SELECT zip FROM water_wo WHERE id = '3'").get().zip === "20878");
const cols = sql.prepare("PRAGMA table_info(water_wo)").all().map(c => c.name);
check("no address, name or account column exists", !cols.some(c => /addr|name|acct|account|street/i.test(c)), cols);
layers = { 105: [], 108: [layers[108][0]], 110: [f(1, "EMG", "1 A St, Rockville MD 20850", "2026-12-06T10:00:00Z", "2026-12-06T15:00:00Z"), ...layers[110]] };
const r2 = await collectWater(env, { fetcher, now: new Date("2026-12-06T16:00:00Z") });
const one = sql.prepare("SELECT open, fixed FROM water_wo WHERE id = '1'").get();
check("a break that finished: no longer open, its repair time kept", one.open === 0 && one.fixed === "2026-12-06T15:00:00Z", one);
check("one that vanished from the map unfinished: not open, still kept", sql.prepare("SELECT open FROM water_wo WHERE id = '3'").get().open === 0 && sql.prepare("SELECT count(*) n FROM water_wo").get().n === 5);
layers = { 105: [], 108: [], 110: [...layers[110].slice(0, 1), ...layers[110].slice(1)] };
await collectWater(env, { fetcher, now: new Date("2026-12-28T16:00:00Z") });
check("finished ones that later drop off WSSC's map are still in the archive", sql.prepare("SELECT count(*) n FROM water_wo").get().n === 5);
const wh = await waterHistory(env, { zip: "20850" });
check("ZIP history: breaks, leaks, typical repair (median of 5 h and 8 h -> 5 h)", wh.breaks === 2 && wh.leaks === 1 && wh.typical_break_repair_hours === 5, wh);
const wc = await waterHistory(env, { county: "prince-georges" });
check("county history: Laurel's break counts for Prince George's", wc.breaks === 1 && wc.leaks === 0, wc);
check("an empty place: zeros, nothing typical", summarizeWater([], null).breaks === 0 && summarizeWater([], null).typical_break_repair_hours === null);
// pages
const get = async p => W.fetch(new Request("https://ls.test" + p), env, { waitUntil: () => {} }, async () => new Response("[]"));
const hp = await (await get("/history/20850")).text();
check("the ZIP history page shows water main breaks", /Water main breaks \(WSSC\)/.test(hp) && /<b>2<\/b> main breaks/.test(hp) && /never the address/.test(hp), hp.slice(hp.indexOf("Water main"), hp.indexOf("Water main") + 300));
check("no address ever reaches a page", !/A St|C St|D St|Made Up/.test(hp));
const hs = await (await get("/history/21853")).text();
check("outside WSSC's area: no water section", !/Water main breaks/.test(hs));
const j = await (await get("/api/history?zip=20850")).json();
check("JSON: water with counts, no addresses", j.water && j.water.breaks === 2 && !JSON.stringify(j.water).includes("St,"), j.water);
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("WATER TESTS FAILED"); process.exit(1); }
