// (Dec 9, owner: "start with #1" - organic traffic) town pages for towns that span several ZIP codes, and titles that read like
// the searches people make during an outage. Made-up feeds. node test/test_towns.mjs
import W from "../src/worker.js";
import { TOWNS, townOfZip, townsInCounty } from "../src/towns.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 300)); } };
const rows = [{ area: "Prince George's", outages: "120", customers: "391084", percent_out: "0.03", dt_stamp: "2026-11-27T08:31:00.000" }];
const zips = [["20772", "Upper Marlboro", 95], ["20774", "Upper Marlboro", 0], ["20607", "Accokeek", 3]];
const fake = async u => {
  if (u.includes("opendata")) return new Response(JSON.stringify(rows));
  if (u.includes("arcgis")) return new Response(JSON.stringify({ features: zips.filter(z => z[2]).map(([z, n, o]) => ({ attributes: { ZIPCODE1: z, ZIPName: n, outages: o, dt_stamp: Date.UTC(2026, 10, 27, 13, 31) } })) }));
  return new Response("{}");
};
const get = p => W.fetch(new Request("https://localsig.test" + p), {}, { waitUntil: () => {} }, fake);
const title = h => (h.match(/<title>([^<]*)<\/title>/) || [])[1];
const desc = h => (h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "";

check("23 towns, each in a county, Baltimore left to its own page", TOWNS.length === 23 && TOWNS.every(t => t.counties.length) && !TOWNS.some(t => t.slug === "baltimore"));
check("a ZIP knows its town; a county lists its towns", townOfZip("20774").slug === "upper-marlboro" && !townOfZip("20607") && townsInCounty("montgomery").map(t => t.slug).includes("silver-spring"));
const t = await (await get("/town/upper-marlboro")).text();
check("town page: a title like the search", title(t) === "Upper Marlboro, MD power outage today - updated every 15 minutes - Local Signals", title(t));
check("town page: the total across its ZIPs, and each ZIP linked with its count", /95 <span[^>]*>customers out/.test(t) && /across 1 of Upper Marlboro(&#39;|')s 2 ZIP codes/.test(t)
  && /href="https:\/\/localsig.test\/zip\/20772">20772<\/a><\/td><td class="num">95/.test(t) && /href="https:\/\/localsig.test\/zip\/20774">20774<\/a><\/td><td class="num">0/.test(t), t.slice(t.indexOf("<main"), t.indexOf("<main") + 1500));
check("town page: its county, and a description naming the power companies", /href="https:\/\/localsig.test\/county\/prince-georges">Prince George(&#39;|')s County/.test(t) && /from Pepco, BGE and SMECO/.test(desc(t)), desc(t));
check("an unknown town is not a page", (await get("/town/atlantis")).status === 404 || /Not found/.test(await (await get("/town/atlantis")).text()));
const z = await (await get("/zip/20772")).text();
check("ZIP page: title leads with the town, and links to the whole town", title(z) === "Upper Marlboro, MD 20772 power outage today - updated every 15 minutes - Local Signals" && /href="https:\/\/localsig.test\/town\/upper-marlboro"[^>]*>All of Upper Marlboro/.test(z), title(z));
const z1 = await (await get("/zip/20607")).text();
check("a one-ZIP town: no town link", title(z1) === "Accokeek, MD 20607 power outage today - updated every 15 minutes - Local Signals" && !/All of /.test(z1), title(z1));
const c = await (await get("/county/prince-georges")).text();
check("county page: a title like the search, its towns linked", title(c) === "Prince George's County, MD power outage today - updated every 15 minutes - Local Signals" && /href="https:\/\/localsig.test\/town\/upper-marlboro">Upper Marlboro/.test(c), title(c));
check("county description: status first, then what the page offers", /^Prince George(&#39;|')s County: /.test(desc(c)) && /how long outages here usually last/.test(desc(c)), desc(c));
const f = await (await get("/county/garrett")).text();
check("a county without clear service areas names no power company", !/ from (Pepco|BGE|Potomac Edison)/.test(desc(f)), desc(f));
const sm = await (await get("/sitemap.xml")).text();
check("the sitemap lists the town pages", /\/town\/upper-marlboro<\/loc>/.test(sm) && (sm.match(/\/town\//g) || []).length === 23);
// (Dec 9, owner: "yeah - good idea") /api/outages: places over a size, towns added up - what Morty reads to offer a post
const ao = await (await get("/api/outages?county=prince-georges&min=50")).json();
check("api/outages: Upper Marlboro added up as a town; a smaller place under the line left out", ao.places.length === 1 && ao.places[0].kind === "town" && ao.places[0].key === "upper-marlboro" && ao.places[0].out === 95 && /\/town\/upper-marlboro$/.test(ao.places[0].url), JSON.stringify(ao));
const ao2 = await (await get("/api/outages?county=prince-georges&min=2")).json();
check("api/outages: a ZIP outside the towns is its own place, biggest first", ao2.places.map(p => p.key).join() === "upper-marlboro,20607" && ao2.places[1].name === "Accokeek", JSON.stringify(ao2.places));
check("api/outages: another county asked -> nothing here", (await (await get("/api/outages?county=frederick&min=2")).json()).places.length === 0);
// (Dec 9, owner: "wouldn't that be better handled on the same page?") the home box answers on the same page
const w = async q => (await (await get("/api/where?q=" + encodeURIComponent(q))).json());
check("where: ZIP, county, town, one-ZIP place", (await w("20772")).url.endsWith("/zip/20772") && (await w("Montgomery")).url.endsWith("/county/montgomery") && (await w("Upper Marlboro, MD")).url.endsWith("/town/upper-marlboro") && (await w("Accokeek")).url.endsWith("/zip/20607"));
check("where: not in Maryland -> the message, no address", !(await w("Fairfax")).url && /isn't a Maryland ZIP code, county or town/.test((await w("22030")).error));
const hm = await (await get("/")).text();
check("home: the menu box says ZIP code, town or county, has a message line and its script", /aria-label="ZIP code, town or county"/.test(hm) && /class="hs-err" role="status" aria-live="polite"/.test(hm) && /\/api\/where\?q=/.test(hm));
check("without the script: a town typed in the box still lands on its page", (await get("/zip?zip=Upper Marlboro")).headers.get("location") === "https://localsig.test/town/upper-marlboro");
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("TOWN TESTS FAILED"); process.exit(1); }
