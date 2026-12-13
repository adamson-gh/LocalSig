// (Dec 10) home map layers: the buttons and script on the home page; /api/layers' data from made-up archive rows.
import assert from "node:assert/strict";
import { layersData, REL_STEPS, COLD_STEPS } from "../src/layers.js";
import { nightOf } from "../src/layers.js";
import W from "../src/worker.js";
const fakeEnv = { DB: { prepare(sql) { return { bind() { return this; }, async all() {
  if (/FROM reliability/.test(sql)) return { results: [{ k: "montgomery", hours: 14.5, days: 40 }, { k: "garrett", hours: 0.5, days: 40 }] };
  if (/FROM forecast_day/.test(sql)) return { results: [{ county: "montgomery", low_f: 18 }, { county: "worcester", low_f: 33 }] };
  if (/FROM water_wo/.test(sql)) return { results: [{ county: "montgomery", kind: "break", n: 2 }, { county: "montgomery", kind: "leak", n: 3 }, { county: "prince-georges", kind: "leak", n: 1 }] };
  return { results: [] }; }, async first() { return null; } }; } } };
const d = await layersData(fakeEnv, null, Date.parse("2026-12-10T22:00:00Z"));
assert.equal(d.rel.by.montgomery, 14.5, "reliability hours by county");
assert.equal(d.rel.period, "in recent weeks", "the period in words");
assert.equal(d.cold.by.montgomery, 18, "tonight's low by county");
assert.equal(d.cold.day, "2026-12-10", "tonight = the Maryland day");
// (Dec 11, owner: "yes") the layer names the night it shows
assert.equal(nightOf("2026-12-11"), "Friday night"); assert.equal(nightOf("bad"), "tonight");
assert.equal(d.cold.night, "Thursday night", "the night's name");
assert.equal(d.cold.short, "Thu night", "short name for the button");
assert.deepEqual(d.water.montgomery, { breaks: 2, leaks: 3 }, "open breaks and leaks by county");
assert.ok(REL_STEPS.length === 5 && COLD_STEPS.length === 4, "five reliability steps, four frost levels");
assert.ok(COLD_STEPS[0][1] === "#c4521b" && COLD_STEPS[1][1] === "#5fbfd6" && COLD_STEPS[2][1] === "#cdeef6" && /var\(--band/.test(COLD_STEPS[3][1]), "frost colors: ice for frost and freeze, deep orange for hard freeze, the page's band for no frost (owner, Dec 12)");
import { frostOf } from "../src/layers.js";
assert.deepEqual([28, 32, 36, 37].map(frostOf), ["hard freeze", "freeze", "frost possible", "no frost"], "frost levels by tonight's low");
const h = await (await W.fetch(new Request("https://localsignals.org/"), {}, { waitUntil: () => {} })).text();
assert.ok(h.includes('id="ly" hidden') && h.includes('data-m="rel"') && h.includes('data-m="cold"') && h.includes('data-o="alerts"') && h.includes('data-o="water"'), "the layer buttons, hidden until the data loads");
assert.ok(h.indexOf('id="ly"') < h.indexOf("<figure"), "the buttons sit above the map");
assert.ok(h.includes('class="src ly-note"') && h.includes('fetch("/api/layers")'), "the note and the script");
// (Dec 10: a quote in the Frost note broke the whole script - the buttons did nothing) every inline script on the home page parses
for (const m of h.matchAll(/<script>([\s\S]*?)<\/script>/g)) assert.doesNotThrow(() => new Function(m[1]), "an inline script on the home page doesn't parse: " + m[1].slice(0, 80));
console.log("test_layers ok");
