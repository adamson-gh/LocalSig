// (Dec 6, owner: "yes") a history page says what's happening right now, from the live reading - the cached body never hides a current
// outage. Made-up feeds. node test/test_live_line.mjs
import W from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 300)); } };
let rows = [{ area: "Montgomery", outages: "9847", customers: "391084", percent_out: "2.518", dt_stamp: "2026-11-27T08:31:00.000" },
            { area: "Prince Georges", outages: "12", customers: "330000", percent_out: "0.004", dt_stamp: "2026-11-27T08:31:00.000" }];
const fake = async u => {
  if (u.includes("opendata")) return new Response(JSON.stringify(rows));
  if (u.includes("arcgis")) return new Response(JSON.stringify({ features: [{ attributes: { ZIPCODE1: "21201", ZIPName: "Baltimore", outages: 310, dt_stamp: Date.UTC(2026, 10, 27, 13, 31) } }] }));
  return new Response("{}");
};
const get = p => W.fetch(new Request("https://localsig.test" + p), {}, { waitUntil: () => {} }, fake);
const mo = await get("/history/county/montgomery"), mt = await mo.text();
check("a county outage at the counted level: 'Right now' with the count, and it joins the history", /Right now:<\/b> 9,847 customers out \(2.52%\)/.test(mt) && /joins this history when it ends/.test(mt), mt.slice(mt.indexOf("<h1>"), mt.indexOf("<h1>") + 400));
const pg = await (await get("/history/county/prince-georges")).text();
check("a few out, below the level: says so - won't be in this history", /Right now:<\/b> 12 customers out/.test(pg) && /won't show up in this history/.test(pg));
const zp = await (await get("/history/21201")).text();
check("a ZIP with customers out: 'Right now' with its count and a live link", /Right now:<\/b> 310 customers out in this ZIP/.test(zp) && /href="\/zip\/21201"/.test(zp));
const quiet = await (await get("/history/20850")).text();
check("nothing out: no line, no leftover marker", !/Right now:/.test(quiet) && !quiet.includes("<!--LIVE-->"));
check("browsers re-ask within a minute", /max-age=60/.test(mo.headers.get("cache-control") || ""), mo.headers.get("cache-control"));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("LIVE LINE TESTS FAILED"); process.exit(1); }
