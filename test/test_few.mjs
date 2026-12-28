// (Dec 7, owner: "Both") a ZIP with a few customers out is said calmly; WSSC's website notices aren't water notices. node test/test_few.mjs
import W from "../src/worker.js";
import { parseWater } from "../src/sources.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 300)); } };
const feed = n => async u => {
  if (u.includes("arcgis")) return new Response(JSON.stringify({ features: [{ attributes: { ZIPCODE1: "20850", ZIPName: "Rockville", outages: n, dt_stamp: Date.UTC(2026, 11, 7, 17, 0) } }] }));
  if (u.includes("opendata")) return new Response(JSON.stringify([{ area: "Montgomery", outages: String(n), customers: "391132", percent_out: "0.01", dt_stamp: "2026-12-07T12:00:00.000" }]));
  return new Response("{}");
};
const page = async n => (await W.fetch(new Request("https://localsignals.org/zip/20850"), {}, { waitUntil: () => {} }, feed(n))).text();
const one = await page(1), many = await page(310), none = await page(0);
check("1 out: a calm grey banner, 'A few homes out'", /background:#565c65">[\s\S]{0,400}A few homes out/.test(one), (one.match(/class="bar"[^<]*<[^]{0,300}/) || [])[0]);
check("1 out: says it's probably one home or one street", /Probably one home or one street, not the whole area\./.test(one));
check("1 out: no 'Out at your place?' line twice, and no orange alarm", !/Power out for some customers/.test(one) && !/Out at your place\?/.test(one));
check("310 out: the orange banner; the steps card starts open (Dec 12)", /Power out for some customers/.test(many) && /<details class="wd" open>/.test(many) && /Here's what you can do/.test(many));
// (Dec 12, owner: "yes" to the mockup) one "Here's what you can do" card in place of the fold and the generic What to do list
check("1 out: the steps card starts closed", /<details class="wd">/.test(one) && !/<details class="wd" open>/.test(one));
check("steps: Montgomery's three power companies to tap, not all seven", /<small>Pepco<\/small><b>1-877-737-2662<\/b>/.test(many) && /<small>Potomac Edison<\/small>/.test(many) && /<small>BGE<\/small>/.test(many) && !/SMECO|Choptank|Easton Utilities/.test(many.slice(many.indexOf('class="wd"'), many.indexOf("</details>", many.indexOf('class="wd"')))));
check("status: no 'as of' time on the page during an outage (Dec 12)", !/customers? without power in ZIP 20850 \(Rockville\) as of/.test(one + many) && /without power in ZIP 20850 \(Rockville\)\./.test(many));
// (Dec 15, owner: "yes") the banner carries the status: power on -> an "Alerts for <ZIP>" card; out -> the box without the big count
// (Dec 15, owner: "yes") the banner carries the status, Report an outage and Get alerts; power on: no box; out: the box keeps the details
check("power on: no status box, the banner's buttons; out: the banner counts, the box keeps the details", /<h1 class="zh">20850 · Rockville<\/h1>/.test(none) && /<details class="hb-dd pri"><summary>Alert me when the power goes out<\/summary>/.test(none) && !/class="status zs"/.test(none) && !/class="zs-h"/.test(none)
  && /Power is out · 310 homes/.test(many) && !/class="big num">310 /.test(many) && /class="status zs"/.test(many) && /<details class="hb-dd pri"><summary>Report an outage/.test(many));
// (Dec 13, owner) the water heads-up right under the status card; Be ready as an action step with a battery badge
{ const src = (await import("node:fs")).readFileSync(new URL("../src/worker.js", import.meta.url), "utf-8");
  // (Dec 15, owner's printout) the rows and the river heads-up live in the side panel's weather card (beside on a computer, under "Around you" on a phone)
  check("the summary rows, the water heads-up and other alerts go to the Be ready card", /rows: hbRowsHtml, water: x\.river, extra: brExtra\(sig\)/.test(src) && !/<div class="rows">/.test(src.slice(src.indexOf("function zipPage"), src.indexOf("function zipPage") + 20000)));
  check("Be ready: the picture banner (owner picked C) - the whole card is the link, for this ZIP", /<a class="rdy" href="https:\/\/localsignals\.org\/ready\?zip=20850"><span class="rdy-pic"[\s\S]*?Ready for the next outage\?<\/b>[\s\S]*?<span class="rdy-go">Make my outage plan · 2 min<\/span><\/span><\/a>/.test(none) && /class="rdy"/.test(many));
  check("Be ready comes right after the streak/share card when the power is on, once", (none.match(/class="rdy"/g) || []).length === 1 && none.indexOf('class="rows"') < none.indexOf('class="rdy"') && !/<summary><b>If your power goes out/.test(none) && (many.match(/class="rdy"/g) || []).length === 1); }
// (Dec 13, Search Console) the ZIP page answers what people search, as text and FAQPage data; no threshold in the words
{ const ld = (none.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1]; let j = null; try { j = JSON.parse(ld); } catch (e) {}
  check("ZIP questions: the power company with its number, out right now, alerts; FAQPage data that parses", /Power in Rockville \(20850\): questions/.test(none) && /Who is the power company for ZIP 20850\?/.test(none)
    && /Is the power out in Rockville \(20850\) right now\?/.test(none) && /No, no customers are reported without power right now\./.test(none) && j && j["@type"] === "FAQPage" && j.mainEntity.length >= 3
    && /Yes, 310 customers without power right now\./.test(many) && !/\b25\b/.test((none.match(/class="card zq"[\s\S]*?<\/section>/) || [""])[0])); }
{ const tw = await (await W.fetch(new Request("https://localsignals.org/town/gaithersburg"), {}, { waitUntil: () => {} }, feed(0))).text();
  check("town questions: its ZIP codes, the power company, alerts, as FAQPage data", /Which ZIP codes are in Gaithersburg, MD\?/.test(tw) && /Who is the power company in Gaithersburg\?/.test(tw) && /"@type":"FAQPage"/.test(tw)); }
{ const cp = await (await W.fetch(new Request("https://localsignals.org/county/montgomery"), {}, { waitUntil: () => {} }, feed(310))).text();   // (Dec 13, owner: county pages)
  const links = new Set((cp.match(/href="https:\/\/localsignals\.org\/zip\/\d{5}"/g) || []));
  check("county page: Be ready, every ZIP code linked (out ones first, with their count), questions and FAQPage data", /class="rdy"/.test(cp) && /Every ZIP code in Montgomery County/.test(cp) && links.size > 30
    && cp.slice(cp.indexOf("Every ZIP code in Montgomery County")).indexOf('href="https://localsignals.org/zip/20850"') < cp.slice(cp.indexOf("Every ZIP code in Montgomery County")).indexOf('href="https://localsignals.org/zip/20812"') && /20850<\/b> Rockville <span class="cz-out">310 out<\/span>/.test(cp)
    && /Who is the power company in Montgomery County\?/.test(cp) && /Yes, 310 customers without power across 1 of its/.test(cp) && /"@type":"FAQPage"/.test(cp), links.size); }
check("steps: no generic What to do list during an outage", !/<h2>What to do<\/h2>/.test(many));
check("steps: Share these steps, with the steps as the text", /Share these steps<\/button>/.test(many) && /data-text="Power(&#39;|')s out in ZIP 20850[^"]*If it(&#39;|')s your home, here(&#39;|')s what you can do:[^"]*1\. Report it: Pepco/.test(many));
const banner = (title, red = true) => `<div class="alert-item alert-8252${red ? " color-red" : ""}"><div><div><a href="/news/x"><div class="message-banner__title">${title} <div class="time">1764200000</div></div></a></div></div></div>\n`;
const w = parseWater(banner("Supplier Portal Login Temporarily Unavailable") + banner("Boil Water Advisory for parts of Laurel") + banner("Online payments down; low pressure in Olney"));
{ const w2 = parseWater(banner("Early Cashier Window Closure on December 16.") + banner("Customer Service Center closed for the holiday") + banner("Water main break: low pressure in Olney"));
  check("WSSC: office and cashier notices are left out, red or not (Dec 16, owner)", w2.length === 1 && /main break/.test(w2[0].title), JSON.stringify(w2.map(x => x.title))); }
check("WSSC: the supplier portal notice is left out; water notices stay", w.length === 2 && w[0].title.startsWith("Boil Water") && /low pressure/.test(w[1].title), JSON.stringify(w.map(x => x.title)));
console.log(fail ? `${fail} failed, ${pass} passed` : `all ${pass} passed`);
if (fail) process.exit(1);
