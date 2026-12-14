// (Dec 11, 2026, owner: "is what we are offering genuinely impressive and helpful?" -> "yes") the free ways through an outage, made
// personal: with a ZIP, each line uses what Local Signals knows - how long outages there have lasted, tonight's low for the county,
// the county's own warming-center line, the power companies that serve it. Without a ZIP, the plain versions. Free help always comes
// before anything paid on the page (selling rule 2).
import { frostOf } from "./layers.js";
import { hm } from "./hours.js";
import { COUNTY_LINES } from "./help.js";

// who serves which county: the Maryland Office of People's Counsel's list of electric companies (opc.maryland.gov, "Your Local
// Electricity Companies") and MDEM's outage page (Delmarva in a small part of northern Harford; Choptank in the rural parts of all
// nine Eastern Shore counties). Checked Dec 11, 2026. Town-run utilities (Hagerstown, Berlin, Williamsport, Thurmont, Easton) aren't
// listed here - their customers know them from the bill.
const SHORE = ["Delmarva Power", "Choptank Electric"];
export const POWER_BY_COUNTY = {
  allegany: ["Potomac Edison"], garrett: ["Potomac Edison"], washington: ["Potomac Edison"], frederick: ["Potomac Edison"],
  montgomery: ["Pepco", "Potomac Edison", "BGE"], "prince-georges": ["Pepco", "BGE"],
  carroll: ["BGE", "Potomac Edison"], howard: ["BGE", "Potomac Edison"], harford: ["BGE", "Delmarva Power"],
  "baltimore-city": ["BGE"], "baltimore-county": ["BGE"], "anne-arundel": ["BGE"],
  calvert: ["SMECO", "BGE"], charles: ["SMECO"], "st-marys": ["SMECO"],
  dc: ["Pepco"], caroline: SHORE, cecil: SHORE, dorchester: SHORE, kent: SHORE, "queen-annes": SHORE, somerset: SHORE, talbot: SHORE, wicomico: SHORE, worcester: SHORE,
};
export const POWER_SRC = "https://opc.maryland.gov/Consumer-Learning/Electricity/Your-Local-Electricity-Companies";

// outage lines: the Public Service Commission's contact list (psc.maryland.gov, checked Dec 11, 2026); Delmarva's line by area, as in
// signals.js UTILITIES
const LINES = { "BGE": "1-877-778-2222", "Pepco": "1-877-737-2662", "Potomac Edison": "1-888-544-4877", "SMECO": "1-877-747-6326",
  "Choptank Electric": "1-800-410-4790", "Delmarva Power": "1-800-898-8045" };
export const lineOf = (name, county) => name === "Delmarva Power" && (county === "cecil" || county === "harford") ? "1-800-898-8042" : LINES[name];

/** The card. county: a slug; countyName: "Montgomery County"; typical: hours outages there usually last (0 if unknown); low: tonight's °F or null. */
export function freeWaysHtml({ origin, esc, where = "", county = "", countyName = "", typical = 0, low = null, now = Date.now() }) {
  const li = [];
  // 1. report it - the companies that serve this county, with their outage lines
  const cos = POWER_BY_COUNTY[county] || [];
  li.push(cos.length
    ? `<b>Report it, even if neighbors are out.</b> ${cos.map(n => `${esc(n)}: <a style="white-space:nowrap" href="tel:${lineOf(n, county).replace(/[^\d]/g, "")}">${lineOf(n, county)}</a>`).join(" · ")}${cos.length > 1 ? " - yours is on your bill" : ""}.`
    : `<b>Report it to your power company, even if neighbors are out.</b> The company is on your bill.`);
  // 2. food - set against how long outages here usually last
  const t = Number(typical);
  if (where && t > 0 && t <= 3.5) li.push(`<b>Keep the fridge and freezer closed.</b> Outages here have typically lasted about ${esc(hm(t, { long: true }))}, and a closed fridge stays cold about 4 hours - so keep it shut and you're likely fine.`);
  else if (where && t > 3.5) li.push(`<b>Keep the fridge and freezer closed.</b> Outages here have typically lasted about ${esc(hm(t, { long: true }))} - longer than a closed fridge stays cold (about 4 hours). After 4 hours, move milk, meat and leftovers to a cooler with ice. A full freezer holds about 48 hours.`);
  else li.push(`<b>Keep the fridge and freezer closed:</b> about 4 hours of cold in a closed fridge, about 48 in a full freezer. Coolers with ice stretch that.`);
  // 3. warmth - tonight's low and the county's own line
  const m = new Date(now).getUTCMonth(), cold = (low != null && low <= 50) || (low == null && [10, 11, 0, 1, 2].includes(m));
  const line = COUNTY_LINES[county];
  if (cold) li.push(`<b>Stay warm safely.</b>${low != null && countyName ? ` Tonight's low in ${esc(countyName)}: ${esc(String(low))}°F.` : ""} A heat pump or furnace stops with the power: gather in one room, close off the rest, and layer up. Never heat with the oven, a grill or a generator indoors. ${line ? esc(line) : "Too cold? Call 211 for open warming centers."}`);
  else li.push(`<b>Too hot or too cold at home?</b> ${line ? esc(line) : "Call 211 for open warming and cooling centers."}`);
  // 4. pipes - only on a hard-freeze night
  if (low != null && frostOf(low) === "hard freeze") li.push(`<b>Hard freeze tonight: protect the pipes.</b> Let faucets on outside walls drip and open the cabinet doors under the sinks.`);
  // 5. phones, 6. someone who depends on power, 7. generators
  li.push(`<b>Charge phones</b> in a car (outside, never in a closed garage) or at a library or community center.`);
  li.push(`<b>Someone at home depends on power</b> - oxygen, a CPAP, medicine that must stay cold? <a href="${origin}/help/medical">What to do</a>.`);
  li.push(`A generator only ever runs outside, 20 feet from doors and windows.`);
  return `<div class="card"><p><b>Free ways through an outage first</b></p>${where ? `<p class="src" style="margin:2px 0 0">For ${esc(where)}, from its outage history${low != null ? " and tonight's forecast" : ""}.</p>` : ""}<ul class="steps" style="margin:6px 0 0">
${li.map(x => `<li>${x}</li>`).join("\n")}</ul>
<p class="src" style="margin:6px 0 0">Sources: <a href="https://www.foodsafety.gov/food-safety-charts/food-safety-during-power-outage" rel="noopener">FoodSafety.gov</a>, <a href="https://www.cdc.gov/natural-disasters/psa-toolkit/avoiding-carbon-monoxide-poisoning.html" rel="noopener">CDC</a>, <a href="${POWER_SRC}" rel="noopener">Maryland Office of People's Counsel</a>.</p></div>`;
}
