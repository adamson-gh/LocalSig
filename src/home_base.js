// (Dec 14, owner: "YES" to the redesign, ZIP pages first) every ZIP page as the visitor's home base: a Weather Desk banner whose color
// and icon follow the area's weather (sky_hour + tonight's low + the county's weather alert), the power status as one badge, an
// "Around you" map of nearby ZIP codes (is it just me, or the neighborhood?), and a side panel - weather, Be ready steps matched to
// the weather (or what to do while the power is out), one how-to, today's Short. Pure: everything comes in as data.
import { MD_PATHS, DC_PATH } from "./mdmap.js";
import { ZIP_XY } from "./zipcounty.js";
import { frostOf } from "./layers.js";
import { riverBrief } from "./river.js";
import { floodAlert } from "./flood.js";

const esc = x => String(x == null ? "" : x).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = n => Number(n || 0).toLocaleString("en-US");
// (Dec 15, owner: "yes") some utilities (BGE clearly) report any small outage as exactly 4, meaning 1 to 4 customers
const n4 = n => Number(n) === 4 ? "1–4" : fmt(n);

/** The sky in words, from the hour's NWS reading. */
export function skyWords(s) {
  const w = String((s && s.wx) || "");
  if (/thunder/.test(w)) return "Thunderstorms";
  if (/freezing|ice|sleet/.test(w)) return "Freezing rain";
  if (/snow/.test(w)) return "Snow";
  if (/rain|drizzle/.test(w)) return "Rain";
  if (/fog/.test(w)) return "Fog";
  const p = s && Number.isFinite(s.sky_pct) ? s.sky_pct : null;
  return p == null ? "" : p >= 70 ? "Cloudy" : p >= 30 ? "Partly cloudy" : "Clear";
}
/** Which weather the page should feel like: storm, snow, rain, heat, freezing, cloudy or clear (night: clear shows the moon). */
export function wxKind(s, low, warn, hour = 12) {
  const w = String((s && s.wx) || ""), a = String(warn || "").toLowerCase(), t = s && Number.isFinite(s.temp_f) ? s.temp_f : null;
  if (/thunder/.test(w) || /thunderstorm|tornado|hurricane|tropical/.test(a)) return "storm";
  if (/snow|freezing|ice|sleet/.test(w) || /winter|snow|ice|blizzard/.test(a)) return "snow";
  if (/rain|drizzle/.test(w) || /flood|wind/.test(a)) return "rain";
  if ((t != null && t >= 90) || /heat/.test(a)) return "heat";
  if ((Number.isFinite(low) && low <= 25) || (t != null && t <= 25) || /freeze|frost|cold|chill/.test(a)) return "freezing";
  if (s && Number.isFinite(s.sky_pct) && s.sky_pct >= 70) return "cloudy";
  return hour < 6 || hour >= 17 ? "night" : "clear";
}
// band = the banner color, tint = the icon on it, ink = the icon on white
export const WX = {
  clear: { band: "#14213D", tint: "#FBBF24", ink: "#B45309" }, night: { band: "#141C33", tint: "#E2E8F0", ink: "#475569" },
  cloudy: { band: "#2E3A4E", tint: "#CBD5E1", ink: "#64748B" }, rain: { band: "#1E3A5F", tint: "#93C5FD", ink: "#1D4ED8" },
  snow: { band: "#33475E", tint: "#E0F2FE", ink: "#0369A1" }, storm: { band: "#261F3D", tint: "#C4B5FD", ink: "#6D28D9" },
  freezing: { band: "#173A5E", tint: "#BAE6FD", ink: "#0369A1" }, heat: { band: "#5B2A16", tint: "#FDBA74", ink: "#C2410C" },
};
const ICON = {
  clear: '<circle cx="24" cy="24" r="9"/><path d="M24 4v6M24 38v6M4 24h6M38 24h6M9.9 9.9l4.2 4.2M33.9 33.9l4.2 4.2M9.9 38.1l4.2-4.2M33.9 14.1l4.2-4.2"/>',
  night: '<path d="M33 30a13 13 0 0 1-15-19 14 14 0 1 0 19 15 13 13 0 0 1-4 4z"/>',
  cloudy: '<path d="M14 36h20a8 8 0 0 0 0-16 11 11 0 0 0-21-2A9 9 0 0 0 14 36z"/>',
  rain: '<path d="M14 30h20a8 8 0 0 0 0-16 11 11 0 0 0-21-2A9 9 0 0 0 14 30z"/><path d="M17 35l-2 6M25 35l-2 6M33 35l-2 6"/>',
  snow: '<path d="M24 6v36M8.4 15l31.2 18M8.4 33l31.2-18M19 9l5 4 5-4M19 39l5-4 5 4"/>',
  storm: '<path d="M14 28h20a8 8 0 0 0 0-16 11 11 0 0 0-21-2A9 9 0 0 0 14 28z"/><path d="M25 30l-5 8h7l-4 7"/>',
  freezing: '<path d="M20 28V9a4 4 0 0 1 8 0v19a8 8 0 1 1-8 0z"/><path d="M24 22v10"/><circle cx="24" cy="34" r="3"/>',
};
ICON.heat = ICON.clear;
export const wxIcon = (kind, size, color, cls = "") => `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[kind] || ICON.clear}</svg>`;

