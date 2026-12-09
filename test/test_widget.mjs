// (Dec 6, owner: "4") the embeddable power card and the page that hands out its code. Made-up feeds. node test/test_widget.mjs
// (Dec 9, owner: "POWER is ON. if OFF then it could provide # to report ... timely tips"; "ZIP isn't necessary") the card leads with one status
import W, { widgetHtml, widgetLook, cardTip } from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 300)); } };
const fake = async u => {
  if (u.includes("opendata")) return new Response(JSON.stringify([]));
  if (u.includes("arcgis")) return new Response(JSON.stringify({ features: [{ attributes: { ZIPCODE1: "21201", ZIPName: "Baltimore", outages: 310, dt_stamp: Date.UTC(2026, 10, 27, 13, 31) } }] }));
  return new Response("{}");
};
const get = p => W.fetch(new Request("https://localsig.test" + p), {}, { waitUntil: () => {} }, fake);
const out = await get("/widget/21201"), ot = await out.text();
check("an outage: big red status with the count; the place, not the ZIP, opens the full page", /class="s out"/.test(ot) && /Power is OUT nearby<small>About 310 customers right now/.test(ot) && /href="https:\/\/localsig.test\/zip\/21201\?ref=card-21201" target="_blank"/.test(ot) && !/ZIP 21201/.test(ot), ot.slice(-1500));
check("can be framed by other sites; kept 5 minutes; not indexed", !out.headers.get("x-frame-options") && /max-age=300/.test(out.headers.get("cache-control") || "") && /noindex/.test(ot));
const q = await (await get("/widget/20850")).text();
check("quiet: 'Power is ON', green, and no 'ZIP' anywhere", /class="s on"/.test(q) && /Power is ON<small>No reported outages nearby/.test(q) && !/\bZIP\b/.test(q.replace(/<script[\s\S]*?<\/script>/g, "")), q.slice(-1200));
check("not a Maryland ZIP: 404", (await get("/widget/90210")).status === 404);
const pl = { place: "Clarksburg", county: { slug: "montgomery", name: "Montgomery County" } }, rel = { days: 26, outages: 1, hours: 1.75, peak: 88, typical: 2 };
const card = (o, ctx = {}, look = {}) => widgetHtml("https://x.test", { zip: "20871", out: o }, pl, rel, look, { checked: "2026-12-09T04:05", ...ctx });
check("title names the town", /Power in Clarksburg<\/a>/.test(card(0)));
check("a few out: amber, the count, 'Out at your home? Report it' with the county's utilities to tap",
  /class="s few"/.test(card(6)) && /6 customers right now/.test(card(6)) && /Out at your home\? Report it: <a href="tel:18777372662">Pepco<\/a> · <a href="tel:18885444877">Potomac Edison<\/a> · <a href="tel:18777782222">BGE<\/a>/.test(card(6)), card(6));
check("out: 'Report it' with tap to call", /<div class="rep">Report it: <a href="tel:/.test(card(310)) && /\(tap to call\)/.test(card(310)));
check("quiet day: report tucked into the small print, opened on tap", /<details class="qr"><summary>Out at your home\? Report it<\/summary>/.test(card(0)) && !/<div class="rep">/.test(card(0)));
check("quiet day: tapping Report it shows the numbers in its place - nothing floats over the card (Dec 9, owner)", /\.qr\[open\] summary\{display:none\}/.test(card(0)) && !/position:absolute/.test(card(0)));
check("a county without a clear utility list: 'Report it' opens the place's page", /Report it: <a href="https:\/\/x.test\/zip\/20871\?ref=card-20871" target="_blank" rel="noopener">your utility's number<\/a>/.test(widgetHtml("https://x.test", { zip: "20871", out: 310 }, { place: "X", county: { slug: "garrett" } }, rel, {}, {})));
check("tips: out -> fridge; out and freezing -> stay warm safely; storm -> charge; freezing -> hold heat; quiet -> plan for the typical outage",
  /food stays cold about 4 hours/.test(cardTip({ out: 310 })) && /Low of 20°F tonight\.<\/b> Close off unused rooms.*never run a grill or generator indoors/.test(cardTip({ out: 310 }, { low: 20 }))
  && /<b>Winter Storm Warning\.<\/b> Charge phones/.test(cardTip({ out: 0 }, { storm: "Winter Storm Warning" })) && /Low of 18°F tonight\.<\/b> If the power goes out/.test(cardTip({ out: 0 }, { low: 18 }))
  && /Outages here have lasted about 2 hours\. <a href="r"/.test(cardTip({ out: 0 }, { typical: 2 }, "r")) && /Be ready for the next outage/.test(cardTip({ out: 0 }, {}, "r")));
check("small print: the record without the ZIP, and when it was checked", /Recent weeks: 1 outage, up to 88 customers · <span class="nw">4:05 AM<\/span>/.test(card(0)) && /Last 3 months/.test(widgetHtml("https://x.test", { zip: "20871", out: 0 }, pl, { ...rel, days: 95 }, {}, {})));
check("no record yet: just the time", /Checked 4:05 AM/.test(widgetHtml("https://x.test", { zip: "20871", out: 0 }, pl, null, {}, { checked: "2026-12-09T04:05" })));
check("standalone: padded, not edge to edge", /self===top/.test(card(0)) && /\.top body\{padding:16px/.test(card(0)));
const L = widgetLook(new URLSearchParams("title=Power in Milestone&accent=1d3445&border=000000&bw=2&radius=16&align=center&font=condensed&icon=1"));
check("look: title, colors, border, center, font, icon", L.title === "Power in Milestone" && L.accent === "#1d3445" && L.border === "#000000" && L.bw === 2 && L.radius === 16 && L.align === "center" && L.font === "condensed" && L.icon, JSON.stringify(L));
check("look applied: their title replaces the town", /Power in Milestone<\/a>/.test(card(0, {}, L)) && !/Power in Clarksburg/.test(card(0, {}, L)));
const B = widgetLook(new URLSearchParams("title=<script>x&accent=red;}&bw=99&font=comic"));
check("look: unsafe or odd values dropped or clamped", !/[<>]/.test(B.title) && B.accent === null && B.bw === 4 && B.font === "", JSON.stringify(B));
const e = await (await get("/embed")).text();
check("embed page: a gallery of looks, each a live preview with Use this look; a title box; the code follows the pick, 210 px tall",
  (e.match(/<div class="look"/g) || []).length === 4 && (e.match(/src="https:\/\/localsig.test\/widget\/20882\?preview=1/g) || []).length === 4 && /id="tt"/.test(e) && /Use this look/.test(e) && /textarea id="c"/.test(e) && /height:210px;border:0" loading="lazy"/.test(e), e.slice(0, 1500));
check("previews aren't counted as card views", /if \(!url\.searchParams\.has\("preview"\)\) log\(/.test((await import("node:fs")).readFileSync(new URL("../src/worker.js", import.meta.url), "utf-8")));
check("every page's footer links to it", /href="https:\/\/localsig.test\/embed">Put it on your site/.test(e));
check("crawlers stay off the widget", /Disallow: \/widget\//.test(await (await get("/robots.txt")).text()));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("WIDGET TESTS FAILED"); process.exit(1); }
