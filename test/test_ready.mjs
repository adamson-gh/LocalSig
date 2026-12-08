// (Dec 7, owner: "Yes") the backup power calculator: two taps, typical averages, plain sizes. node test/test_ready.mjs
import W from "../src/worker.js";
import { whNeeded, sizeOf, lengths, DEVICES, longestLine, planFor, readyBody, fitsHtml } from "../src/ready.js";
import { PRODUCTS, ASSOCIATE_NOTE } from "../src/products.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 300)); } };
check("fridge + phones + Wi-Fi for 6 h is about 450 Wh", whNeeded(50 + 1.3 + 12, 6) === 450, whNeeded(63.3, 6));
check("nothing picked -> 0", whNeeded(0, 24) === 0 && sizeOf(0) === "");
check("sizes in plain words", sizeOf(250) === "a small power station" && sizeOf(450) === "a small power station" && sizeOf(1800) === "a medium power station" && sizeOf(4000) === "a large power station");
check("a power bank only when nothing needs a wall outlet", sizeOf(100, false) === "a power bank" && sizeOf(250, true) === "a small power station" && sizeOf(400, false) === "a small power station");
check("the fridge and freezer are marked as needing start-up power; phones and laptop don't need an outlet", DEVICES.filter(d => d.motor).map(d => d.id).join() === "fridge,freezer" && DEVICES.filter(d => !d.ac).map(d => d.id).join() === "phones,laptop");
check("the ZIP's typical outage comes first, rounded up, at least 2 h", lengths(4.3)[0].h === 5 && /typical here/.test(lengths(4.3)[0].label) && lengths(0.5)[0].h === 2, JSON.stringify(lengths(4.3)));
check("no history -> 12 h, a day, two days", lengths(0).map(o => o.h).join() === "12,24,48");
check("a long typical outage doesn't duplicate a preset", lengths(30).map(o => o.h).join() === "12,24,48");
check("fridge, phones and Wi-Fi start picked", DEVICES.filter(d => d.on).map(d => d.id).join() === "fridge,phones,wifi");
const get = async p => (await W.fetch(new Request("https://localsig.test" + p), {}, { waitUntil: () => {} }, async () => new Response("{}"))).text();
const r = await get("/ready?zip=20850");
check("/ready answers with the two steps and no typed numbers", /1\. How long\?/.test(r) && /2\. What do you want to keep running\?/.test(r) && !/<input/.test(r));
check("notes: heaters and pumps, medical devices, carbon monoxide", /Space heaters/.test(r) && /medical-needs customer/.test(r) && /carbon monoxide/.test(r));
check("back link to the ZIP", /href="https:\/\/localsig\.test\/zip\/20850">Back to ZIP 20850/.test(r));
check("the page says why: outlets and start-up power", /at least 500 W of output/.test(r) && /wall outlets \(AC\)/.test(r));
check("paid links only inside What fits, each marked (Dec 8: the first one)", (r.match(/Paid link/g) || []).length === (r.match(/rel="sponsored noopener"/g) || []).length && !/sponsored/.test(r.split('id="fits"')[0]));
check("a bad zip is ignored", !/Back to/.test(await get("/ready?zip=<x>")));
check("About links to it", /href="https:\/\/localsig\.test\/ready">how much backup power/.test(await get("/about")));
// (Dec 8, owner: "Let's do it") the longest outage here, said honestly, with "Plan for that"; what to look for in a power station
{ const d = t => "Nov 26";
  const L = longestLine({ start: "2026-11-26T14:00:56Z", hours: 31.75, big_hours: 2.75 }, d);
  check("longest: most back with the neighborhood, the last home much later", L && L.text === "On Nov 26, most of this ZIP was back within 2 hours 45 min, but the last home waited about 32 hours." && L.plan === 48, L);
  const W = longestLine({ start: "x", hours: 15.5, big_hours: 15.5 }, d);
  check("longest: everyone out about as long - one plain sentence; plan picks 1 day", W && W.text === "On Nov 26, homes here were out for about 16 hours." && W.plan === 24, W);
  check("a short longest outage isn't shown", longestLine({ start: "x", hours: 4, big_hours: 4 }, d) === null && longestLine(null, d) === null);
  check("plan lengths: the next option up", planFor(9) === 12 && planFor(12) === 12 && planFor(30) === 48 && planFor(100) === 48);
  const esc = x => String(x);
  const body = readyBody({ origin: "https://x.test", zip: "20871", place: "Clarksburg", typical: 2, esc, longest: L });
  check("the page shows the line and a Plan for that button tied to a length option", /class="worst"/.test(body) && /id="plan" data-plan="48"/.test(body) && /data-h="48"/.test(body));
  check("what to look for: Wh, 500 W, LiFePO4, solar", /What to look for/.test(body) && /500 W or more/.test(body) && /LiFePO4/.test(body) && /solar input/.test(body));
  check("typical reads in words, no decimals", /typically lasted about 2 hours\./.test(body), body.slice(0, 600));
  check("no longest: no callout", !/class="worst"/.test(readyBody({ origin: "o", zip: "", place: "", typical: 0, esc, longest: null }))); }
// (Dec 8, owner: first affiliate link) What fits: hidden until the answer is a power station; Paid link; Amazon's rules; never during an outage
{ const esc = x => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const f = fitsHtml(esc);
  check("picks start hidden (the page shows them once the answer is a power station)", /<section id="fits" hidden>/.test(f));
  check("each pick: Paid link, sponsored, straight to Amazon", PRODUCTS.every(p => f.includes(p.url) && /^https:\/\/(link\.amazon|amzn\.to|www\.amazon\.com)\//.test(p.url)) && /Paid link/.test(f) && /rel="sponsored noopener"/.test(f));
  check("no prices anywhere in the picks (Amazon's rule)", !/\$\s?\d/.test(f));
  check("the Associates statement is with the picks", f.includes(ASSOCIATE_NOTE));
  check("specs and the checked date show", /1,024 Wh · 1,500 W \(3,000 W surge\) · LiFePO4 · 3 wall outlets/.test(f) && /checked Dec 8, 2026/.test(f), f.slice(0, 500));
  const on = readyBody({ origin: "o", zip: "20871", place: "", typical: 2, esc, longest: null, outNow: false });
  const off = readyBody({ origin: "o", zip: "20871", place: "", typical: 2, esc, longest: null, outNow: true });
  check("no picks while this ZIP has an outage", /id="fits"/.test(on) && !/id="fits"/.test(off));
  check("the page works out run-time from the picks and counts clicks by id only", /function fits\(w,wh,ac\)/.test(on) && /sendBeacon\('\/api\/click',a\.dataset\.id\)/.test(on));
  check("every product has the facts the card needs", PRODUCTS.every(p => p.id && p.name && p.wh > 0 && p.w > 0 && p.why && /^\d{4}-\d\d-\d\d$/.test(p.checked))); }
console.log(fail ? `${fail} failed, ${pass} passed` : `all ${pass} passed`);
if (fail) process.exit(1);
