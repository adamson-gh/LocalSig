// (Dec 12, owner) county names on the home map; today's Short under the ZIP box for a day and a half, tap to play.
import assert from "node:assert/strict";
import { readShort, shortHtml } from "../src/episodes.js";
import W from "../src/worker.js";
assert.equal(readShort({ day: "2026-12-12", url: "https://youtube.com/shorts/Ch6hZ8Hv-as?feature=share" }).video_id, "Ch6hZ8Hv-as", "a Shorts link is read");
assert.ok(readShort({ day: "2026-12-12", url: "https://example.com/x" }).error, "only YouTube");
const now = Date.parse("2026-12-12T17:00:00Z"), s = { day: "2026-12-12", published: "2026-12-12T16:00:00Z", video_id: "Ch6hZ8Hv-as", title: "Hard freeze tonight · Maryland power, Sat Dec 12 #Shorts" };
const h = shortHtml(s, now);
assert.ok(/class="sc"/.test(h) && /Hard freeze tonight · Dec 12<\/span>/.test(h) && /data-v="Ch6hZ8Hv-as"/.test(h), "a slim card with today's headline and Watch (owner, Dec 12)");
assert.ok(!/<iframe[^>]*src=/.test(h.split("<script>")[0]) && !/ytimg/.test(h), "nothing loads from YouTube before Watch - no player, no thumbnail");
assert.equal(shortHtml(s, now + 40 * 36e5), "", "gone after a day and a half");
const feed = async u => new Response(u.includes("arcgis") ? JSON.stringify({ features: [] }) : "{}", { status: 200 });
const home = await (await W.fetch(new Request("https://ls.test/"), {}, { waitUntil: () => {} }, feed)).text();
// (Dec 15, owner: "the map I thought I was getting") the Weather Desk map: no printed county names; each county still names itself on
// hover and to screen readers, and the two counties with the most homes out (100+) get a dark callout
assert.ok(!/<g class="cl"/.test(home) && /aria-label="Montgomery County: /.test(home) && /aria-label="Garrett County: /.test(home), "counties named for screen readers, no printed names");
// (Dec 12, owner) the weekly episode below the county list: tap to play (no autostart), past episodes linked
{ const { weeklyCardHtml } = await import("../src/episodes.js");
  const w = weeklyCardHtml("https://ls.test", { day: "2026-12-07", video_id: "abc_DEF-123", title: "Week of storms | Local Signals" });
  assert.ok(/This week in Maryland outages/.test(w) && /Week of storms · Week of Dec 7/.test(w) && /href="https:\/\/ls.test\/weekly">Past episodes/.test(w) && /data-v="abc_DEF-123"/.test(w), "the weekly card: title, week, past episodes, the video");
  assert.ok(!/<iframe/.test(w.replace(/innerHTML='[^']*'/, "")) && !/autoplay=1&mute/.test(w), "no player until Watch is tapped");
  assert.equal(weeklyCardHtml("https://ls.test", { day: "2026-12-07" }), "", "no video, no card");
  for (const c of (w.match(/<script>([\s\S]*?)<\/script>/g) || [])) new Function(c.replace(/^<script>|<\/script>$/g, "")); }
// (Dec 12, owner: "shouldn't it auto play after tapping watch?") iPhones only start an embedded video by itself when muted
{ const { weeklyCardHtml: wc, shortHtml: sh } = await import("../src/episodes.js");
  const w2 = wc("https://ls.test", { day: "2026-12-07", video_id: "abc" }), s2 = sh({ day: "2026-12-12", published: new Date().toISOString(), video_id: "abc", title: "x" });
  assert.ok([w2, s2].every(x => /var IOS=\/iPad\|iPhone\|iPod\//.test(x) && /\(IOS\?'&mute=1':''\)/.test(x) && /Sound is off - tap the speaker/.test(x)), "both players start muted on iPhone, with a note to tap the speaker"); }
console.log("test_shorts_home ok");
