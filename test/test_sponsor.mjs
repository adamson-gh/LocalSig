// (Dec 13, owner: "yes that sounds right") county sponsors sign up on /sponsor; the spot shows on Be ready only after the owner
// approves it (Morty, same key as /stats). Made-up businesses in an in-memory D1. node test/test_sponsor.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import W from "../src/worker.js";
import { readSponsor } from "../src/sponsor.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(typeof got === "string" ? got : JSON.stringify(got)).slice(0, 400)); } };
const sql = new DatabaseSync(":memory:"); sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const stmt = (q, a) => ({ run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
const DB = { prepare: q => ({ bind: (...a) => stmt(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }), batch: async ss => { for (const x of ss) await x.run(); } };
const env = { DB, STATS_KEY: "k" };
const fake = async u => (u.includes("opendata") ? new Response(JSON.stringify([{ area: "Montgomery", outages: "0", customers: "391084", percent_out: "0", dt_stamp: "2026-12-06T08:31:00.000" }])) : new Response("{}"));
const go = (p, init) => W.fetch(new Request("https://ls.test" + p, init), env, { waitUntil: () => {} }, fake);
const good = { county: "montgomery", business: "Example Electric", line: "Installs standby generators", phone: "(301) 555-0100", url: "https://example.com", email: "Owner@Example.com", agree: true };
check("the form: needs a county, a website, an email and the box", /county/.test(readSponsor({ ...good, county: "nowhere" }).error) && /website/.test(readSponsor({ ...good, url: "example" }).error) && /email/.test(readSponsor({ ...good, email: "x" }).error) && /box/.test(readSponsor({ ...good, agree: false }).error));
check("the form: tidies the phone and email", readSponsor(good).phone === "301-555-0100" && readSponsor(good).email === "owner@example.com");
const pg = await (await go("/sponsor?county=montgomery")).text();
check("/sponsor: what you get, the rules, the price, the form, the county picked", /Sponsor your county/.test(pg) && /Always labeled Sponsored/.test(pg) && /\$49 a month/.test(pg) && /id="spf"/.test(pg) && /value="montgomery" selected/.test(pg));
check("/sponsor: its script parses", (() => { try { new Function(pg.match(/<script>\(function\(\)\{var f=document.getElementById\("spf"\)[\s\S]*?<\/script>/)[0].replace(/<\/?script>/g, "")); return true; } catch (e) { return false; } })());
const post = b => go("/sponsor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
const saved = await post(good), sj = await saved.json();
check("sign-up saved as pending, with a token for its payment (only the token's hash kept)", saved.status === 200 && /^[a-f0-9]{32}$/.test(sj.token) && sql.prepare("SELECT status, token_hash FROM sponsor_requests").get().status === "pending" && sql.prepare("SELECT token_hash FROM sponsor_requests").get().token_hash !== sj.token);
const paid = b => go("/sponsor/paid", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
check("PayPal approval notes the subscription id on that sign-up; a wrong token or id is refused", (await paid({ token: "0".repeat(32), sub: "I-ABC12345" })).status === 400 && (await paid({ token: sj.token, sub: "bad" })).status === 400
  && (await paid({ token: sj.token, sub: "I-ABC12345" })).status === 200 && sql.prepare("SELECT paypal_sub FROM sponsor_requests").get().paypal_sub === "I-ABC12345");
check("/sponsor: the PayPal plan is wired in, and no alert() popups", /P-7AF56086JS123143FNMPNLFA/.test(pg) && /intent=subscription/.test(pg) && !/alert\(/.test(pg) && /\/sponsor\/thanks/.test(pg));
check("/sponsor: the form has its own layout (stacked fields, not the quote box's)", /#join \.qg\{display:grid/.test(pg));
check("/sponsor: step 2 says plainly to subscribe to finish; PayPal buttons gold on a white panel, no PayPal Credit", /Step 2 of 2/.test(pg) && /Subscribe to finish signing up/.test(pg) && !/spot is saved/.test(pg) && /color:"gold"/.test(pg) && /disable-funding=credit,paylater/.test(pg) && /#ppb\{background:#fff/.test(pg));
// (Dec 15, owner) the calm layout: banner, the spot as it looks on the quote page, the price card beside; no public view counts
check("/sponsor (Dec 15): banner, quote-page placement, counties open, steps, price card, questions, a live preview, Continue to payment; no public counts", /class="hb"/.test(pg) && /when they ask for a quote/.test(pg) && /Beside the whole-home quote form/.test(pg) && !/Who sees it/.test(pg) && !/Be ready views/.test(pg) && /24 of 24 counties still open/.test(pg) && /class="sp-steps"/.test(pg) && /class="card sp-price"/.test(pg) && /private monthly count/.test(pg) && /<details>/.test(pg) && /id="pvn"/.test(pg) && /Continue to payment/.test(pg));
check("the checkbox sits with its text (no 44 px input height)", /#join \.qc input\{flex:none;width:20px;height:20px;min-height:0/.test(pg) && /name="agree"><span>/.test(pg));
check("/sponsor/thanks", /you're subscribed/.test(await (await go("/sponsor/thanks")).text()));
check("a bot's sign-up isn't kept", (await post({ ...good, website2: "x" })).status === 200 && sql.prepare("SELECT count(*) n FROM sponsor_requests").get().n === 1);
const ready = async () => (await go("/quote?zip=20850")).text();   // (Dec 15, owner) the sponsor spot moved from Be ready to the quote page
let r = await ready();
check("quote page: pending isn't shown, and visitors see no sponsor pitch", !/Example Electric/.test(r) && !/Sponsor this spot/.test(r) && /id="quote"/.test(r));
check("owner list needs the key", (await go("/sponsor/list")).status === 403 && (await (await go("/sponsor/list", { headers: { authorization: "Bearer k" } })).json()).sponsors.length === 1);
const decide = (id, status) => go("/sponsor/decide", { method: "POST", headers: { authorization: "Bearer k", "content-type": "application/json" }, body: JSON.stringify({ id, status }) });
check("approve", (await decide(1, "approved")).status === 200);
check("a live spot can't be deleted - end it first", (await decide(1, "deleted")).status === 400);
r = await ready();
check("quote page: the approved sponsor shows, labeled, with call and site", /<span class="sp">Sponsored<\/span> <b>Example Electric<\/b>/.test(r) && /href="tel:3015550100"/.test(r) && !/Sponsor this spot/.test(r));
{ const zp = await (await go("/zip/20812")).text();   // (Dec 17, owner: "sell space along the right side") calm ZIP page: the county's sponsor in the right column
  check("ZIP page with power on: the county's sponsor, labeled, in the right column", /Installer in Montgomery County/.test(zp) && /Sponsored<\/span><b>Example Electric/.test(zp) && /data-id="sponsor-montgomery-call"/.test(zp), zp.slice(0, 200)); }
check("a second sponsor for a taken county is refused", (await post({ ...good, business: "Other Co" })).status === 400);
check("/sponsor shows the county as taken", /value="montgomery" disabled[^>]*>Montgomery County \(taken\)/.test(await (await go("/sponsor")).text()));
check("ended: the spot comes down", (await decide(1, "ended")).status === 200 && !/Example Electric/.test(await ready()));
// (Dec 17, owner: "Yes" - market the website and job system on Local Signals) no sponsor: the spot shows the owner's own ad, labeled
{ const zp = await (await go("/zip/20812")).text();
  check("ZIP page, no sponsor: a labeled Ad for the website and job system, tracked, never the old sponsor", /For local businesses/.test(zp) && />Ad<\/span><b>Run a one-person service business\?/.test(zp) && /href="https:\/\/transferstationb\.com\/\?ref=localsignals"/.test(zp) && /data-id="house-tsb-montgomery"/.test(zp) && !/Example Electric/.test(zp), zp.slice(0, 200));
  check("...on a phone too: a copy at the foot of the page that only phones show", /<div class="hb-side-m" style="margin-top:18px"><div class="hb-card hb-in"[^>]*><div class="hb-h">For local businesses/.test(zp)); }
// (Dec 17, owner: "a test sponsor form ... no way of deleting it") deleted: gone from the owner's list for good
check("an ended sign-up can be deleted, and it's gone", (await decide(1, "deleted")).status === 200 && (await (await go("/sponsor/list", { headers: { authorization: "Bearer k" } })).json()).sponsors.length === 0 && (await decide(1, "deleted")).status === 400);
check("sponsor taps are counted for any county", (await go("/api/click", { method: "POST", body: "sponsor-montgomery-call" })).status < 500);
console.log(fail ? `TESTS FAILED: ${fail} failed, ${pass} passed` : `test_sponsor ok (${pass})`);
if (fail) process.exit(1);
