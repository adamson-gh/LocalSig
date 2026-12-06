// (Dec 6, owner: "yea all") the food clock on a ZIP page during an outage - CDC/USDA: fridge 4 h, full freezer 48 h, half full 24 h.
// node test/test_food_clock.mjs
import { foodClock } from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).replace(/<[^>]+>/g, "").slice(0, 300)); } };
const T = Date.parse("2026-12-06T18:00:00Z"), at = h => foodClock(new Date(T - h * 36e5).toISOString(), T);
check("30 min in: fridge about 3.5 h left, freezer 47 / 23", /about 3.5 h left/.test(at(0.5)) && /about 47 h left if full, 23 h if half full/.test(at(0.5)), at(0.5));
check("near the end: minutes", /about 20 min left/.test(at(3.67)), at(3.67));
check("past 4 h: throw out the fridge's perishables", /past 4 hours<\/b> - throw out meat, poultry, fish, eggs, milk and leftovers/.test(at(5)), at(5));
check("past 24 h: half-full freezer done, full one counting", /half-full freezer is <b>past 24 hours<\/b>; a full one has about 18 h left/.test(at(30)), at(30));
check("past 48 h: check each item, ice crystals rule", /past 48 hours<\/b> - check each item/.test(at(50)) && /ice crystals/.test(at(50)));
check("says it counts from the ZIP's outage, with the time; a date once it's long", /from when this ZIP's outage began, 1:00 PM\)/.test(at(0)) && /from when this ZIP's outage began, Dec 5, 7:00 AM\)/.test(at(30)), at(30));
check("sources and 'when in doubt, throw it out'", /When in doubt, throw it out/.test(at(1)) && /cdc\.gov/.test(at(1)) && /foodsafety\.gov/.test(at(1)));
check("a start in the future or unreadable: nothing", foodClock(new Date(T + 36e5).toISOString(), T) === "" && foodClock("nonsense", T) === "");
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("FOOD CLOCK TESTS FAILED"); process.exit(1); }
