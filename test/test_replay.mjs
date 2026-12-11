// (Dec 10) the home map's 24-hour replay: readings -> per-county percents; the slider and the REPLAY tag on the home page.
import assert from "node:assert/strict";
import { replaySteps } from "../src/replay.js";
import W from "../src/worker.js";
const rows = [];
const areas = ["Allegany", "Anne Arundel", "Baltimore", "Baltimore City", "Calvert", "Caroline", "Carroll", "Cecil", "Charles", "Dorchester", "Frederick", "Garrett",
  "Harford", "Howard", "Kent", "Montgomery", "Prince Georges", "Queen Annes", "St. Marys", "Somerset", "Talbot", "Washington", "Wicomico", "Worcester"];
for (const t of ["2026-12-10T12:00:00Z", "2026-12-10T11:45:00Z"]) for (const a of areas) rows.push({ ts_utc: t, area: a, outages: a === "Montgomery" ? 4000 : 0, customers: 400000 });
rows.push({ ts_utc: "2026-12-10T12:15:00Z", area: "Montgomery", outages: 1, customers: 400000 });   // a reading missing most counties
const d = replaySteps(rows);
assert.equal(d.steps.length, 2, "a reading missing most counties is left out");
assert.equal(d.steps[0].t, "2026-12-10T11:45:00Z", "oldest first");
const m = d.slugs.indexOf("montgomery"), pg = d.slugs.indexOf("prince-georges"), bc = d.slugs.indexOf("baltimore-county");
assert.equal(d.steps[0].p[m], 1, "Montgomery 1%");
assert.equal(d.steps[0].p[pg], 0, "Prince George's read by the state's spelling");
assert.equal(d.steps[0].p[bc], 0, "'Baltimore' is Baltimore County");
const r = await W.fetch(new Request("https://localsignals.org/"), {}, { waitUntil: () => {} });
const h = await r.text();
assert.ok(h.includes('id="rp-s"') && h.includes('type="range"'), "the slider is on the home page");
assert.ok(h.includes("REPLAY") && h.includes('class="rp-tag" hidden'), "the REPLAY tag, hidden while live");
assert.ok(h.includes('data-slug="montgomery"'), "counties can be repainted");
assert.ok(h.includes('<div id="rp" hidden'), "nothing shows until the readings load");
console.log("test_replay ok");
// (Dec 10) the summary after the replay: words, never percentages
import { summarize } from "../src/replay.js";
const quiet = areas.flatMap(a => [{ ts_utc: "2026-12-10T12:00:00Z", area: a, outages: 3, customers: 400000 }]);
assert.equal(summarize(quiet, {}), "A quiet day: outages stayed at minimal levels across Maryland.");
const smallRows = areas.map(a => ({ ts_utc: "2026-12-10T12:00:00Z", area: a, outages: a === "Calvert" ? 800 : 0, customers: 400000 }));
assert.ok(summarize(smallRows, {}).startsWith("A normal day"), summarize(smallRows, {}));
const busy = [...areas.map(a => ({ ts_utc: "2026-12-10T10:00:00Z", area: a, outages: a === "Montgomery" ? 12400 : 0, customers: 400000 })),
              ...areas.map(a => ({ ts_utc: "2026-12-10T12:00:00Z", area: a, outages: a === "Montgomery" ? 1500 : 0, customers: 400000 }))];
const sb = summarize(busy, { montgomery: 30, garrett: 25, worcester: 40 });
assert.ok(sb.startsWith("A busy day in Montgomery County: up to 12,400 customers out"), sb);
assert.ok(sb.includes("Still out now: 1,500 in Montgomery County.") && sb.includes("Hard freeze tonight in 1 county, a freeze in 1 more."), sb);
assert.ok(!/%/.test(sb), "no percentages");
console.log("test_replay summary ok");
// (Dec 11, owner: "yes") the summary names the night, not "tonight"
{ const { summarize } = await import("../src/replay.js");
  const t = summarize(quiet, { montgomery: 30, frederick: 25 }, "Friday night");
  if (!/Hard freeze Friday night in 1 county, a freeze in 1 more/.test(t)) { console.log("FAIL night name in summary", t); process.exit(1); }
  console.log("test_replay night ok"); }
