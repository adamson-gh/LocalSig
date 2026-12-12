// (Dec 12, 2026, owner: "yes ready") the ZIP card picture for link previews - the SVG side (the PNG step runs only on Cloudflare).
// node test/test_zipsvg.mjs
import { zipCardSvg } from "../src/zipsvg.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };
const squares = Array.from({ length: 30 }, (_, i) => ({ out: i === 9, before: i < 2 }));
const a = zipCardSvg({ zip: "20874", place: "Germantown", stk: { days: 4, record: 18, squares }, pct: 57, hasRank: true, when: "Checked Dec 12, 2:35 PM" });
check("1200x630", /width="1200" height="630"/.test(a));
check("title, streak, record", a.includes("ZIP 20874 · Germantown") && a.includes(">4 days<") && a.includes("without a power outage") && a.includes("Record here: 18 days"));
check("30 squares, colored", (a.match(/height="34"/g) || []).length === 30 && a.includes("#c05600") && a.includes("#dfe1e2"));
check("rank box", a.includes("About the middle") && a.includes(">57%</tspan> of ZIPs had more"));
check("address and time", a.includes("localsignals.org/zip/20874") && a.includes("Checked Dec 12"));
check("one day, singular", zipCardSvg({ zip: "1", stk: { days: 1, record: 1, squares } }).includes(">1 day<"));
const o = zipCardSvg({ zip: "21201", place: "Baltimore", stk: { days: 0, record: 9, squares }, out: 1432, pct: 20, hasRank: true });
check("out now: says so, no streak", o.includes("Power's out") && o.includes("1,432 customers reported out") && !o.includes("without a power outage") && o.includes("More outage hours"));
check("no rank: no box", !zipCardSvg({ zip: "1", stk: { days: 2, record: 5, squares } }).includes("of ZIPs had more"));
check("escapes names", zipCardSvg({ zip: "1", place: "A & <B>", stk: null }).includes("A &amp; &lt;B&gt;"));
check("long names cut", zipCardSvg({ zip: "20874", place: "A very long place name that goes on and on", stk: null }).includes("…"));
check("balanced tags", (a.match(/<text/g) || []).length === (a.match(/<\/text>/g) || []).length);
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("ZIPSVG TESTS FAILED"); process.exit(1); }
