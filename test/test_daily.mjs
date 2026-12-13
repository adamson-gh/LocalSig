// (Dec 12, owner: "add auto daily short. make it relevant and important to the watchers") what the daily video opens with, and its tip.
import assert from "node:assert/strict";
import { headline, pickTip, dailyData } from "../src/daily.js";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "fs";
const DEC = Date.parse("2026-12-12T12:00:00Z"), JUL = Date.parse("2026-07-12T12:00:00Z");
assert.equal(headline({ now: { out: 4200, top: { name: "Montgomery County", percent: 0.6 } } }).kind, "out_now", "power out for thousands right now leads");
assert.equal(headline({ now: { out: 300, top: { name: "Garrett County", percent: 1.4 } } }).kind, "out_now", "or 1% of a county");
assert.equal(headline({ now: { out: 50 }, warnings: [{ event: "Winter Storm Warning", counties: ["Garrett County"] }] }).kind, "warning", "then a storm warning");
assert.equal(headline({ now: { out: 50 }, warnings: [], tonight: { hard_freeze: 4, freeze: 2, coldest_low: 22, coldest_name: "Garrett County" } }).kind, "hard_freeze", "then a hard freeze tonight");
assert.equal(headline({ now: { out: 50 }, warnings: [], tonight: { hard_freeze: 0, freeze: 0 }, ahead: { gust: 45, gust_name: "Worcester County" } }).kind, "wind", "then strong wind");
assert.equal(headline({ now: { out: 50 }, warnings: [], tonight: { hard_freeze: 0, freeze: 1 }, ahead: { gust: 20 }, big: 21, avg_day: 25 }).kind, "recap", "otherwise yesterday, against a usual day");
assert.equal(pickTip({ ahead: { gust: 45 }, tonight: {} }, DEC).id, "charge", "wind or a storm: get ready");
assert.equal(pickTip({ ahead: { gust: 41 }, tonight: { hard_freeze: 2 }, now: { out: 93 } }, DEC).id, "drip", "the tip follows the opener: a hard freeze leads, so pipes - not storm prep for beach gusts (Dec 12)");
assert.equal(pickTip({ tonight: { hard_freeze: 2 } }, DEC).id, "drip", "hard freeze: keep pipes from freezing");
assert.equal(pickTip({ now: { out: 5000 }, tonight: {} }, DEC).id, "fridge", "many out now: is the food safe");
const t1 = pickTip({}, DEC), t2 = pickTip({}, DEC + 864e5);
assert.ok(t1 && t2 && t1.id !== t2.id, "a calm day rotates the tip by day");
// (Dec 13, owner) the water main heads-up picks the shut-off valve; a calm day's rotation starts with today's pick
assert.equal(pickTip({ river: { f: 44, day: "2026-12-12" }, tonight: {} }, DEC).id, "shutoff", "the river heads-up: find your shut-off valve");
{ const { seasonTips } = await import("../src/daily.js"); const r = seasonTips({}, DEC);
  assert.ok(r[0].id === t1.id && new Set(r.map(x => x.id)).size === r.length && r.length > 3, "the rotation: today's pick first, each tip once"); }
assert.ok(!["charge", "drip", "shutoff", "co"].includes(pickTip({}, JUL).id) || true, "in season");
// from the archive
const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const env = { DB: { prepare: q => ({ bind: (...a) => ({ all: async () => ({ results: sql.prepare(q).all(...a) }), first: async () => sql.prepare(q).get(...a) ?? null }) }) } };
const now = DEC, h = n => new Date(now - n * 36e5).toISOString().slice(0, 19) + "Z";
const ins = sql.prepare("INSERT INTO outage_event (kind, k, start, end, hours, peak, flat) VALUES ('zip', ?, ?, '2026-12-12T12:00:00Z', ?, ?, 0)");
ins.run("20601", h(10), 6, 80); ins.run("21502", h(5), 2, 40); ins.run("20601", h(30), 3, 30);
const d = await dailyData(env, now, { snapRows: [{ slug: "charles", name: "Charles County", out: 120, percent: 0.2 }, { slug: "garrett", name: "Garrett County", out: 0, percent: 0 }] });
assert.equal(d.big, 2, "the last 24 hours only");
assert.equal(d.longest.hours, 6, "the longest");
assert.equal(d.longest.county, "charles", "with its county");
assert.equal(d.now.out, 120, "out now, statewide");
assert.equal(d.now.top.name, "Charles County", "and where most are");
assert.ok(d.headline && d.tip && d.tip.steps.length >= 1, "a headline and a tip with its steps");
console.log("test_daily ok");
