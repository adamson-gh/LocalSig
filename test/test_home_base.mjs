// (Dec 14, owner: "YES") the ZIP page as home base: weather feel, the badge, "Around you", the side panel. node test/test_home_base.mjs
import * as H from "../src/home_base.js";
import { ZIP_XY } from "../src/zipcounty.js";
import W from "../src/worker.js";
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) pass++; else { fail++; console.log("  FAIL " + n, d === undefined ? "" : String(d).slice(0, 300)); } };
check("ZIP points for Maryland and DC", Object.keys(ZIP_XY).length > 500 && ZIP_XY["20874"] && ZIP_XY["21201"] && ZIP_XY["20001"]);
check("weather feel: storms beat everything", H.wxKind({ wx: "thunderstorms", temp_f: 80 }, null, "", 15) === "storm");
check("snow, rain, heat, freezing, cloudy, clear, night", H.wxKind({ wx: "snow" }) === "snow" && H.wxKind({ wx: "rain_showers" }) === "rain" && H.wxKind({ temp_f: 95 }) === "heat"
  && H.wxKind({ temp_f: 34, sky_pct: 10 }, 18) === "freezing" && H.wxKind({ temp_f: 50, sky_pct: 90 }) === "cloudy" && H.wxKind({ temp_f: 50, sky_pct: 5 }, 40, "", 13) === "clear" && H.wxKind({ temp_f: 50, sky_pct: 5 }, 40, "", 21) === "night");
