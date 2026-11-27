// Maryland's 23 counties and Baltimore City: slug, name, FIPS (the National Weather Service's SAME code is "0" + "24" + FIPS),
// and whether WSSC Water serves it.
export const COUNTIES = [
  ["allegany", "Allegany County", "001"], ["anne-arundel", "Anne Arundel County", "003"], ["baltimore-county", "Baltimore County", "005"],
  ["baltimore-city", "Baltimore City", "510"], ["calvert", "Calvert County", "009"], ["caroline", "Caroline County", "011"],
  ["carroll", "Carroll County", "013"], ["cecil", "Cecil County", "015"], ["charles", "Charles County", "017"],
  ["dorchester", "Dorchester County", "019"], ["frederick", "Frederick County", "021"], ["garrett", "Garrett County", "023"],
  ["harford", "Harford County", "025"], ["howard", "Howard County", "027"], ["kent", "Kent County", "029"],
  ["montgomery", "Montgomery County", "031"], ["prince-georges", "Prince George's County", "033"], ["queen-annes", "Queen Anne's County", "035"],
  ["st-marys", "St. Mary's County", "037"], ["somerset", "Somerset County", "039"], ["talbot", "Talbot County", "041"],
  ["washington", "Washington County", "043"], ["wicomico", "Wicomico County", "045"], ["worcester", "Worcester County", "047"],
].map(([slug, name, fips]) => ({ slug, name, fips, same: "024" + fips, wssc: slug === "montgomery" || slug === "prince-georges" }));

// the state's outage data names areas its own way ("Prince Georges", "Baltimore City", "St. Marys" ...): compare loosely
export const key = s => String(s || "").toLowerCase().replace(/\bsaint\b/g, "st").replace(/\bcounty\b/g, "").replace(/[^a-z]/g, "");
export function findCounty(q) {
  const k = key(q);
  if (!k) return null;
  if (k === "baltimore") return COUNTIES.find(c => c.slug === "baltimore-county");
  return COUNTIES.find(c => c.slug === q || key(c.name) === k || key(c.slug) === k) || null;
}
