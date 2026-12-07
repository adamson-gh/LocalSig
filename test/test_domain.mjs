// (Dec 7, owner bought localsignalmd.org, then localsignals.org) the new address, and what the old one forwards or keeps. node test/test_domain.mjs
import W from "../src/worker.js";
import { moved, originFor, SITE } from "../src/domain.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 300)); } };
const loc = (u, m = "GET") => { const r = moved(new Request(u, { method: m })); return r && r.status === 301 ? r.headers.get("location") : null; };
const OLD = "https://localsig.adamson-cf.workers.dev";
check("main address answers itself", loc(SITE + "/zip/20850") === null);
check("old home page forwards", loc(OLD + "/") === SITE + "/", loc(OLD + "/"));
check("old page keeps its path and query", loc(OLD + "/evidence/20850?from=2026-11-01&to=2026-11-30") === SITE + "/evidence/20850?from=2026-11-01&to=2026-11-30");
check(".com forwards", loc("https://localsignalmd.com/county/montgomery") === SITE + "/county/montgomery");
check("localsignalmd.org forwards", loc("https://localsignalmd.org/zip/20850?x=1") === SITE + "/zip/20850?x=1");
check("www.localsignals.org forwards", loc("https://www.localsignals.org/") === SITE + "/");
check("the main address is localsignals.org", SITE === "https://localsignals.org");
check("www.org forwards", loc("https://www.localsignalmd.org/about") === SITE + "/about");
check("www.com forwards", loc("https://www.localsignalmd.com/") === SITE + "/");
for (const p of ["/mcp", "/api/zip?zip=20850", "/api/signals?county=montgomery", "/alerts", "/alerts/mine", "/sw.js", "/manifest.webmanifest", "/stats", "/health", "/weekly/script", "/owner/abcdef12"])
  check("old address keeps " + p, loc(OLD + p) === null, loc(OLD + p));
check("print address keeps records", loc("https://print.localsignals.org/evidence/20850?from=2026-12-01&to=2026-12-06") === null);
check("print address keeps the font", loc("https://print.localsignals.org/font/public-sans-v1.woff2") === null);
check("print address forwards everything else", loc("https://print.localsignals.org/") === SITE + "/" && loc("https://print.localsignals.org/zip/20850") === SITE + "/zip/20850");
check("links on the print address point to the main one", originFor(new URL("https://print.localsignals.org/evidence/20850")) === SITE);
check("a POST is never forwarded", loc(OLD + "/", "POST") === null);
check("other hosts (tests, previews) never forward", loc("https://localsig.test/") === null);
check("/alertsx is not the alerts app", loc(OLD + "/alertsx") !== null);
check("old address's API links use the new one", originFor(new URL(OLD + "/api/zip")) === SITE);
check("old alerts app keeps its own origin", originFor(new URL(OLD + "/alerts")) === OLD && originFor(new URL(OLD + "/sw.js")) === OLD);
check("other hosts keep theirs", originFor(new URL("https://localsig.test/zip/1")) === "https://localsig.test");
const fake = async () => new Response("{}");
const r = await W.fetch(new Request(OLD + "/county/montgomery"), {}, { waitUntil: () => {} }, fake);
check("the worker answers the old page with a 301", r.status === 301 && r.headers.get("location") === SITE + "/county/montgomery", r.status);
const h = await W.fetch(new Request(OLD + "/health"), {}, { waitUntil: () => {} }, fake);
check("the worker still answers /health on the old address", h.status === 200, h.status);
const oa = await (await W.fetch(new Request(OLD + "/alerts"), {}, { waitUntil: () => {} }, fake)).text();
check("the old alerts app says it moved and how to reinstall", /Local Signals has moved to localsignals\.org/.test(oa) && /Add to Home Screen/.test(oa));
const na = await (await W.fetch(new Request(SITE + "/alerts"), {}, { waitUntil: () => {} }, fake)).text();
check("the new address doesn't", !/has moved to/.test(na));
const bp = await (await W.fetch(new Request(SITE + "/county/montgomery"), {}, { waitUntil: () => {} }, fake)).text();
check("a Back button, hidden until the Home Screen app shows it, never printed", /<p class="noprint" id="bk" hidden/.test(bp) && /display-mode: standalone/.test(bp) && /location\.pathname!=='\/'/.test(bp) && /history\.back\(\)/.test(bp));
const pr = await W.fetch(new Request("https://print.localsignals.org/evidence/20850"), {}, { waitUntil: () => {} }, fake);
check("a record on the print address without dates stays on the print address", pr.status === 302 && (pr.headers.get("location") || "").startsWith("https://print.localsignals.org/evidence/20850?from="), pr.headers.get("location"));
check("pull to refresh in the Home Screen app only (Safari has its own)", /if\(s\)\{var y0=null/.test(bp) && /Release to refresh/.test(bp) && /location\.reload\(\)/.test(bp));
{ const sm = await (await W.fetch(new Request(SITE + "/sitemap.xml"), {}, { waitUntil: () => {} }, fake)).text();
  const rb = await (await W.fetch(new Request(SITE + "/robots.txt"), {}, { waitUntil: () => {} }, fake)).text();
  check("sitemap: localsignals.org pages - counties, ZIP pages and histories; no records, API or widgets; robots points to it",
    /<loc>https:\/\/localsignals\.org\/county\/montgomery<\/loc>/.test(sm) && /<loc>https:\/\/localsignals\.org\/zip\/20850<\/loc>/.test(sm) && /\/history\/20850</.test(sm) && !/evidence|\/api\/|widget|workers\.dev/.test(sm) && /Sitemap: https:\/\/localsignals\.org\/sitemap\.xml/.test(rb), sm.slice(0, 200)); }
console.log(fail ? `${fail} failed, ${pass} passed` : `all ${pass} passed`);
if (fail) process.exit(1);