check("a weather alert sets the feel", H.wxKind(null, null, "Winter Storm Warning") === "snow" && H.wxKind(null, null, "Excessive Heat Warning") === "heat");
check("sky in words", H.skyWords({ sky_pct: 80 }) === "Cloudy" && H.skyWords({ wx: "snow" }) === "Snow" && H.skyWords(null) === "");
check("steps: ready vs out, by weather", /fridge/.test(H.steps("freezing", true)[0]) && /generator indoors/.test(H.steps("freezing", true)[1]) && /faucet/.test(H.steps("freezing", false)[1]));
check("badge", /Power is on/.test(H.badge(0, false, 25)) && /A few homes out, 3/.test(H.badge(3, false, 25)) && /Power is out, 412 homes/.test(H.badge(412, false, 25)) && /Can't read/.test(H.badge(0, true, 25)));
const a = H.around("20874", z => ({ "20877": 6, "20886": 3 })[z] || 0);
check("around: you, and neighbors inside the box", a && a.pts.find(p => p.me && p.zip === "20874") && a.pts.length > 5);
check("area line, power on (Dec 30: only a group of 5+ counts as out nearby)", /^1 of \d+ nearby ZIP codes has a group of homes out \(6 in all\)\. Yours is fine\.$/.test(H.areaLine(a)), H.areaLine(a));
check("area line: scattered single homes around you are not a neighborhood outage", H.areaLine(H.around("20874", z => ({ "20874": 3, "20877": 2, "20886": 4 })[z] || 0)) === "Mostly just your ZIP: around you it's only a home or two out here and there." && H.areaLine(H.around("20874", z => ({ "20877": 2 })[z] || 0)) === "Power is on around you, apart from a home or two here and there.");
const b = H.around("20874", z => ({ "20874": 412, "20877": 6 })[z] || 0);
check("area line, out with neighbors", H.areaLine(b) === "It's not just you: your ZIP and 1 nearby is out, 418 homes in all.", H.areaLine(b));
check("area line, only you", H.areaLine(H.around("20874", z => z === "20874" ? 30 : 0)) === "Just your ZIP so far: the ZIP codes around you have power.");
const svg = H.areaSvg(b, "montgomery", "https://x.test", 25);
check("map: you in red when out, neighbors link to their pages, labels", /fill="#DC2626"/.test(svg) && /href="https:\/\/x.test\/zip\/20877"/.test(svg) && /You, 20874, 412 out/.test(svg) && !/href="https:\/\/x.test\/zip\/20874"/.test(svg));
const sd = H.side({ origin: "https://x.test", kind: "freezing", place: "Germantown", sky: { temp_f: 27, sky_pct: 5 }, low: 18, warn: "", out: 0, zip: "20874", howto: { url: "/help/just-me", title: "T" }, short: "" });
// (Dec 16, owner: one Be ready card - an alert, then what to do; the routine checks folded away)
check("Be ready: a hard freeze is an alert with its own steps, plan link", /Be ready, Germantown/.test(sd) && /<p class="br-tg">Home systems<\/p><p class="br-tt">Hard freeze tonight, low 18°F<\/p><p class="br-fy"><b>For you:<\/b> Pipes along outside walls/.test(sd) && /drip overnight/.test(sd) && /ready\?zip=20874/.test(sd) && !/nothing to watch/.test(sd));
const sq = H.side({ origin: "", kind: "rain", place: "Towson", sky: { temp_f: 35, wx: "rain" }, low: 40, warn: "", out: 0, zip: "21204", rows: "<div>r</div>", shareUrl: "https://x/zip/21204" });
check("Be ready: a quiet night is the temperature, 'nothing to watch', the checks folded, no share", /35°/.test(sq) && /nothing to watch tonight/.test(sq) && /<details class="br-ok"><summary>Weather, water, grid all normal<\/summary>/.test(sq) && !/class="br-sh/.test(sq) && !/class="br-al/.test(sq));
const sw = H.side({ origin: "", kind: "snow", place: "Germantown", warn: "Winter Storm Warning", out: 5, zip: "20874", water: { warning: { f: 44, day: "2026-12-12" } }, extra: [{ t: "Essential water use only", sub: "WSSC Water", s: ["Follow WSSC's notice."] }], shareUrl: "https://x/zip/20874" });
check("Be ready: power out first, then the warning, the water heads-up and a WSSC notice, each with steps; Share carries them", /While the power is out/.test(sw) && sw.indexOf("Power is out here") < sw.indexOf("Winter Storm Warning") && sw.indexOf("Winter Storm Warning") < sw.indexOf("Water main breaks likely to rise") && /Essential water use only/.test(sw) && /class="br-sh noprint" data-text="Germantown: Power is out here/.test(sw) && /Water supply<\/p>[\s\S]*Homes on a well aren(&#39;|')t affected/.test(sw) && /<div class="br-in">/.test(sw));
check("banner: the weather's color, the h1 passed whole", /background:#173A5E/.test(H.banner({ kind: "freezing", kicker: "K", h1: "<h1>X</h1>", badgeHtml: "", sky: null, updated: "" })) && /<h1>X<\/h1>/.test(H.banner({ kind: "clear", kicker: "", h1: "<h1>X</h1>" })));
{ // (Dec 24) a winter advisory keeps the snow background, but the small icon by "58, Rain" is rain
  const b = H.banner({ kind: "snow", kicker: "K", h1: "<h1>X</h1>", badgeHtml: "", sky: { temp_f: 58, wx: "rain" }, updated: "" });
  const small = (b.match(/<span class="hb-wx">(<svg[^]*?<\/svg>)/) || [])[1] || "";
  check("banner: the small sky icon follows the sky now (rain), the big one the page (snow)", /M17 35l-2 6/.test(small) && !/M8.4 15l31.2 18/.test(small) && /M8.4 15l31.2 18/.test(b), small);
}
check("reduced motion turns the effects off", /prefers-reduced-motion:reduce\)\{\.hb-in,\.hb-hot\{animation:none\}/.test(H.HB_CSS));
// the page itself
const feed = async u => u.includes("arcgis") ? new Response(JSON.stringify({ features: [{ attributes: { ZIPCODE1: "20874", ZIPName: "Germantown", outages: 412, dt_stamp: Date.UTC(2026, 11, 15, 2) } }, { attributes: { ZIPCODE1: "20877", ZIPName: "Gaithersburg", outages: 6, dt_stamp: Date.UTC(2026, 11, 15, 2) } }] }))
  : u.includes("opendata") ? new Response(JSON.stringify([{ area: "Montgomery", outages: "418", customers: "391132", percent_out: "0.1", dt_stamp: "2026-12-14T21:00:00.000" }])) : new Response("{}");
const h = await (await W.fetch(new Request("https://localsignals.org/zip/20874"), {}, { waitUntil: () => {} }, feed)).text();
check("ZIP page: banner, badge, Around you, the side panel (desktop and phone copies), wide layout", /class="hb"/.test(h) && /Power is out, 412 homes/.test(h) && /Around you/.test(h)
  && /hb-side hb-side-d/.test(h) && /hb-side hb-side-m/.test(h) && /<main class="in wide">/.test(h) && /While the power is out/.test(h));
check("ZIP page: the heading is the place; the tab title keeps 'power outage today'", /<h1 class="zh">20874, Germantown<\/h1>/.test(h) && /<title>Germantown, MD 20874 power outage today/.test(h));
check("banner: share in the corner, Report an outage (main during an outage) with call and report-online links, Get alerts", /class="hb-share"><button type="button" class="shi/.test(h) && /<details class="hb-dd pri"><summary>Report an outage<\/summary>/.test(h) && /Report online<\/a>/.test(h) && /href="tel:18777372662"/.test(h) && /<summary>Get alerts<\/summary>/.test(h));
// (Dec 15, ship 2) town and county pages
const tw = await (await W.fetch(new Request("https://localsignals.org/town/gaithersburg"), {}, { waitUntil: () => {} }, feed)).text();
check("town page: banner, its ZIPs on the map, a calm badge, Be ready (not 'while out') under 1,000", /class="hb"/.test(tw) && /Around Gaithersburg/.test(tw) && /<h1>Gaithersburg, MD power outage today<\/h1>/.test(tw) && />Be ready, /.test(tw) && /<main class="in wide">/.test(tw));
const cp = await (await W.fetch(new Request("https://localsignals.org/county/montgomery"), {}, { waitUntil: () => {} }, feed)).text();
check("county page: banner with share and Report an outage, its ZIPs, the count and share of the county (amber when a ZIP has 25+ out), rows in the weather card", /ZIP codes in Montgomery County/.test(cp) && /418 homes out, 0\.1% of the county/.test(cp) && /background:#FEF3C7/.test(cp) && /<h1>Montgomery County<\/h1>/.test(cp)
  && /class="hb-share"/.test(cp) && /<summary>Report an outage<\/summary>/.test(cp) && /class="hb-rows"/.test(cp) && !/Normal, /.test(cp), (cp.match(/hb-badge[^>]*>[\s\S]{0,120}/) || [])[0]);
// (Dec 15, ship 3) the home page
const hp = await (await W.fetch(new Request("https://localsignals.org/"), {}, { waitUntil: () => {} }, feed)).text();
check("home: the banner with the statewide count, a calm badge, weather across Maryland, hardest hit, the map's heading kept", /class="hb"/.test(hp) && /418 homes without power/.test(hp) && /Normal, 0\.11% of Maryland/.test(hp)
  && !/Weather across Maryland/.test(hp) && !/Power out, but the map shows nothing/.test(hp) && /Hardest hit/.test(hp) && /<h1 class="map-banner">MARYLAND POWER OUTAGE MAP/.test(hp) && /<main class="in wide">/.test(hp), (hp.match(/hb-badge[^>]*>[\s\S]{0,100}/) || [])[0]);
check("weather across Maryland: the most serious kind, naming up to two counties, a count past that", H.stateWx([{ name: "A County", sky: { wx: "snow" } }, { name: "B County", sky: { wx: "snow" } }, { name: "C", low: 10 }]).line === "Snow or ice in A and B"
  && H.stateWx([{ name: "A", sky: { wx: "snow" } }, { name: "B", sky: { wx: "snow" } }, { name: "C", sky: { wx: "snow" } }]).line === "Snow or ice in 3 counties"
  && H.stateWx([{ name: "A", sky: { sky_pct: 10 } }], 13).line === "Calm weather" && H.stateWx([{ name: "A", warn: "Winter Storm Warning" }]).alerts[0].name === "A");
// (Dec 15, owner) the banner line only for a Weather Service warning, naming where
check("banner: a warning names the counties and links to Alerts; no warning, no line", H.stateWx([{ name: "Worcester County", warn: "Winter Storm Warning" }, { name: "Somerset County", warn: "Winter Storm Warning" }, { name: "Kent County", warn: "Winter Storm Warning" }]).hero === "Winter Storm Warning: Worcester, Somerset +1 more" && H.stateWx([{ name: "A", sky: { wx: "rain" } }]).hero === "");
// (Dec 15) one county's snow names the snow, but the state's feel follows most counties
{ const many = Array.from({ length: 24 }, (_, i) => ({ name: "C" + i, sky: { sky_pct: 90 } })); many[0] = { name: "Garrett", warn: "Winter Weather Advisory" };
  const w = H.stateWx(many, 13); check("one snowy county: the line says it, the banner and steps stay cloudy", w.line === "Snow or ice in Garrett" && w.kind === "cloudy", JSON.stringify(w)); }
check("dark mode: side cards use the page's band color", /\.hb-side \.hb-card\{background:var\(--band/.test(H.HB_CSS));
check("home map: the two counties with the most homes out get a callout", /<g class="co"[^>]*>[\s\S]{0,200}Montgomery 418<\/text>/.test(hp) && (hp.match(/<g class="co"/g) || []).length === 1);
// (Dec 15, owner: "yes") a ZIP at exactly 4 means 1 to 4 customers (some utilities round small outages up to 4)
check("4 reads as 1 to 4: badge, map label, area total", /A few homes out, 1–4/.test(H.badge(4, false, 25)) && /You, 20874, 1–4 out/.test(H.areaSvg(H.around("20874", z => z === "20874" ? 4 : 0), "montgomery", "", 25))
  && H.areaLine(H.around("20874", z => ({ "20877": 4, "20886": 6 })[z] || 0)).includes("(6 in all)"), H.areaLine(H.around("20874", z => ({ "20877": 4, "20886": 6 })[z] || 0)));
{ const f4 = async u => u.includes("arcgis") ? new Response(JSON.stringify({ features: [{ attributes: { ZIPCODE1: "20874", ZIPName: "Germantown", outages: 4, dt_stamp: Date.UTC(2026, 11, 15, 2) } }] })) : new Response("{}");
  const h4 = await (await W.fetch(new Request("https://localsignals.org/zip/20874"), {}, { waitUntil: () => {} }, f4)).text();
  check("ZIP page at 4: '1 to 4 customers', never '4 customers'", /1 to 4 customers without power in ZIP 20874/.test(h4) && /A few homes out, 1–4/.test(h4) && !/(?<!to )\b4 customers/.test(h4)); }
// (Dec 16, owner) "Out at home, but nothing on the map?" only when no homes are out; no Power item in the side card when the ZIP page has the steps card
{ const cos = [{ name: "Pepco", phone: "1-877-737-2662", map: "https://x" }];
  check("no outage: the 'nothing on the map' link shows", /nothing on the map\?/.test(H.actions({ origin: "", zip: "20852", cos, alerts: "", out: false, quiet: true })));
  check("homes out (even a few): no 'nothing on the map' link", !/nothing on the map\?/.test(H.actions({ origin: "", zip: "20852", cos, alerts: "", out: false, quiet: false })));
  const s1 = H.side({ origin: "", kind: "clear", place: "X", out: 10, zip: "21204", power: false, low: 25 }), s2 = H.side({ origin: "", kind: "clear", place: "X", out: 10, zip: "" });
  check("ZIP page side card: no Power item (it's in Here's what you can do)", !/Power is out here/.test(s1) && /While the power is out/.test(s1), s1.slice(0, 200));
  check("county page side card keeps its Power item", /Power is out here/.test(s2)); }
console.log(`${pass}/${pass + fail} pass`); if (fail) process.exit(1);
