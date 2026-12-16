// (Dec 6, owner: "yes" to: "every 6 hours Local Signals reads the Potomac's temperature near Washington, DC. When a day's low beats the season's
// lowest since Oct 1, Montgomery and Prince George's pages show for 5 days: 'The Potomac hit a new low for the season (45°F on Dec 2).
// WSSC says water main breaks rise a few days after - know where your shut-off valve is and keep some water on hand.' Local Signals' own
// break archive then tracks whether breaks actually rose, and after the winter the page says how often the pattern held.")
// Source: USGS 01646500, Potomac River near Washington, DC - water temperature (00010), via USGS's Water Data
// API (the older NWIS service refused connections on Dec 6). Public domain US government data.
export const GAUGE = "USGS-01646500";
export const GAUGE_PAGE = "https://waterdata.usgs.gov/monitoring-location/USGS-01646500/";
export const API = "https://api.waterdata.usgs.gov/ogcapi/v0/collections/continuous/items";
export const SHOW_DAYS = 5, STEP_C = 0.05;
const f1 = c => Math.round((c * 9 / 5 + 32) * 10) / 10;
const mdDayOf = t => new Date(Date.parse(t)).toLocaleDateString("en-CA", { timeZone: "America/New_York" });   // YYYY-MM-DD, Maryland

/** Oct 1 that starts the season holding `day` (YYYY-MM-DD). */
export const seasonStart = day => (+day.slice(5, 7) >= 10 ? day.slice(0, 4) : String(+day.slice(0, 4) - 1)) + "-10-01";

/** Pure: readings [{time, value °C}] -> {day: lowest °C}. */
export function dailyLows(rows) {
  const d = {};
  for (const r of rows || []) { const v = +r.value; if (!r.time || !Number.isFinite(v) || v < -2 || v > 40) continue; const k = mdDayOf(r.time); d[k] = d[k] == null ? v : Math.min(d[k], v); }
  return d;
}
/** Pure: [{day, min_c}] sorted -> the days whose low beat every earlier day of the same season (the season's first day doesn't count). */
export function newLows(days) {
  const out = []; let season = null, low = null;
  for (const d of [...days].sort((a, b) => (a.day < b.day ? -1 : 1))) {
    const s = seasonStart(d.day);
    if (s !== season) { season = s; low = d.day === s ? d.min_c : null; if (low !== null) continue; }
    if (low === null) { low = d.min_c; continue; }
    if (d.min_c < low - STEP_C) { out.push({ day: d.day, min_c: d.min_c, f: f1(d.min_c) }); low = d.min_c; }
  }
  return out;
}
/** Pure: the warning to show today, or null - a new seasonal low in the last SHOW_DAYS days. */
export function warningFor(days, today) {
  const nl = newLows(days).filter(x => x.day >= seasonStart(today));
  const last = nl[nl.length - 1];
  if (!last) return null;
  const age = Math.round((Date.parse(today + "T12:00:00Z") - Date.parse(last.day + "T12:00:00Z")) / 864e5);
  return age >= 0 && age < SHOW_DAYS ? { day: last.day, f: last.f, age } : null;
}

async function fetchReadings(fetcher, sinceIso, maxPages = 12) {
  let url = API + "?" + new URLSearchParams({ f: "json", monitoring_location_id: GAUGE, parameter_code: "00010", time: sinceIso + "/..", limit: "10000" });
  const out = [];
  for (let p = 0; url && p < maxPages; p++) {
    const r = await fetcher(url, { headers: { "User-Agent": "Local Signals (public Maryland signals archive)" } });
    if (!r.ok) throw new Error("USGS HTTP " + r.status);
    const j = await r.json();
    for (const f of j.features || []) out.push({ time: f.properties && f.properties.time, value: f.properties && f.properties.value });
    url = ((j.links || []).find(l => l.rel === "next") || {}).href || null;
  }
  return out;
}

/** Every 6 hours: the readings since the last stored day (the whole season the first time) -> river_day. */
export async function updateRiver(env, { fetcher = fetch, now = new Date() } = {}) {
  if (!env || !env.DB) return { error: "no database" };
  const today = mdDayOf(now.toISOString());
  const last = (await env.DB.prepare("SELECT max(day) d FROM river_day").first()) || {};
  const from = last.d ? new Date(Date.parse(last.d + "T00:00:00Z") - 864e5).toISOString().slice(0, 10) : seasonStart(today);
  const lows = dailyLows(await fetchReadings(fetcher, from + "T00:00:00Z"));
  const st = Object.entries(lows).map(([day, c]) => env.DB.prepare(
    "INSERT INTO river_day (day, min_c) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET min_c = min(min_c, excluded.min_c)").bind(day, c));
  for (let i = 0; i < st.length; i += 50) await env.DB.batch(st.slice(i, i + 50));
  const res = { days: st.length, from };
  try { await env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'river', 'ok', ?)").bind(now.toISOString().slice(0, 19) + "Z", JSON.stringify(res)).run(); } catch (e) {}
  return res;
}

