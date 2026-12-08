// (Dec 6, owner: "yea all") the food clock on a ZIP page during an outage - CDC/USDA: fridge 4 h, full freezer 48 h, half full 24 h.
// node test/test_food_clock.mjs
import { foodClock } from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).replace(/<[^>]+>/g, "").slice(0, 300)); } };
const T = Date.parse("2026-12-06T18:00:00Z"), at = h => foodClock(new Date(T - h * 36e5).toISOString(), T);
const txt = x => x.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
check("30 min in: two green tiles - fridge 3.5 h left, freezer 47 h left if full, 23 h if half full", /<div class="ok"><span>Fridge<\/span><b>3 h 30 min left<\/b>/.test(at(0.5)) && /<div class="ok"><span>Freezer<\/span><b>47 h left<\/b><small>if full · 23 h if half full/.test(at(0.5)), at(0.5));
check("the last hour: the fridge tile turns amber, in minutes", /<div class="warn"><span>Fridge<\/span><b>20 min left<\/b>/.test(at(3.67)), at(3.67));
check("past 4 h: red, throw out the fridge's perishables", /<div class="bad"><span>Fridge<\/span><b>Past 4 hours<\/b><small>throw out meat, poultry, fish, eggs, milk and leftovers/.test(at(5)), at(5));
check("past 24 h: freezer amber, full one counting, half-full one past", /<div class="warn"><span>Freezer<\/span><b>18 h left<\/b><small>if full · a half-full one is past 24 hours/.test(at(30)), at(30));
check("past 48 h: red, ice crystals rule", /<div class="bad"><span>Freezer<\/span><b>Past 48 hours<\/b>/.test(at(50)) && /ice crystals/.test(at(50)));
check("says when it counts from; a date once it's long; your own time if different", /counting from 1:00 PM, when power went out for most of this ZIP/.test(txt(at(0))) && /counting from Dec 5, 7:00 AM/.test(txt(at(30))) && /another time\? Count from then/.test(at(1)), txt(at(30)));
check("sources and 'when in doubt, throw it out'", /When in doubt, throw it out/.test(at(1)) && /cdc\.gov/.test(at(1)) && /foodsafety\.gov/.test(at(1)));
check("a start in the future or unreadable: nothing", foodClock(new Date(T + 36e5).toISOString(), T) === "" && foodClock("nonsense", T) === "");
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("FOOD CLOCK TESTS FAILED"); process.exit(1); }
