// (Dec 12, owner: the video's captions didn't match his clips) every "one thing to do" has at most one shot per spoken step, in order,
// so clip 1 goes with step 1; the outlet steps say what the shots show.
import assert from "node:assert/strict";
import { DEMOS } from "../src/weekly.js";
for (const d of DEMOS) {
  assert.ok(d.film.length <= d.say.length - 1, `${d.id}: ${d.film.length} shots for ${d.say.length - 1} steps`);
  assert.ok(!d.film.some(f => /^optional/i.test(f)), `${d.id}: an optional shot would take a step's caption`);
  assert.ok(Array.isArray(d.shots) && d.shots.length === d.film.length && d.shots.every(x => /^[a-z]+$/.test(x)), `${d.id}: one one-word shot name per film shot (the library's file names)`);
}
const g = DEMOS.find(x => x.id === "gfci");
assert.ok(/press the Reset button/.test(g.say[1]) && /Pressing Reset/.test(g.film[0]) && /lamp or charger/.test(g.say[2]) && /lamp or charger/.test(g.film[1]), "outlet: step and shot line up");
console.log("test_demos_match ok");
