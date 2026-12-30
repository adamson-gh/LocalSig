// (Dec 11, owner: "yes proceed") page crashes, browser script errors and quiet fallbacks: counted, cleaned, capped, judged. node test/test_errors.mjs
import W from "../src/worker.js";
import * as E from "../src/errors.js";
import { judge } from "../src/health.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 400)); } };
// a made-up database that understands only the three statements errors.js uses
function fakeDB() {
  const rows = new Map();
  return { rows, prepare(sql) { let a = []; const st = {
    bind(...x) { a = x; return st; },
    async run() { const [day, kind, place, name, msg, last] = a, k = [day, kind, place, name, msg].join("|"); const r = rows.get(k); if (r) { r.n++; r.last = last; } else rows.set(k, { day, kind, place, name, msg, n: 1, last }); return {}; },
    async first() { let n = 0; for (const r of rows.values()) if (r.day === a[0] && r.kind === "browser") n += r.n; return { n }; },
    async all() { const out = [...rows.values()].filter(r => r.day >= a[0]).sort((x, y) => y.n - x.n); return { results: out }; } }; return st; } };
}
check("messages lose links, emails and ZIP codes, and are cut to 200", E.clean("at https://x.y/z?q=1 for a@example.com in 20874 " + "x".repeat(300)).startsWith("at <link> for <email> in <zip>") && E.clean("y".repeat(500)).length === 200);
check("a ZIP in a page address becomes <zip>", E.pathOf("/zip/20874?x=1") === "/zip/<zip>");
const db = fakeDB(), env = { DB: db };
E.quiet("water_history", new TypeError("bad thing at 20874")); E.quiet("water_history", new TypeError("bad thing at 20874"));
check("quiet fallbacks wait until the answer is done", E.pending() === 2);
await E.flush(env);
const fr = [...db.rows.values()][0];
check("then are written as one counted row", db.rows.size === 1 && fr.n === 2 && fr.kind === "fallback" && fr.place === "water_history" && fr.msg === "bad thing at <zip>", JSON.stringify(fr));
const post = body => new Request("https://ls.test/e", { method: "POST", body: JSON.stringify(body) });
const r1 = await E.browser(post({ m: "Uncaught SyntaxError: Unexpected token '\"'", p: "/", l: 3 }), env);
const br = [...db.rows.values()].find(r => r.kind === "browser");
check("a browser report is kept: page, error name, message, line - nothing else", r1.status === 204 && br && br.place === "/" && br.name === "SyntaxError" && /line 3/.test(br.msg) && Object.keys(br).sort().join() === "day,kind,last,msg,n,name,place", JSON.stringify(br));
check("junk in a report is dropped quietly", (await E.browser(new Request("https://ls.test/e", { method: "POST", body: "not json" }), env)).status === 204);
const before = db.rows.size;
await E.browser(post({ m: "Error promise: Object Not Found Matching Id:2, MethodName:update, ParamCount:4", p: "/" }), env);
check("a browser extension's own errors aren't counted", E.notOurs("Error promise: Invalid call to runtime.sendMessage(). Tab not found.")
  && E.notOurs("at chrome-extension://abc/content.js:1") && E.notOurs("Extension context invalidated.") && !E.notOurs("TypeError: map is undefined"));
