// (Dec 10, owner: "use past data to reconstruct a 24-hour replay ... it should show REPLAY on the map ... as they drag the slider
// it tells them what time they're dragging to ... it should go back to live on its own") the last 24 hours of the archive's county
// readings (outage_county: customers out / customers served), for the home map's slider.
import { COUNTIES } from "./counties.js";
import { slugOfArea } from "./reliability.js";
import { nightOf } from "./layers.js";

export const REPLAY_HOURS = 24;
const ORDER = COUNTIES.map(c => c.slug);

/** rows [{ts_utc, area, outages, customers}] -> { slugs, steps: [{t, p: [percent|null per slug]}] } oldest first. */
export function replaySteps(rows) {
  const at = new Map();
  for (const r of rows || []) {
    const slug = slugOfArea(r.area);
    if (!slug || !r.customers) continue;
    if (!at.has(r.ts_utc)) at.set(r.ts_utc, {});
    at.get(r.ts_utc)[slug] = Math.round(r.outages * 10000 / r.customers) / 100;
  }
  const steps = [...at.keys()].sort().map(t => ({ t, p: ORDER.map(s => at.get(t)[s] ?? null) }))
    .filter(s => s.p.filter(x => x !== null).length >= ORDER.length / 2);   // a reading missing most counties would paint the map gray
  return { slugs: ORDER, steps };
}

const NAME = Object.fromEntries(COUNTIES.map(c => [c.slug, c.name]));
const fmt = n => Number(n).toLocaleString("en-US");
const mdDay = t => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
const mdTime = t => new Date(t).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" });

/** (Dec 10, owner: "after the replay caption the past 24 hours ... quiet, busy" -> "replace percentages ... with minimal or normal levels")
 * One or two sentences from the numbers: the last 24 hours in words (the site's levels: notable = 1% of a county or 1,000 out, major = 5%),
 * what's still out now, and tonight's frost. rows: outage_county; lows: {slug: tonight's low °F}. Never a percentage. */
export function summarize(rows, lows = {}, night = "tonight") {
  const peak = {}, last = {};
  let lastTs = "";
  for (const r of rows || []) {
    const slug = slugOfArea(r.area);
    if (!slug || !r.customers) continue;
    const p = r.outages * 100 / r.customers;
    if (!peak[slug] || r.outages > peak[slug].n) peak[slug] = { n: r.outages, p, t: r.ts_utc };
    if (r.ts_utc >= lastTs) lastTs = r.ts_utc;
  }
  for (const r of rows || []) if (r.ts_utc === lastTs) { const s = slugOfArea(r.area); if (s && r.customers) last[s] = { n: r.outages, p: r.outages * 100 / r.customers }; }
  if (!Object.keys(peak).length) return "";
  const big = Object.entries(peak).filter(([, v]) => v.p >= 1 || v.n >= 1000).sort((a, b) => b[1].n - a[1].n);
  const out = [];
  if (!big.length) {
    const most = Math.max(...Object.values(peak).map(v => v.p));
    out.push(most < 0.1 ? "A quiet day: outages stayed at minimal levels across Maryland." : "A normal day: only small, scattered outages across Maryland.");
  } else {
    const [s, v] = big[0], major = v.p >= 5;
    out.push(`${major ? "A major outage" : "A busy day"} in ${NAME[s]}: up to ${fmt(v.n)} customers out (${mdTime(v.t)})${big.length > 1 ? `, and notable outages in ${big.length - 1} more ${big.length === 2 ? "county" : "counties"}` : ""}.`);
    const now = Object.entries(last).filter(([, x]) => x.p >= 1 || x.n >= 1000).sort((a, b) => b[1].n - a[1].n);
    out.push(now.length ? `Still out now: ${now.slice(0, 2).map(([k, x]) => `${fmt(x.n)} in ${NAME[k]}`).join(", ")}.` : "Power is back to normal levels now.");
  }
  const lv = Object.values(lows).filter(Number.isFinite);
  const hard = lv.filter(x => x <= 28).length, frz = lv.filter(x => x <= 32).length, frost = lv.filter(x => x <= 36).length;
  if (hard) out.push(`Hard freeze ${night} in ${hard} ${hard === 1 ? "county" : "counties"}${frz > hard ? `, a freeze in ${frz - hard} more` : ""}.`);
  else if (frz) out.push(`Freeze ${night} in ${frz} ${frz === 1 ? "county" : "counties"}.`);
  else if (frost) out.push(`Frost possible ${night} in ${frost} ${frost === 1 ? "county" : "counties"}.`);
  return out.join(" ");
}

export async function replayData(env, now = new Date()) {
  const since = new Date(now.getTime() - REPLAY_HOURS * 3600e3).toISOString();
  const rows = (await env.DB.prepare("SELECT ts_utc, area, outages, customers FROM outage_county WHERE ts_utc >= ? ORDER BY ts_utc").bind(since).all()).results || [];
  const lows = {};
  try {
    for (const r of (await env.DB.prepare("SELECT county, low_f FROM forecast_day f WHERE day = ? AND low_f IS NOT NULL AND issued = (SELECT MAX(issued) FROM forecast_day g WHERE g.county = f.county AND g.day = f.day AND g.low_f IS NOT NULL)").bind(mdDay(now)).all()).results || [])
      lows[r.county] = r.low_f;
  } catch (e) {}
  return { hours: REPLAY_HOURS, ...replaySteps(rows), summary: summarize(rows, lows, nightOf(mdDay(now))) };
}

