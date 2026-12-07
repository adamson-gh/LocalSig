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
const empty = await (await get("/weekly")).text();
check("no episodes yet: 'coming soon'", /The first episode is coming soon/.test(empty));
const post = body => get("/weekly/publish", { method: "POST", headers: { authorization: "Bearer made-up-key" }, body: JSON.stringify(body) });
check("publishing needs the owner key", (await get("/weekly/publish", { method: "POST", body: JSON.stringify({ url: "https://youtu.be/abcdefghijk", day: "2026-12-07", script: S }) })).status === 403);
check("published (YouTube)", (await (await post({ url: "https://youtu.be/abcdefghijk", day: "2026-12-07", script: S + " <script>alert(1)</script>" })).json()).youtube === true);
await post({ url: "https://www.tiktok.com/@x/video/1", day: "2026-11-30", script: S });
const pg = await (await get("/weekly")).text();
check("newest first", pg.indexOf('id="w2026-12-07"') > 0 && pg.indexOf('id="w2026-12-07"') < pg.indexOf('id="w2026-11-30"'));
check("a play card, nothing from YouTube until the tap", /<button type="button" class="vid" data-v="abcdefghijk"/.test(pg) && !/<(iframe|img)[^>]+(youtube|ytimg)/.test(pg) && /youtube-nocookie\.com\/embed/.test(pg));
check("the script as the transcript, escaped", /Read it instead \(transcript\)/.test(pg) && pg.includes("&lt;script&gt;alert(1)&lt;/script&gt;") && !pg.includes("<script>alert(1)"));
check("another site's video: a plain link", /<a href="https:\/\/www\.tiktok\.com\/@x\/video\/1" rel="noopener">Watch Local Signals Weekly<\/a>/.test(pg));
check("each episode can be shared, with its own anchor", /data-url="https:\/\/ls\.test\/weekly#w2026-12-07"/.test(pg));
check("the link preview names the newest episode", /<meta property="og:description" content="Local Signals Weekly, Dec 7, 2026/.test(pg));
await post({ url: "https://youtu.be/bcdefghijkl", day: "2026-12-14", script: "This is Local Signals Weekly, for a made-up week.\n\nMaryland had 5 outages.\nThe longest: 3 hours.\n\nSee you next week." });
const pg2 = await (await get("/weekly")).text();
check("the transcript keeps the beats: a paragraph each, a line a sentence", /<p>This is Local Signals Weekly, for a made-up week\.<\/p><p>Maryland had 5 outages\.<br>The longest: 3 hours\.<\/p><p>See you next week\.<\/p>/.test(pg2));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("EPISODE TESTS FAILED"); process.exit(1); }
