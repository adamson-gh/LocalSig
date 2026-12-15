// (Dec 15, owner) "Need proof of an outage?" opens the records form already filled in (?for=), not a finished 30-day record
import W from "../src/worker.js";
let bad = 0; const check = (n, ok) => { console.log((ok ? "ok   " : "FAIL ") + n); if (!ok) bad++; };
const get = async u => { const r = await W.fetch(new Request(u), {}, { waitUntil() {} }); return [r.status, await r.text()]; };
const [s1, z] = await get("https://ls.test/evidence?for=21201");
check("?for=<zip> shows the form with the ZIP filled in", s1 === 200 && /Make the record/.test(z) && /name="zip"[^>]*value="21201"/.test(z));
const [s2, c] = await get("https://ls.test/evidence?for=county/frederick");
check("?for=county/<slug> selects the county", s2 === 200 && /value="frederick" selected/.test(c));
const [s3, j] = await get("https://ls.test/evidence?for=%22%3E%3Cscript%3E");
check("anything else: the empty form, nothing echoed", s3 === 200 && !/<script>"|"><script>/.test(j) && !/ value="/.test(j.split('name="zip"')[1].split(">")[0]));
console.log(bad ? `${bad} failed` : "all passed"); if (bad) process.exit(1);
