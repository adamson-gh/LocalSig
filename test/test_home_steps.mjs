// (Dec 12, 2026, owner: "yes" to the mockup) "Power out at your home? Here's what you can do". node test/test_home_steps.mjs
import { clockAt, foodTimes2, companiesOf, shareTextOf, homeStepsHtml } from "../src/home_steps.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const now = Date.parse("2026-12-12T21:08:00Z"), since = "2026-12-12T20:15:00Z";   // 4:08 PM, out since 3:15 PM
check("clock today", clockAt(Date.parse("2026-12-13T00:15:00Z"), now) === "7:15 PM", clockAt(Date.parse("2026-12-13T00:15:00Z"), now));
check("clock another day", clockAt(Date.parse("2026-12-14T20:00:00Z"), now) === "Mon 3 PM", clockAt(Date.parse("2026-12-14T20:00:00Z"), now));
const f = foodTimes2(since, now);
check("fridge until 7:15 PM, 3 h 5 min left", f.fridge.big === "until 7:15 PM" && f.fridge.small === "3 h 5 min left" && f.fridge.cls === "ok", f.fridge);
check("freezer: full Mon, half Sun", f.freezer.big === "Mon 3:15 PM" && f.freezer.small === "half full: Sun 3:15 PM", f.freezer);
const f5 = foodTimes2(since, now + 4 * 36e5), f50 = foodTimes2(since, now + 50 * 36e5);
check("past 4 hours: the fridge says so", f5.fridge.cls === "bad" && /Past 4 hours/.test(f5.fridge.big) && f5.fridgeAt === null);
check("past 48 hours: the freezer says so", f50.freezer.cls === "bad" && f50.freezerAt === null);
check("companies by county, with numbers and maps", companiesOf("montgomery").map(c => c.name).join() === "Pepco,Potomac Edison,BGE" && companiesOf("montgomery").every(c => c.phone && c.map) && companiesOf("cecil")[0].phone === "1-800-898-8042");
const cos = companiesOf("montgomery");
const t = shareTextOf({ zip: "20860", cos, food: f, low: 30 });
check("share text: the steps, short", /^Power out at home\? ZIP 20860/.test(t) && /Pepco 1-877-737-2662 \(or Potomac Edison/.test(t) && /fridge safe until about 7:15 PM/.test(t) && /Low tonight 30°F/.test(t) && /Drip a faucet/.test(t) && t.length < 520, t);
check("share text: the live line first when given", /^Power's out in ZIP 20860: 4 customers\.\n\nIf it's your home, here's what you can do:\n\n1\. Report it/.test(shareTextOf({ zip: "20860", cos, food: f, low: 30, lead: "Power's out in ZIP 20860: 4 customers." })));
check("share text: no cold line when warm", !/Low tonight/.test(shareTextOf({ zip: "1", cos, food: f, low: 55 })) && /^3\. Unplug/m.test(shareTextOf({ zip: "1", cos, food: f, low: 55 })));
const h = homeStepsHtml({ origin: "https://x.test", esc, zip: "20860", county: "montgomery", since, low: 30, near: [{ title: "Water main breaks likely to rise", text: "this week (WSSC)." }], open: false, share: "<button>Share these steps</button>", checked: "4:08 PM", now });
check("closed by default", /<details class="wd">/.test(h));
check("open when asked", /<details class="wd" open>/.test(homeStepsHtml({ origin: "", esc, zip: "1", county: "montgomery", open: true, now })));
check("header: urgent label and updated time", /Power out at your home\?/.test(h) && /Here's what you can do/.test(h) && /ZIP 20860 · updated 4:08 PM/.test(h));
check("1 report: tap to call, two-line buttons", /href="tel:18885444877"><span><small>Potomac Edison<\/small><b>1-888-544-4877<\/b>/.test(h) && /outage map/.test(h));
check("2 food clock tiles", /<b>until 7:15 PM<\/b>/.test(h) && /<b>Mon 3:15 PM<\/b>/.test(h));
check("3 stay warm, carbon monoxide first", /Stay warm tonight - low of 30°F/.test(h) && h.indexOf("Carbon monoxide") < h.indexOf("Pick one room") && /tel:211/.test(h));
check("no warm step when it's mild", !/Stay warm/.test(homeStepsHtml({ origin: "", esc, zip: "1", county: "montgomery", low: 58, now })));
check("4 little things", /Little things that help/.test(h) && /help\/medical/.test(h));
check("also near you, only when there's something", /Also near you/.test(h) && /Water main breaks likely to rise/.test(h) && !/Also near you/.test(homeStepsHtml({ origin: "", esc, zip: "1", county: "montgomery", now })));
check("share at the bottom", h.indexOf("Share these steps") > h.indexOf("Little things"));
check("unknown county: points to the bill and the PSC list", /psc.maryland.gov/.test(homeStepsHtml({ origin: "", esc, zip: "1", county: "", now })));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("HOME STEPS TESTS FAILED"); process.exit(1); }
