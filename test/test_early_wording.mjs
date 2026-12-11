// (Dec 6, tester) "It needs 6 months..." - "it" was unclear. The early note names what is early. node test/test_early_wording.mjs
import { readFileSync } from "node:fs";
let fail = 0; const check = (n, ok) => { console.log((ok ? "ok   " : "FAIL ") + n); if (!ok) fail++; };
const src = readFileSync(new URL("../src/worker.js", import.meta.url), "utf8") + readFileSync(new URL("../src/reliability.js", import.meta.url), "utf8");
check("no unclear 'It needs 6 months' left", !/it needs 6 months/i.test(src));
// (Dec 7, owner) no "only been recording for N days" or day counts that read as just started
check("no 'been recording' or 'days so far'", !/been recording|days so far/.test(src));
check("early note names the numbers settling", (src.match(/EARLY_NOTE/g) || []).length >= 3 && /Early numbers, still settling\./.test(src));
check("the ZIP card no longer explains stale reports (Dec 10, owner: remove)", !src.includes("because it's probably a stale report"));
process.exit(fail ? 1 : 0);
