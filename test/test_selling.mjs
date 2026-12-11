// (Dec 11, owner's selling rules) free help before paid help; nothing to buy while the area is out; how the site is paid for.
import assert from "node:assert/strict";
import { readyBody } from "../src/ready.js";
const esc = s => String(s);
const h = readyBody({ origin: "https://x", zip: "20874", place: "Germantown", typical: 1, esc, longest: null, outNow: 0, county: "montgomery" });
assert.ok(h.indexOf("Free ways through an outage first") > 0 && h.indexOf("Free ways through an outage first") < h.indexOf("Paid link"), "the free steps come before any paid link");
const out = readyBody({ origin: "https://x", zip: "20874", place: "Germantown", typical: 1, esc, longest: null, outNow: 500, county: "montgomery" });
assert.ok(out.indexOf("Free ways through an outage first") < out.indexOf("Paid link") && out.indexOf("Paid link") > 0, "while the area is out: the free steps first, the picks still there (owner, Dec 11)");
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
