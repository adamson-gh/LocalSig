// (Dec 28, owner: "go #1") a "Power out" alert for a ZIP says how long outages like it have lasted there; nothing when the history is thin.
import assert from "node:assert/strict";
import { withHistory } from "../src/alerts.js";
const env = { DB: {} }, p = { kind: "zip", key: "20850", label: "20850 Rockville" }, now = { out: true, n: 140 };
const msg = { title: "Power out - 20850 Rockville", body: "140 customers without power in 20850 Rockville.", url: "x" };
const zipEst = async () => ({ typical: 2.5, scope: "zip", n: 30 }), mdEst = async () => ({ typical: 1.25, scope: "maryland", n: 400 }), none = async () => null;
assert.match((await withHistory(env, p, now, msg, 0, new Map(), zipEst)).body, /Outages like this here were usually over within about 2 h 30/, "the ZIP's own history");
assert.match((await withHistory(env, p, now, msg, 0, new Map(), mdEst)).body, /like this in Maryland were usually over within about 1 h 15/, "Maryland's when the ZIP's is thin");
assert.equal((await withHistory(env, p, now, msg, 0, new Map(), none)).body, msg.body, "no history: the alert as before");
assert.equal(await withHistory(env, p, now, { ...msg, title: "Power back - 20850 Rockville" }, 0, new Map(), zipEst).then(m => m.body), msg.body, "only on Power out");
assert.equal((await withHistory(env, { ...p, kind: "county" }, now, msg, 0, new Map(), zipEst)).body, msg.body, "ZIPs only");
let calls = 0; const memo = new Map(), counted = async () => { calls++; return { typical: 2, scope: "zip" }; };
await withHistory(env, p, now, msg, 0, memo, counted); await withHistory(env, p, now, msg, 0, memo, counted);
assert.equal(calls, 1, "one lookup per place per run");
console.log("test_alert_history ok");
