// (Dec 16, owner: "yes" to the "what if the feeds break" test) node test/test_feeds_break.mjs
// When a source is down, errors, sends junk or an empty reply, or stops changing, no page may say everything is fine.
import W from "../src/worker.js";
import { frozenSince } from "../src/sources.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 300)); } };
const strip = h => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const get = async (p, f) => strip(await (await W.fetch(new Request("https://localsignals.org" + p), {}, { waitUntil: () => {} }, f)).text());
const ALL_CLEAR = /Power is on all around you|Power is on across all|nothing to watch tonight|Weather, water, grid all normal/;
const modes = { down: async () => { throw new Error("down"); }, err500: async () => new Response("oops", { status: 500 }), junk: async () => new Response("<html>maintenance</html>"), empty: async () => new Response("[]") };
for (const [m, f] of Object.entries(modes)) for (const p of ["/", "/zip/20850", "/county/montgomery"]) {
  const s = await get(p, f);
  check(`${m} ${p}: says it can't read, never all clear`, !ALL_CLEAR.test(s) && /can(&#39;|')?t|couldn(&#39;|')?t|unknown/i.test(s), (s.match(ALL_CLEAR) || [""])[0]);
}
// frozen: the state answers, but its newest reading is two days old
const old = "2026-12-14T08:31:00.000";
const frozen = async u => u.includes("opendata") ? new Response(JSON.stringify([{ area: "Montgomery", outages: "900", customers: "391084", percent_out: "0.23", dt_stamp: old }]))
  : new Response(JSON.stringify({ features: [] }));
for (const p of ["/", "/zip/20850", "/county/montgomery"]) check(`frozen ${p}: the out-of-date notice`, /haven(&#39;|')t changed since Mon Dec 14, 8:31 AM, so they may be out of date/.test(await get(p, frozen)));
check("frozenSince: 3 hours old counts, 2 hours doesn't", frozenSince({ outages: { v: { a: { as_of: "2026-12-16T06:00" } } } }, Date.parse("2026-12-16T14:00:00Z")) === "2026-12-16T06:00"
  && frozenSince({ outages: { v: { a: { as_of: "2026-12-16T07:30" } } } }, Date.parse("2026-12-16T14:00:00Z")) === "");
console.log(fail ? `${fail} failed, ${pass} passed` : `all ${pass} passed`);
if (fail) process.exit(1);
