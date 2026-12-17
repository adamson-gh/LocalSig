// (Dec 10, owner: "we should see what people are submitting") lookups the site couldn't answer keep what was typed - cleaned, short,
// nothing about the person; answered lookups keep nothing new. node test/test_asked.mjs
import { askedText, logCall } from "../src/log.js";
import W from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 300)); } };
check("cleaned: odd characters out, 30 characters at most", askedText("  <b>Ocean City</b>; DROP ") === "b Ocean City b DROP" && askedText("x".repeat(50)).length === 30 && askedText("") === null);
const rows = [];
const env = { DB: { prepare: sql => ({ bind: (...a) => ({ run: async () => { rows.push({ sql, a }); } }) }) } };
logCall(env, null, { kind: "page", tool: "zip", zip: "20899", status: "unknown" });
logCall(env, null, { kind: "page", tool: "zip", zip: "20874", status: "none" });
check("a miss keeps the typed ZIP; an answered one keeps nothing new", rows[0].a[8] === "20899" && rows[1].a[8] === null && /asked, r, nc, cr, pr\) SELECT/.test(rows[0].sql), JSON.stringify(rows.map(r => r.a[8])));
rows.length = 0;
const r = await W.fetch(new Request("https://localsig.test/api/where?q=Atlantis%20MD"), env, { waitUntil: () => {} }, async () => new Response("{}"));
await new Promise(res => setTimeout(res, 20));
check("the search box's miss is logged with what was typed", (await r.json()).error && rows.some(x => x.a[4] === "search" && x.a[8] === "Atlantis MD"), JSON.stringify(rows.map(x => x.a)));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("ASKED TESTS FAILED"); process.exit(1); }
