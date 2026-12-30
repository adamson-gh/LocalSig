import { POWER_BY_COUNTY, lineOf } from "./free_ways.js";   // (Dec 12) the free answers name the county's power companies
import { PRODUCTS, ASSOCIATE_NOTE, PAID_NOTE, storeWords, hasAmazon, ART, SPONSORS, ESSENTIALS, ESS_ART } from "./products.js";
import { hm } from "./hours.js";
import { HB_CSS, FORM_CSS, banner as hbBanner, wxIcon, WX, skyWords } from "./home_base.js";
import { quoteHtml } from "./quote.js";
// (Dec 7, owner: "Yes") Be ready: how much backup power would you need? Two taps - how long (from the ZIP's own typical outage)
// and what to keep running (typical averages built in). Nobody types watts. No products yet: a slot for labeled paid links later.
export const DEVICES = [   // average watts over a day of normal use, so a fridge's on-off cycling is counted, not its peak
  { id: "fridge", name: "Fridge", w: 50, on: true, ac: true, motor: true },
  { id: "phones", name: "Phones (2)", w: 1.3, on: true },
  { id: "wifi", name: "Wi-Fi router", w: 12, on: true, ac: true },
  { id: "lights", name: "A few LED lights", w: 10, ac: true },
  { id: "laptop", name: "Laptop", w: 15 },
  { id: "cpap", name: "CPAP (overnight)", w: 17, ac: true },
  { id: "freezer", name: "Chest freezer", w: 40, ac: true, motor: true },
  { id: "tv", name: "TV", w: 25, ac: true },
  // (Dec 10, owner: "Yes go!") the winter outage in an all-electric home: a heated blanket overnight (about 80 W for 8 hours, as a
  // day's average), and the storm one: a sump pump is too much for a portable battery, so its chip adds a note, not watts
  { id: "blanket", name: "Heated blanket (overnight)", w: 27, ac: true },
  { id: "sump", name: "Sump pump", w: 0, note: "A sump pump starts with too big a surge for most portable batteries and runs whenever water comes in: a battery backup sump pump (below) is the dependable answer. " },
];
export const EFFICIENCY = 0.85;   // a battery loses some charge running its inverter
export function whNeeded(watts, hours) { return watts > 0 ? Math.ceil(watts * hours / EFFICIENCY / 50) * 50 : 0; }
// (Dec 7, owner: "Notice the size changes when I add") a power bank has no wall outlet, so anything that plugs into the wall
// needs a power station however few watt-hours it takes; only phones and a laptop can run from a power bank
export function sizeOf(wh, ac = true) { return !wh ? "" : !ac && wh <= 300 ? "a power bank" : wh <= 1000 ? "a small power station" : wh <= 2500 ? "a medium power station" : "a large power station"; }
// the preset lengths: the place's typical outage (rounded up, at least 2 hours) when known, then half a day, a day, two days
export function lengths(typical) {
  const t = Number(typical) > 0 ? Math.max(2, Math.ceil(Number(typical))) : 0;
  const out = t && t < 12 ? [{ h: t, label: `${t} hours (typical here)` }] : [];
  for (const [h, label] of [[12, "12 hours"], [24, "1 day"], [48, "2 days (big storm)"]]) if (!out.some(o => o.h === h)) out.push({ h, label });
  return out;
}
export const READY_CSS = `.fits .tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin:12px 0}.fits .tile{border:1px solid var(--line);border-radius:8px;padding:10px;background:var(--bg);display:flex;flex-direction:column;gap:2px;font-size:14px;line-height:1.3}.fits .tile p{margin:1px 0}.fits .tile.best{border:2px solid var(--link);box-shadow:0 0 0 3px #d9e8f6}.fits .art{width:64px;height:64px;flex:none}.fits .sh{display:none}.fits .kind{font-weight:700;font-size:13px;color:var(--soft)}.fits .top{display:flex;align-items:flex-start;justify-content:space-between;gap:4px}.fits .badge{display:none;background:#1a4480;color:#fff;font-size:11px;font-weight:700;border-radius:999px;padding:1px 8px}.fits .tile.best .badge{display:inline-block}.fits .ps{color:var(--mute);font-size:12px}.fits .pw{display:none}.fits .gf{font-weight:700;font-size:15px;margin:2px 0 4px;line-height:1.3}.fits .pn b{font-weight:600}.fits .pr{font-weight:600}.fits .pr:empty{display:none}.fits .safe{font-size:13px;color:var(--bad,#8b0a03);font-weight:600}.fits .go{display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;padding:6px 8px;border-radius:6px;border:2px solid var(--link);color:var(--link);text-decoration:none;min-height:44px;box-sizing:border-box;text-align:center}.fits .tile.best .go{background:#1a4480;color:#fff}.fits .sp{display:inline-block;font-size:11px;font-weight:700;color:var(--mute);border:1px solid #a9aeb1;border-radius:4px;padding:0 5px}.fits .go2{display:block;text-align:center;font-size:13px;margin-top:6px;color:var(--link)}.fits .tile .pl{margin-top:auto;padding-top:6px}.fits .paid{display:block;font-size:11px;color:var(--mute);text-align:center;margin-top:2px}@media (max-width:600px){.fits .tiles{grid-template-columns:1fr 1fr;gap:8px}.fits .ps,.fits .pw{display:none}.fits .sh{display:block}.fits .art{width:52px;height:52px}.fits .tile{padding:8px;font-size:13px}.fits .kind{font-size:12px}}.bf{margin:8px 0 0;font-weight:600}.bf:empty{display:none}.worst{background:var(--warnbg);color:var(--ink);border-radius:8px;padding:12px 14px;margin:20px 0 24px}.worst p{margin:0 0 6px}.worst button{font:inherit;font-weight:700;background:none;border:0;padding:4px 0;color:var(--link);text-decoration:underline;cursor:pointer;min-height:44px}.chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 6px}.chips button{font:inherit;font-weight:700;background:var(--bg);color:var(--link);border:2px solid var(--link);border-radius:6px;padding:8px 14px;min-height:44px;cursor:pointer}
.chips button[aria-pressed=true]{background:var(--brand,#1a4480);border-color:var(--brand,#1a4480);color:#fff}.chips button[aria-pressed=true]::before{content:"\\2713\\00a0"}.hint{margin:0 0 10px;font-weight:600}.seeplan{display:inline-block;font-weight:800;background:#ffbe2e;color:#1b1b1b;text-decoration:none;border-radius:6px;padding:10px 18px;min-height:44px;box-sizing:border-box}html{scroll-behavior:smooth}.need{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:14px 0 6px}.need div{background:var(--band);border-radius:8px;padding:12px}.need b{display:block;font-size:24px}#ess .ess{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:12px 0}#ess .ec{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;border:1px solid var(--line);border-radius:12px;padding:14px 10px;background:var(--bg);font-size:14px;line-height:1.35}#ess .tip{font-size:15px;font-weight:600;color:var(--fg,inherit)}#ess .pn{font-size:12px;color:var(--mute)}#ess .ec p{margin:1px 0}#ess .art{width:64px;height:64px;flex:none;background:#e8f0fb;border-radius:50%;padding:10px;box-sizing:content-box}#ess .kind{font-weight:700;font-size:13px;color:var(--soft)}#ess .pw{color:var(--soft)}#ess .go{font-weight:700;color:var(--link)}#ess .paid{font-size:11px;color:var(--mute);white-space:nowrap}#ess .xtra{font-size:13px}p.now{margin:0 0 12px}p.now a{display:block;padding:10px 12px;border-radius:8px;background:var(--badbg);color:var(--bad);font-weight:700;text-decoration:none}.fr{border:2px solid var(--link);border-radius:12px;overflow:hidden;margin:14px 0}.fr[hidden]{display:none}.fr-h{background:#1a4480;color:#fff;padding:12px 16px}.fr-h p{margin:0;font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;opacity:.9}.fr-h h2{margin:2px 0 0;font-size:21px;color:#fff}.fr-l{padding:14px;display:flex;flex-direction:column;gap:10px}.fr-i{border:1px solid var(--line);border-radius:10px;padding:12px 14px}.fr-i p{margin:6px 0 0;font-size:15px}.fr-t{display:flex;justify-content:space-between;align-items:center;gap:8px}.fr-t b{font-size:17px}.fr-t span{flex:none;font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;padding:3px 8px;border-radius:4px}.fr-free{background:var(--okbg);color:var(--ok)}.fr-opt{background:var(--warnbg);color:var(--warn)}.fr-need{background:var(--tint);color:var(--link)}.fr-x{font-size:14px!important;color:var(--soft)}.fr-c{min-height:36px;padding:0 10px;background:transparent;border:2px solid var(--link);color:var(--link);border-radius:6px;font-size:14px;margin-right:6px}.fr-c:hover{background:var(--tint)}.fits .tile.tap,#ess .ec.tap{position:relative;cursor:pointer;transition:border-color .1s,box-shadow .1s}.fits .tile.tap:hover,#ess .ec.tap:hover{border-color:var(--link);box-shadow:0 2px 8px rgba(0,0,0,.12)}.fits .tile.tap .go.main::after,#ess .ec.tap .go.main::after{content:"";position:absolute;inset:0;border-radius:8px}#ess .ec.tap .xtra,#ess .ec.tap a:not(.main){position:relative;z-index:1}.fits.one:not(.all) .tile:not(.best){display:none}.fits.one:not(.all) .tiles{grid-template-columns:1fr}.fits.one .tile.best{max-width:420px}.more{font:inherit;font-weight:700;background:none;border:0;color:var(--link);padding:6px 0;min-height:44px;cursor:pointer;text-decoration:underline}.fits.home .tiles{grid-template-columns:1fr}.fits.home .tile{max-width:420px}.fits.home .art{width:48px;height:48px}.need-s{margin:10px 0 0}.fits .mband,.fits .mck,.fits .mst{display:none}.fits.one:not(.all) .tiles{display:block}.fits.one:not(.all) .tile.best{display:grid;grid-template-columns:56px 1fr;grid-template-areas:"band band" "art kind" "art name" "good good" "safe safe" "stats stats" "chk chk" "buy buy";column-gap:14px;align-items:center;padding:20px;max-width:440px;border:1px solid var(--line);border-radius:16px;background:var(--bg);box-shadow:0 1px 2px rgba(0,0,0,.06),0 10px 28px rgba(0,0,0,.08);font-size:15px;line-height:1.4}.fits.one:not(.all) .tile.best:hover{border-color:var(--line);box-shadow:0 1px 2px rgba(0,0,0,.06),0 12px 32px rgba(0,0,0,.12)}.fits.one:not(.all) .tile.best .mband{grid-area:band;display:block;margin:0 0 16px}.fits .mpill{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--ok);background:var(--okbg);border-radius:999px;padding:5px 12px 5px 10px}.fits.one:not(.all) .tile.best .top{grid-area:art;margin:0}.fits.one:not(.all) .tile.best .badge,.fits.one:not(.all) .tile.best .ps,.fits.one:not(.all) .tile.best .pr,.fits.one:not(.all) .tile.best .sh,.fits.one:not(.all) .tile.best .pw{display:none!important}.fits.one:not(.all) .tile.best .art{width:40px;height:40px;padding:8px;box-sizing:content-box;background:var(--tint);border-radius:12px;stroke:var(--link)}.fits.one:not(.all) .tile.best .kind{grid-area:kind;align-self:end;margin:0;font-size:12px;font-weight:600;letter-spacing:.05em;text-transform:uppercase;color:var(--mute)}.fits.one:not(.all) .tile.best .pn{grid-area:name;align-self:start;margin:1px 0 0}.fits.one:not(.all) .tile.best .pn b{font-size:18px;font-weight:700;color:var(--ink)}.fits.one:not(.all) .tile.best .gf{grid-area:good;margin:14px 0 0;font-size:15px;font-weight:400;color:var(--soft)}.fits.one:not(.all) .tile.best .safe{grid-area:safe;margin:6px 0 0}.fits.one:not(.all) .tile.best .mst{grid-area:stats;display:grid;grid-template-columns:repeat(4,1fr);margin:16px 0 0;border:1px solid var(--line);border-radius:12px}.fits .mst div{padding:10px 4px;text-align:center}.fits .mst div+div{border-left:1px solid var(--line)}.fits .mst dt{font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--mute)}.fits .mst dd{margin:2px 0 0;font-size:15px;font-weight:700;color:var(--ink);white-space:nowrap}.fits.one:not(.all) .tile.best .mck{grid-area:chk;display:block;list-style:none;margin:16px 0 0;padding:0}.fits .mck li{display:flex;gap:10px;align-items:baseline;margin:0;padding:6px 0;color:var(--ink);font-weight:500}.fits .mck li::before{content:"\\2713";flex:none;width:16px;color:var(--ok);font-weight:800}.fits.one:not(.all) .tile.best .pl{grid-area:buy;margin:0;padding:16px 0 0}.fits.one:not(.all) .tile.best .go{background:var(--link);border-color:var(--link);color:var(--bg);border-radius:10px;font-size:16px;min-height:50px}.fits.one:not(.all) .tile.best .go:hover{background:var(--linkh);border-color:var(--linkh)}.fits.one:not(.all) .tile.best .paid{margin-top:6px;font-size:12px}@media (max-width:600px){.fits.one:not(.all) .tile.best{padding:16px;font-size:15px}.fits.one:not(.all) .tile.best .mst dd{font-size:14px}}`;
// (Dec 8, owner: "Let's do it") the ZIP's longest outage: a typical 2 hours makes backup power look unneeded. Said honestly - most
// homes are back when the neighborhood is (big_hours), the last ones can wait much longer (hours) - and "Plan for that" picks a length.
export function planFor(hours) {
  return [12, 24, 48].find(h => h >= hours) || 48;
}
export function longestLine(lg, mdDate) {
  if (!lg || !(Number(lg.hours) >= 8)) return null;
  const all = Number(lg.hours), most = Number(lg.big_hours) || all;
  const when = mdDate(lg.start);
  const text = all - most >= 1 ? `On ${when}, most of this ZIP was back within ${hm(most, { long: true })}, but the last home waited about ${hm(all, { long: true })}.`
                               : `On ${when}, homes here were out for about ${hm(all, { long: true })}.`;
  return { text, plan: planFor(all) };
}
// (Dec 8, owner: "image art ... consistent", "the one that suits them would be highlighted with the option to order now") "Ways to
// keep power on": one drawn tile per kind of backup, all shown so people see their options; the page marks the best fit for the
// answers above (the smallest battery that covers the hours; a gas generator when no battery does). Never while this ZIP is out.
const n = x => Number(x).toLocaleString("en-US");
export function specLine(p) {
  if (p.kind === "bank") return `${n(p.wh)} Wh · ${n(p.w)} W over USB · no wall outlet · about ${n(p.lbs)} lb`;
  if (p.kind === "battery") return `${n(p.wh)} Wh · ${n(p.w)} W${p.surge ? ` (${n(p.surge)} W surge)` : ""} · ${p.ac} wall outlets · ${n(p.lbs)} lb`;
  if (p.kind === "gas") return `${n(p.w)} W running (${n(p.surge)} W starting) · ${p.fuel || "gasoline"} · about ${n(p.lbs)} lb`;
  return "";
}
// (Dec 14, owner: "looks amateur") the match card shows the specs as four labeled numbers instead of one dotted line
export function statsHtml(esc, p) {
  const cells = p.kind === "gas" ? [["Running", `${n(p.w)} W`], ["Starting", `${n(p.surge)} W`], ["Fuel", p.fuel || "Gas"], ["Weight", `${n(p.lbs)} lb`]]
    : p.kind === "bank" ? [["Capacity", `${n(p.wh)} Wh`], ["Output", `${n(p.w)} W`], ["Outlets", "USB only"], ["Weight", `${n(p.lbs)} lb`]]
    : p.kind === "battery" ? [["Capacity", `${n(p.wh)} Wh`], ["Output", `${n(p.w)} W`], ["Outlets", String(p.ac)], ["Weight", `${n(p.lbs)} lb`]] : [];
  return cells.length ? `<dl class="mst">${cells.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v).replace(/ (W|Wh|lb)$/, "\u00a0$1")}</dd></div>`).join("")}</dl>` : "";
}
export function fitsHtml(esc, products = PRODUCTS, county = "", sponsor = null, kohler = "", opts = {}) {
  const id = opts.id || "fits", head = opts.head !== false, mode = opts.mode || "", note = opts.note !== false;
  const sp = sponsor || (county && SPONSORS[county]);   // (Dec 13) an approved sign-up (D1) first, then the hand-kept list
  if (!products.length) return "";
  // (Dec 10, owner) the "Specs from the maker, checked ..." line is off the page; each product keeps its checked date in products.js
  return `<section id="${id}" class="fits${mode ? " " + mode : ""}">${head ? `<h2>Ways to keep power on</h2>
<p class="src">One pick for each kind of backup, chosen for fit, not commission. The best fit for your answers above is marked.</p>` : ""}
<div class="tiles">${products.map(p => `<div class="tile${p.url && p.kind !== "home" ? " tap" : ""}" title="${esc(p.why)}" data-kind="${p.kind}" data-wh="${p.wh || 0}" data-w="${p.w || 0}"${p.tankH ? ` data-tank="${p.tankH}"` : ""}>
${mode === "one" ? `<div class="mband">${"" /* (Dec 14, owner: "the best fit card looks weak ..." -> "looks amateur. Can you make it look more professional?") a quiet pill, not a colored band */}<span class="mpill"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>Best match for your plan</span></div>` : ""}<div class="top"><svg class="art" viewBox="0 0 72 72" fill="none" stroke="#1a4480" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[p.id] || ""}</svg><span class="badge">Best fit</span></div>
<p class="kind">${esc(p.label)}</p>${p.good ? `<p class="gf">${esc(p.good)}</p>` : ""}${"" /* (Dec 13, owner: "go with #3" - fewer words) what it powers leads; the long why is on hover */}${p.name ? `
<p class="pn"><b>${esc(p.name).replace(/ (\S{1,3})$/, "\u00a0$1")}</b></p>
<p class="ps">${esc(specLine(p))}</p>${mode === "one" ? statsHtml(esc, p) : ""}` : ""}
<p class="pr"></p>${mode === "one" ? `<ul class="mck"></ul>` : ""}${p.short ? `\n<p class="sh">${esc(p.short)}</p>` : ""}${p.kind === "gas" ? `
<p class="safe">Outdoors only, 20\u00a0ft\u00a0away.</p>` : ""}
<p class="pw">${esc(p.why)}${/\.$/.test(p.why) ? "" : "."}${p.kind === "gas" ? " It's 120 V: no central air or heat pump." : ""}</p>
${p.kind === "home" ? `<p class="pl"><a class="go" href="#quote">Get a quote</a><span class="paid">Free, no obligation</span></p>` : ""}${p.kind === "home" && sp ? `<p class="spn"><span class="sp">Sponsored</span> <b>${esc(sp.name)}</b></p><p class="ps">${esc(sp.line)}</p>
<p class="pl"><a class="go" href="tel:${esc(String(sp.phone).replace(/[^\d]/g, ""))}" rel="sponsored" data-id="sponsor-${esc(county)}-call">Call ${esc(sp.phone)}</a><a class="go2" href="${esc(sp.url)}" target="_blank" rel="sponsored noopener" data-id="sponsor-${esc(county)}-site">Visit their site</a></p>` : ""}${p.kind === "home" && !sp && /^https:\/\//.test(kohler) ? `<p class="pl kq"><a class="go2" href="${esc(kohler)}" target="_blank" rel="sponsored noopener" data-id="kohler-quote">Homeowner? Free Kohler standby quote</a><span class="paid">Paid link</span></p>` : ""}${"" /* (Dec 13, owner applied to Kohler's program) a local dealer quote for homeowners where no installer sponsors the county; Kohler only pays for homeowners, so the words say so */}${p.kind === "home" && !sp && county ? `<p class="src spf">Install backup power here? <a href="/sponsor?county=${esc(county)}">Sponsor this spot</a></p>` : ""}
${p.url ? `<p class="pl"><a class="go main" href="${esc(p.url)}" target="_blank" rel="sponsored noopener" data-id="${esc(p.id)}" data-see="See ${esc(storeWords(p))}" data-order="Order ${esc(storeWords(p))}">See ${esc(storeWords(p))}</a><span class="paid">Paid link</span></p>` : ""}</div>`).join("")}</div>
${mode === "one" ? `<button type="button" class="more" aria-expanded="false" onclick="var f=this.closest('.fits'),o=f.classList.toggle('all');this.setAttribute('aria-expanded',o);this.textContent=o?'Fewer sizes \u25B4':'Other sizes \u25BE'">Other sizes &#9662;</button>` : ""}
${note ? `<p class="src">${esc(PAID_NOTE)}${hasAmazon(products) ? " " + esc(ASSOCIATE_NOTE) : ""}</p>` : ""}</section>`;
}
// (Dec 10, owner: "Yes go!") what else a Maryland outage calls for: warmth, the sump pump, light, news. Small cards, the same line
// drawings; a card gets a button only when its paid link is in (url).
export function essentialsHtml(esc, items = ESSENTIALS) {
  if (!items.length) return "";
  return `<section id="ess"><h2>Also worth having</h2>
