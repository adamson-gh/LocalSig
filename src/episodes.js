// (Dec 6, 2026, owner: "Yes") Local Signals Weekly's page: each published episode with its script as the transcript. A video plays only
// when tapped - until then nothing loads from YouTube (no player, no thumbnail), so the page keeps "nothing about you is kept".
// The owner adds an episode from Morty ("weekly published <link>"), which POSTs here with the stats key.
const YT = /^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/;

/** Validate a publish request -> {day, url, video_id, script, title} or {error}. Pure. */
export function readEpisode(b) {
  const url = String((b && b.url) || "").trim(), day = String((b && b.day) || "").trim(), script = String((b && b.script) || "").trim();
  if (!/^\d{4}-\d\d-\d\d$/.test(day)) return { error: "day must be YYYY-MM-DD" };
  if (!/^https:\/\/\S+$/.test(url) || url.length > 300) return { error: "a video link (https) is needed" };
  if (script.length < 40 || script.length > 4000) return { error: "the script is missing or too long" };
  const m = url.match(YT);
  const title = String((b && b.title) || "").trim().slice(0, 120) || "Local Signals Weekly";
  return { day, url, video_id: m ? m[1] : null, script, title };
}

export async function publish(env, b, now = Date.now()) {
  const r = readEpisode(b);
  if (r.error) return r;
  await env.DB.prepare("INSERT OR REPLACE INTO weekly_episode (day, published, url, video_id, title, script) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(r.day, new Date(now).toISOString().slice(0, 19) + "Z", r.url, r.video_id, r.title, r.script).run();
  return { ok: true, day: r.day, youtube: !!r.video_id };
}

export async function episodes(env, limit = 30) {
  try { return (await env.DB.prepare("SELECT day, published, url, video_id, title, script FROM weekly_episode ORDER BY day DESC LIMIT ?").bind(limit).all()).results || []; }
  catch (e) { return []; }
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayText = d => `${MON[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}, ${d.slice(0, 4)}`;

/** One episode: a play card (local, no request to YouTube) that swaps in the player on tap; elsewhere a plain link; the transcript. */
export function episodeHtml(e, { esc, share }) {
  const play = e.video_id
    ? `<button type="button" class="vid" data-v="${esc(e.video_id)}" aria-label="Play ${esc(e.title)} (loads YouTube)"><span class="tri"></span><span>Play · ${esc(dayText(e.day))}</span><small>Plays from YouTube when you tap</small></button>`
    : `<p><a href="${esc(e.url)}" rel="noopener">Watch ${esc(e.title)}</a> <span class="src">(opens the video's site)</span></p>`;
  return `<article class="ep" id="w${esc(e.day)}"><h2>${esc(e.title)} · ${esc(dayText(e.day))}</h2>${play}
<details${e.video_id ? "" : " open"}><summary>Read it instead (transcript)</summary>${String(e.script).split(/\n\s*\n/).map(p => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("")}</details>${share ? share(e) : ""}</article>`;
}

export const EPISODE_CSS = `<style>.vid{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;width:100%;max-width:640px;aspect-ratio:16/9;
background:#1a4480;color:#fff;border:0;border-radius:8px;cursor:pointer;font:inherit;font-weight:700}.vid small{font-weight:400;opacity:.8}
.vid .tri{width:0;height:0;border-left:26px solid #fff;border-top:16px solid transparent;border-bottom:16px solid transparent}
.vid:hover{background:#162e51}.ep{margin:0 0 28px}.ep iframe{width:100%;max-width:640px;aspect-ratio:16/9;border:0;border-radius:8px}</style>`;

// tap -> the youtube-nocookie player in its place (the privacy-enhanced embed, and only after the tap)
export const EPISODE_JS = `<script>document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("button.vid");if(!b)return;
var f=document.createElement("iframe");f.src="https://www.youtube-nocookie.com/embed/"+encodeURIComponent(b.dataset.v)+"?autoplay=1&rel=0";
f.title="Local Signals Weekly";f.allow="autoplay; encrypted-media; picture-in-picture";f.allowFullscreen=true;b.replaceWith(f)});</script>`;

// (Dec 12, owner: "put the shorts video below the zip code search bar under the map") the newest daily Short on the home page, for a day
// and a half after it's posted; tap to play, the same privacy-enhanced player as the weekly (nothing loads from YouTube until then)
export function readShort(b) {
  const url = String((b && b.url) || "").trim(), day = String((b && b.day) || "").trim();
  if (!/^\d{4}-\d\d-\d\d$/.test(day)) return { error: "day must be YYYY-MM-DD" };
  const m = url.match(YT);
  if (!m) return { error: "a YouTube link is needed" };
  return { day, url, video_id: m[1], title: String((b && b.title) || "").trim().slice(0, 120) || "Local Signals - Maryland power today" };
}
export async function publishShort(env, b, now = Date.now()) {
  const r = readShort(b);
  if (r.error) return r;
  await env.DB.prepare("INSERT OR REPLACE INTO daily_short (day, published, url, video_id, title) VALUES (?, ?, ?, ?, ?)")
    .bind(r.day, new Date(now).toISOString().slice(0, 19) + "Z", r.url, r.video_id, r.title).run();
  return { ok: true, day: r.day };
}
export async function latestShort(env) {
  try { return await env.DB.prepare("SELECT day, published, video_id, title FROM daily_short ORDER BY day DESC LIMIT 1").first(); } catch (e) { return null; }
}
export function shortHtml(s, now = Date.now()) {
  if (!s || !s.video_id || now - Date.parse(s.published) > 36 * 36e5) return "";
  return `<style>.vs{margin:4px 0 14px}.vs .vid{aspect-ratio:9/16;max-width:240px}.vs iframe{width:100%;max-width:240px;aspect-ratio:9/16;border:0;border-radius:8px}</style>
<div class="vs"><p style="margin:0 0 6px;font-weight:700">Maryland's power today, in 30 seconds</p><button type="button" class="vid" data-v="${s.video_id}" aria-label="Play today's 30-second Local Signals video (loads YouTube)"><span class="tri"></span><span>Play</span><small>From YouTube when you tap</small></button></div>`;
}
