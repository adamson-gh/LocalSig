// (Dec 6, owner: "yes both") the one-tap question and the house ad on the ZIP page: one card, chosen by the situation; anonymous answers.
// Made-up feeds, in-memory SQLite. node test/test_survey.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import W from "../src/worker.js";
import { readAnswer, saveAnswer, QUESTIONS, houseAd } from "../src/survey.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };

check("answers: only a known question and one of its options", readAnswer({ q: "helped", a: "Yes" }).q === "helped" && readAnswer({ q: "helped", a: "Maybe" }).error && readAnswer({ q: "hack", a: "Yes" }).error);
check("only the ZIP's first 3 digits are kept", readAnswer({ q: "why", a: "Just curious", zip: "20852" }).zip3 === "208" && readAnswer({ q: "why", a: "Just curious", zip: "90210" }).zip3 === null);
check("one tap: no free text anywhere", Object.values(QUESTIONS).every(Q => Q.options.length >= 3));

const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const st = (q, a) => ({ run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
const DB = { prepare: q => ({ bind: (...a) => st(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }),
             batch: async xs => { for (const x of xs) await x.run(); } };
const env = { DB, STATS_KEY: "made-up-key" };
await saveAnswer(env, { q: "helped", a: "Somewhat", page: "zip", zip: "20852", name: "someone", phone: "made-up" });
const row = sql.prepare("SELECT * FROM survey").get();
check("kept: time, question, answer, page, ZIP3 - nothing else", Object.keys(row).sort().join() === "a,page,q,ts,zip3" && row.zip3 === "208" && row.a === "Somewhat", row);

let zipOut = 0;
const fake = async u => {
  if (u.includes("opendata")) return new Response(JSON.stringify([]));
  if (u.includes("arcgis")) return new Response(JSON.stringify({ features: zipOut ? [{ attributes: { ZIPCODE1: "20850", ZIPName: "Rockville", outages: zipOut, dt_stamp: Date.now() } }] : [] }));
  return new Response("{}");
};
const get = (p, init) => W.fetch(new Request("https://ls.test" + p, init), env, { waitUntil: () => {} }, fake);
const quiet = await (await get("/zip/20850")).text();
check("quiet day: 'What brought you here today?' and the alerts ad, one shown at a time", /data-q="why"/.test(quiet) && /What brought you here today\?/.test(quiet) && /id="hd">[\s\S]*Get alerts/.test(quiet) && /h\.style\.display="none"/.test(quiet));
check("a phone sees the question once; a tap says thank you", /seen>=1\)return/.test(quiet) && /Thank you!/.test(quiet) && /localStorage\.setItem\(k,"1"\)/.test(quiet));
zipOut = 40;
const out = await (await get("/zip/20850")).text();
check("during an outage: 'Did this page help?' and the printable-record ad", /data-q="helped"/.test(out) && /Did this page help\?/.test(out) && /Need proof of this outage\?/.test(out));
check("no other ads, no outside scripts", !/<script[^>]+src=/.test(out));
const ok = await get("/survey", { method: "POST", body: JSON.stringify({ q: "why", a: "Planning ahead", zip: "20850" }) });
check("POST /survey keeps a good answer", ok.status === 200 && sql.prepare("SELECT count(*) n FROM survey").get().n === 2);
check("a bad answer is refused", (await get("/survey", { method: "POST", body: "{\"q\":\"why\",\"a\":\"<script>\"}" })).status === 400);
const s = await (await get("/stats", { headers: { authorization: "Bearer made-up-key" } })).json();
check("the owner's stats show the answers", Array.isArray(s.survey) && s.survey.some(r => r.q === "helped" && r.a === "Somewhat" && r.n === 1), s.survey);
check("without the key: no answers", (await get("/stats")).status === 403);
check("ad wording: no threshold shown (owner: users don't need to know)", !/25 or more/.test(houseAd("https://x", "20850", { out: false, recentOutage: false, esc: x => x })) && /when the power goes out in 20850/.test(houseAd("https://x", "20850", { out: false, recentOutage: false, esc: x => x })));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("SURVEY TESTS FAILED"); process.exit(1); }
