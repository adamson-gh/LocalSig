// (Dec 7, owner: "Yes") the backup power calculator: two taps, typical averages, plain sizes. node test/test_ready.mjs
import W from "../src/worker.js";
import { whNeeded, sizeOf, lengths, DEVICES, longestLine, planFor, readyBody, quotePageBody, fitsHtml, specLine, READY_CSS } from "../src/ready.js";
import { PRODUCTS, ASSOCIATE_NOTE, PAID_NOTE, storeWords, ART, SPONSORS, sponsorIds } from "../src/products.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 300)); } };
check("fridge + phones + Wi-Fi for 6 h is about 450 Wh", whNeeded(50 + 1.3 + 12, 6) === 450, whNeeded(63.3, 6));
check("nothing picked -> 0", whNeeded(0, 24) === 0 && sizeOf(0) === "");
check("sizes in plain words", sizeOf(250) === "a small power station" && sizeOf(450) === "a small power station" && sizeOf(1800) === "a medium power station" && sizeOf(4000) === "a large power station");
check("a power bank only when nothing needs a wall outlet", sizeOf(100, false) === "a power bank" && sizeOf(250, true) === "a small power station" && sizeOf(400, false) === "a small power station");
check("the fridge and freezer are marked as needing start-up power; phones and laptop don't need an outlet", DEVICES.filter(d => d.motor).map(d => d.id).join() === "fridge,freezer" && DEVICES.filter(d => !d.ac && !d.note).map(d => d.id).join() === "phones,laptop");
check("the ZIP's typical outage comes first, rounded up, at least 2 h", lengths(4.3)[0].h === 5 && /typical here/.test(lengths(4.3)[0].label) && lengths(0.5)[0].h === 2, JSON.stringify(lengths(4.3)));
check("no history -> 12 h, a day, two days", lengths(0).map(o => o.h).join() === "12,24,48");
check("a long typical outage doesn't duplicate a preset", lengths(30).map(o => o.h).join() === "12,24,48");
check("fridge, phones and Wi-Fi start picked", DEVICES.filter(d => d.on).map(d => d.id).join() === "fridge,phones,wifi");
const get = async p => (await W.fetch(new Request("https://localsig.test" + p), {}, { waitUntil: () => {} }, async () => new Response("{}"))).text();
const r = await get("/ready?zip=20850");
check("/ready answers with the two steps and no typed numbers", /2\. How long might the power be out\?/.test(r) && /1\. What needs to stay on\?/.test(r) && r.indexOf("1. What needs to stay on?") < r.indexOf("2. How long might the power be out?") && /class="seeplan" href="#free">See my plan/.test(r) && !/<input/.test(r.split("<main")[1].split('id="quote"')[0].replace(/<section class="card left mine"[\s\S]*?<\/section>/, "")));   // (Dec 29) Make it yours' own fill-ins aside: words, never numbers to type
// (Dec 11, owner) Good to know keeps medical devices and carbon monoxide; the estimates and heaters-and-pumps bullets are gone
check("notes: medical devices, carbon monoxide", !/Space heaters/.test(r) && !/These are estimates/.test(r) && /medical-needs customer/.test(r) && /carbon monoxide/.test(r));
check("no back link and no tonight card (Dec 15, owner)", !/Back to ZIP 20850/.test(r) && !/Tonight in /.test(r));
check("spec boxes fit the card: 4 even columns, 2 x 2 on a phone (Dec 15, owner)", r.includes(".fits .tile .mst.mst.mst.mst{grid-template-columns:repeat(4,minmax(0,1fr))}") && r.includes("@media (max-width:560px){.fits .tile .mst.mst.mst.mst{grid-template-columns:repeat(2,minmax(0,1fr))}"));
check("the page says why: outlets and start-up power", /at least 500 W of output/.test(r) && /wall outlets \(AC\)/.test(r));
check("paid links only inside the tiles, each marked", (r.match(/<span class="paid">Paid link<\/span>/g) || []).length === (r.match(/rel="sponsored noopener"/g) || []).length && !/sponsored/.test(r.split('id="fits"')[0]));
check("a bad zip is ignored", !/Back to/.test(await get("/ready?zip=<x>")));
{ const h = await get("/"); check("one search box everywhere; home's hint names a town and the map comes before the county table", /<form class="hs noprint"/.test(r) && (h.match(/<form class="hs/g) || []).length === 1 && /placeholder="20874 or Germantown"/.test(h) && !/id="zf"/.test(h) && h.indexOf("<svg", h.indexOf("<main")) < h.indexOf("<table", h.indexOf("<main"))); }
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
  const body = readyBody({ origin: "https://x.test", zip: "20812", place: "Clarksburg", typical: 2, esc, longest: L });
  check("no Plan for that card on the page (owner, Dec 13); the 2-day option is still there", !/class="worst"/.test(body) && !/Plan for that/.test(body) && /data-h="48"/.test(body));
  // (Dec 14, owner: the page "starts looking too noisy") step 4 is the best-fit card; other sizes fold away; What to look for is gone
  // (Dec 15, owner: the calmer design) the whole-home card and the seven extras left this page: a quote link, three "good to have" links
  check("step 4: one best-fit card, other sizes folded; whole-home is a link to /quote; three good-to-have links; free basics first", /4\. Your best fit/.test(body) && /class="fits one"/.test(body) && /class="more" aria-expanded="false"/.test(body) && !/id="fits-home"/.test(body) && !/What to look for/.test(body)
    && /href="https:\/\/localsig\.test\/quote\?zip=\d{5}"|href="[^"]*\/quote(\?zip=\d{5})?"/.test(body) && (body.match(/data-id="(co-alarm|led-lantern|weather-radio)"/g) || []).length === 3 && body.indexOf("The free basics") < body.indexOf("4. Your best fit"));
  check("typical reads in words, no decimals", /typically lasted about 2 hours\./.test(body), body.slice(0, 600));
  check("no longest: no callout", !/class="worst"/.test(readyBody({ origin: "o", zip: "", place: "", typical: 0, esc, longest: null }))); }
// (Dec 8, owner: drawn tiles, "the one that suits them would be highlighted") Ways to keep power on: every kind shown, our own
// line art, Paid link on each, no prices, the Associates statement; the page marks the best fit; never during an outage
{ const esc = x => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const f = fitsHtml(esc);
  const linked = PRODUCTS.filter(p => p.url);
  check("one tile per kind: power bank, small, medium, large, gas, whole-home", (f.match(/class="tile( tap)?"/g) || []).length === 7 && ["bank", "battery", "gas", "home"].every(k => f.includes(`data-kind="${k}"`)));
  check("tiles show from the start (options, not only a sale)", /<section id="fits" class="fits">/.test(f) && !/id="fits" hidden/.test(f));
  check("every tile has our own line drawing, same style, no images", (f.match(/<svg class="art" viewBox="0 0 72 72"/g) || []).length === 7 && !/<img/.test(f) && PRODUCTS.every(p => ART[p.id]));
  check("each linked tile: Paid link, sponsored, straight to the store (never through a redirect of ours)", linked.every(p => (f.includes(p.url) || f.includes(p.url.replace(/&/g, "&amp;"))) && /^https:\/\//.test(p.url) && !/localsignals\.org|workers\.dev/.test(p.url) && p.store) && (f.match(/<span class="paid">Paid link<\/span>/g) || []).length === linked.length && (f.match(/rel="sponsored noopener"/g) || []).length === linked.length);
  check("whole-home has no product and no link", !/<a /.test(f.split('data-kind="home"')[1].split("</div>")[0]) && /electrician/.test(f));
  check("no prices anywhere in the tiles (Amazon's rule)", !/\$\s?\d/.test(f));
  check("the Associates statement is with the tiles", f.includes(ASSOCIATE_NOTE));
  check("specs and the checked date show", /292 Wh · 300 W · 2 wall outlets · 7\.5 lb/.test(f) && /1,070 Wh · 1,500 W \(3,000 W surge\) · 3 wall outlets · 23\.8 lb/.test(f) && /3,500 W running \(4,500 W starting\) · gasoline or propane/.test(f) && !/Specs from the maker/.test(f), f.slice(0, 600));   // (Dec 10, owner) the checked line is off the page
  check("the gas tile says outdoors only, 20 ft, in red, and what it can't run - said once, not again in the reason", (f.match(/20[ \u00a0]ft/g) || []).length === 1 && /<p class="safe">Outdoors only, 20\u00a0ft\u00a0away\.<\/p>/.test(f) && /no central air or heat pump/.test(f) && !/hours a tank at light load/.test(f));
  check("choice buttons match the tile buttons: navy outline, square-ish, filled when picked (Dec 8, owner)", /\.chips button\{[^}]*border:2px solid (#1a4480|var\(--link\));border-radius:6px/.test(READY_CSS) && /\.chips button\[aria-pressed=true\]\{background:var\(--brand,#1a4480\)/.test(READY_CSS));
  check("phones: two tiles side by side, specs and reasons tucked away (Dec 8: 'two side by side on the iphone')", /@media \(max-width:600px\)\{\.fits \.tiles\{grid-template-columns:1fr 1fr/.test(READY_CSS) && /\.fits \.ps,\.fits \.pw\{display:none\}/.test(READY_CSS) && /\.fits\.one:not\(\.all\) \.tile:not\(\.best\)\{display:none\}/.test(READY_CSS));
  check("buttons side by side sit at the same height: the link row is pushed to the tile's bottom (Dec 8, owner)", /\.fits \.tile\{[^}]*display:flex;flex-direction:column/.test(READY_CSS) && /\.fits \.tile \.pl\{margin-top:auto/.test(READY_CSS));
  check("the gas tile's safety line shows on phones too", /<p class="safe">Outdoors only, 20\u00a0ft\u00a0away\.<\/p>/.test(f) && !/#fits[^}]*\.safe\{display:none/.test(READY_CSS));
  check("Dec 10 lineup: Jackery small, DELTA 3 Max medium, DELTA 3 Ultra large (TITAN swapped out)", PRODUCTS.filter(p => p.kind === "battery").map(p => p.id + ":" + p.label).join() === "jackery-300:Mini power station,jackery-1000-v2:Small power station,ecoflow-d3max:Medium power station,ecoflow-d3ultra:Large power station" && /3,072 Wh · 3,600 W \(7,200 W surge\) · 4 wall outlets · 72\.1 lb/.test(f) && !/TITAN/.test(f), f.match(/3,072[^<]*/));
  { const { essentialsHtml, DEVICES: DV } = await import("../src/ready.js"); const { ESSENTIALS } = await import("../src/products.js");
    const e = essentialsHtml(esc);
    check("Also worth having (Dec 10): blanket (+ foil blankets), sump pump (+ its battery), CO alarm, CPAP battery, lantern, radio; a button only with a link; the paid-link notes show", ESSENTIALS.map(x => x.id).join() === "heated-blanket,sump-backup,co-alarm,cpap-battery,led-lantern,weather-radio" && /Also worth having/.test(e) && /data-id="heated-blanket"/.test(e) && /data-id="foil-blankets"/.test(e) && /data-id="sump-battery"/.test(e) && /data-id="sump-backup"/.test(e) && /data-id="cpap-battery"/.test(e) && /data-id="weather-radio"/.test(e) && /data-id="led-lantern"/.test(e) && /As an Amazon Associate/.test(e));
    check("calculator: a heated blanket overnight; the sump pump chip adds a note, not watts", DV.some(d => d.id === "blanket" && d.w > 0 && d.ac) && DV.some(d => d.id === "sump" && d.w === 0 && /battery backup sump pump/.test(d.note))); }
  check("vendor links ready: the button names the store, Amazon's statement only while an Amazon link shows", storeWords({ store: "EcoFlow" }) === "from EcoFlow" && storeWords({ store: "Amazon" }) === "on Amazon" && /data-see="See on Amazon"/.test(f) && f.includes(PAID_NOTE)
    && !fitsHtml(esc, PRODUCTS.map(p => p.url ? { ...p, store: "EcoFlow" } : p)).includes(ASSOCIATE_NOTE) && /data-order="Order from EcoFlow"/.test(fitsHtml(esc, PRODUCTS.map(p => p.url ? { ...p, store: "EcoFlow" } : p))));
  check("spec lines by kind", specLine(PRODUCTS.find(p => p.kind === "bank")).includes("no wall outlet") && specLine({ kind: "home" }) === "");
  const on = readyBody({ origin: "o", zip: "20812", place: "", typical: 2, esc, longest: null, outNow: false });
  const off = readyBody({ origin: "o", zip: "20812", place: "", typical: 2, esc, longest: null, outNow: true });
  check("the match card: a Your match band and a checklist of why it fits (owner: \"supposed to be identifying a great match\")", /class="mband"/.test(on) && /Best match for your plan/.test(on) && /<ul class="mck"><\/ul>/.test(on) && /'Runs your '/.test(on) && /'Covers your '/.test(on));
  check("the match card shows specs as four labeled numbers (owner: \"looks amateur\")", /<dl class="mst"><div><dt>Capacity<\/dt><dd>\d[\d,]* Wh<\/dd><\/div>/.test(on.replace(/\u00a0/g, " ")) && /<dt>Outlets<\/dt><dd>USB only<\/dd>/.test(on) && !/Your match</.test(on));
  check("the best fit is the card itself - no separate Best fit line", !/<p class="bf" id="bf"/.test(on) && /best\.classList\.add\('best'\)/.test(on));
  check("the size word follows the best fit (a fridge needs a medium station even when the Wh fits a small one)", /var b=fits\(w,wh,ac,m\);if\(b&&b\.dataset\.kind!=='gas'\)/.test(on));
  check("tiles stay while this ZIP has an outage (owner, Dec 11)", /id="fits"/.test(on) && /id="fits"/.test(off));
  check("the page marks the best fit (smallest battery that covers, else gas) and counts clicks by id only", /function fits\(w,wh,ac,m\)/.test(on) && /if\(!best&&w>0\)best=gas/.test(on) && /g\.textContent=g\.dataset\.order/.test(on) && /data-order="Order on Amazon"/.test(on) && /sendBeacon\('\/api\/click',a\.dataset\.id\)/.test(on));
  check("tiles run small to large so the first that covers is the smallest", PRODUCTS.filter(p => p.wh).every((p, i, a) => !i || a[i - 1].wh < p.wh));
  check("every product has the facts its tile needs", PRODUCTS.every(p => p.id && p.kind && p.label && p.why) && linked.every(p => p.name && p.w > 0 && /^\d{4}-\d\d-\d\d$/.test(p.checked)) && PRODUCTS.filter(p => p.kind === "bank" || p.kind === "battery").every(p => p.wh > 0)); }
// (Dec 9, owner: "build the county spots") one sponsor per county on the whole-home tile, only for that county's visitors, labeled Sponsored
{ const esc = x => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  { const K = "https://kohler.example/track?x=1", nk = fitsHtml(esc, PRODUCTS, "montgomery"), wk = fitsHtml(esc, PRODUCTS, "montgomery", null, K), sk = fitsHtml(esc, PRODUCTS, "montgomery", { name: "Test Co", line: "x", phone: "301 555 0100", url: "https://t.example" }, K);
    check("Kohler: hidden until its link is set", !/kohler-quote/.test(nk) && !/kohler-quote/.test(fitsHtml(esc, PRODUCTS, "montgomery", null, "javascript:x")));
    check("Kohler: says homeowner, labeled Paid link, rel sponsored", /Homeowner\? Free Kohler standby quote<\/a><span class="paid">Paid link<\/span>/.test(wk) && /rel="sponsored noopener" data-id="kohler-quote"/.test(wk));
    check("Kohler: a county sponsor takes the spot instead", !/kohler-quote/.test(sk) && /Test Co/.test(sk)); }
  check("no sponsor yet: the whole-home tile is the plain advice", !/Sponsored/.test(fitsHtml(esc, PRODUCTS, "montgomery")) && Object.keys(SPONSORS).length === 0);
  SPONSORS.frederick = { name: "Made-up Electric", line: "Installs standby generators in Frederick County", phone: "301-555-0100", url: "https://example.com" };
  const fr = fitsHtml(esc, PRODUCTS, "frederick"), mo = fitsHtml(esc, PRODUCTS, "montgomery");
  check("a county's sponsor shows only to that county, labeled Sponsored, with call and site", /<span class="sp">Sponsored<\/span> <b>Made-up Electric<\/b>/.test(fr) && /href="tel:3015550100" rel="sponsored" data-id="sponsor-frederick-call"/.test(fr) && /data-id="sponsor-frederick-site"/.test(fr) && !/Made-up Electric/.test(mo), fr.slice(-900));
  check("sponsor clicks are counted by county", sponsorIds().join() === "sponsor-frederick-call,sponsor-frederick-site");
  check("the page's best-fit script leaves the sponsor's buttons alone", /\.tile \.go\[data-see\]/.test(readyBody({ origin: "o", zip: "21701", place: "", typical: 2, esc, longest: null, county: "frederick" })));
  delete SPONSORS.frederick; }
// (Dec 9, owner: "Yes") whole-home quote requests: consent box, 90 days, removable, never during an outage
{ const { readQuote } = await import("../src/quote.js");
  const ok = readQuote({ name: " Pat  Q ", contact: "(301) 555-0100", method: "text", consent: true, zip: "20812", own: "own" });
  check("a good request: name tidied, phone kept as 10 digits", ok.name === "Pat Q" && ok.contact === "3015550100" && ok.method === "text" && ok.zip === "20812", JSON.stringify(ok));
  check("no consent box -> refused", /check the box/.test(readQuote({ name: "P", contact: "p@example.com", method: "email", zip: "20812" }).error || ""));
  check("email picked needs an email; call or text needs a phone", /email address/.test(readQuote({ name: "P", contact: "3015550100", method: "email", consent: true, zip: "20812" }).error || "") && /phone number/.test(readQuote({ name: "P", contact: "p@example.com", method: "call", consent: true, zip: "20812" }).error || ""));
  check("contractor details: only from the short lists, all optional", JSON.stringify(readQuote({ name: "P", contact: "p@example.com", method: "email", consent: true, zip: "20812", cover: "whole", own: "own", fuel: "pipeline" }).details) === '{"cover":"whole","own":"own"}');
  // (Dec 13, owner: "go with your recommendations") good leads: owners only, an optional phone with email
  const B = { name: "P", contact: "p@example.com", method: "email", consent: true, zip: "20812" };
  check("own or rent is required", /own or rent/.test(readQuote(B).error || ""));
  check("a renter gets the way that works for them, nothing saved", /ask your landlord/.test(readQuote({ ...B, own: "rent" }).error || "") && /Community solar/.test(readQuote({ ...B, service: "solar", own: "rent" }).error || ""));
  check("email + optional phone: kept as 10 digits; blank is fine; half a number is refused", readQuote({ ...B, own: "own", phone2: "(301) 555-0101" }).details.phone === "3015550101" && !("phone" in readQuote({ ...B, own: "own" }).details) && /incomplete/.test(readQuote({ ...B, own: "own", phone2: "301555" }).error || ""));
  check("the optional phone only rides with email", !("phone" in (readQuote({ ...B, contact: "3015550100", method: "call", own: "own", phone2: "3015550101" }).details || {})));
  check("a bot's hidden field: thanked, nothing kept", readQuote({ website: "x", name: "P" }).spam === true);
  const esc = x => String(x);
  // (Dec 15, owner: "move it to quote page") the form lives on /quote now
  const pg = quotePageBody({ origin: "o", esc, zip: "20812", county: "montgomery", countyName: "Montgomery County", typical: 2 });
  check("the form on /quote: consent box naming one installer and the email first, 90 days, honest wording, size-smaller note", /id="quote"/.test(pg) && /Share my request with one licensed installer serving my county/.test(pg) && /tell me the installer's name first/.test(pg) && /Kept 90 days, then deleted/.test(pg) && /lining up licensed installers county by county/.test(pg) && !/will be in touch/.test(pg) && !/keep this link/.test(pg) && (pg.match(/<select name=/g) || []).length === 5 && /Size a smaller option first/.test(pg));
  check("Be ready points to the quote page, even while this ZIP is out", /\/quote\?zip=20812/.test(readyBody({ origin: "o", zip: "20812", place: "", typical: 2, esc, longest: null, outNow: true }))); }
// (Dec 12, owner: "make the entire product cards tappable but you can leave the existing Amazon button too")
{ const { fitsHtml, essentialsHtml, READY_CSS: RC } = await import("../src/ready.js"); const e = x => String(x); const fh = fitsHtml(e), eh = essentialsHtml(e);
  check("product cards with a link are tappable; the whole-home card (two links) isn't", /class="tile tap" title="[^"]*" data-kind="battery"/.test(fh) && /class="tile" title="[^"]*" data-kind="home"/.test(fh) && /class="gf">Good for/.test(fh) && /class="go main"/.test(fh));
  check("the whole card is the link: the button stretches over it, extra links stay on top", /\.tile\.tap \.go\.main::after[^{]*\{content:"";position:absolute;inset:0/.test(RC) && /#ess \.ec\.tap a:not\(\.main\)\{position:relative;z-index:1\}/.test(RC) && /class="ec tap"/.test(eh)); }
// (Dec 12) the page's own script must parse - an apostrophe in the free answers broke the calculator once
{ const { readyBody: rb } = await import("../src/ready.js"); const pg = rb({ origin: "https://x", zip: "20874", place: "Germantown", typical: 4.25, esc: x => String(x), county: "montgomery", low: 36 });
  const js = (pg.match(/<script>([\s\S]*?)<\/script>/g) || []).map(x => x.replace(/^<script>|<\/script>$/g, ""));
  let ok = js.length > 0; for (const c of js) { try { new Function(c); } catch (e) { ok = false; console.log("  script:", e.message); } }
  check("the calculator script parses", ok); }
// (Dec 17, owner: "provide a sheet they can share or save to their notes ... the whole picture") and "a bit wordy"
{ const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const b = readyBody({ origin: "https://x.test", zip: "20852", place: "Rockville", typical: 32, esc, longest: null, county: "montgomery" });
  const js = b.split("<script>").pop().split("</script>")[0];
  check("6. Save your plan: the sheet, Save or share / Copy / Print, the county's power companies with numbers in it", /6\. Save your plan/.test(b) && /id="ps">Save or share my plan/.test(b) && /id="pp"[^>]*>Print/.test(b) && /"cos":\[\["Pepco","1-877-737-2662"\]/.test(b) && /WHO TO CALL/.test(js) && (() => { try { new Function(js); return true; } catch { return false; } })());
  // (Dec 29, owner: "provide that walkthrough on the site for free then they can print it out") Make it yours: home, people; the sheet adds grid warnings and the return
  check("5. Make it yours: the home checkboxes and the people fields, said to stay on this device", /5\. Make it yours/.test(b) && /never sent to us/.test(b) && /id="mh_hp"/.test(b) && /id="mh_wp"/.test(b) && /id="pp_meet"/.test(b) && /id="pp_radio"/.test(b) && b.indexOf('id="mine"') < b.indexOf('id="save"'));
  check("the sheet: my home and my people when filled in, grid warnings and when it comes back always", /MY HOME/.test(js) && /MY PEOPLE/.test(js) && /GRID WARNINGS/.test(js) && /WHEN THE POWER COMES BACK/.test(js) && /40\u00b0F|40°F/.test(js) && /localStorage/.test(js));
  check("Print prints the sheet alone", /body\.pp #pt/.test(b));
  check("the free list is shorter: no 'Left out of your battery size' on every line", !/Left out of your battery size/.test(b) && /3\. What you can cover for free/.test(b)); }
console.log(fail ? `${fail} failed, ${pass} passed` : `all ${pass} passed`);
if (fail) process.exit(1);
