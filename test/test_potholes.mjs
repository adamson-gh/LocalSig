// (Dec 10) Potholes layer: the two feeds read, old reports left out, the map projection, dots and county counts.
import assert from "node:assert/strict";
import { readBalt, readMont, potholesData } from "../src/potholes.js";
import { project } from "../src/geo.js";
const now = Date.parse("2026-12-10T22:00:00Z");
const b = readBalt({ features: [{ attributes: { ServiceRequestNum: "26-1", CreatedDate: now - 864e5, Address: "I 95 & EASTERN AVE, BC, 21224", ZipCode: "21224", Latitude: "39.2878635", Longitude: "-76.5335070" } },
                                 { attributes: { ServiceRequestNum: "25-9", CreatedDate: now - 90 * 864e5, Address: "OLD ST", ZipCode: "21201" } }] }, now);
assert.equal(b.length, 1, "a report older than 60 days is left out");
assert.equal(b[0].address, "I 95 & EASTERN AVE", "the city/ZIP tail is trimmed");
const m = readMont([{ sr_num: "1", created: "2026-12-08T10:00:00.000", x_zipcode: "20874" }, { sr_num: "2", created: "2024-07-03T14:14:27.000", x_zipcode: "20904" }], now);
assert.equal(m.length, 1, "a request 'in progress' since 2024 is left out");
assert.equal(m[0].county, "montgomery");
const [x, y] = project(-76.5335070, 39.2878635);
import { MD_PATHS } from "../src/mdmap.js";
const nums = MD_PATHS["baltimore-city"].match(/-?\d+(\.\d+)?/g).map(Number), xs = nums.filter((_, i) => i % 2 === 0), ys = nums.filter((_, i) => i % 2 === 1);
assert.ok(x >= Math.min(...xs) && x <= Math.max(...xs) + 1 && y >= Math.min(...ys) && y <= Math.max(...ys), "I-95 & Eastern Ave lands inside Baltimore City's shape on the map: " + x + "," + y);
const env = { DB: { prepare() { return { bind() { return this; }, async all() { return { results: [...b, ...m].map(r => ({ ...r })) }; } }; } } };
const d = await potholesData(env, now);
assert.equal(d.dots.length, 1, "Baltimore: a dot");
assert.deepEqual(d.counts, { montgomery: 1 }, "Montgomery: a count");
assert.equal(d.total, 2);
import { street } from "../src/potholes.js";
assert.equal(street("6719 HOLABIRD AVE, Baltimore City, 21222"), "6719 HOLABIRD AVE");
console.log("test_potholes ok");
