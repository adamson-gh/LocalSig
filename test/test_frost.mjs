// (Dec 10) frost heads-up: only after 7+ frost-free nights; sign-up reads places to counties; one email a day; the page lines.
import assert from "node:assert/strict";
import { dueFromRows, readFrostSignup, frostCheck, frostLine, FREE_NIGHTS } from "../src/frost.js";
const day = n => new Date(Date.parse("2026-10-20T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const rows = [];
for (let i = -10; i < 0; i++) rows.push({ county: "montgomery", day: day(i), low_f: 45 }, { county: "garrett", day: day(i), low_f: i === -3 ? 30 : 44 });
rows.push({ county: "montgomery", day: day(0), low_f: 31 }, { county: "garrett", day: day(0), low_f: 29 }, { county: "worcester", day: day(0), low_f: 33 });
const due = dueFromRows(rows, day(0));
assert.deepEqual(Object.keys(due), ["montgomery"], "first frost after 10 frost-free nights; Garrett had frost 3 nights ago; Worcester has no record of the nights before");
assert.equal(due.montgomery.level, "freeze");
assert.ok(due.montgomery.free >= FREE_NIGHTS);
const s = readFrostSignup({ email: "Gardener@Mail.Example", places: "20874, Garrett" });
assert.equal(s.email, "gardener@mail.example");
assert.deepEqual(s.places.map(p => p.county), ["montgomery", "garrett"], "a ZIP is read to its county");
assert.ok(readFrostSignup({ email: "x@y.co", places: "Ohio" }).error, "Maryland only");
const sent = [], updates = [];
const env = { RESEND_KEY: "k", DB: { prepare(sql) { const st = { bind(...a) { st.a = a; return st; }, async all() {
  if (/FROM forecast_day/.test(sql)) return { results: rows };
  if (/FROM frost_subs/.test(sql)) return { results: [{ id: "1", email: "g@mail.example", token: "t".repeat(32), places: JSON.stringify(s.places), last_sent: null },
                                                      { id: "2", email: "h@mail.example", token: "u".repeat(32), places: JSON.stringify([{ kind: "county", key: "garrett", label: "Garrett County", county: "garrett" }]), last_sent: null }] };
  return { results: [] }; }, async run() { updates.push([sql, st.a]); return {}; }, async first() { return null; } }; return st; } } };
const r = await frostCheck(env, { force: true, nowMs: Date.parse(day(0) + "T19:00:00Z"), sender: async (e, to, subj, body) => { sent.push({ to, subj, body }); return 200; } });
assert.equal(r.sent, 1, "only the sign-up with a frost place gets an email");
assert.ok(sent[0].subj.startsWith("Frost tonight: ZIP 20874") && /low 31°F/.test(sent[0].subj), sent[0].subj);
assert.ok(/bring potted plants inside/i.test(sent[0].body) && /Stop these emails:/.test(sent[0].body), "steps and the stop link");
assert.ok(updates.some(([q]) => /last_sent/.test(q)), "once a day");
const off = await frostCheck(env, { nowMs: Date.parse(day(0) + "T14:00:00Z") });
assert.equal(off.sent, 0, "only at 3 PM Maryland time");
assert.equal(frostLine(30), "Freeze tonight (low 30°F)");
assert.equal(frostLine(null), "");
console.log("test_frost ok");