<div class="ess">${items.map(p => `<div class="ec${p.url ? " tap" : ""}" title="${esc(p.why)}"><svg class="art" viewBox="0 0 72 72" fill="none" stroke="#1a4480" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ESS_ART[p.id] || ""}</svg><div>
${p.what ? `<p class="kind">${esc(p.what)}</p>` : ""}<p class="tip">${esc(p.tip || p.why)}</p><p class="pn">${esc(p.name)}</p>${"" /* (Dec 13, owner's wife: "too many words", "cartoons would be better") a picture and one line; the long why is in the title */}
${p.url ? `<p class="pl"><a class="go main" href="${esc(p.url)}" target="_blank" rel="sponsored noopener" data-id="${esc(p.id)}">See ${esc(storeWords(p))}</a> <span class="paid">Paid link</span></p>` : ""}${p.extra && p.extra.url ? `<p class="pl"><a class="go xtra" href="${esc(p.extra.url)}" target="_blank" rel="sponsored noopener" data-id="${esc(p.extra.id)}">${esc(p.extra.label)}</a> <span class="paid">Paid link</span></p>` : ""}</div></div>`).join("")}</div>
${items.some(p => (p.url || (p.extra && p.extra.url))) ? `<p class="src">${esc(PAID_NOTE)}${items.some(p => p.store === "Amazon" && (p.url || (p.extra && p.extra.url))) ? " " + esc(ASSOCIATE_NOTE) : ""}</p>` : ""}</section>`;
}
// (Dec 15, owner: "it looks like I'm trying too hard" -> the calmer design, approved) the free basics first; backup power is optional; three
// "good to have" links instead of seven product cards; the whole-home quote (and its county sponsor) moved to /quote
const GOOD = ["co-alarm", "led-lantern", "weather-radio"];
export function basicsRows(kind) {
  const warm = kind === "heat" ? ["Staying cool", "Your AC stops in an outage. Drink water, close the blinds, and know your nearest cooling center."]
    : ["Staying warm", "A heat pump stops in an outage. Close doors to unused rooms and layer up. Never run a grill or generator indoors."];
  return [["Food", "Keep the fridge closed: it stays cold about 4 hours. A full freezer holds about 2 days."],
    ["Phones", "Charge tonight. In an outage your car charges them: outside, never in a closed garage."], warm,
    ["Medical devices", "If someone at home depends on one, register with your power company as a medical-needs customer."]];
}
// (Dec 29) what runs on electricity, for "Make it yours" - an all-electric home loses all of these at once
export const MINE_HOME = [["mh_hp", "Heat pump (heat and air)"], ["mh_wh", "Water heater"], ["mh_st", "Stove and oven"], ["mh_wp", "Well pump"], ["mh_sp", "Sump pump"], ["mh_md", "Medical equipment"]];
export function readyBody({ origin, zip, place, typical, esc, longest, outNow = 0, county = "", countyName = "", low = null, sponsor = null, kohler = "", kind = "clear", sky = null }) {
  const ls = lengths(typical), first = ls[0].h;
  const where = zip ? `ZIP ${esc(zip)}${place ? " (" + esc(place) + ")" : ""}` : "";
  const cos = (POWER_BY_COUNTY[county] || []).map(c => `${esc(c)} <a style="white-space:nowrap" href="tel:${lineOf(c, county).replace(/[^\d]/g, "")}">${lineOf(c, county)}</a>`).join(" · ");
  const typ = Number(typical) > 0 ? hm(Number(typical), { long: false }) : "";
  // (Dec 17, owner: "can we provide a sheet they can share or save to their notes ... the whole picture") the plan as plain text
  const PD = { where: zip ? `${place ? place + " " : ""}${zip}` : "", typ: Number(typical) > 0 ? hm(Number(typical), { long: true }) : "",
    cos: (POWER_BY_COUNTY[county] || []).map(c => [c, lineOf(c, county)]), heat: kind === "heat",
    page: `${origin}/ready${zip ? "?zip=" + zip : ""}`, live: zip ? `${origin}/zip/${zip}` : `${origin}/`, alerts: `${origin}/alerts${zip ? "?places=" + zip : ""}`,
    long: `${origin}/help/long-outage${county ? "?county=" + county : ""}` };
  // (Dec 13, owner's wife didn't know what the page was; owner: "plan feels right") say what it is and that it's free, before the questions
  const W0 = WX[kind] || WX.clear, typLong = Number(typical) > 0 ? hm(Number(typical), { long: true }) : "";
  const top = hbBanner({ kind, kicker: zip ? `Be ready · ${place ? place + " " : ""}${zip}` : "Be ready · Maryland", h1: `<h1>Your outage plan</h1>`, badgeHtml: "", sky: null, updated: "" })
    .replace('<div class="hb-row">', `<p style="margin:8px 0 0;font-size:17px;color:#DCE3EF;max-width:640px;line-height:1.5">${typLong ? `Outages here usually last about ${esc(typLong)}. ` : ""}Most of what helps is free. Start there.</p><div class="hb-row" style="display:none">`);
  const good = GOOD.map(id => ESSENTIALS.find(p => p.id === id)).filter(p => p && p.url);
  // (Dec 15, owner: "remove ... weather widget on be ready page") no tonight card here; the banner still follows the weather
  const side = `<aside class="hb-side">
