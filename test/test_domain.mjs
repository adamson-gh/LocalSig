// (Dec 7, owner bought localsignalmd.org) the new address, and what the old one forwards or keeps. node test/test_domain.mjs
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
check("www.org forwards", loc("https://www.localsignalmd.org/about") === SITE + "/about");
check("www.com forwards", loc("https://www.localsignalmd.com/") === SITE + "/");
for (const p of ["/mcp", "/api/zip?zip=20850", "/api/signals?county=montgomery", "/alerts", "/alerts/mine", "/sw.js", "/manifest.webmanifest", "/stats", "/health", "/weekly/script", "/owner/abcdef12"])
  check("old address keeps " + p, loc(OLD + p) === null, loc(OLD + p));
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
console.log(fail ? `${fail} failed, ${pass} passed` : `all ${pass} passed`);
if (fail) process.exit(1);
