// (Dec 6, owner's printout) a record whose dates start before Local Signal's archive: those days are said apart, not counted as a gap;
// coverage counts from the archive's first reading; "1 gap" not "1, 120.5 h"; the citation reads "Nov 7 to Dec 6, 2026".
// node test/test_record_archive_start.mjs
import { buildRecord, spanText, dayText } from "../src/evidence.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };
const iso = t => new Date(t).toISOString().slice(0, 19) + "Z";
const start = "2026-11-07T05:00:00Z", end = "2026-12-07T05:00:00Z", a0 = Date.parse("2026-11-12T05:16:00Z"), now = Date.parse("2026-11-14T05:16:00Z");
const times = []; for (let t = a0; t <= now; t += 9e5) if (t < a0 + 30 * 36e5 || t > a0 + 32 * 36e5) times.push(iso(t));   // one real 2-hour hole
const range = { from: "2026-11-07", to: "2026-12-06", days: 30, start, end };
const r = await buildRecord("zip", "20850", range, times, [], { origin: "https://x.test", version: "t", now, archive_start: iso(a0) });
check("before the archive: said apart, with its length", r.before_archive && r.before_archive.archive_began === iso(a0) && r.before_archive.hours === 120.3, r.before_archive);
check("gaps: only the real hole, not the days before the archive", r.gaps.count === 1 && r.gaps.hours > 1.5 && r.gaps.hours < 2.5, r.gaps);
check("coverage counts from the archive's first reading", r.coverage_pct > 95 && r.coverage_pct <= 100 && r.expected_readings === 193, [r.coverage_pct, r.expected_readings, r.readings]);
check("citation dates read plainly", /record: ZIP 20850, Nov 7 to Dec 6, 2026\."/.test(r.citation) && /Retrieved Nov 14, 2026\./.test(r.citation) && !/2026-11-07 to/.test(r.citation), r.citation);
check("a range inside the archive: nothing said apart", (await buildRecord("zip", "20850", { ...range, start: iso(a0), from: "2026-11-12" }, times, [], { origin: "https://x.test", version: "t", now, archive_start: iso(a0) })).before_archive === null);
check("span across years", spanText("2026-12-30", "2027-01-02") === "Dec 30, 2026 to Jan 2, 2027" && dayText("2026-12-06") === "Dec 6, 2026");
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("RECORD ARCHIVE TESTS FAILED"); process.exit(1); }
