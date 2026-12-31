// (Dec 9, owner: "a 10 or 20 second micro article with the feel of a newspaper") The Local Signal. Made-up numbers. node test/test_news.mjs
import W from "../src/worker.js";
import { newsItem, CIVIC } from "../src/news.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 400)); } };
const ZIPS = [{ kind: "zip", k: "20874", days: 27, outages: 2, hours: 40, typical: 3, peers: 389 }, { kind: "zip", k: "21215", days: 27, outages: 4, hours: 152.3, typical: 12.75, peers: 389 }];
const CTYS = [{ kind: "county", k: "baltimore-county", days: 27, outages: 13, hours: 96.8, typical: 1 }, { kind: "county", k: "montgomery", days: 27, outages: 9, hours: 60.5, typical: 0.25 }];
const n = newsItem(ZIPS, CTYS);
const all = n.lines.join(" ") + " " + n.civic.text;
check("the lead: the ZIP with the most outage hours, said as recent weeks (never a day count)", n.lines[0] === "Baltimore's ZIP 21215 had outages adding up to 152 hours in recent weeks, more than any other Maryland ZIP code, State outage readings show.", n.lines[0]);
check("the county that led, then Montgomery's own line", n.lines[1] === "Baltimore County led the counties at 97 hours." && n.lines[2] === "In Montgomery County, 9 outages added up to 61 hours; the typical one was over in 15 minutes.", n.lines.slice(1));
check("short: a 20-second read (under 100 words)", all.split(/\s+/).length < 100, all.split(/\s+/).length);
check("impartial: no blame words", !/\b(fail|failed|blame|fault|should|must|outrage|neglect)\b/i.test(all), all);
check("the civic line is dated and sourced", /^\d{4}-\d\d-\d\d$/.test(CIVIC.asOf) && CIVIC.sources.length >= 1 && CIVIC.sources.every(([t, u]) => /^https:\/\//.test(u)));
check("Montgomery leading: no line about itself twice", newsItem(ZIPS, [{ k: "montgomery", hours: 60, outages: 9, days: 27 }]).lines.length === 2);
check("nothing to report -> no item", newsItem([], CTYS) === null && newsItem(ZIPS, []) === null);
const DB = { prepare: sql => ({ bind: kind => ({ all: async () => ({ results: kind === "zip" ? ZIPS : kind === "county" ? CTYS : [] }), run: async () => ({}), first: async () => null }) }) };
const fake = async u => new Response(u.includes("opendata") ? "[]" : "{}");
const get = p => W.fetch(new Request("https://localsig.test" + p), { DB }, { waitUntil: () => {} }, fake);
const home = await (await get("/")).text();
check("home page: the item, short, linking to /news", /The Local Signal/.test(home) && /Where Maryland(&#39;|')s power stayed out longest/.test(home) && /href="https:\/\/localsig.test\/news">Sources and the full numbers/.test(home));
const nw = await (await get("/news")).text();
check("/news: the whole item with the early note and sources", /<title>The Local Signal: Maryland power outage news - Local Signals<\/title>/.test(nw) && /Early numbers, still settling\./.test(nw) && /psc\.maryland\.gov/.test(nw), nw.slice(0, 300));
check("no database: the home page still works, without the item", !/<article class="news">/.test(await (await W.fetch(new Request("https://localsig.test/"), {}, { waitUntil: () => {} }, fake)).text()));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("NEWS TESTS FAILED"); process.exit(1); }
