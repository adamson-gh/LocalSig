// (Dec 12, owner) county names on the home map; today's Short under the ZIP box for a day and a half, tap to play.
import assert from "node:assert/strict";
import { readShort, shortHtml } from "../src/episodes.js";
import W from "../src/worker.js";
assert.equal(readShort({ day: "2026-12-12", url: "https://youtube.com/shorts/Ch6hZ8Hv-as?feature=share" }).video_id, "Ch6hZ8Hv-as", "a Shorts link is read");
assert.ok(readShort({ day: "2026-12-12", url: "https://example.com/x" }).error, "only YouTube");
// (Dec 27, owner: "remove the weekly and daily video from the site") the Short card and the weekly card draw nothing now
const now = Date.parse("2026-12-12T17:00:00Z"), s = { day: "2026-12-12", published: "2026-12-12T16:00:00Z", video_id: "Ch6hZ8Hv-as", title: "x" };
assert.equal(shortHtml(s, now), "", "no Short card while videos are off");
const feed = async u => new Response(u.includes("arcgis") ? JSON.stringify({ features: [] }) : "{}", { status: 200 });
const home = await (await W.fetch(new Request("https://ls.test/"), {}, { waitUntil: () => {} }, feed)).text();
// (Dec 15, owner: "the map I thought I was getting") the Weather Desk map: no printed county names; each county still names itself on
// hover and to screen readers, and the two counties with the most homes out (100+) get a dark callout
assert.ok(!/<g class="cl"/.test(home) && /aria-label="Montgomery County: /.test(home) && /aria-label="Garrett County: /.test(home), "counties named for screen readers, no printed names");
{ const { weeklyCardHtml } = await import("../src/episodes.js");
  assert.equal(weeklyCardHtml("https://ls.test", { day: "2026-12-07", video_id: "abc_DEF-123", title: "x" }), "", "no weekly card while videos are off"); }
console.log("test_shorts_home ok");
