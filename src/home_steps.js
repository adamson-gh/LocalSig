// (Dec 12, 2026, owner: "yes" to the mockup) "Power out at your home? Here's what you can do" - one card on a ZIP page during an
// outage, in place of the "If it's your home" fold and the generic "What to do" list. Five steps, said to the reader: report it
// (that county's power companies only, tap to call, plus their outage maps), the food clock as clock times, staying warm (only
// when it's cold), little things that help, and what else is going on nearby. Starts closed under 25 out (probably one home or
// one street), open at 25 or more. "Share these steps" sends a short version to anyone (the phone's share sheet; on a laptop it
// copies) - Local Signals itself sends nothing. Pure: test/test_home_steps.mjs.
import { POWER_BY_COUNTY, lineOf } from "./free_ways.js";
import { UTILITIES } from "./signals.js";

const TZ = "America/New_York";
const dayOf = t => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
// "7:15 PM" today, "Mon 3 PM" on another day
export function clockAt(t, now) {
  const tm = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(new Date(t)).replace(":00", "").replace(/ /g, " ");
  return dayOf(t) === dayOf(now) ? tm : `${new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short" }).format(new Date(t))} ${tm}`;
}
const left = h => h >= 10 ? `${Math.floor(h)} h` : h >= 1 ? `${Math.floor(h)} h ${Math.floor((h % 1) * 60 / 5) * 5} min`.replace(" 0 min", "") : `${Math.max(5, Math.floor(h * 60 / 5) * 5)} min`;

/** The food clock as times. since: when the power went out (ISO). */
export function foodTimes2(since, now = Date.now()) {
  const s = Date.parse(since); if (!Number.isFinite(s)) return null;
  const h = (now - s) / 36e5; if (!(h >= 0)) return null;
  return {
    fridge: h < 4 ? { cls: h < 3 ? "ok" : "warn", big: `until ${clockAt(s + 4 * 36e5, now)}`, small: `${left(4 - h)} left` } : { cls: "bad", big: "Past 4 hours", small: "throw out meat, milk, eggs and leftovers" },
    freezer: h < 48 ? { cls: h < 24 ? "ok" : "warn", big: clockAt(s + 48 * 36e5, now), small: h < 24 ? `half full: ${clockAt(s + 24 * 36e5, now)}` : "a half-full one is past 24 hours" } : { cls: "bad", big: "Past 48 hours", small: "keep only what still has ice crystals" },
    fridgeAt: h < 4 ? clockAt(s + 4 * 36e5, now) : null, freezerAt: h < 48 ? clockAt(s + 48 * 36e5, now) : null,
  };
}

export function companiesOf(county) {
  return (POWER_BY_COUNTY[county] || []).map(name => ({ name, phone: lineOf(name, county) || "", map: (UTILITIES.find(u => u.name === name) || {}).link || "" })).filter(c => c.phone);
}

/** near: [{title, text}] - what else is going on (weather alert, freeze, water). */
export function shareTextOf({ zip, cos, food, low, lead = "" }) {   // lead: the page's live line ("Power's out in ZIP 21201: 310 customers ...")
  const l = [lead ? `${lead}\n\nIf it's your home, here's what you can do:` : `Power out at home? ZIP ${zip} - here's what you can do`];
  if (cos.length) l.push(`1. Report it: ${cos[0].name} ${cos[0].phone}${cos.length > 1 ? ` (or ${cos.slice(1).map(c => `${c.name} ${c.phone}`).join(", ")} - yours is on your bill)` : ""}`);
  else l.push("1. Report it to your power company - the number is on your bill.");
  l.push(food && food.fridgeAt ? `2. Food: fridge safe until about ${food.fridgeAt}${food.freezerAt ? `, full freezer until ${food.freezerAt}` : ""}. Keep the doors shut.` : "2. Food: keep the fridge and freezer shut - about 4 hours for a fridge, 48 for a full freezer.");
  if (Number.isFinite(low) && low <= 40) l.push(`3. Low tonight ${low}°F: no generator or grill inside. One room, layers.${low <= 32 ? " Drip a faucet." : ""}`);
  l.push(`${Number.isFinite(low) && low <= 40 ? 4 : 3}. Unplug the TV and computer. Flashlights, not candles.`);
  return l.join("\n\n");
}

