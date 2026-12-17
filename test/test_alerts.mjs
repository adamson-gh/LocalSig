// (Dec 4) outage alerts by push: the encryption (decrypted here as a browser would), the VAPID signature, when to send, and the
// keep-only-what's-needed rule - made-up keys, a fake push service and an in-memory SQLite. node test/test_alerts.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { encrypt, vapid, publicKey, b64u, unb64u } from "../src/push.js";
import { step, status, readSubscribe, place, check, subscribe, unsubscribe, mine, PAGE_JS, SW } from "../src/alerts.js";
import W from "../src/worker.js";
let pass = 0, fail = 0;
const check_ = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };
const S = crypto.subtle, te = new TextEncoder();

// a made-up browser: its push keys
const ua = await S.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
const uaPub = new Uint8Array(await S.exportKey("raw", ua.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
const body = await encrypt('{"title":"Power out"}', b64u(uaPub), b64u(auth));
// decrypt as the browser (RFC 8291)
const salt = body.slice(0, 16), idlen = body[20], asPub = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
const asKey = await S.importKey("raw", asPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
const shared = new Uint8Array(await S.deriveBits({ name: "ECDH", public: asKey }, ua.privateKey, 256));
const hk = async (s, ikm, info, n) => new Uint8Array(await S.deriveBits({ name: "HKDF", hash: "SHA-256", salt: s, info }, await S.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), n * 8));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const ikm = await hk(auth, shared, cat(te.encode("WebPush: info\0"), uaPub, asPub), 32);
const cek = await hk(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16), nonce = await hk(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
const plain = new Uint8Array(await S.decrypt({ name: "AES-GCM", iv: nonce }, await S.importKey("raw", cek, "AES-GCM", false, ["decrypt"]), ct));
check_("RFC 8291: the browser decrypts it (record size 4096, delimiter 2)", new TextDecoder().decode(plain.slice(0, -1)) === '{"title":"Power out"}' && plain[plain.length - 1] === 2 && new DataView(body.buffer, body.byteOffset + 16, 4).getUint32(0) === 4096);

// VAPID: a made-up key; the signature checks out with its public half
const vk = await S.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const jwk = await S.exportKey("jwk", vk.privateKey);
const hdr = await vapid("https://push.example.test/abc", JSON.stringify(jwk));
const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(\S+)$/.exec(hdr);
check_("VAPID header: t=JWT, k=public key", m && m[4] === publicKey(jwk) && unb64u(m[4]).length === 65 && unb64u(m[4])[0] === 4, hdr);
const claims = JSON.parse(new TextDecoder().decode(unb64u(m[2])));
check_("VAPID claims: aud is the push service's origin, expires within a day", claims.aud === "https://push.example.test" && claims.exp - Date.now() / 1000 <= 86400 && /^https:/.test(claims.sub), claims);
check_("VAPID signature verifies", await S.verify({ name: "ECDSA", hash: "SHA-256" }, vk.publicKey, unb64u(m[3]), te.encode(m[1] + "." + m[2])));

// when to send
const Z = place("21209"), C = place("Montgomery"), t0 = Date.parse("2026-12-05T10:00:00Z");
check_("places: a ZIP, a county, nothing else", Z.kind === "zip" && C.kind === "county" && C.key === "montgomery" && place("90210") === null && place("narnia") === null);
let r = step(Z, null, { out: true, n: 37 }, t0, "https://o");
check_("out -> 'Power out' with the count and a link", r.message && r.message.title === "Power out - ZIP 21209" && /37 customers/.test(r.message.body) && r.message.url === "https://o/zip?zip=21209", r);
let r2 = step(Z, r.state, { out: true, n: 40 }, t0 + 30 * 60e3, "https://o");
check_("still out at 30 min -> nothing", !r2.message);
r2 = step(Z, r.state, { out: true, n: 40 }, t0 + 61 * 60e3, "https://o");
check_("still out after an hour -> one 'Still out'", r2.message && /Still out after an hour/.test(r2.message.title) && r2.state.hour);
check_("...and not again", !step(Z, r2.state, { out: true, n: 9 }, t0 + 3 * 36e5, "https://o").message);
const back = step(Z, r2.state, { out: false, n: 0 }, t0 + 2.4 * 36e5, "https://o");
check_("back -> 'Power back', how long, state cleared", back.message && back.message.title === "Power back - ZIP 21209" && back.message.body === "Out about 2 h 30 min." && back.state === null, back);
// (Dec 17, owner: "yes") 4 hours or more: how long, from when to when, and throw out fridge food; under 4 hours, as before
{ const s0 = { since: Date.parse("2026-12-17T04:45:00Z"), hour: true }, lb = step(Z, s0, { out: false, n: 0 }, s0.since + 5 * 36e5 + 5 * 6e4, "https://o");
  check_("back after 5 h -> 'check your fridge', 11:45 PM - 4:50 AM, throw out fridge food, a full freezer likely fine", lb.message.title === "Power back - ZIP 21209 - check your fridge" && /Out about 5 h \(11:45 PM - 4:50 AM\)\./.test(lb.message.body) && /throw out milk, meat, eggs and leftovers/.test(lb.message.body) && /full freezer is likely still fine/.test(lb.message.body), lb.message);
  const lm = step(Z, s0, { out: false, n: 6 }, s0.since + 4 * 36e5, "https://o");
  check_("mostly back after 4 h -> the same fridge warning", /^Mostly back - ZIP 21209 - check your fridge/.test(lm.message.title) && /past 4 hours/.test(lm.message.body), lm.message); }
// (Dec 6, owner: "make it 25+ out") a ZIP is out at 25 or more; under that, "mostly back" with how many are still out
check_("a ZIP with 24 out isn't an alert", !step(Z, null, { out: status(Z, { zips: { v: { "21209": { out: 24 } } } }).out, n: 24 }, t0, "https://o").message && status(Z, { zips: { v: { "21209": { out: 25 } } } }).out === true);
const mostly = step(Z, r2.state, { out: false, n: 6 }, t0 + 2.4 * 36e5, "https://o");
check_("drops under 25 -> 'Mostly back', how many still out", mostly.message && mostly.message.title === "Mostly back - ZIP 21209" && mostly.message.body === "6 still out, after about 2 h 30 min." && mostly.state === null, mostly);
check_("feed unreadable -> nothing, nothing changed", !step(Z, r.state, null, t0 + 9e6, "https://o").message && step(Z, r.state, null, t0 + 9e6, "https://o").state === r.state);

// subscribing: what's checked and what's kept
const good = { endpoint: "https://push.example.test/send/abc123", keys: { p256dh: b64u(uaPub), auth: b64u(auth) } };
check_("a bad subscription is refused", readSubscribe({ subscription: { endpoint: "http://x" }, places: "21209" }).error);
check_("no Maryland place is refused", readSubscribe({ subscription: good, places: "90210, narnia" }).error);
check_("more than 5 places is refused", readSubscribe({ subscription: good, places: "21201 21202 21205 21206 21211 21212" }).error);
check_("ZIPs and counties, deduplicated", readSubscribe({ subscription: good, places: "21209, Montgomery, 21209" }).places.length === 2);

const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const st = (q, a) => ({ run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
const DB = { prepare: q => ({ bind: (...a) => st(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }) };
const env = { DB, VAPID_JWK: JSON.stringify(jwk) };
const snap = (zipOut, cty) => ({ zips: { v: zipOut ? { "21209": { out: zipOut, name: "GAITHERSBURG" } } : {} }, outages: { v: { montgomery: { out: cty, customers: 391000, percent: Math.round(cty / 3910) / 100 } } } });
let res = await subscribe(env, { subscription: good, places: "21209, Montgomery" }, snap(30, 100));
const row = sql.prepare("SELECT * FROM alert_subs").get();
check_("kept: the subscription, the places, what's out now - nothing else", res.ok && Object.keys(row).sort().join() === "auth,created,endpoint,id,p256dh,places,state" && JSON.parse(row.state)["zip:21209"], row);
const sent = [];
const sender = async (s, msg) => { sent.push(msg.title); return 201; };
res = await check(env, snap(30, 100), { sender, nowMs: Date.now() });
check_("already out when subscribing isn't news", sent.length === 0, sent);
res = await check(env, snap(0, 5000), { sender, nowMs: Date.now() + 20 * 60e3 });
check_("ZIP back + county out -> two alerts", sent.join("|") === "Power back - ZIP 21209|Power out - Montgomery County", sent);
check_("'mine' shows the places for that phone only", (await mine(env, good.endpoint)).places.length === 2 && (await mine(env, "https://push.example.test/other")).places.length === 0);
res = await check(env, snap(70, 5000), { sender: async () => 410, nowMs: Date.now() + 40 * 60e3 });
check_("the push service says it's gone -> deleted", res.gone === 1 && sql.prepare("SELECT count(*) n FROM alert_subs").get().n === 0, res);
await subscribe(env, { subscription: good, places: "21209" }, snap(0, 0));
await unsubscribe(env, good.endpoint);
check_("'Stop alerts' deletes it", sql.prepare("SELECT count(*) n FROM alert_subs").get().n === 0);
check_("no key -> the check does nothing", (await check({ DB }, snap(1, 1))).skipped);

// the pages
const get = (p, init, e = env) => W.fetch(new Request("https://ls.test" + p, init), e, { waitUntil: () => {} }, async () => new Response("[]"));
let html = await (await get("/alerts")).text();
check_("alerts page: the form, the iPhone step, what's kept, the script", html.includes('id="al-go"') && html.includes("Add to Home Screen") && html.includes("nothing else, never shared") && html.includes("<script>"));
check_("alerts page: its script parses, with no ?. or ?? (older iPhones)", (() => { const js = PAGE_JS("https://ls.test", publicKey(jwk)); try { new Function(js); } catch (e) { return false; } return !/\?\.|\?\?/.test(js); })());
check_("alerts page without the key: 'not switched on yet'", (await (await get("/alerts", undefined, { DB })).text()).includes("aren't switched on yet"));
const sw = await get("/sw.js");
check_("service worker: JavaScript, shows the notification, opens its link", /javascript/.test(sw.headers.get("content-type")) && (await sw.text()).includes("showNotification") && SW.includes("openWindow"));
const mf = JSON.parse(await (await get("/manifest.webmanifest")).text());
{ const js = PAGE_JS("https://x", "k");
  check_("iPhone: only navigator.standalone counts as the app (a browser sheet from another app can't get notifications)", /ios \? window\.navigator\.standalone === true/.test(js));
  check_("notifications off on iPhone: says where to turn them on", /Settings, Notifications, Local Signals, Allow Notifications/.test(js)); }
check_("manifest: standalone, opens on the home page", mf.display === "standalone" && /\/$/.test(mf.start_url) && !/alerts/.test(mf.start_url), mf.start_url);
const sub = await (await get("/alerts/subscribe", { method: "POST", body: JSON.stringify({ subscription: good, places: "Frederick" }) })).json();
check_("POST /alerts/subscribe", sub.ok && sub.places[0].key === "frederick", sub);
check_("GET /alerts/subscribe is refused", (await get("/alerts/subscribe")).status === 405);
check_("every page links the manifest and the Alerts menu item", (await (await get("/about")).text()).includes('rel="manifest"') && html.includes(">Alerts</a>"));

console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("ALERT TESTS FAILED"); process.exit(1); }
