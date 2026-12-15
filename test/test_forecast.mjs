// (Dec 6, owner: "start forecast recording") each county's NWS forecast - strongest gust, ice, snow - for today and the next 2 Maryland
// days, every 6 hours. Made-up NWS answers, in-memory SQLite. node test/test_forecast.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { byDay, updateForecast, POINTS, skyNow, updateSky } from "../src/forecast.js";
import { COUNTIES } from "../src/counties.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };

const props = {
  windGust: { uom: "wmoUnit:km_h-1", values: [{ validTime: "2026-12-07T15:00:00+00:00/PT1H", value: 50 }, { validTime: "2026-12-07T20:00:00+00:00/PT2H", value: 80.5 },
    { validTime: "2026-12-08T03:00:00+00:00/PT1H", value: 90 }, { validTime: "2026-12-09T15:00:00+00:00/PT1H", value: 30 }] },   // 03:00 UTC Dec 8 = 10 PM Dec 7 in Maryland
  iceAccumulation: { uom: "wmoUnit:mm", values: [{ validTime: "2026-12-07T12:00:00+00:00/PT6H", value: 2.54 }, { validTime: "2026-12-07T18:00:00+00:00/PT6H", value: 1.27 }] },
  snowfallAmount: { uom: "wmoUnit:mm", values: [{ validTime: "2026-12-08T12:00:00+00:00/PT6H", value: 101.6 }, { validTime: "2026-12-08T18:00:00+00:00/PT6H", value: null }] },
};
const d = byDay(props, ["2026-12-07", "2026-12-08", "2026-12-09"]);
check("gusts: the day's strongest, km/h -> mph, counted on the Maryland day it starts", d["2026-12-07"].gust_mph === 56 && d["2026-12-08"].gust_mph === null && d["2026-12-09"].gust_mph === 19, d);
check("ice summed, mm -> in", d["2026-12-07"].ice_in === 0.15 && d["2026-12-08"].ice_in === 0, d);
check("snow summed, empty periods skipped", d["2026-12-08"].snow_in === 4 && d["2026-12-07"].snow_in === 0, d);
check("a point for every county", COUNTIES.every(c => Array.isArray(POINTS[c.slug]) && POINTS[c.slug][0] > 37.8 && POINTS[c.slug][0] < 39.8 && POINTS[c.slug][1] < -75 && POINTS[c.slug][1] > -79.5));

const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const st = (q, a) => ({ run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
const DB = { prepare: q => ({ bind: (...a) => st(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }),
             batch: async xs => { for (const x of xs) await x.run(); } };
const env = { DB };
const asked = [];
const fake = async (u, o) => {
  asked.push(u);
  if (!o || !o.headers || !/Local Signals/.test(o.headers["User-Agent"])) return new Response("no UA", { status: 403 });
  if (u.includes("/points/")) return u.includes("39.24,-76.1") ? new Response("{}", { status: 404 }) : new Response(JSON.stringify({ properties: { forecastGridData: "https://api.weather.gov/gridpoints/LWX/" + u.split("/points/")[1] } }));
  return new Response(JSON.stringify({ properties: props }));
};
const NOW = Date.parse("2026-12-07T15:10:00Z");
const r = await updateForecast(env, { fetcher: fake, now: NOW });
check("23 counties stored, 3 days each; one county's point failed alone", r.counties === 23 && r.rows === 69 && r.failed === 1, r);
const row = sql.prepare("SELECT * FROM forecast_day WHERE county = 'montgomery' AND day = '2026-12-07'").get();
check("stored with the hour it was read", row && row.issued === "2026-12-07T15:00:00Z" && row.gust_mph === 56 && row.ice_in === 0.15, row);
check("the run is logged, partial", (sql.prepare("SELECT status FROM collector_runs WHERE name = 'forecast'").get() || {}).status === "partial");
asked.length = 0;
await updateForecast(env, { fetcher: fake, now: NOW + 6 * 36e5 });
check("grid cells looked up once, then reused", asked.filter(u => u.includes("/points/")).length === 1 && asked.filter(u => u.includes("/gridpoints/")).length === 23, asked.length);
check("each run kept, not overwritten", sql.prepare("SELECT count(DISTINCT issued) n FROM forecast_day WHERE county = 'montgomery'").get().n === 2);
console.log(`${pass}/${pass + fail} pass`);
if (fail) { // (Dec 14, owner: "start sky and temp archive") the hour's sky and temperature
const sp = { temperature: { uom: "wmoUnit:degC", values: [{ validTime: "2026-12-15T01:00:00+00:00/PT2H", value: -3 }, { validTime: "2026-12-15T03:00:00+00:00/PT1H", value: -5 }] },
  skyCover: { uom: "wmoUnit:percent", values: [{ validTime: "2026-12-15T00:00:00+00:00/PT6H", value: 12 }] },
  probabilityOfPrecipitation: { uom: "wmoUnit:percent", values: [{ validTime: "2026-12-15T00:00:00+00:00/P1DT0H", value: 40 }] },
  weather: { values: [{ validTime: "2026-12-15T02:00:00+00:00/PT1H", value: [{ weather: "rain" }, { weather: "snow" }] }] } };
const sn = skyNow(sp, Date.parse("2026-12-15T02:20:00Z"));
check("sky: the hour's temp (C -> F), cover, chance, and the strongest weather named", sn.temp_f === 27 && sn.sky_pct === 12 && sn.pop === 40 && sn.wx === "snow", sn);
check("sky: an hour with nothing named is null weather", skyNow(sp, Date.parse("2026-12-15T03:30:00Z")).wx === null && skyNow(sp, Date.parse("2026-12-15T03:30:00Z")).temp_f === 23);
const rs = await updateSky(env, { fetcher: async (u, o) => /Local Signals/.test(o.headers["User-Agent"]) ? new Response(JSON.stringify({ properties: sp })) : new Response("", { status: 403 }), now: Date.parse("2026-12-15T02:20:00Z") });
const srow = sql.prepare("SELECT * FROM sky_hour WHERE county = 'montgomery'").get();
check("sky: one row per county with a grid cell, stored by the hour", rs.counties === 23 && rs.failed === 1 && srow && srow.hour === "2026-12-15T02:00:00Z" && srow.temp_f === 27 && srow.wx === "snow", [rs, srow]);
console.log("FORECAST TESTS FAILED"); process.exit(1); }
