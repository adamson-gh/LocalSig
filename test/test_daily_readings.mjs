// (Dec 5, owner: "Yes on chart fix") each day's bar is that day's largest reading, not the whole outage's peak painted on every
// day it spans; each outage says how many were out for most of it. Made-up readings. node test/test_daily_readings.mjs
import { fromEvents, byReadings, mostlyTag } from "../src/history.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };
// a 4-day outage: 1,481 for an hour on the first night, then mostly 4 customers out
const t0 = Date.parse("2026-11-27T05:00:00Z"), rows = [];
for (let i = 0; i < 4 * 96; i++) rows.push({ ts_utc: new Date(t0 + i * 9e5).toISOString().slice(0, 19) + "Z", outages: i < 4 ? 1481 : i % 50 === 0 ? 6 : 4 });
const ev = { start: rows[0].ts_utc, end: rows[rows.length - 1].ts_utc, hours: 96, peak: 1481, flat: 49 };
const res = fromEvents("21201", [ev], 400, "2026-11-26T05:00:00Z", "2026-12-02T05:00:00Z");
check("before: the outage's peak is on every day it spans", res.daily.filter(x => x.max === 1481).length >= 4, res.daily);
byReadings(res, rows);
const big = res.daily.filter(x => x.max === 1481);
check("after: only the first day shows 1,481", big.length === 1 && big[0].d === "2026-11-27", res.daily);
check("after: the other days show their own largest reading", res.daily.filter(x => x.max === 6).length === 3, res.daily);
check("days with no readings stay 0", res.daily.find(x => x.d === "2026-11-26").max === 0, res.daily);
check("the outage's most common count is 4", res.events[0].mostly === 4, res.events[0]);
check("the table says it plainly: ' at peak; 4 for most of it'", mostlyTag(res.events[0]) === " at peak; 4 for most of it", mostlyTag(res.events[0]));
check("no tag when it's about the peak", mostlyTag({ peak: 4, mostly: 4 }) === "" && mostlyTag({ peak: 7, mostly: 4 }) === "", mostlyTag({ peak: 7, mostly: 4 }));
check("hours stay as reported", res.events[0].hours === 96 && res.hours_out === 96);
check("no readings: nothing changes", byReadings(fromEvents("21201", [], 0, null, null), []).daily.length === 0);
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("DAILY TESTS FAILED"); process.exit(1); }
