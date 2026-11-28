// Writes each LocalSig page (made-up sources) to a folder for the phone test: p0.html ... first line "<!-- /path -->".
import W from "../src/worker.js";
import { writeFileSync } from "node:fs";
const dir = process.argv[2];
const ROWS = [{ area: "Montgomery", outages: "9847", customers: "391084", percent_out: "2.518", dt_stamp: "2026-11-27T08:31:00.000" }];
const W1 = { features: [{ id: "https://api.weather.gov/alerts/urn:oid:2.49.0.1.840.0.0b2b1f0a8c9a1d4e2f3b4c5d6e7f8091a2b3c4d5.001.1", properties: { event: "Winter Storm Warning", status: "Actual", ends: "2026-11-28T06:00:00-05:00", geocode: { SAME: ["024031"] } } }] };
const HTML = `<div class="alert-item alert-8252 color-red"><div><div><a href="/news/2026/november/a-very-long-notice-address-that-could-push-the-page-wider-than-a-phone"><div class="message-banner__title">Essential Water Use Only Request Due to Power Outages at the Potomac Water Filtration Plant <div class="time">1</div></div></a></div></div></div>`;
const fake = async u => u.includes("opendata") ? new Response(JSON.stringify(ROWS)) : u.includes("arcgis") ? new Response(JSON.stringify({ features: [{ attributes: { ZIPCODE1: "21201", ZIPName: "Baltimore", outages: 310, dt_stamp: 0 } }] }))
  : u.includes("weather.gov") ? new Response(JSON.stringify(W1)) : u.includes("wssc") ? new Response(HTML) : new Response("<rss></rss>");
const paths = ["/", "/county/montgomery", "/county/frederick", "/zip?zip=21201", "/zip?zip=21740", "/zip?zip=90210", "/about", "/agents", "/county/prince-georges", "/county/narnia"];
let i = 0;
for (const p of paths) writeFileSync(`${dir}/p${i++}.html`, `<!-- ${p} -->\n` + await (await W.fetch(new Request("https://localsig.adamson-cf.workers.dev" + p), {}, {}, fake)).text());
