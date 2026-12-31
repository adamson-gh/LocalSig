// (Dec 31, 2026, owner) The Citizens Count line: on Maryland ZIP pages and Say it!, never on DC ZIP pages. node test/test_civic.mjs
import W from "../src/worker.js";
import { readFileSync } from "node:fs";
import { CC_ISSUE, ccLine } from "../src/civic.js";
import { sayitBody } from "../src/sayit.js";
let pass = 0, fail = 0;
const check = (name, ok) => { if (ok) pass++; else { fail++; console.log("  FAIL", name); } };
const feed = async u => {
  if (u.includes("arcgis")) return new Response(JSON.stringify({ features: [{ attributes: { ZIPCODE1: "20850", ZIPName: "Rockville", outages: 0, dt_stamp: Date.UTC(2026, 11, 31, 17, 0) } }] }));
  if (u.includes("opendata")) return new Response(JSON.stringify([{ area: "Montgomery", outages: "0", customers: "391132", percent_out: "0", dt_stamp: "2026-12-31T12:00:00.000" }]));
  return new Response("{}");
};
const md = await (await W.fetch(new Request("https://localsignals.org/zip/20850"), {}, { waitUntil: () => {} }, feed)).text();
const href = 'href="https://citizenscount.pages.dev/i/electric-bills?from=ls"';
check("Maryland ZIP page: the line, once, linking to the issue with from=ls", (md.split(href).length - 1) === 1 && md.includes(CC_ISSUE.link));
check("Maryland ZIP page: the line sits after the status and before 'Check another ZIP code'", md.indexOf(href) > md.indexOf('class="zh"') && md.indexOf(href) < md.indexOf("Check another ZIP code"));
const src = readFileSync(new URL("../src/worker.js", import.meta.url), "utf-8");
check("DC ZIP pages: no line (the issue is Maryland's)", /\$\{inDc \? "" : ccLine\(esc\)/.test(src));
const si = sayitBody({ esc: s => String(s), origin: "https://x", data: { counts: [], posts: [], zip: "" } });
check("Say it!: the line, once", (si.split(href).length - 1) === 1);
check("plain words: no pressure words, no dash before a number", !/act now|hurry|urgent|don't miss/i.test(ccLine()) && !/ - \d/.test(ccLine()));
console.log(fail ? `civic: ${fail} FAILED, ${pass} passed` : `civic: ${pass} passed`);
if (fail) { console.log("TESTS FAILED"); process.exit(1); }
