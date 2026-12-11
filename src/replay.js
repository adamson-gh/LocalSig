// (Dec 10, owner: "use past data to reconstruct a 24-hour replay ... it should show REPLAY on the map ... as they drag the slider
// it tells them what time they're dragging to ... it should go back to live on its own") the last 24 hours of the archive's county
// readings (outage_county: customers out / customers served), for the home map's slider.
import { COUNTIES } from "./counties.js";
import { slugOfArea } from "./reliability.js";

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

export async function replayData(env, now = new Date()) {
  const since = new Date(now.getTime() - REPLAY_HOURS * 3600e3).toISOString();
  const rows = (await env.DB.prepare("SELECT ts_utc, area, outages, customers FROM outage_county WHERE ts_utc >= ? ORDER BY ts_utc").bind(since).all()).results || [];
  return { hours: REPLAY_HOURS, ...replaySteps(rows) };
}

// The slider under the map, and the script that repaints the counties. Without the script (or with no readings) nothing shows.
// Right end = live. Dragging shows REPLAY and the time on the map; let go, and after a moment it plays forward to now on its own.
export const replayBar = (shades, gray) => `<div id="rp" hidden style="margin:2px 0 6px">
<label for="rp-s" style="display:flex;justify-content:space-between;font-size:13px;color:var(--soft)"><span>24 hours ago</span><span id="rp-l"><b>Live</b> – drag left to replay the last 24 hours</span></label>
<input id="rp-s" type="range" min="0" max="0" step="1" value="0" style="width:100%;accent-color:#1a4480" aria-describedby="rp-l">
</div>
<script>(function(){
var SH=${JSON.stringify(shades.map(x => [x[0] === Infinity ? 1e9 : x[0], x[1]]))},G=${JSON.stringify(gray)};
var box=document.getElementById("rp"),s=document.getElementById("rp-s"),lab=document.getElementById("rp-l"),fig=box.previousElementSibling;
if(!fig||!window.fetch)return;var svg=fig.querySelector("svg"),tag=fig.querySelector(".rp-tag");
var paths={};fig.querySelectorAll("path[data-slug]").forEach(function(p){paths[p.getAttribute("data-slug")]=p;p.setAttribute("data-live",p.getAttribute("fill"));});
var D=null,timer=null,anim=null,still=matchMedia("(prefers-reduced-motion: reduce)").matches;
function shade(v){if(v===null||v===undefined)return G;for(var i=0;i<SH.length;i++)if(v<SH[i][0])return SH[i][1];return SH[SH.length-1][1];}
function when(t){return new Date(t).toLocaleString("en-US",{timeZone:"America/New_York",weekday:"short",hour:"numeric",minute:"2-digit"});}
function live(){s.value=s.max;for(var k in paths)paths[k].setAttribute("fill",paths[k].getAttribute("data-live"));
  if(D){tag.hidden=false;tag.style.background="#00703c";tag.querySelector("b").textContent="LIVE";tag.querySelector("span").textContent="now";}else tag.hidden=true;
  lab.innerHTML="<b>Live</b> – drag left to replay the last 24 hours";s.setAttribute("aria-valuetext","Live");}
function show(i){var st=D.steps[i];if(!st){live();return;}D.slugs.forEach(function(k,j){if(paths[k])paths[k].setAttribute("fill",shade(st.p[j]));});
  var w=when(st.t);tag.hidden=false;tag.style.background="#1a4480";tag.querySelector("b").textContent="REPLAY";tag.querySelector("span").textContent=w;lab.innerHTML="<b>Replay</b> – "+w;s.setAttribute("aria-valuetext","Replay, "+w);}
function stop(){clearTimeout(timer);clearInterval(anim);timer=anim=null;}
function back(){stop();timer=setTimeout(function(){if(still){live();return;}
  anim=setInterval(function(){var v=+s.value+1;if(v>=+s.max){stop();live();return;}s.value=v;show(v);},Math.max(25,2500/Math.max(1,s.max-s.value)));},2500);}
s.addEventListener("input",function(){stop();+s.value>=+s.max?live():show(+s.value);});
s.addEventListener("change",function(){if(+s.value<+s.max)back();});
s.addEventListener("pointerdown",stop);
// (Dec 10, owner: "let the replay auto run through the 24 hours in about 20 seconds when first landing. then have it say live")
// (Dec 10, owner: refreshed on his desktop and saw only LIVE - Windows had animations off) the intro plays for everyone: the map
// doesn't move, only its colours change, and any tap stops it
function intro(){if(!D)return;s.value=0;show(0);var n=+s.max;anim=setInterval(function(){var v=+s.value+1;if(v>=n){stop();live();return;}s.value=v;show(v);},Math.max(40,20000/n));}
document.addEventListener("click",function(ev){if(anim&&ev.target.closest&&ev.target.closest("#ly button")){stop();live();}},true);
fetch("/api/replay").then(function(r){return r.ok?r.json():null;}).then(function(d){if(!d||!d.steps||d.steps.length<4)return;D=d;
  s.max=d.steps.length;s.value=d.steps.length;box.hidden=false;s.setAttribute("aria-valuetext","Live");
  document.querySelector("#rp label span").textContent=when(d.steps[0].t);intro();}).catch(function(){});
})();</script>`;
