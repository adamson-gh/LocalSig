// (Dec 6, owner: "4") the embeddable power card and the page that hands out its code. Made-up feeds. node test/test_widget.mjs
import W, { widgetHtml } from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 300)); } };
const fake = async u => {
  if (u.includes("opendata")) return new Response(JSON.stringify([]));
  if (u.includes("arcgis")) return new Response(JSON.stringify({ features: [{ attributes: { ZIPCODE1: "21201", ZIPName: "Baltimore", outages: 310, dt_stamp: Date.UTC(2026, 10, 27, 13, 31) } }] }));
  return new Response("{}");
};
const get = p => W.fetch(new Request("https://localsig.test" + p), {}, { waitUntil: () => {} }, fake);
const out = await get("/widget/21201"), ot = await out.text();
check("ZIP with an outage: the count, in red, linking to the full page in a new tab", /<b>310<\/b> customers without power right now/.test(ot) && /class="now out"/.test(ot) && /href="https:\/\/localsig.test\/zip\/21201" target="_blank"/.test(ot), ot);
check("can be framed by other sites; kept 5 minutes", !out.headers.get("x-frame-options") && /max-age=300/.test(out.headers.get("cache-control") || ""), out.headers.get("cache-control"));
check("not indexed", /noindex/.test(ot));
const q = await (await get("/widget/20850")).text();
check("quiet ZIP: 'No reported outages right now'", /No reported outages right now/.test(q) && /ZIP 20850/.test(q));
check("not a Maryland ZIP: 404", (await get("/widget/90210")).status === 404);
const rel = { days: 24, outages: 11, hours: 113.5, typical: 2, better_hours_pct: 24, better_outages_pct: 30 };
const h = widgetHtml("https://x.test", { zip: "20882", out: 0 }, { place: "Gaithersburg" }, rel);
check("reliability line: early says the days, numbers, rank", /Last 24 days: 11 significant outages, 114 h with one · more outage hours than most Maryland ZIP codes: only 24% had more/.test(h), h);
check("place name and MD", /ZIP 20882 · Gaithersburg, MD/.test(h));
check("no reliability yet: no line", !/outage hours than/.test(widgetHtml("https://x.test", { zip: "20882", out: 0 }, {}, null)));
const e = await (await get("/embed")).text();
check("embed page: preview frame, copy box, the iframe code made from the ZIP", /<iframe id="f" src="https:\/\/localsig.test\/widget\/20882"/.test(e) && /textarea id="c"/.test(e) && /'<iframe src="'\+s\+'"/.test(e));
check("every page's footer links to it", /href="https:\/\/localsig.test\/embed">Put it on your site/.test(e));
check("crawlers stay off the widget", /Disallow: \/widget\//.test(await (await get("/robots.txt")).text()));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { // (Dec 7, owner: HOA sites) the card can match a host site's look; unsafe values are dropped
{ const { widgetLook } = await import("../src/worker.js");
  const L = widgetLook(new URLSearchParams("title=Power in Milestone&accent=1d3445&border=000000&bw=2&radius=16&align=center&font=condensed&icon=1"));
  check("look: title, colors, border, center, font, icon", L.title === "Power in Milestone" && L.accent === "#1d3445" && L.border === "#000000" && L.bw === 2 && L.radius === 16 && L.align === "center" && L.font === "condensed" && L.icon, JSON.stringify(L));
  const B = widgetLook(new URLSearchParams("title=<script>x&accent=red;}&bw=99&font=comic"));
  check("look: unsafe or odd values dropped or clamped", !/[<>]/.test(B.title) && B.accent === null && B.bw === 4 && B.font === "", JSON.stringify(B)); }
console.log("WIDGET TESTS FAILED"); process.exit(1); }
