// (Dec 12, owner) county names on the home map; today's Short under the ZIP box for a day and a half, tap to play.
import assert from "node:assert/strict";
import { readShort, shortHtml } from "../src/episodes.js";
import W from "../src/worker.js";
assert.equal(readShort({ day: "2026-12-12", url: "https://youtube.com/shorts/Ch6hZ8Hv-as?feature=share" }).video_id, "Ch6hZ8Hv-as", "a Shorts link is read");
assert.ok(readShort({ day: "2026-12-12", url: "https://example.com/x" }).error, "only YouTube");
const now = Date.parse("2026-12-12T17:00:00Z"), s = { day: "2026-12-12", published: "2026-12-12T16:00:00Z", video_id: "Ch6hZ8Hv-as" };
assert.ok(/data-v="Ch6hZ8Hv-as"/.test(shortHtml(s, now)) && !/iframe src/.test(shortHtml(s, now)), "shows a play button; nothing loads from YouTube before the tap");
assert.equal(shortHtml(s, now + 40 * 36e5), "", "gone after a day and a half");
const feed = async u => new Response(u.includes("arcgis") ? JSON.stringify({ features: [] }) : "{}", { status: 200 });
const home = await (await W.fetch(new Request("https://ls.test/"), {}, { waitUntil: () => {} }, feed)).text();
assert.ok(/<g class="cl"[\s\S]*>Montgomery<\/text>/.test(home) && />Prince George&#39;s<\/text>|>Prince George's<\/text>/.test(home) && />Garrett<\/text>/.test(home), "county names on the map");
console.log("test_shorts_home ok");
