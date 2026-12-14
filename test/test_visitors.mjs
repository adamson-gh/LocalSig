// (Dec 13, owner: "Yes") unique visitors: only the browser's own first-view-of-the-day word is sent, never anything about the person
const m = await import("../src/worker.js");
const js = m.seenScript({ tool: "zip", county: "montgomery", zip: "20874" }).replace(/<\/?script>/g, "");
let store = {}; const sent = [];
globalThis.document = { visibilityState: "visible", addEventListener() {} };
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => (store[k] = v) };
Object.defineProperty(globalThis, "navigator", { value: { sendBeacon: (u, b) => sent.push(b) }, configurable: true });
const wait = () => new Promise(r => setTimeout(r, 2100));
new Function(js)(); await wait();
new Function(js)(); await wait();
store.ls_day = "2026-1-1"; new Function(js)(); await wait();
globalThis.localStorage = { getItem() { throw 1; }, setItem() { throw 1; } }; new Function(js)(); await wait();
const got = sent.map(x => JSON.parse(x).v || "");
const ok = JSON.stringify(got) === JSON.stringify(["new", "", "back", ""]) && sent.every(x => Object.keys(JSON.parse(x)).every(k => "tczv".includes(k)));
console.log(ok ? "test_visitors ok" : "FAIL test_visitors " + JSON.stringify(got)); if (!ok) process.exit(1);
// (Dec 14, owner: "Yes") Google's page testers (URL Inspection, Lighthouse) run the script like a browser - they're crawlers, not people
{ const { CRAWLERS } = await import("../src/log.js");
  const ok2 = ["Google-InspectionTool", "Chrome-Lighthouse", "GoogleOther"].every(n => CRAWLERS.includes(n));
  console.log(ok2 ? "test_visitors google testers ok" : "FAIL test_visitors google testers"); if (!ok2) process.exit(1); }