// Be ready steps by weather (power on), and while the power is out (one general, one for the weather)
const READY = {
  freezing: ["Charge phones and a power bank before bed.", "Let a faucet drip if pipes run along an outside wall."],
  snow: ["Heavy snow brings down branches: charge up tonight.", "Clear snow from a heat pump's outdoor unit."],
  storm: ["Charge everything now, before the storm.", "Bring in loose things from outside."],
  rain: ["Gusts can bring down lines: charge phones now.", "Stay 30 feet from any downed wire."],
  heat: ["High demand strains the grid: charge up early.", "Know your nearest cooling center."],
};
const READY_CALM = ["Charge a power bank so it's ready.", "Know where your flashlight is."];
const OUT = {
  freezing: "Close doors to unused rooms to hold heat. Never run a grill or generator indoors.",
  snow: "Close doors to unused rooms to hold heat. Never run a grill or generator indoors.",
  heat: "Drink water, and head to a cooling center if it gets too hot inside.",
  storm: "Stay away from downed wires, and report them to the power company.",
  rain: "Stay away from downed wires, and report them to the power company.",
};
export function steps(kind, out) {
  return out ? ["Keep the fridge and freezer closed: food stays safe about 4 hours.", OUT[kind] || "Unplug electronics so the surge when power returns can't hurt them."]
    : READY[kind] || READY_CALM;
}

/** The badge for the power status. */
export function badge(out, err, few) {
  const b = (bg, ink, dot, t) => `<span class="hb-badge" style="background:${bg};color:${ink}"><span style="background:${dot}"></span>${t}</span>`;
  if (err) return b("#E5E7EB", "#1F2937", "#6B7280", "Can't read outage numbers right now");
  if (!out) return b("#DCFCE7", "#14532D", "#16A34A", "Power is on");
  if (out < few) return b("#FEF3C7", "#78350F", "#D97706", `A few homes out, ${n4(out)}`);
  return b("#FEE2E2", "#7F1D1D", "#DC2626", `Power is out, ${fmt(out)} ${out === 1 ? "home" : "homes"}`);
}