// The slider under the map, and the script that repaints the counties. Without the script (or with no readings) nothing shows.
// Right end = live. Dragging shows REPLAY and the time on the map; let go, and after a moment it plays forward to now on its own.
export const replayBar = (shades, gray) => `<div id="rp" hidden style="margin:2px 0 6px">
<label for="rp-s" style="display:flex;justify-content:space-between;font-size:13px;color:var(--soft)"><span>24 hours ago</span><span id="rp-l"><b>Live</b> – drag left to replay the last 24 hours</span></label>
<input id="rp-s" type="range" min="0" max="0" step="1" value="0" style="width:100%;accent-color:#1a4480" aria-describedby="rp-l">
</div>
<p id="rp-sum" class="rp-summ" role="status" style="margin:-7px 0 29px" hidden></p>   <!-- (Dec 10, owner: 75% closer to the slider; the text below stays put) -->
<script>(function(){
var SH=${JSON.stringify(shades.map(x => [x[0] === Infinity ? 1e9 : x[0], x[1]]))},G=${JSON.stringify(gray)};
var box=document.getElementById("rp"),s=document.getElementById("rp-s"),lab=document.getElementById("rp-l"),fig=box.previousElementSibling;
if(!fig||!window.fetch)return;var svg=fig.querySelector("svg"),tag=fig.querySelector(".rp-tag");
var paths={};fig.querySelectorAll("path[data-slug]").forEach(function(p){paths[p.getAttribute("data-slug")]=p;p.setAttribute("data-live",p.getAttribute("fill"));});
var D=null,timer=null,anim=null,still=matchMedia("(prefers-reduced-motion: reduce)").matches;
function shade(v){if(v===null||v===undefined)return G;for(var i=0;i<SH.length;i++)if(v<SH[i][0])return SH[i][1];return SH[SH.length-1][1];}
function when(t){return new Date(t).toLocaleString("en-US",{timeZone:"America/New_York",weekday:"short",hour:"numeric",minute:"2-digit"});}
var sum=document.getElementById("rp-sum"),sum2=document.getElementById("rp-sum-map");
// (Dec 10, owner: "take a beat before a quick fade in") the card waits 0.6 s, then fades in over 0.3 s
var fadeT=null;
function live(){s.value=s.max;if(D&&D.summary){clearTimeout(fadeT);[sum,sum2].forEach(function(e){if(e){e.innerHTML="<b>Last 24 hours</b><br>";e.appendChild(document.createTextNode(D.summary));e.style.transition="none";e.style.opacity="0";e.hidden=false;}});
  fadeT=setTimeout(function(){[sum,sum2].forEach(function(e){if(e){e.style.transition="opacity .3s ease-out";e.style.opacity="1";}});},600);}var dcl=fig.querySelector("path.dcp");if(dcl)dcl.setAttribute("fill",dcl.getAttribute("data-live"));for(var k in paths)paths[k].setAttribute("fill",paths[k].getAttribute("data-live"));
  if(D){tag.hidden=false;tag.style.background="#00703c";tag.querySelector("b").textContent="LIVE";tag.querySelector("span").textContent="now";}else tag.hidden=true;
  lab.innerHTML="<b>Live</b> – drag left to replay the last 24 hours";s.setAttribute("aria-valuetext","Live");}
function show(i){var st=D.steps[i];if(!st){live();return;}var dcp=fig.querySelector("path.dcp");if(dcp)dcp.setAttribute("fill",G);D.slugs.forEach(function(k,j){if(paths[k])paths[k].setAttribute("fill",shade(st.p[j]));});
  clearTimeout(fadeT);[sum,sum2].forEach(function(e){if(e)e.hidden=true;});var w=when(st.t);tag.hidden=false;tag.style.background="#1a4480";tag.querySelector("b").textContent="REPLAY";tag.querySelector("span").textContent=w;lab.innerHTML="<b>Replay</b> – "+w;s.setAttribute("aria-valuetext","Replay, "+w);}
function stop(){clearTimeout(timer);clearInterval(anim);timer=anim=null;}
function back(){stop();timer=setTimeout(function(){if(still){live();return;}
  anim=setInterval(function(){var v=+s.value+1;if(v>=+s.max){stop();live();return;}s.value=v;show(v);},Math.max(25,2500/Math.max(1,s.max-s.value)));},2500);}
s.addEventListener("input",function(){stop();+s.value>=+s.max?live():show(+s.value);});
s.addEventListener("change",function(){if(+s.value<+s.max)back();});
s.addEventListener("pointerdown",stop);
// (Dec 10, owner: "let the replay auto run through the 24 hours in about 20 seconds when first landing. then have it say live")
// (Dec 10, owner: refreshed on his desktop and saw only LIVE - Windows had animations off) the intro plays for everyone: the map
// doesn't move, only its colours change, and any tap stops it
function intro(){if(!D)return;s.value=0;show(0);var n=+s.max;anim=setInterval(function(){var v=+s.value+1;if(v>=n){stop();live();return;}s.value=v;show(v);},Math.max(25,10000/n));}   // (Dec 10, owner: "double its speed") about 10 seconds
document.addEventListener("click",function(ev){if(anim&&ev.target.closest&&ev.target.closest("#ly button")){stop();live();}},true);
fetch("/api/replay").then(function(r){return r.ok?r.json():null;}).then(function(d){if(!d||!d.steps||d.steps.length<4)return;D=d;
  s.max=d.steps.length;s.value=d.steps.length;box.hidden=false;s.setAttribute("aria-valuetext","Live");
  document.querySelector("#rp label span").textContent=when(d.steps[0].t);intro();}).catch(function(){});
})();</script>`;
