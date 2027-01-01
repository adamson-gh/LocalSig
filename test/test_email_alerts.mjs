// (Dec 9, owner: "yes both") email alerts: confirmed sign-up, out and back by email (not "still out"), one-tap unsubscribe deletes the
// address. An in-memory database and a stand-in for Resend - nothing is sent. node test/test_email_alerts.mjs
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import W from "../src/worker.js";
import { readEmailSignup, emailSignup, emailConfirm, emailStop, emailCheck, MAX_EMAIL_SUBS } from "../src/email_alerts.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 400)); } };
const sql = new DatabaseSync(":memory:"); sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
const DB = { prepare: s => { const st = sql.prepare(s); let a = []; const o = { bind: (...x) => { a = x; return o; }, all: async () => ({ results: st.all(...a) }), first: async () => st.get(...a) || null, run: async () => st.run(...a) }; return o; } };
const env = { DB, RESEND_KEY: "made-up" }, sent = [];
const sender = async (e, to, subject, text, unsub) => { sent.push({ to, subject, text, unsub }); return 200; };
const snap = n => ({ zips: { v: { "21014": { out: n, name: "Bel Air" } } }, outages: { v: {} } });
check("sign-up: address lower-cased, places read, junk refused", readEmailSignup({ email: " Me@Example.COM", places: "21014; Montgomery" }).email === "me@example.com"
  && readEmailSignup({ email: "nope", places: "21014" }).error && readEmailSignup({ email: "a@example.com", places: "Fairfax" }).error && readEmailSignup({ email: "a@example.com", places: "21014", website: "x" }).error);
check("off without the key", (await emailSignup({ DB }, { email: "a@example.com", places: "21014" }, "https://ls.test")).error);
const r = await emailSignup(env, { email: "me@example.com", places: "21014" }, "https://ls.test", { sender });
const row = sql.prepare("SELECT * FROM email_subs").get();
check("sign-up saved unconfirmed; one email asks to confirm, with the link", r.confirm && row.confirmed === 0 && sent.length === 1 && sent[0].subject === "Confirm your Local Signals outage alerts" && sent[0].text.includes("/alerts/email/confirm?t=" + row.token));
await emailCheck(env, snap(300), { sender, nowMs: Date.now() });
check("unconfirmed: no alert emails", sent.length === 1);
check("confirm: a wrong link does nothing", (await emailConfirm(env, "0".repeat(32), snap(0))) === null);
await emailConfirm(env, row.token, snap(0));
check("confirmed", sql.prepare("SELECT confirmed FROM email_subs").get().confirmed === 1);
const t0 = Date.now();
await emailCheck(env, snap(300), { sender, nowMs: t0 });
check("alert emails say why, list the places, and link to change them (Dec 12)", /because you asked Local Signals/.test(sent[1].text) && sent[1].text.includes("/alerts/email/manage?t=" + row.token));
check("power out -> one email, with details and the stop link (also in the List-Unsubscribe header)", sent.length === 2 && /^Power out - ZIP 21014/.test(sent[1].subject) && sent[1].text.includes("/alerts/email/stop?t=" + row.token) && sent[1].unsub.endsWith(row.token));
await emailCheck(env, snap(300), { sender, nowMs: t0 + 2 * 36e5 });
check("still out after an hour: not emailed", sent.length === 2);
await emailCheck(env, snap(0), { sender, nowMs: t0 + 3 * 36e5 });
check("power back -> one email", sent.length === 3 && /^Power back - ZIP 21014/.test(sent[2].subject));
const again = await emailSignup(env, { email: "ME@example.com", places: "21014, 21015" }, "https://ls.test", { sender });
check("signing up again (Dec 12): the page's answer is the same as for a new address, nothing changes yet, an email asks to confirm the change",
      again.ok && again.confirm && !again.confirmed && sent.length === 4 && /Confirm a change/.test(sent[3].subject) && sent[3].text.includes("/alerts/email/change?t=" + row.token + "&p=21014%2C21015") &&
      JSON.parse(sql.prepare("SELECT places FROM email_subs").get().places).length === 1);
{ const { emailChange } = await import("../src/email_alerts.js");
  check("the change link from that email makes the change; a wrong link does nothing", (await emailChange(env, "0".repeat(32), "21014,21015")) === null && (await emailChange(env, row.token, "21014,21015")).length === 2 &&
        JSON.parse(sql.prepare("SELECT places FROM email_subs").get().places).length === 2); }
const fresh = await emailSignup(env, { email: "new@example.com", places: "21014" }, "https://ls.test", { sender });
check("a new address gets the same page answer", fresh.ok && fresh.confirm && JSON.stringify(Object.keys(fresh).sort()) === JSON.stringify(Object.keys(again).sort()));
sql.prepare("DELETE FROM email_subs WHERE email = ?").run("new@example.com");
await emailStop(env, row.token);
check("unsubscribe deletes the address", sql.prepare("SELECT count(*) n FROM email_subs").get().n === 0);
const bad = await emailSignup(env, { email: "x@example.com", places: "21014" }, "https://ls.test", { sender: async () => 403 });
check("confirm email refused (e.g. domain not verified yet): says so, keeps nothing, notes it", bad.error && /couldn't send/.test(bad.error) && sql.prepare("SELECT count(*) n FROM email_subs").get().n === 0
  && sql.prepare("SELECT detail FROM collector_runs WHERE name = 'email' ORDER BY ts DESC").get().detail === "confirm email not sent: 403");
