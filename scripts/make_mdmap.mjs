// Builds src/mdmap.js. Run in a scratch folder with: npm i us-atlas@3 topojson-client@3 d3-geo@3 (not LocalSig dependencies).
import { readFileSync, writeFileSync } from "node:fs";
import { feature } from "topojson-client";
import { geoConicConformal, geoPath } from "d3-geo";
const topo = JSON.parse(readFileSync("node_modules/us-atlas/counties-10m.json", "utf-8"));
const all = feature(topo, topo.objects.counties).features.filter(f => String(f.id).startsWith("24"));
const SLUG = { "24001": "allegany", "24003": "anne-arundel", "24005": "baltimore-county", "24009": "calvert", "24011": "caroline", "24013": "carroll",
  "24015": "cecil", "24017": "charles", "24019": "dorchester", "24021": "frederick", "24023": "garrett", "24025": "harford", "24027": "howard",
  "24029": "kent", "24031": "montgomery", "24033": "prince-georges", "24035": "queen-annes", "24037": "st-marys", "24039": "somerset",
  "24041": "talbot", "24043": "washington", "24045": "wicomico", "24047": "worcester", "24510": "baltimore-city" };
const W = 720, H = 380;
const fc = { type: "FeatureCollection", features: all };
const proj = geoConicConformal().parallels([38.3, 39.45]).rotate([77, 0]).fitExtent([[4, 4], [W - 4, H - 4]], fc);
const path = geoPath(proj).digits(1);
const out = {};
for (const f of all) out[SLUG[f.id]] = path(f);
console.log("counties", Object.keys(out).length, "missing", Object.values(SLUG).filter(s => !out[s]), "bytes", JSON.stringify(out).length);
writeFileSync("mdmap.js", `// (Dec 5, owner: "Build county map") Maryland's 23 counties and Baltimore City as SVG paths (viewBox 0 0 ${W} ${H}), drawn once from
// the US Census cartographic county boundaries via us-atlas 3 (counties-10m; ISC license, Copyright 2013-2019 Michael Bostock) with a
// Maryland Lambert projection (scripts/make_mdmap.mjs). Boundaries are the Census's (public domain); rounded to 0.1 px.
export const MAP_W = ${W}, MAP_H = ${H};
export const MD_PATHS = ${JSON.stringify(out)};
`);