${good.length ? `<div class="hb-card hb-in" style="animation-delay:.16s"><div class="hb-h">Good to have</div>${good.map(p => `<div style="display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid var(--line);font-size:15px"><span>${esc(p.what || p.name)}</span><span id="ess" style="white-space:nowrap;flex:none"><a href="${esc(p.url)}" target="_blank" rel="sponsored noopener" data-id="${esc(p.id)}" style="font-weight:600;white-space:nowrap">See one</a> <span class="paid">Paid link</span></span></div>`).join("")}
<p class="src" style="margin:8px 0 0">${esc(PAID_NOTE)}${good.some(p => p.store === "Amazon") ? " " + esc(ASSOCIATE_NOTE) : ""}</p></div>` : ""}
<a class="hb-card hb-in" style="animation-delay:.22s;display:flex;justify-content:space-between;align-items:center;text-decoration:none;color:inherit" href="${origin}/quote${zip ? "?zip=" + esc(zip) : ""}"><span><span class="src" style="margin:0;display:block">Whole-home backup</span><b style="font-size:16px">Ask for a whole-home quote</b></span><span aria-hidden="true" style="font-size:20px">→</span></a>
</aside>`;   // (Dec 16, owner) no "Power out right now?" line under the quote card
  return `${top}<style>${HB_CSS}.bs-row{display:flex;gap:14px;padding:14px 0;border-top:1px solid var(--line)}.bs-row b{display:block;font-size:16px}.bs-row span{font-size:15px;color:var(--soft);line-height:1.5}
