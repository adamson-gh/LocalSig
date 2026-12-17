// (Dec 11, owner's selling rules) free help before paid help; nothing to buy while the area is out; how the site is paid for.
import assert from "node:assert/strict";
import { readyBody } from "../src/ready.js";
const esc = s => String(s);
const h = readyBody({ origin: "https://x", zip: "20874", place: "Germantown", typical: 1, esc, longest: null, outNow: 0, county: "montgomery" });
// (Dec 12, owner: rule 2 now - the free answer first, inside the assessment, before the size and the picks)
const F = "What you can cover for free";   // (Dec 17, owner: "a bit wordy") renamed
assert.ok(h.indexOf(F) > 0 && h.indexOf(F) < h.indexOf("4. Your best fit") && h.indexOf(F) < h.indexOf("Paid link"), "the free answer comes before the size and any paid link");
assert.ok(/case'phones':return\['free'/.test(h) && /case'fridge':return H<=4\?\['free'/.test(h), "phones always have a free answer; the fridge does for short outages");
assert.ok(/you may not need to buy anything/.test(h), "it says so when nothing needs buying");
assert.ok(!/Free ways through an outage first/.test(h), "the separate free box is gone (owner, Dec 12)");
const out = readyBody({ origin: "https://x", zip: "20874", place: "Germantown", typical: 1, esc, longest: null, outNow: 500, county: "montgomery" });
assert.ok(out.indexOf(F) < out.indexOf("Paid link") && out.indexOf("Paid link") > 0, "while the area is out: the free answer first, the picks still there (owner, Dec 11)");
import W from "../src/worker.js";
const about = await (await W.fetch(new Request("https://localsignals.org/about"), {}, { waitUntil: () => {} })).text();
assert.ok(about.includes("How Local Signals is paid for") && /never affect the data/.test(about), "the About page says how the site is paid for");
import { readFileSync } from "fs";

for (const f of ["../src/ready.js", "../src/products.js", "../src/quote.js"]) assert.ok(!/act now|don't wait|hurry|limited time|before it's too late/i.test(readFileSync(new URL(f, import.meta.url), "utf-8")), "no pressure words in " + f);
import { guideBody } from "../src/help.js";
const r = guideBody("rights", "https://x", esc);
assert.ok(r.indexOf("</ol>") > 0 && r.indexOf("</ol>") < r.indexOf('href="https://x/ready"'), "the Too many outages? page: the steps first, then the box pointing to Be ready");
assert.ok(!r.includes("Paid link") && !r.includes("sponsored") && !r.includes("Damage or spoiled"), "the box is the site's own Be ready page, not a paid link");
console.log("test_selling ok");
