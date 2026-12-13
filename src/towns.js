// (Dec 9, 2026, owner: "start with #1" - organic traffic) Maryland towns that span several ZIP codes, so a search like
// "Silver Spring power outage" has one page to land on. From the State's own ZIP place names (the outage layer zipNames()
// reads), the 23 names it gives to more than one ZIP; Baltimore is left out - the Baltimore City page covers it.
import { ZIPS_BY_COUNTY } from "./zipcounty.js";
import { COUNTIES } from "./counties.js";

const RAW = {
  "Silver Spring": "20901,20902,20903,20904,20905,20906,20910", "Bethesda": "20814,20816,20817,20889,20892,20894",
  "Hyattsville": "20781,20782,20783,20784,20785", "Gaithersburg": "20877,20878,20879,20882,20899", "Laurel": "20707,20708,20723,20724",
  "Bowie": "20715,20716,20720,20721", "Rockville": "20850,20851,20852,20853", "Frederick": "21701,21702,21703,21704",
  "Waldorf": "20601,20602,20603", "Columbia": "21044,21045,21046", "College Park": "20740,20742", "Greenbelt": "20770,20771",
  "Upper Marlboro": "20772,20774", "Germantown": "20874,20876", "Bel Air": "21014,21015", "Ellicott City": "21042,21043",
  "Glen Burnie": "21060,21061", "Westminster": "21157,21158", "Towson": "21204,21286", "Annapolis": "21401,21409",
  "Hagerstown": "21740,21742", "Salisbury": "21801,21804", "Westover": "21871,21890",
};
const slugOf = n => n.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
const COUNTY_OF = {};
for (const [slug, zs] of Object.entries(ZIPS_BY_COUNTY)) for (const [z] of zs) if (!COUNTY_OF[z]) COUNTY_OF[z] = slug;
export const TOWNS = Object.entries(RAW).map(([name, zs]) => {
  const zips = zs.split(",");
  const counties = [...new Set(zips.map(z => COUNTY_OF[z]).filter(Boolean))].map(s => COUNTIES.find(c => c.slug === s)).filter(Boolean);
  return { name, slug: slugOf(name), zips, counties };
});
// (Dec 13, owner: "go" - town pages) communities people search by a name the postal ZIP doesn't carry ("Pasadena power outage",
// postal name Riviera Beach). Rather than a thin page each, the name goes on its ZIP's own page - title, heading, a question - and
// the search boxes find it. One ZIP each, where the community is the ZIP's main area.
export const AKA = { "20886": "Montgomery Village", "20878": "North Potomac", "20904": "White Oak", "20783": "Langley Park", "20784": "New Carrollton",
  "20774": "Largo", "21704": "Urbana", "21784": "Eldersburg", "21227": "Arbutus", "21207": "Woodlawn", "21093": "Timonium", "21122": "Pasadena",
  "21075": "Elkridge", "21502": "Cumberland" };
export const akaZip = k => (Object.entries(AKA).find(([, n]) => n.toLowerCase() === String(k || "").toLowerCase()) || [])[0] || null;
export const townBySlug = s => TOWNS.find(t => t.slug === s) || null;
export const townOfZip = z => TOWNS.find(t => t.zips.includes(String(z))) || null;
export const townsInCounty = slug => TOWNS.filter(t => t.counties.some(c => c.slug === slug));