.sp-t{white-space:pre-wrap;font:15px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--band);border-radius:10px;padding:14px;max-height:340px;overflow:auto;margin:0 0 12px}.sp-b{display:flex;flex-wrap:wrap;gap:8px}.sp-b button{min-height:48px;padding:0 18px;border-radius:10px;font-weight:700;font-size:16px;background:#14213D;color:#fff;border:0}.sp-b .sp-2{background:var(--bg);color:var(--ink);border:1.5px solid var(--line)}@media print{body.pp *{visibility:hidden}body.pp #save,body.pp #save *{visibility:visible}body.pp #save{position:absolute;left:0;top:0;width:100%;border:0}body.pp .sp-t{max-height:none;overflow:visible;background:none}}.chips{gap:8px}.chips button{border-radius:999px;border:1.5px solid var(--line);color:var(--ink);font-weight:600;font-size:15px;padding:0 16px;min-height:44px;background:var(--bg)}.chips button:hover{border-color:var(--link)}
.chips button[aria-pressed=true]{background:#14213D;border-color:#14213D;color:#fff}
.mk{display:flex;flex-wrap:wrap;gap:8px 18px}.mk label{display:flex;gap:8px;align-items:center;font-size:16px;min-height:40px}.mk input{width:20px;height:20px}
.mf{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}.mf label{display:block;font-size:15px;font-weight:600}.mf input{display:block;width:100%;box-sizing:border-box;min-height:44px;margin-top:4px;padding:0 12px;border:1.5px solid var(--line);border-radius:10px;font-size:16px;background:var(--bg);color:var(--ink)}
@media print{body.pp main *{visibility:hidden}body.pp #pt,body.pp #pt *{visibility:visible}body.pp #pt{position:absolute;left:0;top:0;max-height:none;overflow:visible;background:none;font-size:11pt}}
.fr{border:0;background:var(--band);border-radius:14px}.fr-h{background:none;color:var(--ink);padding:16px 16px 2px}.fr-h p{color:var(--soft);font-size:12px;letter-spacing:.08em;opacity:1}.fr-h h2{color:var(--ink);font-size:19px}
.fr-i{background:var(--bg);border:0;border-radius:12px}.fr-t span{text-transform:none;letter-spacing:0;font-weight:600;border-radius:999px;padding:3px 10px}.fr-c{border:1.5px solid var(--line);color:var(--ink);border-radius:999px;font-weight:600;padding:0 14px}.fr-c:hover{border-color:var(--link);background:transparent}.seeplan{background:#14213D;color:#fff;border-radius:10px;font-weight:700}.hb-grid .card{border-radius:14px;border:1px solid var(--line)}
.fits .tile .mst.mst.mst.mst{grid-template-columns:repeat(4,minmax(0,1fr))}.fits .tile .mst.mst.mst.mst dd{white-space:normal;overflow-wrap:anywhere}@media (max-width:560px){.fits .tile .mst.mst.mst.mst{grid-template-columns:repeat(2,minmax(0,1fr))}.fits .tile .mst.mst.mst.mst div+div{border-left:0}.fits .tile .mst.mst.mst.mst div:nth-child(even){border-left:1px solid var(--line)}.fits .tile .mst.mst.mst.mst div:nth-child(n+3){border-top:1px solid var(--line)}}</style>
<div class="hb-grid"><div>
<section class="hb-card hb-in"><div class="hb-h">The free basics</div>${basicsRows(kind).map(([t, d]) => `<div class="bs-row"><div><b>${esc(t)}</b><span>${esc(d)}</span></div></div>`).join("")}</section>
<h2 style="margin:22px 0 4px">Want backup power?</h2><p class="src" style="margin:0 0 10px">Optional. Pick what you'd keep on, and we'll size it.</p>
<div class="card"><p class="hint">Tap your answers. Your plan shows up below.</p><p><b>1. What needs to stay on?</b> <span class="src">Tap to add or take off. The checked ones are in your plan.</span></p>
<div class="chips" id="dev">${DEVICES.map(d => `<button type="button" data-id="${d.id}" data-w="${d.w}"${d.ac ? ' data-ac="1"' : ""}${d.motor ? ' data-m="1"' : ""}${d.note ? ` data-note="${esc(d.note)}"` : ""} aria-pressed="${!!d.on}">${esc(d.name)}</button>`).join("")}</div>
<p style="margin-top:16px"><b>2. How long might the power be out?</b>${zip && Number(typical) > 0 ? ` Outages in ${where} have typically lasted about ${esc(hm(Number(typical), { long: true }))}.` : ""}</p>
${"" /* (Dec 13, owner: "get rid of the plan for that card") the longest-outage note and its button are off the page (longestLine stays, unused here) */}
<div class="chips" id="hrs">${ls.map(o => `<button type="button" data-h="${o.h}" aria-pressed="${o.h === first}">${esc(o.label)}</button>`).join("")}</div>
<p style="margin:14px 0 0"><a class="seeplan" href="#free">See my plan &#8595;</a></p>${"" /* (Dec 13, owner's wife: "then wondered what to do") the next step, said */}
</div>
<!-- (Dec 12, owner: "the free tips seem disconnected" -> selling rule 2, the free answer first, inside the assessment) -->
<section class="fr" id="free" aria-live="polite"><div class="fr-h"><p>Your plan</p><h2>3. What you can cover for free</h2></div><div class="fr-l" id="fl"></div><p class="src" style="margin:0 14px 12px">Food times: <a href="https://www.foodsafety.gov/food-safety-charts/food-safety-during-power-outage" rel="noopener">FoodSafety.gov</a>, <a href="https://www.cdc.gov/food-safety/foods/keep-food-safe-after-emergency.html" rel="noopener">CDC</a>.</p></section>
${"" /* (Dec 14, owner: "#4 should have the best fit presented as a widget/card", the other products "too distracting") the answer is one
   card; the other sizes fold away; the whole-home card (sponsor spot, Kohler, quote) stands on its own */}<div class="card left"><p><b>4. Your best fit</b></p>
${fitsHtml(esc, PRODUCTS.filter(p => p.kind !== "home"), county, sponsor, kohler, { head: false, mode: "one", note: false })}
<p class="src need-s" aria-live="polite">You'd need about <b id="wh"></b> of battery: <b id="sz"></b>. Wh means watt-hours, how much energy a battery holds.</p>
<p class="src" id="rn"></p>
<p class="src">${esc(PAID_NOTE)}${hasAmazon(PRODUCTS) ? " " + esc(ASSOCIATE_NOTE) : ""}</p></div>
<!-- (Dec 29, owner: "Shouldn't we provide that walkthrough on the site for free then they can print it out" -> "Yes") the plan made
   personal: the home, the people, and (on the sheet) grid warnings and when it comes back. Kept in this browser only - never sent. -->
<section class="card left mine" id="mine"><p><b>5. Make it yours</b> <span class="src">Optional. What you type stays on this device - it's never sent to us.</span></p>
<p style="margin:12px 0 6px"><b>Your home.</b> <span class="src">What runs on electricity here?</span></p>
<div class="mk">${MINE_HOME.map(([id, t]) => `<label><input type="checkbox" id="${id}"> ${esc(t)}</label>`).join("")}</div>
<div class="mf"><label>Breaker panel is<input id="mh_panel" maxlength="80" placeholder="e.g. hall closet, downstairs"></label><label>Water shut-off is<input id="mh_shut" maxlength="80" placeholder="e.g. under the kitchen sink"></label></div>
<p style="margin:16px 0 6px"><b>Your people.</b> <span class="src">Who checks on whom, and where you meet.</span></p>
<div class="mf"><label>Checks on us<input id="pp1" maxlength="80" placeholder="Name and phone"></label><label>We check on<input id="pp2" maxlength="80" placeholder="e.g. Mrs. Lee next door"></label>
<label>Out-of-area contact<input id="pp_out" maxlength="80" placeholder="Someone far away everyone can call"></label><label>If we split up, we meet at<input id="pp_meet" maxlength="80" placeholder="e.g. the library on Main St"></label>
<label>Radio channel <span class="src">(if you use radios)</span><input id="pp_radio" maxlength="40" placeholder="e.g. FRS channel 3"></label></div>
<p class="src" style="margin:10px 0 0">Your sheet below adds what grid warnings mean and what to do when the power comes back.</p></section>
<section class="card left sp" id="save"><p><b>6. Save your plan</b></p><p class="src" style="margin:0 0 10px">The whole picture on one sheet: what to do before and during an outage, what you'd keep running, your backup power, and who to call. Save it to Notes or send it to your family.</p>
<div class="sp-t" id="pt"></div><div class="sp-b noprint"><button type="button" id="ps">Save or share my plan</button><button type="button" id="pc" class="sp-2">Copy</button><button type="button" id="pp" class="sp-2">Print</button></div><p class="src noprint" id="pm" role="status" aria-live="polite"></p></section>
</div>${side}</div>
<script>(function(){var H=${first};function on(b){return b.getAttribute('aria-pressed')==='true'}
var PD=${JSON.stringify(PD).replace(/</g, '\\u003c')},TYP=${JSON.stringify(typ)},LOW=${Number.isFinite(low) ? low : "null"},COS=${JSON.stringify(cos)},MED=${JSON.stringify(origin + "/help/medical")},CNT={};
function L(x){return x>=24?(x/24)+(x>=48?' days':' day'):x+' hours'}
function verdict(id,H,nt){switch(id){
case'phones':return['free','Charge them in the car (outside, never in a closed garage) or at a library. A $15-20 power bank covers a day.'];
case'fridge':return H<=4?['free','Kept shut, it stays cold about 4 hours - enough for '+L(H)+'.']:H<24?['opt','Kept shut, it stays cold about 4 hours. After that, milk and meat go in a cooler with ice.']:['need','For '+L(H)+', ice runs out - count the fridge. Keep it shut either way.'];
case'freezer':return H<48?['free','Kept shut, a full one holds about 2 days'+(H>24?' (half-full, about 1)':'')+' - enough for '+L(H)+'.']:['need','Past 2 days even a full freezer thaws.'];
case'wifi':return['need',H<=6?'About 12 W. For a short outage, your phone\\'s hotspot is free.':'About 12 W - it adds little.'];
case'lights':return['opt','Flashlights or a battery lantern do it.'];
case'laptop':return['opt','Its battery lasts a few hours; a USB-C car charger tops it up.'];
case'tv':return['opt','Your phone has the news; a crank radio needs no power.'];
case'cpap':return['need','Tell your power company someone relies on it (free).'+(COS?' '+COS+'.':'')+' <a href="'+MED+'">What to do</a>'];
case'blanket':return['need',(LOW!==null?'Low tonight '+LOW+'\u00b0F. ':'')+'The efficient way to stay warm on a battery. Too cold? Dial <a href="tel:211">211</a> for a warming center.'];
case'sump':return['need',nt||''];}return['need','']}
var CHIP={free:'Free option',opt:'Battery optional',need:'Needs battery'};
var MK='ls-myplan',MIDS=${JSON.stringify(MINE_HOME.map(m => m[0]))},TIDS=['mh_panel','mh_shut','pp1','pp2','pp_out','pp_meet','pp_radio'],HN=${JSON.stringify(Object.fromEntries(MINE_HOME))};
function V(id){var e=document.getElementById(id);return e?(e.type==='checkbox'?e.checked:(e.value||'').trim()):''}
function keep(){try{var o={};MIDS.concat(TIDS).forEach(function(id){o[id]=V(id)});localStorage.setItem(MK,JSON.stringify(o))}catch(e){}}
(function(){var o={};try{o=JSON.parse(localStorage.getItem(MK)||'{}')||{}}catch(e){}MIDS.concat(TIDS).forEach(function(id){var e=document.getElementById(id);if(!e)return;if(o[id]!=null){if(e.type==='checkbox')e.checked=!!o[id];else e.value=o[id]}e.addEventListener(e.type==='checkbox'?'change':'input',function(){keep();plan()})})})();
function planText(){var L2=[],x=function(t){L2.push(t)},sel=[];document.querySelectorAll('#dev button').forEach(function(b){if(on(b))sel.push(b)});
x('MY POWER OUTAGE PLAN'+(PD.where?' - '+PD.where:''));if(PD.typ)x('Outages here usually last about '+PD.typ+'.');x('');
var hs=MIDS.filter(V),pn=V('mh_panel'),sh=V('mh_shut');if(hs.length||pn||sh){x('MY HOME');if(hs.length)x('- Runs on electricity: '+hs.map(function(i){return HN[i].toLowerCase()}).join(', ')+'.');
if(V('mh_hp'))x('- No heat or air conditioning in an outage: follow the stay warm or stay cool steps below.');if(V('mh_wh'))x('- An electric water heater keeps its water warm for a while. Use it sparingly.');
if(V('mh_st'))x('- No stove: keep food that needs no cooking. Never cook indoors on a grill or camp stove.');if(V('mh_wp'))x('- No water from the well: keep a few jugs of water, about a gallon a person a day.');
if(V('mh_sp'))x('- The sump pump stops: in a storm, watch the basement.');if(V('mh_md'))x('- Medical equipment: register with the power company as a medical-needs customer, and keep a backup plan.');
if(pn)x('- Breaker panel: '+pn+'.');if(sh)x('- Water shut-off: '+sh+'.');x('')}
x('BEFORE AN OUTAGE');x('- Charge phones and power banks. Know where the flashlights are.');x('- Keep the freezer full: a full one stays frozen about 2 days.');
x('- Anyone at home on medical equipment? Register with the power company as a medical-needs customer.');x('- Get an alert when it goes out and when it comes back: '+PD.alerts);x('');
x('WHEN THE POWER GOES OUT');x('- Report it to my power company'+(PD.cos.length?' (numbers below)':'')+'. Every home that reports helps crews find it.');
x('- Fridge kept shut: cold about 4 hours. Full freezer: about 2 days. Then milk and meat go in a cooler with ice. When in doubt, throw it out.');
x('- Phones: charge in the car (outside, never in a closed garage) or at a library.');
x(PD.heat?'- Stay cool: drink water, close the blinds. Dial 211 for a cooling center.':'- Stay warm: one room, doors closed, layers. Never run a generator, grill or camp stove indoors or in the garage. Too cold? Dial 211 for a warming center.');
x('- Unplug the TV and computer (power can come back with a surge). Leave one lamp on so you know when it is back.');
x('- Live status for this ZIP: '+PD.live);x('- If it runs long, where to go: '+PD.long);x('');
x('GRID WARNINGS (from PJM, the regional grid, shown on Local Signals)');x('- Hot or cold weather alert: a heads-up. Charge up; run the dryer and dishwasher outside about 4 to 9 PM.');
x('- The grid may run short, or emergency steps under way: hold off on the dryer, dishwasher and car charging. Charge phones.');x('- Rolling outages possible or under way: charge everything now, fill a few jugs of water, keep the fridge shut.');x('');
x('WHEN THE POWER COMES BACK');x('- Turn big appliances back on one at a time.');x('- Check the food: anything in the fridge above 40°F for over 2 hours goes. When in doubt, throw it out.');
x('- Check the thermostat and heat pump, and reset clocks.');x('- Neighbors back on and you are not? Report it again.');x('');
if(sel.length){x('WHAT I WOULD KEEP RUNNING (planning for '+L(H)+')');sel.forEach(function(b){var v=verdict(b.dataset.id,H,b.dataset.note);x('- '+b.textContent+': '+CHIP[v[0]].toLowerCase()+'. '+v[1].replace(/<[^>]+>/g,'').replace(/\\s+/g,' ').trim())});x('')}
x('BACKUP POWER');var wh=(document.getElementById('wh')||{}).textContent||'',sz=(document.getElementById('sz')||{}).textContent||'',best=document.querySelector('#fits .tile.best');
if(wh&&wh!=='-'){x('- I would need about '+wh+': '+sz+'.');if(best){var nm=best.querySelector('.pn'),kd=best.querySelector('.kind'),li=[].map.call(best.querySelectorAll('.mck li'),function(l){return l.textContent.replace(/\\byour\\b/g,'my')});x('- Best fit: '+(nm?nm.textContent.trim():'')+(kd?' ('+kd.textContent.trim().toLowerCase()+')':'')+(li.length?'. '+li.join('. ')+'.':'.'))}}
else x('- None needed: the free ways cover what I picked.');x('');
var p1=V('pp1'),p2=V('pp2'),po=V('pp_out'),pm=V('pp_meet'),pr=V('pp_radio');if(p1||p2||po||pm||pr){x('MY PEOPLE');if(p1)x('- Checks on us: '+p1);if(p2)x('- We check on: '+p2);if(po)x('- Out-of-area contact: '+po);if(pm)x('- If we split up, we meet at: '+pm);if(pr)x('- Radio: '+pr);x('')}
x('WHO TO CALL');PD.cos.forEach(function(c){x('- '+c[0]+' (outages): '+c[1])});x('- 211: warming or cooling centers and local help');x('- 911: emergencies, or a downed power line');x('');
x('My plan on Local Signals: '+PD.page);return L2.join('\\n')}
function plan(){var t=document.getElementById('pt');if(t)t.textContent=planText()}
function say(m){var e=document.getElementById('pm');if(e)e.textContent=m}
function copy(t){if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(function(){say('Copied. Paste it into Notes or a message.')},function(){say('Select the plan above and copy it.')});else say('Select the plan above and copy it.')}
(function(){var ps=document.getElementById('ps'),pc=document.getElementById('pc'),pp=document.getElementById('pp');
if(ps)ps.onclick=function(){var t=planText();if(navigator.share){navigator.share({title:'My power outage plan',text:t}).catch(function(){})}else copy(t)};
if(pc)pc.onclick=function(){copy(planText())};if(pp)pp.onclick=function(){document.body.classList.add('pp');window.print();setTimeout(function(){document.body.classList.remove('pp')},500)}})();
function freeList(){var fl=document.getElementById('fl'),fs=document.getElementById('free'),h='',any=false;
document.querySelectorAll('#dev button').forEach(function(b){if(!on(b))return;any=true;var id=b.dataset.id,v=verdict(id,H,b.dataset.note),c=v[0],tail='';
if(c==='opt')tail='<p class="fr-x"><button type="button" class="fr-c" data-c="'+id+'">'+(CNT[id]?'Leave it out':'Count it anyway')+'</button>'+(CNT[id]?' In your battery size.':' Not in your battery size.')+'</p>';
h+='<div class="fr-i"><div class="fr-t"><b>'+b.textContent+'</b><span class="fr-'+c+'">'+CHIP[c]+'</span></div><p>'+v[1]+'</p>'+tail+'</div>'});
fs.hidden=!any;fl.innerHTML=h;fl.querySelectorAll('.fr-c').forEach(function(x){x.onclick=function(){CNT[x.dataset.c]=!CNT[x.dataset.c];calc()}})}
function counted(b){var v=verdict(b.dataset.id,H,b.dataset.note)[0];return v==='need'||(v==='opt'&&CNT[b.dataset.id])}
function fits(w,wh,ac,m){var f=document.getElementById('fits'),bf=document.getElementById('bf');if(!f)return;var best=null,gas=null;
function len(x){return x>=24?(x/24)+(x>=48?' days':' day'):x+' h'}function hrs(x){return x<1?'under 1 h':x>=48?'about '+Math.round(x/24)+' days':'about '+Math.round(x)+' h'}
f.querySelectorAll('.tile').forEach(function(t){var k=t.dataset.kind,r=t.querySelector('.pr'),cap=+t.dataset.wh,pw=+t.dataset.w,x='';t.classList.remove('best');
if(k==='gas'){gas=t;x=w>0?'About '+t.dataset.tank+' h a tank':''}
else if(k!=='home'&&w>0){if(ac&&k==='bank')x='No wall outlet';else if(m&&pw<500)x="Can't start a fridge";else if(w>pw)x='Too little output';
else{var h=cap*${EFFICIENCY}/w;t.dataset.h=h;x='Runs '+hrs(h)+(h>=H?' \u2013 covers your '+len(H):' \u2013 short of your '+len(H));if(h>=H&&!best)best=t}}
r.textContent=x});if(!best&&w>0)best=gas;
f.querySelectorAll('.tile .go[data-see]').forEach(function(a){a.textContent=a.dataset.see});
if(bf){bf.textContent='';if(best){var nm=best.querySelector('.pn');bf.appendChild(document.createTextNode('Best fit: '));var j=document.createElement('a');j.href='#fits';j.textContent=(nm?nm.textContent:'')+' ('+best.querySelector('.kind').textContent.toLowerCase()+')';bf.appendChild(j)}}
if(best){var ul=best.querySelector('.mck');if(ul){ul.textContent='';var nm=[];document.querySelectorAll('#dev button').forEach(function(b){if(on(b)&&counted(b)){var n=b.textContent.replace(/\\s*\\(.*\\)/,'').trim();nm.push(/^(Wi-Fi|CPAP|TV|LED)/.test(n)?n:n.charAt(0).toLowerCase()+n.slice(1))}});
var li=[];if(nm.length)li.push('Runs your '+(nm.length>1?nm.slice(0,-1).join(', ')+' and '+nm[nm.length-1]:nm[0]));
li.push(best.dataset.kind==='gas'?'About '+best.dataset.tank+' h on a tank of gas':'Covers your '+len(H)+', with charge for '+hrs(+best.dataset.h));
if(m)li.push('Strong enough to start a fridge or freezer');else if(ac&&best.dataset.kind!=='bank')li.push('Wall outlets for everything you picked');
li.forEach(function(x){var e=document.createElement('li');e.textContent=x;ul.appendChild(e)})}
best.classList.add('best');var g=best.querySelector('.go');if(g)g.textContent=g.dataset.order}return best}
function calc(){freeList();setTimeout(plan,0);var w=0,ac=false,m=false,pick=0;document.querySelectorAll('#dev button').forEach(function(b){if(on(b)){pick++;if(!counted(b))return;w+=+b.dataset.w;if(b.dataset.ac)ac=true;if(b.dataset.m)m=true}});
var wh=w>0?Math.ceil(w*H/${EFFICIENCY}/50)*50:0;document.getElementById('wh').textContent=wh?wh.toLocaleString('en-US')+' Wh':'-';
document.getElementById('sz').textContent=!wh?'-':!ac&&wh<=300?'a power bank':wh<=1000?'a small power station':wh<=2500?'a medium power station':'a large power station';
var b=fits(w,wh,ac,m);if(b&&b.dataset.kind!=='gas'){var kd=b.querySelector('.kind').textContent.toLowerCase();document.getElementById('sz').textContent=(/^[aeiou]/.test(kd)?'an ':'a ')+kd}document.getElementById('rn').textContent=w>0?(m?'Pick one with at least 500 W of output: a fridge or freezer draws several times more for a moment when it starts. ':ac?'It needs wall outlets (AC), so a power station, not a power bank. ':''):(pick?'Everything you picked has a free answer above - you may not need to buy anything for it.':'Pick something to keep running.')}
document.querySelectorAll('#hrs button').forEach(function(b){b.onclick=function(){document.querySelectorAll('#hrs button').forEach(function(x){x.setAttribute('aria-pressed','false')});b.setAttribute('aria-pressed','true');H=+b.dataset.h;calc()}});
document.querySelectorAll('#dev button').forEach(function(b){b.onclick=function(){b.setAttribute('aria-pressed',on(b)?'false':'true');calc()}});
document.querySelectorAll('.fits a[data-id],#ess a[data-id]').forEach(function(a){a.addEventListener('click',function(){try{navigator.sendBeacon('/api/click',a.dataset.id)}catch(e){}})});
var pl=document.getElementById('plan');if(pl)pl.onclick=function(){var t=document.querySelector('#hrs button[data-h="'+pl.dataset.plan+'"]');if(t)t.click()};calc()})()</script>`;
}

// (Dec 15, owner: "move it to quote page per your recommendation") the whole-home quote on its own page, with the county's sponsor beside
// the form (or a Kohler dealer quote where no installer sponsors the county), and the honest note that most homes need far less
export function quotePageBody({ origin, esc, zip = "", place = "", county = "", countyName = "", sponsor = null, kohler = "", typical = 0 }) {
  const sp = sponsor || (county && SPONSORS[county]);
  const typLong = Number(typical) > 0 ? hm(Number(typical), { long: true }) : "";
  const top = hbBanner({ kind: "clear", kicker: `Whole-home backup${countyName ? " · " + countyName : ""}`, h1: "<h1>Get a whole-home backup quote</h1>", badgeHtml: "", sky: null, updated: "" })
    .replace(/<svg class="hb-bg"[\s\S]*?<\/svg>/, "").replace('<div class="hb-row">', '<p style="margin:8px 0 0;font-size:17px;color:#DCE3EF;max-width:640px;line-height:1.5">A standby generator or home battery wired to your panel, so heat, the fridge and everything else keep running.</p><div class="hb-row" style="display:none">');
  const spot = sp ? `<div class="hb-card hb-in"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="hb-h" style="margin:0">Installer in ${esc(countyName || "your county")}</span></div>
<p class="spn" style="font-size:18px;margin:8px 0 2px"><span class="sp">Sponsored</span> <b>${esc(sp.name)}</b></p><p class="src" style="margin:0">${esc(sp.line)}</p>
<p class="pl"><a class="go" href="tel:${esc(String(sp.phone).replace(/[^\d]/g, ""))}" rel="sponsored" data-id="sponsor-${esc(county)}-call">Call ${esc(sp.phone)}</a><a class="go2" href="${esc(sp.url)}" target="_blank" rel="sponsored noopener" data-id="sponsor-${esc(county)}-site">Visit their site</a></p></div>`
    : /^https:\/\//.test(kohler) ? `<div class="hb-card hb-in"><p class="pl kq" style="margin:0"><a class="go2" href="${esc(kohler)}" target="_blank" rel="sponsored noopener" data-id="kohler-quote">Homeowner? Free Kohler standby quote</a><span class="paid">Paid link</span></p></div>` : "";
  return `${top}<style>${HB_CSS}${FORM_CSS}#quote>h2{display:none}</style><div class="hb-grid"><div>${quoteHtml(esc, zip, county).replace('<section id="quote" class="card">', '<section id="quote" class="card hb-form">').replace("A standby generator or home battery wired to your panel. ", "")}${zip ? `<p><a href="${origin}/zip/${esc(zip)}">Back to ZIP ${esc(zip)}${place ? " (" + esc(place) + ")" : ""}</a></p>` : ""}</div>
<aside class="hb-side">${spot}<div class="hb-card hb-in" style="animation-delay:.1s"><div class="hb-h">Before you ask</div><p style="margin:0;font-size:15px;line-height:1.5">${typLong ? `Outages here usually last about ${esc(typLong)}. ` : ""}For a typical outage, most homes are covered by a small power station. Whole-home backup makes sense if outages here run long, or someone depends on power.</p>
<p style="margin:10px 0 0"><a href="${origin}/ready${zip ? "?zip=" + esc(zip) : ""}" style="font-weight:600">Size a smaller option first →</a></p></div>
<script>document.querySelectorAll('a[data-id]').forEach(function(a){a.addEventListener('click',function(){try{navigator.sendBeacon('/api/click',a.dataset.id)}catch(e){}})})</script></aside></div>`;
}
