// (Dec 13, owner: "yes that's right") sponsor outreach: only approved rows, a few a day on weekday business hours, one follow-up a week
// later unless they signed up, never again; the no-thanks link; nothing sent without the postal address. Made-up installers. node test/test_outreach.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import W from "../src/worker.js";
import { outreachCheck, pitchText, communityText, DAILY } from "../src/outreach.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(typeof got === "string" ? got : JSON.stringify(got)).slice(0, 400)); } };
const sql = new DatabaseSync(":memory:"); sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const stmt = (q, a) => ({ run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
const DB = { prepare: q => ({ bind: (...a) => stmt(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }), batch: async ss => { for (const x of ss) await x.run(); } };
const env = { DB, STATS_KEY: "k", RESEND_KEY: "r", OUTREACH_REPLY_TO: "owner@example.com", OUTREACH_POSTAL: "PO Box 1, Example, MD 20800", OUTREACH_NAME: "Sam" };
const go = (p, init) => W.fetch(new Request("https://ls.test" + p, init), env, { waitUntil: () => {} }, async () => new Response("{}"));
const own = (p, body) => go(p, { method: body === undefined ? "GET" : "POST", headers: { authorization: "Bearer k", "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
const rows = Array.from({ length: 7 }, (_, i) => ({ county: "montgomery", business: "Example Co " + i, email: `owner${i}@example.com`, website: "https://example.com", why: i === 0 ? "You install standby generators in Germantown." : "" }));
check("owner only", (await go("/outreach/list")).status === 403);
const add = await (await own("/outreach/add", { rows: [...rows, { county: "nowhere", business: "X", email: "x@example.com" }, rows[0]] })).json();
check("added as proposed; bad and repeated rows skipped", add.added === 7 && add.skipped === 2, add);
const sent = [];
const fake = async (u, init) => { sent.push(JSON.parse(init.body)); return new Response("{}", { status: 200 }); };
const TUE10 = Date.parse("2026-12-15T15:00:00Z");   // Tuesday 10 AM Maryland time
check("nothing goes out before he approves", (await outreachCheck(env, "https://ls.test", TUE10, fake)).sent === 0 && !sent.length);
check("approve", (await (await own("/outreach/approve", {})).json()).approved === 7);
check("no postal address -> nothing sent", (await outreachCheck({ ...env, OUTREACH_POSTAL: "" }, "https://ls.test", TUE10, fake)).off === true && !sent.length);
check("Monday, Friday, weekends and afternoons: nothing (Tue-Thu mornings only)", (await outreachCheck(env, "https://ls.test", Date.parse("2026-12-14T15:00:00Z"), fake)).sent === 0 && (await outreachCheck(env, "https://ls.test", Date.parse("2026-12-15T18:30:00Z"), fake)).sent === 0 && (await outreachCheck(env, "https://ls.test", Date.parse("2026-12-19T15:00:00Z"), fake)).sent === 0 && (await outreachCheck(env, "https://ls.test", Date.parse("2026-12-15T23:00:00Z"), fake)).sent === 0);
let r = await outreachCheck(env, "https://ls.test", TUE10, fake);
check("a few a day: " + DAILY, r.sent === DAILY && sent.length === DAILY, r);
check("the same day again: none more", (await outreachCheck(env, "https://ls.test", TUE10 + 36e5, fake)).sent === 0);
const m = sent[0];
check("the pitch: reply-to the owner, the county, why they fit, the sponsor link, no-thanks link and postal address", m.reply_to === "owner@example.com" && /Montgomery County/.test(m.subject) && /You install standby generators in Germantown\./.test(m.text)
  && /https:\/\/ls\.test\/sponsor\?county=montgomery/.test(m.text) && /\/outreach\/stop\/[a-f0-9]{32}/.test(m.text) && /PO Box 1, Example, MD 20800/.test(m.text) && m.headers["List-Unsubscribe-Post"] && m.from === "Sam at Local Signals <hello@mail.localsignals.org>" && /Thanks,\nSam\nLocal Signals/.test(m.text));
// one signs up, one says no thanks
sql.prepare("INSERT INTO sponsor_requests (ts, county, business, line, phone, url, email, status) VALUES ('2026-12-16', 'montgomery', 'Example Co 1', 'x', '301-555-0100', 'https://example.com', 'other@example.com', 'pending')").run();
const tok = sql.prepare("SELECT token FROM outreach WHERE business = 'Example Co 2'").get().token;
check("no-thanks: GET is a page with a button (mail scanners), POST unsubscribes", (await go("/outreach/stop/" + tok)).status === 200 && sql.prepare("SELECT status FROM outreach WHERE token = ?").get(tok).status === "sent1"
  && (await go("/outreach/stop/" + tok, { method: "POST" })).status === 200 && sql.prepare("SELECT status FROM outreach WHERE token = ?").get(tok).status === "optout");
sent.length = 0;
r = await outreachCheck(env, "https://ls.test", TUE10 + 8 * 864e5, fake);   // a week later (Wednesday)
const st = Object.fromEntries(sql.prepare("SELECT business, status FROM outreach").all().map(x => [x.business, x.status]));
check("a week later: follow-ups only to those who neither signed up nor said no; the rest get their first email", st["Example Co 1"] === "signed" && st["Example Co 2"] === "optout" && st["Example Co 0"] === "sent2" && st["Example Co 5"] === "sent1" && st["Example Co 6"] === "sent1", st);
check("the follow-up says it's the last", sent.some(x => /This is my last email about it/.test(x.text)));
sent.length = 0;
await outreachCheck(env, "https://ls.test", TUE10 + 30 * 864e5, fake);
check("never a third email", !sent.some(x => /Example Co 0/.test(x.text) || x.to[0] === "owner0@example.com"));
check("an address on file is never added back (even after no-thanks)", (await (await own("/outreach/add", { rows: [rows[2]] })).json()).added === 0);
check("the pitch text without a 'why' reads fine", !/undefined/.test(pitchText({ county: "howard", token: "a".repeat(32) }, "https://x", "PO Box 1").text));
{ sql.prepare("INSERT INTO outreach (ts, county, business, email, status, token) VALUES ('2026-12-13', 'howard', 'Skip Me', 'skip@example.com', 'proposed', ?)").run("b".repeat(32));
  const id = sql.prepare("SELECT id FROM outreach WHERE email = 'skip@example.com'").get().id;
  check("skip: the owner takes one off before it's emailed; a sent one can't be skipped", (await own("/outreach/skip", { id })).status === 200 && sql.prepare("SELECT status FROM outreach WHERE id = ?").get(id).status === "skipped"
    && (await own("/outreach/skip", { id: sql.prepare("SELECT id FROM outreach WHERE status = 'sent2'").get().id })).status === 400); }

// (Dec 28) community outreach: the free card, the place's history when known, at most one follow-up, the no-thanks link and postal line
{ const row = { kind: "community", business: "Made-up Hills HOA", county: "montgomery", zip: "20850", token: "c".repeat(32) };
  const a = communityText(row, "https://x", "PO Box 1", false, "Sam", { n: 42, since: "December 2026", typical: "2 hours" });
  check("community pitch: the card, the history, preview for the ZIP, no-thanks and postal", /free power-outage card for Made-up Hills HOA residents/.test(a.subject) && /For 20850, it shows 42 outages since December 2026, usually over within about 2 hours\./.test(a.text) && /https:\/\/x\/embed\?zip=20850/.test(a.text) && /outreach\/stop\/c{32}/.test(a.text) && /PO Box 1/.test(a.text) && !/sponsor|\$49/.test(a.text));
  const b = communityText({ ...row, zip: null }, "https://x", "PO Box 1", false, "", null);
  check("community pitch without history or ZIP reads fine", !/undefined|null|it shows/.test(b.text) && /x\/embed\n/.test(b.text));
  check("community follow-up says it's the last note", /last note from me/.test(communityText(row, "https://x", "PO Box 1", true).text)); }
console.log(fail ? `TESTS FAILED: ${fail} failed, ${pass} passed` : `test_outreach ok (${pass})`);
if (fail) process.exit(1);
