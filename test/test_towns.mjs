// (Dec 9, owner: "start with #1" - organic traffic) town pages for towns that span several ZIP codes, and titles that read like
// the searches people make during an outage. Made-up feeds. node test/test_towns.mjs
import W from "../src/worker.js";
import { TOWNS, townOfZip, townsInCounty } from "../src/towns.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 300)); } };
const rows = [{ area: "Montgomery", outages: "120", customers: "391084", percent_out: "0.03", dt_stamp: "2026-11-27T08:31:00.000" }];
const zips = [["20874", "Germantown", 95], ["20876", "Germantown", 0], ["20871", "Clarksburg", 3]];
const fake = async u => {
  if (u.includes("opendata")) return new Response(JSON.stringify(rows));
  if (u.includes("arcgis")) return new Response(JSON.stringify({ features: zips.filter(z => z[2]).map(([z, n, o]) => ({ attributes: { ZIPCODE1: z, ZIPName: n, outages: o, dt_stamp: Date.UTC(2026, 10, 27, 13, 31) } })) }));
  return new Response("{}");
};
const get = p => W.fetch(new Request("https://localsig.test" + p), {}, { waitUntil: () => {} }, fake);
const title = h => (h.match(/<title>([^<]*)<\/title>/) || [])[1];
const desc = h => (h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "";

check("23 towns, each in a county, Baltimore left to its own page", TOWNS.length === 23 && TOWNS.every(t => t.counties.length) && !TOWNS.some(t => t.slug === "baltimore"));
check("a ZIP knows its town; a county lists its towns", townOfZip("20876").slug === "germantown" && !townOfZip("20871") && townsInCounty("montgomery").map(t => t.slug).includes("silver-spring"));
const t = await (await get("/town/germantown")).text();
check("town page: a title like the search", title(t) === "Germantown, MD power outages now - Local Signals", title(t));
check("town page: the total across its ZIPs, and each ZIP linked with its count", /95 <span[^>]*>customers out/.test(t) && /across 1 of Germantown(&#39;|')s 2 ZIP codes/.test(t)
  && /href="https:\/\/localsig.test\/zip\/20874">20874<\/a><\/td><td class="num">95/.test(t) && /href="https:\/\/localsig.test\/zip\/20876">20876<\/a><\/td><td class="num">0/.test(t), t.slice(t.indexOf("<main"), t.indexOf("<main") + 1500));
check("town page: its county, and a description naming the power companies", /href="https:\/\/localsig.test\/county\/montgomery">Montgomery County/.test(t) && /from Pepco, Potomac Edison and BGE/.test(desc(t)), desc(t));
check("an unknown town is not a page", (await get("/town/atlantis")).status === 404 || /Not found/.test(await (await get("/town/atlantis")).text()));
const z = await (await get("/zip/20874")).text();
check("ZIP page: title leads with the town, and links to the whole town", title(z) === "Germantown, MD 20874 power outage now - Local Signals" && /href="https:\/\/localsig.test\/town\/germantown">All of Germantown/.test(z), title(z));
const z1 = await (await get("/zip/20871")).text();
check("a one-ZIP town: no town link", title(z1) === "Clarksburg, MD 20871 power outage now - Local Signals" && !/All of /.test(z1), title(z1));
const c = await (await get("/county/montgomery")).text();
check("county page: a title like the search, its towns linked", title(c) === "Montgomery County, MD power outages now - Local Signals" && /href="https:\/\/localsig.test\/town\/germantown">Germantown/.test(c), title(c));
check("county description: status first, then what the page offers", /^Montgomery County: /.test(desc(c)) && /how long outages here usually last/.test(desc(c)), desc(c));
const f = await (await get("/county/garrett")).text();
check("a county without clear service areas names no power company", !/ from (Pepco|BGE|Potomac Edison)/.test(desc(f)), desc(f));
const sm = await (await get("/sitemap.xml")).text();
check("the sitemap lists the town pages", /\/town\/germantown<\/loc>/.test(sm) && (sm.match(/\/town\//g) || []).length === 23);
// (Dec 9, owner: "yeah - good idea") /api/outages: places over a size, towns added up - what Morty reads to offer a post
const ao = await (await get("/api/outages?county=montgomery&min=50")).json();
check("api/outages: Germantown added up as a town; a smaller place under the line left out", ao.places.length === 1 && ao.places[0].kind === "town" && ao.places[0].key === "germantown" && ao.places[0].out === 95 && /\/town\/germantown$/.test(ao.places[0].url), JSON.stringify(ao));
const ao2 = await (await get("/api/outages?county=montgomery&min=2")).json();
check("api/outages: a ZIP outside the towns is its own place, biggest first", ao2.places.map(p => p.key).join() === "germantown,20871" && ao2.places[1].name === "Clarksburg", JSON.stringify(ao2.places));
check("api/outages: another county asked -> nothing here", (await (await get("/api/outages?county=frederick&min=2")).json()).places.length === 0);
// (Dec 9, owner: "wouldn't that be better handled on the same page?") the home box answers on the same page
const w = async q => (await (await get("/api/where?q=" + encodeURIComponent(q))).json());
check("where: ZIP, county, town, one-ZIP place", (await w("20874")).url.endsWith("/zip/20874") && (await w("Montgomery")).url.endsWith("/county/montgomery") && (await w("Germantown, MD")).url.endsWith("/town/germantown") && (await w("Clarksburg")).url.endsWith("/zip/20871"));
check("where: not in Maryland -> the message, no address", !(await w("Fairfax")).url && /isn't a Maryland ZIP code, county or town/.test((await w("22030")).error));
const hm = await (await get("/")).text();
check("home: the menu box says ZIP code, town or county, has a message line and its script", /aria-label="ZIP code, town or county"/.test(hm) && /class="hs-err" role="status" aria-live="polite"/.test(hm) && /\/api\/where\?q=/.test(hm));
check("without the script: a town typed in the box still lands on its page", (await get("/zip?zip=Germantown")).headers.get("location") === "https://localsig.test/town/germantown");
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("TOWN TESTS FAILED"); process.exit(1); }
