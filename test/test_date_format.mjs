// (Dec 6, owner) dates people read say "Nov 12", never 2026-11-12. The JSON API keeps yyyy-mm-dd for programs. node test/test_date_format.mjs
import { readFileSync } from "node:fs";
import { shortDay } from "../src/worker.js";
let fail = 0; const check = (n, ok, got) => { console.log((ok ? "ok   " : "FAIL ") + n + (ok ? "" : "  got " + got)); if (!ok) fail++; };
check("chart label: Nov 12", shortDay("2026-11-12") === "Nov 12", shortDay("2026-11-12"));
check("Dec 6, no leading zero, right day in Maryland", shortDay("2026-12-06") === "Dec 6", shortDay("2026-12-06"));
check("New Year's Day stays Jan 1", shortDay("2027-01-01") === "Jan 1", shortDay("2027-01-01"));
const src = readFileSync(new URL("../src/worker.js", import.meta.url), "utf8");
check("chart no longer prints the raw day", !src.includes("${esc(x.d)}") && !src.includes("d[0].d : \"\")}"));
check("agent text no longer cuts ISO dates", !/\.slice\(0, 10\)\}\)/.test(src) && !src.includes("${rs.warning.day}"));
check("record title uses readable dates", !src.includes("${d.range.from} to ${d.range.to}"));
process.exit(fail ? 1 : 0);