/** Nearby ZIP codes on the map around `zip`: [{zip, x, y, out, me}] inside the view box, and the box. */
export function around(zip, outOf, half = [45, 25]) {
  const c = ZIP_XY[zip];
  if (!c) return null;
  const [hx, hy] = half, box = [c[0] - hx, c[1] - hy, hx * 2, hy * 2];
  const pts = Object.entries(ZIP_XY).filter(([z, p]) => p[0] >= box[0] && p[0] <= box[0] + box[2] && p[1] >= box[1] && p[1] <= box[1] + box[3])
    .map(([z, p]) => ({ zip: z, x: p[0], y: p[1], out: Number(outOf(z)) || 0, me: z === zip }));
  return { box, pts };
}
/** (Dec 15, ship 2) a group of ZIP codes - a town's or a county's - with the ZIPs around it: [{.., me: in the group}], group: true. */
export function aroundSet(zips, outOf) {
  const mine = zips.filter(z => ZIP_XY[z]);
  if (!mine.length) return null;
  const xs = mine.map(z => ZIP_XY[z][0]), ys = mine.map(z => ZIP_XY[z][1]);
  let [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let w = Math.max(40, (x1 - x0) * 1.3 + 12), h = Math.max(22, (y1 - y0) * 1.3 + 10);
  if (w / h < 1.8) w = h * 1.8; else h = w / 1.8;   // the map's 9:5 shape
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, box = [cx - w / 2, cy - h / 2, w, h], set = new Set(mine);
  const pts = Object.entries(ZIP_XY).filter(([z, p]) => p[0] >= box[0] && p[0] <= box[0] + w && p[1] >= box[1] && p[1] <= box[1] + h)
    .map(([z, p]) => ({ zip: z, x: p[0], y: p[1], out: Number(outOf(z)) || 0, me: set.has(z) }));
  return { box, pts, group: true };
}
export function groupLine(a, name) {
  if (!a) return "";
  const mine = a.pts.filter(p => p.me), hit = mine.filter(p => p.out > 0), total = mine.reduce((s, p) => s + p.out, 0);
  const tot = (mine.some(p => p.out === 4) ? "up to " : "") + fmt(total);
  return hit.length ? `${hit.length} of ${name}'s ${mine.length} ZIP codes ${hit.length === 1 ? "has" : "have"} homes out (${tot} in all).`
    : `Power is on across all ${mine.length} of ${name}'s ZIP codes.`;
}
/** A badge with its own words: kind ok, warn, bad or unknown. */
export function badgeText(kind, text) {
  const c = { ok: ["#DCFCE7", "#14532D", "#16A34A"], warn: ["#FEF3C7", "#78350F", "#D97706"], bad: ["#FEE2E2", "#7F1D1D", "#DC2626"] }[kind] || ["#E5E7EB", "#1F2937", "#6B7280"];
  return `<span class="hb-badge" style="background:${c[0]};color:${c[1]}"><span style="background:${c[2]}"></span>${esc(text)}</span>`;
}
export function areaLine(a) {
  // (Dec 30, owner: "Yes - only when nearby ZIPs really have outages") a ZIP with 1-4 homes out is one home or one street, not the
  // neighborhood: only ZIP codes with a group out (5+) count as "nearby are out"; the rest are "a home or two here and there".
  if (!a) return "";
  const GROUP = 5, me = a.pts.find(p => p.me), others = a.pts.filter(p => !p.me);
  const real = others.filter(p => p.out >= GROUP), few = others.filter(p => p.out > 0 && p.out < GROUP);
  const sum = xs => xs.reduce((s, p) => s + p.out, 0);
  if (me && me.out > 0) {
    if (real.length) return `It's not just you: your ZIP and ${real.length} nearby ${real.length === 1 ? "is" : "are"} out, ${me.out === 4 ? "up to " : ""}${fmt(me.out + sum(real))} homes in all.`;
    if (few.length) return "Mostly just your ZIP: around you it's only a home or two out here and there.";
    return "Just your ZIP so far: the ZIP codes around you have power.";
  }
  if (real.length) return `${real.length} of ${others.length} nearby ZIP codes ${real.length === 1 ? "has" : "have"} a group of homes out (${fmt(sum(real))} in all). Yours is fine.`;
  if (few.length) return "Power is on around you, apart from a home or two here and there.";
  return `Power is on all around you: no outages in the ${others.length} nearby ZIP codes.`;
}
export function areaSvg(a, county, origin, few) {
  if (!a) return "";
  const [x0, y0, w, h] = a.box, k = w / 90;   // sizes scale with the box (90 map units wide by default)
  const shapes = Object.entries(MD_PATHS).map(([s, d]) => `<path d="${d}" fill="${s === county ? "#E2E8F0" : "#F1F5F9"}" stroke="#FFFFFF" stroke-width="${0.35 * k}" stroke-linejoin="round"/>`).join("")
    + `<path d="${DC_PATH}" fill="${county === "dc" ? "#E2E8F0" : "#F1F5F9"}" stroke="#FFFFFF" stroke-width="${0.5 * k}"/>`;
  const dot = a.group ? p => {   // a town's or county's own ZIPs stand out; the ones around it are small and grey
    const fill = !p.me ? "#CBD5E1" : p.out >= few ? "#DC2626" : p.out > 0 ? "#F59E0B" : "#22A06B";
    const right = p.x > x0 + w * 0.68, t = `${p.zip}: ${p.out > 0 ? n4(p.out) + " out" : "power on"}`;
    const lab = p.me && p.out > 0 ? `${p.zip}, ${n4(p.out)} out` : "";
    return `<a href="${origin}/zip/${p.zip}" aria-label="${esc(t)}">${p.me && p.out > 0 ? `<circle cx="${p.x}" cy="${p.y}" r="${1.9 * k}" fill="${p.out >= few ? "rgba(220,38,38,.22)" : "rgba(245,158,11,.25)"}"/>` : ""}<circle cx="${p.x}" cy="${p.y}" r="${(p.me ? 1.05 : 0.7) * k}" fill="${fill}" stroke="#FFFFFF" stroke-width="${0.3 * k}"><title>${esc(t)}</title></circle>${lab ? `<text x="${right ? p.x - 1.6 * k : p.x + 1.6 * k}" y="${p.y + 0.6 * k}"${right ? ' text-anchor="end"' : ""} font-size="${1.55 * k}" font-weight="600" fill="#0F172A">${esc(lab)}</text>` : ""}</a>`;
  } : p => {
    const fill = p.me ? (p.out >= few ? "#DC2626" : "#14213D") : p.out > 0 ? "#F59E0B" : "#22A06B";
    const right = p.x > x0 + w * 0.68, tx = right ? p.x - (p.me ? 2.2 : 1.6) * k : p.x + (p.me ? 2.2 : 1.6) * k;
    const lab = p.me ? `You, ${p.zip}${p.out > 0 ? ", " + n4(p.out) + " out" : ""}` : p.out > 0 ? `${p.zip}, ${n4(p.out)} out` : "";
    const ring = p.me ? `<circle cx="${p.x}" cy="${p.y}" r="${2.8 * k}" fill="${p.out >= few ? "rgba(220,38,38,.22)" : "rgba(20,33,61,.16)"}"/>` : p.out > 0 ? `<circle cx="${p.x}" cy="${p.y}" r="${1.9 * k}" fill="rgba(245,158,11,.25)"/>` : "";
    const t = `${p.zip}: ${p.out > 0 ? n4(p.out) + " out" : "power on"}`;
    const body = `${ring}<circle cx="${p.x}" cy="${p.y}" r="${(p.me ? 1.35 : 0.95) * k}" fill="${fill}" stroke="#FFFFFF" stroke-width="${0.3 * k}"><title>${esc(t)}</title></circle>${lab ? `<text x="${tx}" y="${p.y + 0.6 * k}"${right ? ' text-anchor="end"' : ""} font-size="${(p.me ? 2 : 1.55) * k}" font-weight="${p.me ? 700 : 600}" fill="#0F172A">${esc(lab)}</text>` : ""}`;
    return p.me ? body : `<a href="${origin}/zip/${p.zip}" aria-label="${esc(t)}">${body}</a>`;
  };
  const pts = a.pts.slice().sort((p, q) => (p.me - q.me) || (p.out - q.out));   // you on top
  return `<svg viewBox="${x0} ${y0} ${w} ${h}" preserveAspectRatio="xMidYMid slice" class="hb-map" role="img" aria-label="Map of the ZIP codes around you">${shapes}${pts.map(dot).join("")}</svg>`;
}

export const HB_CSS = `.wide{max-width:1180px}
.hb{border-radius:16px;color:#fff;padding:22px 24px;position:relative;overflow:hidden;margin:12px 0 18px;transition:background-color .9s ease}
.hb-bg{position:absolute;right:-16px;top:-26px;opacity:.2}.hb>*:not(.hb-bg){position:relative}
.hb-k{font-size:12px;font-weight:600;letter-spacing:0;text-transform:none;color:#C9D3E6}
.hb h1{color:#fff;margin:4px 0 0;font-size:34px;line-height:1.15}.hb h1.zh{color:#fff;margin:4px 0 0;font-size:34px}.hb h1.zh .zh-t{color:#C9D3E6}
.hb-row{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin-top:12px}
.hb-badge{display:inline-flex;align-items:center;gap:7px;font-size:15px;font-weight:700;padding:6px 12px;border-radius:999px}.hb-badge>span{width:9px;height:9px;border-radius:50%}
.hb-wx{display:inline-flex;align-items:center;gap:8px;font-size:15px;font-weight:600}a.hb-wx{color:#fff;text-decoration:underline;text-decoration-color:rgba(255,255,255,.45);text-underline-offset:3px}a.hb-wx::after{content:"›";font-size:20px;line-height:1}.hb-up{font-size:13px;color:#C9D3E6}
.hb-share{position:absolute!important;top:12px;right:12px}.hb-share .shi{min-width:44px;min-height:44px;justify-content:center}
.hb-acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;align-items:flex-start}.hb-dd{flex:1 1 220px}.hb-dd>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 16px;border-radius:10px;border:1.5px solid rgba(255,255,255,.75);color:#fff;font-weight:700;font-size:16px}
.hb-dd>summary::-webkit-details-marker{display:none}.hb-dd.pri>summary{background:#fff;color:#14213D;border-color:#fff}.hb-dd[open]>summary{border-radius:10px 10px 0 0}
.hb-pop{background:var(--bg);color:var(--ink);border-radius:0 0 10px 10px;padding:12px 14px;font-size:15px}.hb-pop a{color:var(--link)}.hb-co{padding:8px 0;border-top:1px solid var(--line)}.hb-co:first-child{border-top:0}.hb-co b{display:block}
.hb-co span{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:2px}
.hb-grid{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:24px;align-items:start}
.hb-side-m{display:none}@media (max-width:900px){.hb-grid{grid-template-columns:minmax(0,1fr)}.hb-side-d{display:none}.hb-side-m{display:block}}
.hb-card{border:1px solid var(--line);border-radius:14px;padding:16px;margin:0 0 16px;background:var(--bg)}
.hb-h{font-size:12px;font-weight:700;letter-spacing:0;text-transform:none;color:var(--soft);margin:0 0 8px}
.hb-map{width:100%;height:auto;aspect-ratio:9/5;display:block;background:#F8FAFC;border-radius:10px}@media (max-width:600px){.hb-map{aspect-ratio:1/1}}
.hb-leg{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px;color:var(--mute);margin-top:8px}.hb-leg i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:-1px}
.hb-side .hb-card{background:var(--band,#F6F7F9);border:0}.hb-rows{margin-top:10px}.hb-rows>div{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px solid var(--line);font-size:14px}.hb-side .card{margin:0 0 16px}
.hb-step{display:flex;gap:10px;margin-top:10px;font-size:15px;line-height:1.45}.hb-step b{width:22px;height:22px;border-radius:50%;background:#14213D;color:#fff;font-size:12px;display:flex;align-items:center;justify-content:center;flex:none}
.hb-alert{display:inline-block;font-size:12px;font-weight:600;padding:4px 9px;border-radius:999px;margin-top:8px}
@keyframes hbup{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}.hb-in{animation:hbup .55s cubic-bezier(.2,.7,.2,1) both}
@keyframes hbping{0%{box-shadow:0 0 0 0 rgba(245,158,11,.55)}100%{box-shadow:0 0 0 10px rgba(245,158,11,0)}}.hb-hot{animation:hbping 1.8s ease-out 3}
@media (prefers-reduced-motion:reduce){.hb-in,.hb-hot{animation:none}.hb{transition:none}}`;

// (Dec 24, owner's screenshot: a snowflake next to "58°, Rain") the small icon by the temperature shows the sky right now;
// the big background one keeps the page's weather (a winter advisory still feels like snow)
const SKY_KIND = { Snow: "snow", Rain: "rain", Fog: "cloudy", Cloudy: "cloudy", "Partly cloudy": "cloudy" };
const skyNow = (sky, kind) => { const w = skyWords(sky); if (/thunder/i.test(String((sky && sky.wx) || ""))) return "storm"; if (w === "Clear") { const h = +new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(new Date()); return h < 6 || h >= 17 ? "night" : "clear"; } return SKY_KIND[w] || kind; };
/** The banner. h1 is the page's own heading, passed in whole. */
// (Dec 15, owner: "yes") share: the share button for the top-right corner; actions: buttons under the badge (Report an outage, Get alerts)
export function banner({ kind, kicker, kickerHtml = "", h1, badgeHtml, sky, updated, share = "", actions = "" }) {
  const W = WX[kind] || WX.clear, sw = sky && (Number.isFinite(sky.temp_f) || skyWords(sky));
  return `<section class="hb" style="background:${W.band}">${wxIcon(kind, 150, W.tint, "hb-bg")}
<div class="hb-k">${kickerHtml || esc(kicker)}</div>${h1}
<div class="hb-row">${badgeHtml}${sw ? `<span class="hb-wx">${wxIcon(skyNow(sky, kind), 22, W.tint)}${Number.isFinite(sky.temp_f) ? Math.round(sky.temp_f) + "°" : ""}${Number.isFinite(sky.temp_f) && skyWords(sky) ? ", " : ""}${esc(skyWords(sky))}</span>` : ""}<span class="hb-up">${esc(updated)}</span></div>${actions}${share ? `<div class="hb-share">${share}</div>` : ""}</section>`;
}

/** The side panel. */
// (Dec 15, owner's marked-up printout) rows: the page's weather / frost / water / grid lines, shown inside the weather card in place of the
// alert chip (frost: the frost line already says tonight's low); river: the water main heads-up card, right under it
// (Dec 16, owner: "most of this can be hidden. If there is an alert show it then mitigation advice ... under one section called be
// ready" -> mockup -> "Go") One Be ready card replaces the weather card, the water heads-up and Be ready tonight: each alert in a tinted
// box with its own steps right under it; the routine checks (weather, water, grid) fold into one tap-to-open line; a quiet night is
// the temperature and "nothing to watch tonight". Share sends the alerts and their steps.
// (Dec 16, owner: "make it clear why you should be taking these steps. Does it apply to me?") every alert: a type (Water supply,
// Home systems, Power, Weather), what's happening, "For you:" - who it affects and who it doesn't - then what to do
const WHY_WX = {
  snow: "Heavy snow and ice bring down branches and lines, so power can go out for hours. Snow can also block a heat pump's outdoor unit.",
  storm: "Storms can knock out power for hours, and loose things outside can blow into windows or lines.",
  rain: "Strong gusts can bring down branches and power lines.",
  heat: "Extreme heat strains the grid and your air conditioning, and it's hardest on older people and pets.",
  freezing: "Freezing temperatures can burst pipes along outside walls and make heat pumps work harder.",
};
const FREEZE_WHY = {
  "hard freeze": "Pipes along outside walls can freeze and burst, and a heat pump works harder and heats slower.",
  freeze: "Garden hoses and outdoor faucets can freeze and crack. Pipes inside are usually fine.",
};
const FREEZE = {
  "hard freeze": ["Let a faucet on an outside wall drip overnight.", "Open sink cabinets so warm air reaches the pipes.", "Shut off and drain outdoor faucets and hoses."],
  freeze: ["Drain and store garden hoses.", "Bring in potted plants that can't take a freeze."],
};
// (Dec 29, owner: "yes") ice in the forecast (forecast.iceAhead): one Be ready alert, its steps sized to the amount. Ice this thick is
// what weighs down branches and lines: a glaze makes walks and roads slick; a tenth of an inch can bring scattered outages; a quarter
// inch and up often brings down trees and lines.
export const ICE = [
  { at: 0.25, name: "Heavy ice", fy: "Ice this thick often brings down trees and power lines, and outages can last a day or more.",
    s: ["Charge phones, power banks and any backup battery tonight.", "Plan where you'll stay warm if the power goes out: a heat pump stops without it.",
      "Stay far from downed lines and call your power company or 911.", "Check on neighbors who live alone."] },
  { at: 0.1, name: "Ice", fy: "Ice this thick weighs down branches and power lines, so scattered outages are possible. Steps and roads will be slick.",
    s: ["Charge phones and power banks.", "Salt or sand your steps and walk before it starts.", "Park away from trees and power lines if you can."] },
  { at: 0.01, name: "A glaze of ice", fy: "Even a thin glaze makes steps, walks and roads slick.",
    s: ["Salt or sand your steps and walk before it starts.", "Leave extra time, or wait to drive until the roads are treated.", "Walk with short steps on anything that looks wet."] },
];
const iceAmt = v => v < 0.05 ? "a thin glaze" : `about ${(Math.round(v * 10) / 10).toFixed(1)} inch`;
const iceDay = ice => ice.today ? "today" : new Date(ice.day + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
/** The Be ready alert for forecast ice, or null. ice: {day, ice_in, today} from forecast.iceAhead. */
export function iceAlert(ice) {
  if (!ice || !(ice.ice_in >= 0.01)) return null;
  const b = ICE.find(x => ice.ice_in >= x.at);
  return { type: "Weather", t: `${b.name} in the forecast, ${iceAmt(ice.ice_in)} ${iceDay(ice)}`, fy: b.fy, s: b.s };
}
export const BR_CSS = `.br-hd{display:flex;justify-content:space-between;align-items:center;margin:0 0 10px}.br-hd .hb-h{margin:0}
.br-sh{min-height:36px;padding:0 10px;background:transparent;color:var(--link);border:1px solid var(--line);border-radius:8px;font-size:14px;font-weight:600}.br-sh:hover{background:var(--band)}
.br{padding:10px}.br-in{background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:14px 16px}
.br-al{margin:0 0 4px}.br-tg{display:flex;align-items:center;gap:7px;margin:0 0 2px;font-size:12px;font-weight:700;letter-spacing:0;text-transform:none;color:var(--warn)}.br-tg::before{content:"";width:8px;height:8px;border-radius:50%;background:#D97706}
.br-al.out .br-tg{color:var(--bad)}.br-al.out .br-tg::before{background:#DC2626}
.br-tt{margin:0 0 6px;font-size:17px;font-weight:700;line-height:1.3}
.br-fy{margin:0 0 8px;background:var(--warnbg);border-radius:8px;padding:8px 10px;font-size:15px;line-height:1.45}.br-al.out .br-fy{background:var(--badbg)}
.br-sep{border-top:1px solid var(--line);margin:12px 0}
.br-st{list-style:none;padding:0;margin:0 0 4px}.br-st li{display:flex;gap:10px;align-items:flex-start;font-size:15px;line-height:1.45;margin:0 0 6px}
.br-st li::before{content:"";flex:none;width:7px;height:7px;border-radius:50%;background:var(--link);margin-top:8px}
.br-q{display:flex;align-items:center;gap:12px;margin:0 0 4px}
.br-ok{border-top:1px solid var(--line);margin-top:6px}.br-ok>summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:48px;font-size:15px;color:var(--mute);font-weight:400}
.br-ok>summary::-webkit-details-marker{display:none}.br-ok>summary::after{content:"+";font-size:22px;color:var(--link)}.br-ok[open]>summary::after{content:"\u2212"}`;
export function side({ origin, kind, place, sky, low, warn, out, zip, howto, short, cls = "hb-side-d", rows = "", water = null, extra = [], shareUrl = "", power = true, ice = null, flood = null }) {
  const W = WX[kind] || WX.clear, temp = sky && Number.isFinite(sky.temp_f) ? `${Math.round(sky.temp_f)}°` : "", words = skyWords(sky) || "";
  const al = [];
  // (Dec 16, owner: "these two sections look duplicative") on a ZIP page the "Here's what you can do" card has the power steps: power=false
  if (out > 0 && power) al.push({ type: "Power", t: `Power is out here, ${out.toLocaleString("en-US")} ${out === 1 ? "home" : "homes"}`, fy: "If your home is one of them, report it: power companies use reports to find where to send crews. A closed fridge keeps food cold about 4 hours.", s: steps(kind, true), cls: "out" });
  if (warn) al.push({ type: "Weather", t: warn, fy: WHY_WX[kind] || "The National Weather Service expects weather that can affect power or travel here.", s: READY[kind] || READY_CALM });
  const fl = frostOf(Number.isFinite(low) ? low : null);
  if (FREEZE[fl]) al.push({ type: "Home systems", t: `${fl === "hard freeze" ? "Hard freeze" : "Freeze"} tonight, low ${Math.round(low)}°F`, fy: FREEZE_WHY[fl], s: FREEZE[fl] });
  const ia = iceAlert(ice); if (ia) al.push(ia);   // (Dec 29) forecast ice, after the weather warning and the freeze
  const fa = floodAlert(flood); if (fa) al.push(fa);   // (Dec 30) a river forecast to reach flood stage within 3 days (src/flood.js)
  const rv = riverBrief(water); if (rv) al.push({ type: "Water supply", t: rv.title, fy: rv.fy, s: rv.steps });
  for (const e of extra) al.push(e);
  const box = a => `<div class="br-al${a.cls ? " " + a.cls : ""}"><p class="br-tg">${esc(a.type || "Alert")}</p><p class="br-tt">${a.link ? `<a href="${esc(a.link)}" rel="noopener" style="color:inherit">${esc(a.t)}</a>` : esc(a.t)}</p>${a.fy ? `<p class="br-fy"><b>For you:</b> ${esc(a.fy)}</p>` : ""}<ul class="br-st">${a.s.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>`;
  const shareText = al.length ? `${place ? place + ": " : ""}${al.map(a => `${a.t}. ${a.fy ? a.fy + " " : ""}What to do: ${a.s.join(" ")}`).join(" ")}` : "";
  const share = shareText && shareUrl ? `<button type="button" class="br-sh noprint" data-text="${esc(shareText)}" data-url="${esc(shareUrl)}" onclick="(async b=>{const d={title:'Local Signals',text:b.dataset.text,url:b.dataset.url};try{if(navigator.share){await navigator.share(d);return}await navigator.clipboard.writeText(d.text+' '+d.url);b.textContent='Copied'}catch(e){}})(this)">Share</button>` : "";
  const icon = wxIcon(kind, 34, W.ink, "wx-ink").replace("<svg ", `<svg style="--wxd:${W.tint}" `);
  // (Dec 16) when a check can't be read, never say "nothing to watch" or "all normal"
  const blind = /Can(&#39;|')t tell/.test(rows);
  const quiet = blind ? `<div class="br-q">${icon}<div>${temp ? `<div style="font-size:22px;font-weight:700">${temp}</div>` : ""}<div style="font-size:15px;color:var(--mute)">Some checks can't be read right now. If the weather looks bad, check the National Weather Service.</div></div></div>` : `<div class="br-q">${icon}<div>${temp ? `<div style="font-size:22px;font-weight:700">${temp}</div>` : ""}<div style="font-size:15px;color:var(--mute)">${esc(words ? words + ", " : "")}nothing to watch tonight</div></div></div>`;
  const okLine = al.length ? "All checks: weather, water, grid" : blind ? "Weather, water, grid: some can't be read" : "Weather, water, grid all normal";   // (Dec 16, owner) the temperature is in the banner
  const card = `<div class="hb-card hb-in br" style="animation-delay:.05s"><style>${BR_CSS}</style><div class="br-in"><div class="br-hd"><div class="hb-h">${out > 0 ? "While the power is out" : "Be ready"}${place ? ", " + esc(place) : ""}</div>${share}</div>
${al.length ? al.map(box).join('<div class="br-sep"></div>') : quiet}
${rows ? `<details class="br-ok"><summary>${esc(okLine)}</summary><div class="hb-rows">${rows}</div><div class="src" style="margin-top:8px">National Weather Service, WSSC, PJM</div></details>` : ""}
<p style="margin:10px 0 0"><a href="${origin}/ready${zip ? "?zip=" + esc(zip) : ""}" style="font-weight:600">Make your outage plan</a></p></div></div>`;
  return `<aside class="hb-side ${cls}">${card}
${howto ? `<div class="hb-card hb-in" style="animation-delay:.19s"><div class="src" style="margin:0">How-to</div><a href="${esc(howto.url)}" style="font-size:16px;font-weight:600">${esc(howto.title)}</a></div>` : ""}
${short ? `<div class="hb-in" style="animation-delay:.26s">${short}</div>` : ""}</aside>`;
}

// (Dec 15, ship 3) the home page: the weather across Maryland - the most serious kind any county has, and how many have it
const RANK = ["storm", "snow", "rain", "heat", "freezing", "cloudy", "clear", "night"];
// (Dec 15, owner: "Storms in 2 counties ... might be the type of thing that is causing overwhelm") up to two counties are named
const where = (n, names = []) => names.length && n <= 2 ? names.join(" and ") : `${n} ${n === 1 ? "county" : "counties"}`;
const STATE_LINE = { storm: (n, w) => `Storms in ${where(n, w)}`, snow: (n, w) => `Snow or ice in ${where(n, w)}`,
  rain: (n, w) => `Rain or wind in ${where(n, w)}`, heat: (n, w) => `Heat in ${where(n, w)}`,
  freezing: (n, w) => `Freezing tonight in ${where(n, w)}`, cloudy: () => "Cloudy, calm weather", clear: () => "Calm weather", night: () => "Calm weather" };
/** counties: [{slug, name, sky, low, warn}] -> {kind, line, alerts: [{name, text}]} */
export function stateWx(counties, hour = 12) {
  const ks = counties.map(c => ({ ...c, kind: wxKind(c.sky, c.low, c.warn, hour) }));
  const top = RANK.find(k => ks.some(c => c.kind === k)) || (hour < 6 || hour >= 17 ? "night" : "clear");
  const n = ks.filter(c => c.kind === top).length;
  // (Dec 15, owner's phone: one county's snow made the whole state's banner and steps snowy) the feel - color, icon, Be ready steps -
  // takes the most serious weather only when at least a quarter of the counties have it; otherwise the most common one
  const cnt = k => ks.filter(c => c.kind === k).length, broad = RANK.find(k => cnt(k) * 4 >= ks.length)
    || RANK.slice().sort((a, b) => cnt(b) - cnt(a))[0];
  const kind = n * 4 >= ks.length ? top : broad;
  const nm = c => String(c.name || "").replace(/ County$/, ""), named = ks.filter(c => c.kind === top).map(nm);
  // the banner's line: only when the Weather Service has a warning, naming where (tap -> Alerts); a plain rainy night says nothing
  const warned = ks.filter(c => c.warn), ev = warned.length ? Object.entries(warned.reduce((m, c) => (m[c.warn] = (m[c.warn] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1])[0][0] : "";
  const evIn = warned.filter(c => c.warn === ev).map(nm), hero = ev ? `${ev.replace(/ until .*|\.$/g, "")}: ${evIn.slice(0, 2).join(", ")}${evIn.length > 2 ? ` +${evIn.length - 2} more` : ""}` : "";
  return { kind, line: STATE_LINE[top](n, named), hero, alerts: warned.slice(0, 3).map(c => ({ name: c.name, text: c.warn })) };
}
/** The home page's side panel: weather across Maryland, the hardest-hit counties, Be ready, a how-to. */
export function homeSide({ origin, wx, top, asOf = "", cls = "hb-side-d" }) {
  const W = WX[wx.kind] || WX.clear, st = steps(wx.kind, false);
  // (Dec 16, owner) no "Weather across Maryland" card and no How-to card on the map page
  return `<aside class="hb-side ${cls}">
${top.length ? `<div class="hb-card hb-in" style="animation-delay:.1s"><div class="hb-h">Hardest hit by power outages</div><div class="src" style="margin:-4px 0 6px">Counties with the most homes out right now${asOf ? ", as of " + esc(asOf) : ""}</div>${top.map(r => `<a href="${origin}/county/${esc(r.slug)}" style="display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-top:1px solid var(--line);text-decoration:none;color:inherit"><span><b>${esc(r.name)}</b><br><span class="src" style="margin:0">${esc(r.percent)}% of homes</span></span><span style="text-align:right"><b style="font-size:18px;font-variant-numeric:tabular-nums">${fmt(r.out)}</b><br><span class="src" style="margin:0">out now</span></span></a>`).join("")}</div>` : ""}
<div class="hb-card hb-in" style="animation-delay:.15s"><div class="hb-h">Be ready tonight</div>${st.map((t, i) => `<div class="hb-step"><b>${i + 1}</b><span>${esc(t)}</span></div>`).join("")}
<p style="margin:12px 0 0"><a href="${origin}/ready" style="font-weight:600">Make your outage plan</a></p></div>
</aside>`;
}

/** (Dec 15, owner: "a report power out button ... near the top"; "include a link to the power company so people could report it online too")
 cos: [{name, phone, map}] - the ZIP's power companies. alerts: the alert links and email box. out: outage -> Report is the main button. */
const telOf = p => String(p).split(/[;(]/)[0].replace(/[A-Z]/gi, ch => "22233344455566677778889999"["abcdefghijklmnopqrstuvwxyz".indexOf(ch.toLowerCase())] || "").replace(/[^\d]/g, "");
export function actions({ origin, zip, cos, alerts, out, quiet = !out }) {   // (Dec 16, owner) quiet: no homes out here - only then "Out at home, but nothing on the map?"
  const rep = `<details class="hb-dd${out ? " pri" : ""}"><summary>Report an outage</summary><div class="hb-pop">${cos.length ? `${cos.length > 1 ? `<p class="src" style="margin:0 0 4px">Yours is the one on your bill.</p>` : ""}${cos.map(c => `<div class="hb-co"><b>${esc(c.name)}</b><span><a href="tel:${telOf(c.phone)}">Call ${esc(c.phone.split(/;/)[0])}</a>${c.map ? `<a href="${esc(c.map)}" target="_blank" rel="noopener">Report online</a>` : ""}</span></div>`).join("")}`
    : `<p style="margin:0">Call the power company on your bill.</p>`}${quiet ? `<p style="margin:8px 0 0"><a href="${origin}/help/just-me${zip ? "?zip=" + esc(zip) : ""}">Out at home, but nothing on the map?</a></p>` : ""}</div></details>`;
  // (Dec 27, owner: "yes start" - alerts are how people come back without anyone selling) power on: the alert sign-up is the main
  // button and says what it does; an outage here: Report stays the main one
  const al = `<details class="hb-dd${out ? "" : " pri"}"><summary>${out ? "Get alerts" : "Alert me when the power goes out"}</summary><div class="hb-pop">${alerts}</div></details>`;
  return `<div class="hb-acts">${rep}${al}</div>`;
}

// (Dec 15, owner: "apply new design to Get a whole home backup quote ... and the sponsor sign-up page") the forms in the new look
export const FORM_CSS = `.hb-form.hb-form{border:0;background:var(--band);border-radius:14px;padding:18px}.hb-form label{font-size:14px;font-weight:600}
.hb-form input:not([type=radio]):not([type=checkbox]),.hb-form select{width:100%!important;max-width:none!important;min-height:48px;border:1px solid var(--line)!important;border-radius:10px!important;padding:0 12px!important;background:var(--bg);font:inherit;box-sizing:border-box;margin-top:6px}
.hb-form .qm label{border:1.5px solid var(--line);border-radius:999px;padding:0 14px;min-height:42px;background:var(--bg);font-weight:600;margin:6px 8px 0 0!important}.hb-form .qm label:has(input:checked){border-color:#14213D;background:#14213D;color:#fff}
.hb-form .qm input{accent-color:#fff}.hb-form .qc{font-weight:400}.hb-form button[type=submit],.hb-form form>button,.hb-form #qf button{background:#14213D!important;color:#fff;border:0;border-radius:10px!important;min-height:48px;padding:0 22px;font-weight:700}
@media (max-width:560px){.hb-form form>button,.hb-form button[type=submit]{width:100%}}`;