/** For the pages: today's warning (or null) and how often the pattern held so far. */
export async function riverStatus(env, now = new Date()) {
  if (!env || !env.DB) return null;
  const today = mdDayOf(now.toISOString());
  const days = (await env.DB.prepare("SELECT day, min_c FROM river_day WHERE day >= ? ORDER BY day").bind(String(+today.slice(0, 4) - 1) + "-10-01").all()).results || [];
  if (!days.length) return null;
  const w = warningFor(days, today);
  // did breaks rise? each new low a week or more old, after the break archive began: breaks reported in the 7 days after vs the 7 before
  const first = (await env.DB.prepare("SELECT min(ts) t FROM collector_runs WHERE name = 'water'").first()) || {};
  let held = 0, checked = 0;
  if (first.t) {
    for (const nl of newLows(days)) {
      const d0 = Date.parse(nl.day + "T05:00:00Z");
      if (d0 - 7 * 864e5 < Date.parse(first.t) || d0 + 7 * 864e5 > now.getTime()) continue;
      const cnt = async (a, b) => ((await env.DB.prepare("SELECT count(*) n FROM water_wo WHERE kind = 'break' AND reported >= ? AND reported < ?")
        .bind(new Date(a).toISOString().slice(0, 19) + "Z", new Date(b).toISOString().slice(0, 19) + "Z").first()) || {}).n || 0;
      const before = await cnt(d0 - 7 * 864e5, d0), after = await cnt(d0, d0 + 7 * 864e5);
      checked++; if (after > before) held++;
    }
  }
  return { warning: w, held, checked, latest: days[days.length - 1] };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const md = day => MONTHS[+day.slice(5, 7) - 1] + " " + +day.slice(8, 10);
/** The card on Montgomery and Prince George's pages, or "". */
/** (Dec 16) the water heads-up as plain facts for the Be ready card: { title, why, steps } (null without a warning). */
export function riverBrief(s) {
  if (!s || !s.warning) return null;
  return { title: "Water main breaks likely to rise", why: `The Potomac hit a season low (${Math.round(s.warning.f)}°F on ${md(s.warning.day)}); WSSC says breaks rise a few days after.`,
    fy: "If your water comes from WSSC, a break nearby could cut your water or drop the pressure for a few hours. Homes on a well aren't affected.",
    steps: ["Find your main water shut-off valve and make sure it turns.", "Keep about a gallon of water per person per day, for a day or two."] };
}
export function riverCard(s, esc = x => x) {   // (Dec 13, owner) no source line; the two action steps each get an icon
  if (!s || !s.warning) return "";
  const rec = s.checked >= 3 ? ` So far this winter, Local Signals' own break records show breaks rose in the week after ${s.held} of ${s.checked} new lows.` : "";
  // (Dec 15, owner: "this water main widget needs to be updated too") the new look: a rounded card like the side panel's, a small amber
  // "Water heads-up" label, the headline, the why in one quiet line, and the two steps with smaller round icons
  return `<div class="card rvc"><p class="rvc-k"><span aria-hidden="true"></span>Water heads-up</p><p class="rvc-t">Water main breaks likely to rise</p><p class="rvc-w">The Potomac hit a new low for the season (${esc(String(Math.round(s.warning.f)))}°F on ${esc(md(s.warning.day))}). WSSC says water main breaks rise a few days after.${rec}</p>
<p class="rv-h">What to do</p><ul class="rv">
<li><span class="rv-i" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="6"/><path d="M12 3v12M6 9h12M12 15v6M8 21h8"/></svg></span><span><b>Find your main water shut-off valve</b><small>Usually where the water line comes in: basement, utility room or crawl space. Make sure it turns.</small></span></li>
<li><span class="rv-i" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5s6 6.6 6 11.2a6 6 0 0 1-12 0c0-4.6 6-11.2 6-11.2z"/><path d="M9.5 14.5a2.6 2.6 0 0 0 2.5 2.5"/></svg></span><span><b>Keep some drinking water on hand</b><small>About a gallon per person per day, for a day or two.</small></span></li></ul>
<style>.rvc{background:var(--band);border:0;border-radius:14px;padding:16px}.rvc-k{display:flex;align-items:center;gap:8px;margin:0;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--warn)}.rvc-k span{width:8px;height:8px;border-radius:50%;background:#D97706}.rvc-t{margin:6px 0 2px;font-size:18px;font-weight:700}.rvc-w{margin:0;font-size:14px;color:var(--soft);line-height:1.45}.rvc .rv-h{margin:14px 0 8px;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--soft)}.rvc .rv-i{width:34px;height:34px;background:var(--bg);color:var(--link)}.rvc .rv-i svg{width:18px;height:18px}.rvc .rv li{font-size:15px;line-height:1.4}.rv-h{margin:12px 0 6px}.rv{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}.rv li{display:flex;gap:12px;align-items:flex-start}.rv-i{flex:none;width:40px;height:40px;border-radius:50%;background:var(--warnbg);color:var(--warn);display:flex;align-items:center;justify-content:center}.rv b{display:block}.rv small{font-size:14px;color:var(--mute)}</style></div>`;
}
