// (Dec 11, owner's selling rules) free help before paid help; nothing to buy while the area is out; how the site is paid for.
import assert from "node:assert/strict";
import { readyBody } from "../src/ready.js";
const esc = s => String(s);
const h = readyBody({ origin: "https://x", zip: "20874", place: "Germantown", typical: 1, esc, longest: null, outNow: 0, county: "montgomery" });
assert.ok(h.indexOf("Free ways through an outage first") > 0 && h.indexOf("Free ways through an outage first") < h.indexOf("Paid link"), "the free steps come before any paid link");
const out = readyBody({ origin: "https://x", zip: "20874", place: "Germantown", typical: 1, esc, longest: null, outNow: 500, county: "montgomery" });
assert.ok(!/Paid link/.test(out) && out.includes("Free ways through an outage first"), "while the area is out: free steps, nothing to buy");
import W from "../src/worker.js";
const about = await (await W.fetch(new Request("https://localsignals.org/about"), {}, { waitUntil: () => {} })).text();
assert.ok(about.includes("How Local Signals is paid for") && /never affect the data/.test(about), "the About page says how the site is paid for");
import { readFileSync } from "fs";
assert.ok(/z\.out >= ZIP_FEW \? "" : `<p><b>Be ready:<\/b>/.test(readFileSync(new URL("../src/worker.js", import.meta.url), "utf-8")), "no Be ready link on a ZIP page with an outage on");
for (const f of ["../src/ready.js", "../src/products.js", "../src/quote.js"]) assert.ok(!/act now|don't wait|hurry|limited time|before it's too late/i.test(readFileSync(new URL(f, import.meta.url), "utf-8")), "no pressure words in " + f);
console.log("test_selling ok");