export function homeStepsHtml({ origin, esc, zip, county = "", since = null, low = null, near = [], open = false, share = "", checked = "", now = Date.now() }) {
  const cos = companiesOf(county), food = since ? foodTimes2(since, now) : null;
  const cold = Number.isFinite(low) && low <= 40;
  const num = n => `<span class="wd-n">${n}</span>`;
  const telIcon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>`;
  let n = 0;
  const steps = [];
  steps.push(`<div class="wd-s">${num(++n)}<div><p class="wd-t">Report it</p><p>Your report is what puts your home on the map - don't assume a neighbor has.${cos.length > 1 ? " Yours is on your bill." : ""}</p>
${cos.length ? cos.map(c => `<a class="wd-call" href="tel:${c.phone.replace(/[^\d]/g, "")}"><span><small>${esc(c.name)}</small><b>${esc(c.phone)}</b></span>${telIcon}</a>`).join("") : `<p>The number is on your bill. Not sure who it is? <a href="https://psc.maryland.gov/?p=219" rel="noopener">The Public Service Commission's list</a>.</p>`}
${cos.length ? `<p class="wd-m">Or use its outage map for the company's own restore estimate: ${cos.map(c => c.map ? `<a href="${esc(c.map)}" rel="noopener">${esc(c.name)}</a>` : "").filter(Boolean).join(" · ")}</p>` : ""}</div></div>`);
  const tile = (name, t) => `<div class="wd-${t.cls}"><span>${name}</span><b>${esc(t.big)}</b><small>${esc(t.small)}</small></div>`;
  steps.push(`<div class="wd-s">${num(++n)}<div><p class="wd-t">Keep an eye on the food clock</p>
${food ? `<div class="wd-fc">${tile("Fridge", food.fridge)}${tile("Full freezer", food.freezer)}</div>` : ""}
<p>Keep both doors shut - every opening costs cold.${food ? " Counted from when the power went out for most of this ZIP; yours went out at another time? Count from then." : " A closed fridge keeps food cold about 4 hours, a full freezer about 48."} When in doubt, throw it out - never taste to check.</p></div></div>`);
  if (cold) steps.push(`<div class="wd-s">${num(++n)}<div><p class="wd-t">Stay warm tonight - low of ${esc(String(low))}°F</p>
<p><b>Never run a generator, grill or camp stove inside or in the garage.</b> Carbon monoxide kills in winter outages. A generator goes outside, 20 feet from doors and windows.</p>
<p>Pick one room, close the doors, layer up. Blankets over the windows at night.</p>${low <= 32 ? `<p>Let a faucet drip so the pipes don't freeze.</p>` : ""}
<p>Too cold? Dial <a href="tel:211">211</a> for the nearest warming center, and check on older neighbors.</p></div></div>`);
  steps.push(`<div class="wd-s">${num(++n)}<div><p class="wd-t">Little things that help</p>
<p>Unplug the TV and computer - power can come back with a surge. Leave one lamp on so you'll know.</p>
<p>Flashlights, not candles. Save your phone: low-power mode, screen dim.</p>
<p>A medical device or refrigerated medicine at home? Follow its outage plan now. <a href="${origin}/help/medical">More</a></p>
<p>If it runs long: <a href="${origin}/help/long-outage${county ? "?county=" + esc(county) : ""}">where to go</a> - warming and cooling centers, and what to bring.</p></div></div>`);   // (Dec 17, owner) moved here from under Get alerts
  if (near.length) steps.push(`<div class="wd-s"><span class="wd-n wd-red">!</span><div><p class="wd-t">Also near you</p>${near.map(x => `<p><b>${esc(x.title)}</b>${x.text ? " " + esc(x.text) : ""}</p>`).join("")}</div></div>`);
  return `<style>.wd{margin:16px 0;border:2px solid #162e51;border-radius:10px;overflow:hidden;box-shadow:0 2px 0 rgba(22,46,81,.15)}.wd>summary{list-style:none;cursor:pointer;display:block;border-top:6px solid #b50909;background:#162e51;color:#fff}.wd>summary::-webkit-details-marker{display:none}
.wd-h{display:flex;gap:12px;align-items:flex-start;padding:14px 16px}.wd-h>svg{flex:none;margin-top:2px}.wd-h div{flex:1;min-width:0}.wd-k{margin:0;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#ffbe2e}.wd-h h2{margin:2px 0 0;font-size:22px;line-height:1.2;color:#fff}.wd-u{margin:4px 0 0;font-size:13px;color:#dfe1e2}
.wd-c{transition:transform .15s}.wd[open] .wd-c{transform:rotate(180deg)}.wd-b{padding:16px;display:flex;flex-direction:column;gap:22px;background:var(--bg)}.wd-s{display:flex;gap:12px}.wd-s>div{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}.wd-s p{margin:0;font-size:15px}
.wd-n{flex:none;width:30px;height:30px;border-radius:4px;background:#162e51;color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center}.wd-red{background:#b50909}.wd-s .wd-t{font-size:18px;font-weight:700}.wd-m{font-size:14px!important}
.wd-call{display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:58px;padding:6px 14px;border:2px solid var(--link);border-radius:6px;text-decoration:none;color:var(--link)}.wd-call span{display:flex;flex-direction:column}.wd-call small{font-size:14px;font-weight:600}.wd-call b{font-size:19px;white-space:nowrap}
.wd-fc{display:flex;gap:8px}.wd-fc>div{flex:1;border-radius:10px;padding:10px 12px;background:var(--okbg)}.wd-fc .wd-warn{background:var(--warnbg)}.wd-fc .wd-bad{background:var(--badbg)}.wd-fc span{display:block;font-size:14px;font-weight:600;color:var(--soft)}.wd-fc b{display:block;font-size:20px;line-height:1.2}.wd-fc small{font-size:13px;color:var(--soft)}
.wd-sh{border-top:1px solid var(--line);padding-top:16px;display:flex;flex-direction:column;gap:6px}.wd-sh .share{width:100%;min-height:52px;background:#162e51!important;color:#fff!important;border:0!important}.wd-sh p{margin:0;font-size:13px;color:var(--mute);text-align:center}</style>
<details class="wd"${open ? " open" : ""}><summary><div class="wd-h"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ffbe2e" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4"/><path d="M12 17.5v.01"/></svg>
<div><p class="wd-k">Power out at your home?</p><h2>Here's what you can do</h2>${checked ? `<p class="wd-u">ZIP ${esc(zip)} · updated ${esc(checked)} from ${/^20[05]\d\d$/.test(String(zip)) ? "the District's" : "the State's"} outage feed</p>` : ""}</div>
<svg class="wd-c" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="margin-top:6px"><path d="m6 9 6 6 6-6"/></svg></div></summary>
<div class="wd-b">${steps.join("\n")}
${share ? `<div class="wd-sh">${share}<p>Send them to family, a neighbor or yourself - by text, email or any app on your phone.</p></div>` : ""}</div></details>`;
}
