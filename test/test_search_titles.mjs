// (Dec 14, owner: "yes") titles and headings match how people search: "<place> power outage today", "updated every 15 minutes";
// the most-searched Montgomery towns get a "Right now" line under the heading
import { townPage, NOW_TOWNS } from "../src/worker.js";
import { townBySlug } from "../src/towns.js";
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) pass++; else { fail++; console.log("  FAIL " + n, d === undefined ? "" : d); } };
const snap = { fetched: "2026-12-14T23:15:00Z", zips: { rows: [{ zip: "20877", out: 312 }] } };
const html = async r => (r instanceof Response ? await r.text() : String(r));
const g = await html(townPage("https://localsig.test", townBySlug("gaithersburg"), snap));
check("town title leads with 'power outage today' and the update rate", /<title>Gaithersburg, MD power outage today - updated every 15 minutes - Local Signals<\/title>/.test(g), (g.match(/<title>[^<]*/) || [""])[0]);
check("town heading says it too", /<h1>Gaithersburg, MD power outage today<\/h1>/.test(g));
check("Gaithersburg gets the Right now line", /class="nowl"><b>Right now in Gaithersburg:<\/b>/.test(g) && /as of /.test(g));
check("the four towns", ["gaithersburg", "silver-spring", "germantown", "rockville"].every(s => NOW_TOWNS.has(s) && townBySlug(s)));
const other = await html(townPage("https://localsig.test", townBySlug("upper-marlboro"), snap));
check("other towns: no Right now line", !/class="nowl"/.test(other));
console.log(`${pass}/${pass + fail} pass`); if (fail) process.exit(1);
