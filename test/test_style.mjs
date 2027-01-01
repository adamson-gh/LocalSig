// (Dec 7, owner: "keep a SOP ... the right tone") the tone rules in docs/SOP.md that a machine can check, on every page people read.
// Made-up feeds. node test/test_style.mjs
import W from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 300)); } };
const rows = [{ area: "Montgomery", outages: "508", customers: "391132", percent_out: "0.13", dt_stamp: "2026-12-07T10:16:00.000" }];
const fake = async u => {
  if (u.includes("opendata")) return new Response(JSON.stringify(rows));
  if (u.includes("arcgis")) return new Response(JSON.stringify({ features: [{ attributes: { ZIPCODE1: "20850", ZIPName: "Rockville", outages: 310, dt_stamp: Date.UTC(2026, 11, 7, 15, 16) } }] }));
  return new Response("{}");
};
// the words a person reads: no scripts, styles, tags or attribute values
const visible = html => html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ")
  .replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const PAGES = ["/", "/county/montgomery", "/zip/20850", "/about", "/alerts", "/evidence", "/reliability", "/ready?zip=20850", "/weekly", "/agents", "/embed"];
for (const p of PAGES) {
  const r = await W.fetch(new Request("https://localsignals.org" + p), {}, { waitUntil: () => {} }, fake);
  const html = await r.text(), t = visible(html), body = visible(html.replace(/<head>[\s\S]*?<\/head>/, ""));
  // 1. a dash right before a number reads as a minus sign ("Power - 508", "ZIP codes - 65%")
  const minus = t.match(/[^\d\s] [-\u2013] \d[^\n]{0,30}/);
  check(`${p}: no dash before a number`, !minus, minus && minus[0]);
  // (Dec 8, owner's screenshots: a spaced hyphen drew tight to the next word) -> (Dec 31, owner: no AI tells) shown text has no spaced
  // dash at all between two thoughts: a colon, or a comma when the sentence already has one
  const hy = body.match(/\S [-\u2013\u2014] \S[^\n]{0,20}/);
  check(`${p}: no spaced dashes in what people read`, !hy, hy && hy[0]);
  // 2. the alert threshold is a rule, not something people need to read
  const th = t.match(/(25|twenty-five) or more customers|\(25\+?\)|25\+ out/i);
  check(`${p}: no alert threshold shown`, !th, th && th[0]);
  // 3. the name is Local Signals - not LocalSig, not Local Signal ("The Local Signal" is the news column's own name, Dec 9)
  const nm = t.match(/LocalSig\b|(?<!The )Local Signal(?!s)\b/);
  check(`${p}: the name is Local Signals`, !nm, nm && t.slice(Math.max(0, nm.index - 60), nm.index + 40));
}
console.log(fail ? `${fail} failed, ${pass} passed` : `all ${pass} passed`);
if (fail) process.exit(1);
