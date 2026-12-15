// (Dec 6, owner: "yes") Share buttons (the phone's share sheet, or copy the link) and link previews that carry the page's own status.
// Made-up feeds. node test/test_share.mjs
import W, { shareButton } from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 300)); } };
const rows = [{ area: "Montgomery", outages: "9847", customers: "391084", percent_out: "2.518", dt_stamp: "2026-11-27T08:31:00.000" }];
const fake = async u => {
  if (u.includes("opendata")) return new Response(JSON.stringify(rows));
  if (u.includes("arcgis")) return new Response(JSON.stringify({ features: [{ attributes: { ZIPCODE1: "21201", ZIPName: "Baltimore", outages: 310, dt_stamp: Date.UTC(2026, 10, 27, 13, 31) } }] }));
  return new Response("{}");
};
const get = p => W.fetch(new Request("https://localsig.test" + p), {}, { waitUntil: () => {} }, fake);
const og = (html, prop) => (html.match(new RegExp(`<meta (?:property|name)="${prop}" content="([^"]*)"`)) || [])[1];

const z = await (await get("/zip/21201")).text();
check("ZIP page out: the share text says it's out, with the count", /data-text="Power&#39;s out in ZIP 21201 \(Baltimore\): 310 customers as of [^"]+\."|data-text="Power's out in ZIP 21201 \(Baltimore\): 310 customers as of [^"]+\."/.test(z), (z.match(/data-text="[^"]*"/) || [])[0]);
check("its link preview carries the same status", /out in ZIP 21201/.test(og(z, "og:description") || "") && og(z, "og:url") === "https://localsig.test/zip/21201" && /^Baltimore, MD 21201 power outage today - updated every 15 minutes$/.test(og(z, "og:title") || ""), og(z, "og:description"));
check("the description tag matches, not the site-wide line", /out in ZIP 21201/.test(og(z, "description") || ""), og(z, "description"));
const q = await (await get("/zip/20850")).text();
check("quiet ZIP: 'No reported power outages ... right now'", /data-text="No reported power outages in ZIP 20850[^"]* right now\."/.test(q));
const c = await (await get("/county/montgomery")).text();
check("county page: share with its status", /class="shi noprint" aria-label="Share" title="Share" data-text="Montgomery County: [^"]+" data-url="https:\/\/localsig.test\/county\/montgomery"/.test(c) && /^Montgomery County: /.test(og(c, "og:description") || ""));
const home = await (await get("/about")).text();
check("other pages keep the site-wide preview", /Power outages, weather alerts/.test(og(home, "og:description") || "") && og(home, "og:image") === "https://localsig.test/apple-touch-icon.png");
const b = shareButton('a "quoted" <tag>', "https://x.test/?a=1&b=2");
check("share text and link are escaped", b.includes('data-text="a &quot;quoted&quot; &lt;tag&gt;"') && b.includes('data-url="https://x.test/?a=1&amp;b=2"'), b);
check("uses the phone's share sheet, copies the link otherwise; hidden when printed", /navigator\.share/.test(b) && /clipboard\.writeText/.test(b) && /class="noprint"/.test(b));
check("no social-network scripts", !/facebook\.com|twitter\.com\/intent|x\.com\/intent|addthis|sharethis/i.test(z + c + b));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("SHARE TESTS FAILED"); process.exit(1); }