check("a mail link scanner's 'Object Not Found Matching Id' isn't counted", db.rows.size === before && E.notOurs("Object Not Found Matching Id:7, MethodName:get") && !E.notOurs("TypeError: x is undefined"));
const capDb = fakeDB(); capDb.rows.set("x", { day: new Date().toISOString().slice(0, 10), kind: "browser", place: "/", name: "Error", msg: "m", n: E.BROWSER_DAY_CAP });
await E.browser(post({ m: "TypeError: x", p: "/a" }), { DB: capDb });
check("past the day's cap, browser reports are not kept", capDb.rows.size === 1);
const f = await E.errorFacts(env);
check("health facts count each kind and name the top ones", f.fallback === 2 && f.browser === 1 && f.crash === 0 && f.top.length === 2, JSON.stringify(f));
const items = judge({ last_reading: null, runs: {}, errors: f });
check("health flags kinds that happened, and only those", !items.find(i => i.name === "errors_fallback").ok && !items.find(i => i.name === "errors_browser").ok && items.find(i => i.name === "errors_crash").ok);
check("each flag lists only its own kind", !/water_history/.test(items.find(i => i.name === "errors_browser").detail) && /water_history/.test(items.find(i => i.name === "errors_fallback").detail));
check("no error facts (older report) -> nothing flagged", judge({ last_reading: null, runs: {} }).filter(i => i.name.startsWith("errors_")).every(i => i.ok));
// a crash: the visitor gets a plain page, the crash is counted
const route = W.route, waits = [];
W.route = async () => { throw new RangeError("boom"); };
const cdb = fakeDB(), res = await W.fetch(new Request("https://localsignals.org/zip/20874"), { DB: cdb }, { waitUntil: p => waits.push(p) });
await Promise.all(waits);
W.route = route;
const cr = [...cdb.rows.values()].find(r => r.kind === "crash");
check("a crashing page answers 500 with a plain page", res.status === 500 && /Something went wrong/.test(await res.text()));
check("and the crash is counted with its page and error", cr && cr.place === "/zip/<zip>" && cr.name === "RangeError" && cr.msg === "boom", JSON.stringify(cr));
// the page script: first in <head>, and it parses
const home = await (await W.fetch(new Request("https://localsignals.org/about"), {}, { waitUntil: () => {} })).text();
const head = home.slice(0, home.indexOf("</head>"));
check("every page carries the error script before any other script", head.indexOf("sendBeacon(\"/e\"") > 0 && head.indexOf("sendBeacon(\"/e\"") === head.indexOf("<script>") + 8 + "(function(){var n=0;function s(m,l){if(n++>4||!navigator.sendBeacon)return;try{navigator.".length, head.slice(0, 300));
let parses = true; try { new Function(E.BROWSER_JS.replace(/^<script>|<\/script>$/g, "")); } catch (e) { parses = false; }
check("the error script parses", parses);
const sent = []; globalThis.window = { listeners: {}, addEventListener(t, f) { this.listeners[t] = f; } }; Object.defineProperty(globalThis, "navigator", { value: { sendBeacon: (u, b) => sent.push([u, b]) }, configurable: true }); globalThis.location = { pathname: "/county/x", origin: "https://localsignals.org" };
globalThis.document = { scripts: [{ textContent: "var mapLayer = 1; function draw() { window.find('and'); var $q = 2; }" }] };   // (Dec 20) "nd" sits inside window/find/and   // (Dec 19) the page's own script text
new Function(E.BROWSER_JS.replace(/^<script>|<\/script>$/g, ""))();
window.listeners.error({ message: "ReferenceError: Can't find variable: nd", lineno: 1, filename: "" });   // (Dec 18) put in by an app or extension
window.listeners.error({ message: "x", lineno: 1, filename: "chrome-extension://abc/inject.js" });
check("errors from code that isn't the site's (no file, or an extension) aren't sent", sent.length === 0);
// (Dec 19) an app's in-page browser injects script with the page's own address as its file: a missing name none of our scripts use
window.listeners.error({ message: "ReferenceError: Can't find variable: nd", lineno: 1, filename: location.origin + "/zip/20850" });
window.listeners.error({ message: "ReferenceError: nd is not defined", lineno: 1, filename: location.origin + "/zip/20850" });
check("a missing name that's in none of the page's scripts isn't sent, even with the page's address", sent.length === 0);
window.listeners.error({ message: "ReferenceError: Can't find variable: mapLayer", lineno: 30, filename: location.origin + "/zip/20850" });
check("...but a missing name the page's own script uses is sent", sent.length === 1 && /mapLayer/.test(JSON.parse(sent[0][1]).m)); sent.length = 0;
window.listeners.error({ message: "ReferenceError: Can't find variable: $q", lineno: 3, filename: location.origin + "/zip/20850" });
check("a name with $ counts as a whole name too", sent.length === 1); sent.length = 0;
new Function(E.BROWSER_JS.replace(/^<script>|<\/script>$/g, ""))();   // a fresh page view: its own count of 5
for (let i = 0; i < 8; i++) window.listeners.error({ message: "TypeError: x is null", lineno: 4, filename: location.origin + "/county/x" });
check("it sends page and message only, at most 5 per page view", sent.length === 5 && sent[0][0] === "/e" && JSON.parse(sent[0][1]).p === "/county/x" && Object.keys(JSON.parse(sent[0][1])).join() === "m,p,l", JSON.stringify(sent[0]));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("ERROR TESTS FAILED"); process.exit(1); }