check("there is a cap (the free plan's daily limit)", MAX_EMAIL_SUBS > 0 && MAX_EMAIL_SUBS <= 100);
// the pages
const get = (p, e, init) => W.fetch(new Request("https://ls.test" + p, init), e, { waitUntil: () => {} }, async u => new Response(u.includes("arcgis") ? JSON.stringify({ features: [{ attributes: { ZIPCODE1: "21014", ZIPName: "Bel Air", outages: 300, dt_stamp: Date.now() } }] }) : "[]"));
const al = await (await get("/alerts", { DB, RESEND_KEY: "k", VAPID_JWK: null })).text();
check("alerts page: the email form when switched on (Dec 10, owner: the confirm/stop/kept sentence removed)", /id="how-email"/.test(al) && /id="em-form"/.test(al) && !/Only the address and the places are kept/.test(al));
check("alerts page (Dec 12 redesign): the benefit first, a sample of what arrives, who it's for, one place box, frost for gardeners at the bottom",
      /Know the moment your fridge, freezer or home office loses power/.test(al) && /works from home/.test(al) && /Power out(?: [-–]|:) ZIP 21201/.test(al) && /Power back(?: [-–]|:) ZIP 21201/.test(al) && /Who it(&#39;|')s for/.test(al) &&
      (al.match(/id="al-places"/g) || []).length === 1 && al.indexOf("For gardeners") > al.indexOf("al-box"));
check("alerts page: no email form without the key", !/Or by email/.test(await (await get("/alerts", { DB })).text()));
check("alerts page: fills in the places it was sent with", /q\.get\("places"\)\|\|q\.get\("zip"\)/.test(al));
const zp = await (await get("/zip/21014", {})).text();
check("ZIP page out: the alert line in the status box, bold", /href="https:\/\/ls.test\/alerts\?places=21014" style="font-weight:800">Get an alert when it(&#39;|')s back/.test(zp) || /alerts\?places=21014" style="font-weight:800">Get an alert when it's back/.test(zp), zp.slice(zp.indexOf('class="status"'), zp.indexOf('class="status"') + 900));
// (Dec 11) the email box on the ZIP page: this ZIP filled in, only when email is on; from there a ZIP is added, not swapped in
const zpOn = await (await get("/zip/21014", { DB, RESEND_KEY: "k" })).text();
check("ZIP page: an email box for this ZIP when email is on", /<form id="em-z" data-zip="21014"/.test(zpOn) && /add:true/.test(zpOn) && /used only for that/.test(zpOn));
check("ZIP page: no email box when email is off", !/id="em-z"/.test(zp));
{ let ok = true; for (const m of zpOn.matchAll(/<script>([\s\S]*?)<\/script>/g)) { try { new Function(m[1]); } catch (e) { ok = false; } } check("ZIP page scripts all parse", ok); }
await emailSignup(env, { email: "adder@example.com", places: "21014" }, "https://ls.test", { sender });
sql.prepare("UPDATE email_subs SET confirmed = 1 WHERE email = ?").run("adder@example.com");
const add = await emailSignup(env, { email: "adder@example.com", places: "21015", add: true }, "https://ls.test", { sender });
const kept = JSON.parse(sql.prepare("SELECT places FROM email_subs WHERE email = ?").get("adder@example.com").places).map(p => p.key).sort().join();
check("from a ZIP page: nothing changes until the email's link; the link adds the ZIP to the places already picked", add.confirm && kept === "21014" && /21014%2C21015/.test(sent[sent.length - 1].text), kept);
const tw = await (await get("/town/bel-air", {})).text();
check("town page: the alert line with the town's ZIPs", /alerts\?places=21014,21015"/.test(tw));
const cf0 = await (await get("/alerts/email/stop?t=" + "a".repeat(32), { DB })).text();
check("stop link opened: a Stop button, nothing deleted yet (mail scanners open links)", /<form method="post"[^>]*alerts\/email\/stop/.test(cf0) && !/are deleted\./.test(cf0));
const cf = await (await get("/alerts/email/stop?t=" + "a".repeat(32), { DB }, { method: "POST", body: "List-Unsubscribe=One-Click" })).text();
check("stop by POST (the button, or Gmail's one-click): deleted", /Your address and the places you picked are deleted/.test(cf));
{ const { stepsFor } = await import("../src/email_alerts.js");
  const o = stepsFor("Power out - 21014 Bel Air", "https://x.test"), b = stepsFor("Power back - 21014 Bel Air", "https://x.test"), m = stepsFor("Mostly back - 21014", "https://x.test");
  check("emails carry steps: report it, fridge closed, generator outside; back: the food rule and 'report again'", /power company/.test(o) && /about 4 hours/.test(o) && /outside only/.test(o) && /40\u00b0F for more than 2 hours/.test(b) && /x\.test\/help\/just-me/.test(b) && m === b && stepsFor("Still out after an hour - x", "") === ""); }
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("EMAIL ALERT TESTS FAILED"); process.exit(1); }
