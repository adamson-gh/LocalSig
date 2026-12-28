// (Dec 6, owner: "Yes") Local Signals Weekly's page: episodes from Morty (owner key), a play card that loads YouTube only on tap, the
// script as the transcript. In-memory SQLite. node test/test_episodes.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import W from "../src/worker.js";
import { readEpisode } from "../src/episodes.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };
const S = "This is Local Signals Weekly, for a made-up week. Maryland had 41 power outages big enough for a neighborhood to notice.";
for (const u of ["https://www.youtube.com/watch?v=abcdefghijk", "https://youtu.be/abcdefghijk?si=x", "https://youtube.com/shorts/abcdefghijk", "https://m.youtube.com/watch?feature=x&v=abcdefghijk"])
  check("YouTube link -> its id: " + u, readEpisode({ url: u, day: "2026-12-07", script: S }).video_id === "abcdefghijk");
check("another site: kept as a plain link", readEpisode({ url: "https://www.tiktok.com/@x/video/1", day: "2026-12-07", script: S }).video_id === null);
check("refused: no https link, bad day, no script", readEpisode({ url: "javascript:alert(1)", day: "2026-12-07", script: S }).error && readEpisode({ url: "https://youtu.be/abcdefghijk", day: "Dec 7", script: S }).error && readEpisode({ url: "https://youtu.be/abcdefghijk", day: "2026-12-07", script: "" }).error);

const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf-8"));
const st = (q, a) => ({ run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
const DB = { prepare: q => ({ bind: (...a) => st(q, a), first: async () => sql.prepare(q).get() ?? null, all: async () => ({ results: sql.prepare(q).all() }), run: async () => sql.prepare(q).run() }),
             batch: async xs => { for (const x of xs) await x.run(); } };
const env = { DB, STATS_KEY: "made-up-key" };
const get = (p, init) => W.fetch(new Request("https://ls.test" + p, init), env, { waitUntil: x => x }, async () => new Response("[]"));
// (Dec 27, owner: "remove the weekly and daily video from the site") the episodes page sends visitors home; publishing still works
const r = await get("/weekly");
check("/weekly goes to the home page while videos are off", r.status === 302 && r.headers.get("location") === "https://ls.test/", r.status);
const home = await (await get("/")).text();
check("no weekly link or episode card on the home page", !/\/weekly/.test(home) && !/This week in Maryland outages/.test(home));
console.log(`${pass} passed, ${fail} failed`);
if (fail) { console.log("EPISODE TESTS FAILED"); process.exit(1); }
