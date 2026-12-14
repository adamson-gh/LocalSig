// (Dec 12, 2026, owner: research why prices rose, track it automatically, tell visitors what's notable, best moves incl. solar)
// node test/test_price_watch.mjs
import { priceFacts, notable, eventsAround, analysisHtml, homePriceLine, EVENTS } from "../src/price_watch.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const MD = [19.2, 18.4, 18.1, 18.3, 18.3, 19.0, 19.1, 19.1, 19.3, 18.9, 19.9, 21.1, 22.4, 21.4, 19.6, 20.6, 20.1, 22.2, 22.1, 21.8, 21.8, 21.4, 21.4, 21.5];
const US = [17.1, 16.9, 16.3, 15.9, 16.4, 17.0, 17.2, 17.3, 17.4, 17.4, 17.6, 18.1, 18.0, 17.8, 17.1, 17.5, 17.7, 18.6, 18.9, 18.4, 18.4, 18.3, 18.2, 18.2];
const rowsOf = (md, us) => md.flatMap((c, i) => { const m = new Date(Date.UTC(2024, 9 + i, 1)).toISOString().slice(0, 7); return [{ month: m, area: "MD", cents: c }, { month: m, area: "US", cents: us[i] }]; });
const rows = rowsOf(MD, US), f = priceFacts(rows);
check("facts: latest month and price", f.month === "2026-09" && f.cents === 21.5 && f.us === 18.2, f);
check("facts: two years, a year, the gap", f.two.month === "2024-10" && f.two.pct === 12 && f.yoy === 1.9 && f.gap.cents === 3.3 && Math.round(f.gap.pct) === 18, f);
check("facts: the bill for a 900 kWh home, now and two years ago", f.bill.now === 194 && f.bill.then === 173, f.bill);
check("facts: the record isn't this month", f.record.month === "2025-10" && !f.record.isLatest, f.record);
check("notable: nothing to shout about this month", notable(f).length === 0, notable(f));
const hot = priceFacts(rowsOf([...MD.slice(0, 23), 23.6], [...US.slice(0, 23), 18.3]));
const n = notable(hot);
check("notable: a new high, a big year-over-year rise, a jump from the month before, a wider gap", n.length === 4 && /A new high: 23\.6¢/.test(n[0].text) && /Up 12% from a year earlier/.test(n[1].text) && /Up 10% from the month before/.test(n[2].text) && /gap over the U\.S\. average grew/.test(n[3].text), n);
check("notable: prices easing is said too", notable(priceFacts(rowsOf([...MD.slice(0, 23), 20.0], US))).some(x => x.level === "down"));
const now = Date.parse("2026-12-13T04:00:00Z"), ev = eventsAround(now);
check("events: what's ahead, by date, with the yearly supply resets added", ev.ahead.length === 4 && ev.ahead[0].title.startsWith("Decision on BGE") && ev.ahead.some(e => e.auto && e.date === "2027-06-01"), ev.ahead.map(e => e.date));
check("events: what already happened, newest first, no automatic resets", ev.behind[0].date === "2026-08-28" && ev.behind.every(e => !e.auto));
check("events: each has a date, a title, words and a source", EVENTS.every(e => /^\d{4}-\d\d-\d\d$/.test(e.date) && e.title && e.text && /^https:\/\//.test(e.src) && e.srcName));
const h = analysisHtml("https://x.test", rows, esc, now);
check("page: tiles", /21\.5¢<\/b><span>per kWh in Maryland, September 2026/.test(h) && /\+12%<\/b><span>since October 2024/.test(h) && /18%<\/b><span>above the U\.S\. average/.test(h), h.slice(0, 1500));
check("page: the bill sentence", /<b>\$194<\/b>/.test(h) && /\$21 a month more<\/b>, or about \$252 a year/.test(h));
check("page: why prices rose - capacity, delivery, plants kept open - with sources", /Power-plant "capacity" costs/.test(h) && /Delivery rates/.test(h) && /reliability must-run/.test(h) && /insidelines\.pjm\.com/.test(h) && /opc\.maryland\.gov/.test(h));
check("page: coming up and what already happened", /<h2>Coming up<\/h2>/.test(h) && /Early 2027<\/small><b>Decision on BGE/.test(h) && /What already happened/.test(h));
check("page: best moves, free ones first, solar honest about the ended tax credit, community solar", h.indexOf("Check who supplies your power") < h.indexOf("Weigh solar carefully") && /mdelectricchoice\.com/.test(h) && /tax credit ended for systems homeowners buy and install after 2025/.test(h) && /Community solar/.test(h) && /help\/bill/.test(h));
check("page: no paid links in the analysis", !/Paid link|rel="sponsored"/.test(h));
check("home line: price, two-year change, link", /Maryland homes paid 21\.5¢ per kWh in September 2026, up 12% in two years\./.test(homePriceLine("https://x.test", rows, esc)) && /href="https:\/\/x\.test\/prices"/.test(homePriceLine("https://x.test", rows, esc)));
check("home line: the notable line leads when there is one", /A new high/.test(homePriceLine("https://x.test", rowsOf([...MD.slice(0, 23), 23.6], [...US.slice(0, 23), 18.3]), esc)));
check("no data, no analysis", analysisHtml("", [], esc) === "" && homePriceLine("", [], esc) === "");
// (Dec 12, owner: "yeah let's put the solar spot in")
{ const { solarQuoteHtml, readQuote } = await import("../src/quote.js"); const { pricesBody } = await import("../src/prices.js");
  const sq = solarQuoteHtml(esc), pb = pricesBody("https://x.test", rows, esc);
  check("solar spot: on /prices after the best moves, with its honest catch", pb.indexOf("Getting a solar quote") > pb.indexOf("Ways to lower your bill") && /no federal tax credit for panels you buy/.test(sq) && /Free, no obligation/.test(sq) && /closes to new customers in mid-2027/.test(sq) && /up to \$7,500/.test(sq) && /May 31, 2027/.test(sq));
  check("solar spot: the same consent rule - one installer, name first", /one licensed solar installer serving my area/.test(sq) && /Local Signals will tell me the installer&#39;s name first/.test(sq));
  check("solar spot: its script parses", (() => { try { new Function(sq.match(/<script>([\s\S]*?)<\/script>/)[1]); return true; } catch (e) { return false; } })());
  const q = readQuote({ service: "solar", name: "A", contact: "a@example.com", method: "email", consent: true, zip: "20874", own: "own", roof: "sun", bill: "200", cover: "whole" });
  check("solar request: the service and only the solar questions are kept", JSON.stringify(q.details) === '{"service":"solar","own":"own","roof":"sun","bill":"200"}', q.details);
  check("solar request: needs a ZIP", /ZIP/.test(readQuote({ service: "solar", name: "A", contact: "a@example.com", method: "email", consent: true }).error || "")); }
// a reminder, not a failure: the dated list needs fresh events before it runs dry
const ahead = eventsAround(Date.now()).ahead.filter(e => !e.auto).length;
if (ahead < 2) console.log(`  NOTE: only ${ahead} tracked price event(s) ahead - add the next auctions or rate decisions to EVENTS in src/price_watch.js`);
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("PRICE WATCH TESTS FAILED"); process.exit(1); }
