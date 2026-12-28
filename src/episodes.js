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
const esc = x => String(x).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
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
// (Dec 27, owner: "remove the weekly and daily video from the site because it's stale") no video shows anywhere on the site;
// the episodes stay in the database, and Morty's publish door still works if videos come back one day
export const VIDEOS_ON = false;
export function shortHtml(s, now = Date.now()) {
  if (!VIDEOS_ON) return "";
  // (Dec 12, owner: "it uses 60% of the left side screen so looks unprepared" -> "Yes" to a slim card + a centered player) one row like
  // the other bands: a small drawn tile, why it's worth watching today, and Watch. Watch opens the Short centered over the page at its
  // own tall shape (the privacy-enhanced player, loaded only then); Esc, the X or the backdrop closes it. No YouTube image on the page.
  if (!s || !s.video_id || now - Date.parse(s.published) > 36 * 36e5) return "";
  const head = String(s.title || "").split(" · Maryland power")[0].replace(/\s*#Shorts\s*$/i, "").trim();
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = /^\d{4}-\d\d-\d\d$/.test(s.day || "") ? `${MON[+s.day.slice(5, 7) - 1]} ${+s.day.slice(8, 10)}` : "";
  const v = String(s.video_id).replace(/[^A-Za-z0-9_-]/g, "");
  return `<style>.sc{display:flex;align-items:center;gap:16px;margin:0 0 14px;padding:12px 16px;background:var(--bg);border:1px solid var(--tintline);border-left:4px solid var(--link);border-radius:8px}
.sc .t{flex:none;width:42px;height:74px;border-radius:6px;background:linear-gradient(#0f274d,#1a4480);display:flex;align-items:center;justify-content:center;position:relative}
.sc .t i{width:0;height:0;border-left:13px solid #fff;border-top:8px solid transparent;border-bottom:8px solid transparent;margin-left:3px}
.sc .t b{position:absolute;bottom:4px;font-size:10px;color:#e5a000;font-weight:800}.sc .x{flex:1;min-width:0}.sc .x b{display:block;font-size:16px}.sc .x span{color:var(--soft);font-size:15px}
.sc button{flex:none;font:inherit;font-weight:700;background:#1a4480;color:#fff;border:0;border-radius:6px;padding:10px 18px;min-height:44px;cursor:pointer}
.sm{position:fixed;inset:0;z-index:50;background:rgba(10,20,40,.82);display:flex;align-items:center;justify-content:center;padding:16px}
.sm .w{position:relative;height:min(82vh,720px);aspect-ratio:9/16;max-width:92vw}.sm iframe{width:100%;height:100%;border:0;border-radius:10px;background:#000}
.sm .snd,.wm .snd{position:absolute;left:0;right:0;bottom:-34px;margin:0;text-align:center;color:#fff;font-size:14px;font-weight:600}.sm .c{position:absolute;top:-14px;right:-14px;width:40px;height:40px;border-radius:50%;border:0;background:var(--bg);color:var(--ink);font-size:22px;line-height:40px;cursor:pointer;font-weight:700}
@media (max-width:640px){.sc{gap:12px;padding:10px 12px}.sc .x b{font-size:15px}.sc button{padding:10px 14px}.sm .c{top:8px;right:8px}}</style>
<div class="sc"><div class="t" aria-hidden="true"><i></i><b>30s</b></div><div class="x"><b>Maryland's power today, in 30 seconds</b><span>${esc(head)}${day ? " · " + day : ""}</span></div><button type="button" id="sc-go" data-v="${v}" aria-haspopup="dialog">Watch</button></div>
<script>(function(){var g=document.getElementById("sc-go");if(!g)return;var IOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);var last;function close(){var m=document.getElementById("sm");if(m)m.remove();document.removeEventListener("keydown",key);if(last)last.focus()}
function key(e){if(e.key==="Escape")close()}g.addEventListener("click",function(){last=g;var m=document.createElement("div");m.id="sm";m.className="sm";m.setAttribute("role","dialog");m.setAttribute("aria-label","Today's 30-second video");
m.innerHTML='<div class="w"><iframe title="Maryland\\'s power today" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(g.dataset.v)+'?autoplay=1&rel=0&playsinline=1'+(IOS?'&mute=1':'')+'"></iframe><button type="button" class="c" aria-label="Close">×</button>'+(IOS?'<p class="snd">Sound is off - tap the speaker in the video to hear it.</p>':'')+'</div>';
m.addEventListener("click",function(e){if(e.target===m||e.target.className==="c")close()});document.body.appendChild(m);document.addEventListener("keydown",key);m.querySelector(".c").focus()})})();</script>`;
}
// (Dec 12, 2026, owner: "put the weekly episode below the county list on the map page ... link to previous episodes"; asked
// whether it could autostart - no: phones only autoplay muted, the player is heavy, and moving content that starts on its own
// pulls focus from the outage map) a slim card like the daily Short's, Watch opens the wide player over the page (privacy-
// enhanced, loaded only then), and "Past episodes" goes to /weekly. Shown whenever there's an episode with a video.
export function weeklyCardHtml(origin, ep) {
  if (!VIDEOS_ON || !ep || !ep.video_id) return "";
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = /^\d{4}-\d\d-\d\d$/.test(ep.day || "") ? `Week of ${MON[+ep.day.slice(5, 7) - 1]} ${+ep.day.slice(8, 10)}` : "";
  const title = String(ep.title || "").replace(/\s*[|·-]\s*Local Signals.*$/i, "").trim();
  const v = String(ep.video_id).replace(/[^A-Za-z0-9_-]/g, "");
  return `<style>.wk{display:flex;align-items:center;gap:16px;margin:18px 0 14px;padding:12px 16px;background:var(--bg);border:1px solid var(--tintline);border-left:4px solid var(--link);border-radius:8px}
.wk .t{flex:none;width:96px;height:54px;border-radius:6px;background:linear-gradient(#0f274d,#1a4480);display:flex;align-items:center;justify-content:center;position:relative}
.wk .t i{width:0;height:0;border-left:14px solid #fff;border-top:9px solid transparent;border-bottom:9px solid transparent;margin-left:3px}
.wk .t b{position:absolute;bottom:3px;right:6px;font-size:10px;color:#e5a000;font-weight:800}.wk .x{flex:1;min-width:0}.wk .x b{display:block;font-size:16px}.wk .x span{display:block;color:var(--soft);font-size:15px}.wk .x a{font-size:14px;font-weight:600}
.wk button{flex:none;font:inherit;font-weight:700;background:#1a4480;color:#fff;border:0;border-radius:6px;padding:10px 18px;min-height:44px;cursor:pointer}
.wm{position:fixed;inset:0;z-index:50;background:rgba(10,20,40,.82);display:flex;align-items:center;justify-content:center;padding:16px}
.wm .w{position:relative;width:min(92vw,960px);aspect-ratio:16/9}.wm iframe{width:100%;height:100%;border:0;border-radius:10px;background:#000}
.wm .snd{position:absolute;left:0;right:0;bottom:-34px;margin:0;text-align:center;color:#fff;font-size:14px;font-weight:600}.wm .c{position:absolute;top:-14px;right:-14px;width:40px;height:40px;border-radius:50%;border:0;background:var(--bg);color:var(--ink);font-size:22px;line-height:40px;cursor:pointer;font-weight:700}
@media (max-width:640px){.wk{flex-wrap:wrap;gap:12px;padding:10px 12px}.wk .t{width:72px;height:41px}.wk .x{flex:1 1 160px}.wk button{flex:1 1 100%}.wm .c{top:-48px;right:0}}</style>
<div class="wk"><div class="t" aria-hidden="true"><i></i><b>1 min</b></div><div class="x"><b>This week in Maryland outages</b><span>${esc(title || "The weekly episode")}${day ? " · " + day : ""}</span><a href="${origin}/weekly">Past episodes</a></div><button type="button" id="wk-go" data-v="${v}" aria-haspopup="dialog">Watch</button></div>
<script>(function(){var g=document.getElementById("wk-go");if(!g)return;var IOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);function close(){var m=document.getElementById("wm");if(m)m.remove();document.removeEventListener("keydown",key);g.focus()}
function key(e){if(e.key==="Escape")close()}g.addEventListener("click",function(){var m=document.createElement("div");m.id="wm";m.className="wm";m.setAttribute("role","dialog");m.setAttribute("aria-label","This week in Maryland outages");
m.innerHTML='<div class="w"><iframe title="This week in Maryland outages" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(g.dataset.v)+'?autoplay=1&rel=0&playsinline=1'+(IOS?'&mute=1':'')+'"></iframe><button type="button" class="c" aria-label="Close">×</button>'+(IOS?'<p class="snd">Sound is off - tap the speaker in the video to hear it.</p>':'')+'</div>';
m.addEventListener("click",function(e){if(e.target===m||e.target.className==="c")close()});document.body.appendChild(m);document.addEventListener("keydown",key);m.querySelector(".c").focus()})})();</script>`;
}
