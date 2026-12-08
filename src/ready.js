import { PRODUCTS, ASSOCIATE_NOTE } from "./products.js";
import { hm } from "./hours.js";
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
export const READY_CSS = `#fits .pick{margin:10px 0}#fits .pick p{margin:4px 0}#fits .ps{color:#3d4551;font-size:14px}#fits .pr{font-weight:600}#fits .paid{font-size:12px;color:#565c65;margin-left:8px}.worst{background:#fef0c8;color:#1b1b1b;border-radius:8px;padding:12px 14px;margin:10px 0 12px}.worst p{margin:0 0 6px}.worst button{font:inherit;font-weight:700;background:none;border:0;padding:4px 0;color:#1a4480;text-decoration:underline;cursor:pointer;min-height:44px}.chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 6px}.chips button{font:inherit;font-weight:500;background:#fff;color:inherit;border:1px solid #888;border-radius:999px;padding:9px 14px;min-height:44px;cursor:pointer}
.chips button[aria-pressed=true]{background:var(--brand,#1a4480);border-color:var(--brand,#1a4480);color:#fff}.need{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:14px 0 6px}.need div{background:#f0f0f0;border-radius:8px;padding:12px}.need b{display:block;font-size:24px}`;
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
// (Dec 8, owner) "What fits": products that cover the answer, shown only once the answer is a power station, never while this
// ZIP has a real outage (nobody is sold to with the power out). The run-time line is worked out on the page from the picks.
export function fitsHtml(esc, products = PRODUCTS) {
  if (!products.length) return "";
  return `<section id="fits" hidden><h2>What fits</h2>
<p class="src">Picked for fit, not commission. Specs from the maker, checked ${esc(new Date(products[0].checked + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }))}.</p>
${products.map(p => `<div class="card pick" data-wh="${p.wh}" data-w="${p.w}">
<p class="pn"><b>${esc(p.name)}</b></p>
<p class="ps">${p.wh.toLocaleString("en-US")} Wh · ${p.w.toLocaleString("en-US")} W (${p.surge.toLocaleString("en-US")} W surge) · ${esc(p.chem)} · ${p.ac} wall outlets</p>
<p class="pr"></p>
<p class="pw">${esc(p.why)}.</p>
<p class="pl"><a href="${esc(p.url)}" target="_blank" rel="sponsored noopener" data-id="${esc(p.id)}">See it on Amazon</a> <span class="paid">Paid link</span></p></div>`).join("")}
<p class="src">${esc(ASSOCIATE_NOTE)}</p></section>`;
}
export function readyBody({ origin, zip, place, typical, esc, longest, outNow = 0 }) {
  const ls = lengths(typical), first = ls[0].h;
  const where = zip ? `ZIP ${esc(zip)}${place ? " (" + esc(place) + ")" : ""}` : "";
  return `<h1>Be ready: backup power</h1>
<p class="sub">How much battery would keep what matters running through an outage? Two taps - no need to know your home's electricity use.</p>
<div class="card"><p><b>1. How long?</b>${zip && Number(typical) > 0 ? ` Outages in ${where} have typically lasted about ${esc(hm(Number(typical), { long: true }))}.` : ""}</p>
${longest ? `<div class="worst"><p>${esc(longest.text)}</p><button type="button" id="plan" data-plan="${longest.plan}">Plan for that</button></div>` : ""}
<div class="chips" id="hrs">${ls.map(o => `<button type="button" data-h="${o.h}" aria-pressed="${o.h === first}">${esc(o.label)}</button>`).join("")}</div>
<p style="margin-top:16px"><b>2. What do you want to keep running?</b></p>
<div class="chips" id="dev">${DEVICES.map(d => `<button type="button" data-w="${d.w}"${d.ac ? ' data-ac="1"' : ""}${d.motor ? ' data-m="1"' : ""} aria-pressed="${!!d.on}">${esc(d.name)}</button>`).join("")}</div>
<div class="need" aria-live="polite"><div>You'd need about<b id="wh"></b></div><div>That's<b id="sz" style="font-size:18px"></b></div></div>
<p class="src" id="rn"></p></div>
${outNow ? "" : fitsHtml(esc)}
<h2>What to look for</h2><ul class="steps look">
<li><b>Enough Wh</b> for your hours - the number above.</li>
<li><b>500 W or more</b> of output if it runs a fridge or freezer.</li>
<li><b>A LiFePO4 battery:</b> it lasts thousands of charges, not hundreds.</li>
<li><b>A solar input</b> if an outage could run into a second day.</li></ul>
<h2>Good to know</h2><ul class="steps">
<li>These are estimates from typical use. A fridge cycles on and off; a battery loses about 15% running its outlets, which is counted here.</li>
<li>Space heaters, well pumps, sump pumps and central air draw too much for a portable battery. They need a generator or a whole-home battery - ask an electrician.</li>
<li>If you depend on a medical device, register with your power company as a medical-needs customer, and keep a backup plan with your doctor.</li>
<li>Never run a generator or grill indoors or in a garage - carbon monoxide kills. Use a battery-powered CO alarm.</li></ul>
${zip ? `<p><a href="${origin}/zip/${esc(zip)}">Back to ${where}</a></p>` : ""}
<script>(function(){var H=${first};function on(b){return b.getAttribute('aria-pressed')==='true'}
function fits(w,wh,ac){var f=document.getElementById('fits');if(!f)return;f.hidden=!(w>0&&(ac||wh>300));
f.querySelectorAll('.pick').forEach(function(p){var h=+p.dataset.wh*${EFFICIENCY}/w,r=p.querySelector('.pr'),t=Math.round(h);
r.textContent=h>=H?'Runs your picks about '+t+' hours - covers the '+(H>=24?(H/24)+(H>=48?' days':' day'):H+' hours')+' you chose.':'Runs your picks about '+t+' hours - short of the '+(H>=24?(H/24)+(H>=48?' days':' day'):H+' hours')+' you chose; pair it with a solar panel or plan to recharge.';})}
function calc(){var w=0,ac=false,m=false;document.querySelectorAll('#dev button').forEach(function(b){if(on(b)){w+=+b.dataset.w;if(b.dataset.ac)ac=true;if(b.dataset.m)m=true}});
var wh=w>0?Math.ceil(w*H/${EFFICIENCY}/50)*50:0;document.getElementById('wh').textContent=wh?wh.toLocaleString('en-US')+' Wh':'-';
document.getElementById('sz').textContent=!wh?'-':!ac&&wh<=300?'a power bank':wh<=1000?'a small power station':wh<=2500?'a medium power station':'a large power station';
fits(w,wh,ac);document.getElementById('rn').textContent=w>0?(m?'Pick one with at least 500 W of output: a fridge or freezer draws several times more for a moment when it starts. ':ac?'It needs wall outlets (AC), so a power station, not a power bank. ':'')+'A 1,000 Wh power station would run these for about '+Math.round(1000*${EFFICIENCY}/w)+' hours.':'Pick something to keep running.'}
document.querySelectorAll('#hrs button').forEach(function(b){b.onclick=function(){document.querySelectorAll('#hrs button').forEach(function(x){x.setAttribute('aria-pressed','false')});b.setAttribute('aria-pressed','true');H=+b.dataset.h;calc()}});
document.querySelectorAll('#dev button').forEach(function(b){b.onclick=function(){b.setAttribute('aria-pressed',on(b)?'false':'true');calc()}});
document.querySelectorAll('#fits a[data-id]').forEach(function(a){a.addEventListener('click',function(){try{navigator.sendBeacon('/api/click',a.dataset.id)}catch(e){}})});
var pl=document.getElementById('plan');if(pl)pl.onclick=function(){var t=document.querySelector('#hrs button[data-h="'+pl.dataset.plan+'"]');if(t)t.click()};calc()})()</script>`;
}
