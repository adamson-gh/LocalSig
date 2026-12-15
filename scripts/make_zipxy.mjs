// Builds the ZIP_XY table (paste it over ZIP_XY at the end of src/zipcounty.js) from the Census Gazetteer ZCTA file filtered to MD and DC (run: npm i us-atlas@3 topojson-client@3 d3-geo@3 in a scratch folder; node make_zipxy.mjs <gazetteer.txt>).
import { readFileSync, writeFileSync } from "node:fs";
import { feature } from "topojson-client";
import { geoConicConformal } from "d3-geo";
const topo = JSON.parse(readFileSync("node_modules/us-atlas/counties-10m.json", "utf-8"));
const all = feature(topo, topo.objects.counties).features.filter(f => String(f.id).startsWith("24"));
const W = 720, H = 380;
const proj = geoConicConformal().parallels([38.3, 39.45]).rotate([77, 0]).fitExtent([[4, 4], [W - 4, H - 4]], { type: "FeatureCollection", features: all });
const lines = readFileSync(process.argv[2], "utf-8").replace(/^﻿/, "").split(/\r?\n/).slice(1).filter(Boolean);
const out = {};
for (const l of lines) { const c = l.trim().split(/\t/); const z = c[0]; const la = +c[5], lo = +c[6];
  if (!/^2(0[0-9]|1[0-9])\d\d$/.test(z) || !isFinite(la)) continue;
  const [x, y] = proj([lo, la]); out[z] = [Math.round(x * 10) / 10, Math.round(y * 10) / 10]; }
console.log(Object.keys(out).length, out["20874"], out["20877"], out["20685"]);
writeFileSync("zipxy.js", `// (Dec 14, owner: "YES" to the ZIP page build) each Maryland and DC ZIP code's center point on the county map (same viewBox 0 0 ${W} ${H}
// and Maryland Lambert projection as src/mdmap.js), from the US Census Bureau's 2024 Gazetteer ZCTA internal points (public domain).
// Rebuilt with scripts/make_zipxy.mjs. A ZCTA is the Census's version of a ZIP code; a few PO-box-only ZIPs have no point.
export const ZIP_XY = ${JSON.stringify(out)};
`);
