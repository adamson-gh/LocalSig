// (Dec 10, owner: "yes to all") map layers on the home page. Three shadings take turns (one at a time, each with its own colours and
// key): Power now (the live outage share, and the 24-hour replay), Reliability (hours without power in notable outages over the
// archive's period) and Cold tonight (tonight's forecast low). Two overlays sit on top of whichever shading is showing: Weather
// alerts (a county under a warning, watch or advisory gets a coloured outline) and Water breaks (open WSSC main breaks and leaks, a
// count on Montgomery and Prince George's). Data: /api/layers, kept 10 minutes. Without the script the map is just Power now.
import { COUNTIES } from "./counties.js";
import { forCounty } from "./signals.js";
import { allReliability, periodText } from "./reliability.js";
import { potholesData } from "./potholes.js";

const mdDay = t => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));

export async function layersData(env, snap, now = Date.now()) {
  const out = { rel: null, cold: null, alerts: {}, water: {}, potholes: null };
  // (Dec 10, owner: "yes") no Potholes layer - only Baltimore City and Montgomery publish reports; the data is kept for news (nuggets.js)
  try {
    const rows = await allReliability(env, "county");
    if (rows.length) out.rel = { period: periodText(rows[0].days || 0), by: Object.fromEntries(rows.map(r => [r.k, r.hours])) };
  } catch (e) {}
  try {
    const day = mdDay(now), by = {};
    for (const r of (await env.DB.prepare("SELECT county, low_f FROM forecast_day f WHERE day = ? AND low_f IS NOT NULL AND issued = (SELECT MAX(issued) FROM forecast_day g WHERE g.county = f.county AND g.day = f.day AND g.low_f IS NOT NULL)").bind(day).all()).results || [])
      by[r.county] = r.low_f;
    if (Object.keys(by).length) out.cold = { day, by, night: nightOf(day), short: nightOf(day, true) };
  } catch (e) {}
  if (snap) for (const c of COUNTIES) {
    const r = forCounty(c.slug, snap);
    const w = (r ? r.signals : []).filter(s => s.kind === "weather" && ["major", "notable", "minor"].includes(s.level));
    if (w.length) out.alerts[c.slug] = { level: w.some(s => s.level === "major") ? "warning" : w.some(s => s.level === "notable") ? "watch" : "advisory", text: w.map(s => s.text).join(" ").slice(0, 200) };
  }
  try {
    for (const r of (await env.DB.prepare("SELECT county, kind, count(*) n FROM water_wo WHERE open = 1 AND county IS NOT NULL GROUP BY county, kind").all()).results || []) {
      const o = out.water[r.county] = out.water[r.county] || { breaks: 0, leaks: 0 };
      o[r.kind === "break" ? "breaks" : "leaks"] += r.n;
    }
  } catch (e) {}
  return out;
}

// One hue per shading; the levels are what a reader can act on. Weather outlines use the status colours, never a shading's hue.
export const REL_STEPS = [[1, "#fde8d4", "under 1 hour"], [4, "#f9c28e", "1 to 4 hours"], [12, "#ef9443", "4 to 12 hours"], [24, "#c75d10", "12 to 24 hours"], [1e9, "#7f3a06", "a day or more"]];
// (Dec 10, owner: "it should be frost warning, not cold temp grading") frost risk from tonight's low, in the levels gardeners use
// (Dec 12, owner: "Ice with C's deep orange for hard freeze") cool cyan for frost and freeze, deep orange where pipes can freeze;
// no frost is a soft green (owner, Dec 12: "make them green instead of black/empty") - fine in light and dark
export const COLD_STEPS = [[29, "#c4521b", "hard freeze (28°F or below)"], [33, "#5fbfd6", "freeze (29 to 32°F)"], [37, "#cdeef6", "frost possible (33 to 36°F)"], [1e9, "#8fcf9c", "no frost (37°F or warmer)"]];
// (Dec 11, owner: "yes") the frost layer names the night it shows - it rolls to the next night at midnight, so "tonight" at 5 AM
// meant the coming night, not the one ending. "2026-12-11" -> "Friday night" (short: "Fri night").
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const nightOf = (day, short = false) => { const d = new Date(String(day) + "T12:00:00Z").getUTCDay(); return Number.isFinite(d) ? (short ? DAYS[d].slice(0, 3) : DAYS[d]) + " night" : "tonight"; };
export const frostOf = low => low === null || low === undefined ? null : low <= 28 ? "hard freeze" : low <= 32 ? "freeze" : low <= 36 ? "frost possible" : "no frost";

export const layersBar = () => `<div id="ly" hidden role="group" aria-label="Map layers" style="margin:8px 0 4px">
<div class="ly-seg" role="group" aria-label="The map shows"><button type="button" class="ly-b" data-m="power" aria-pressed="true">Power now</button><button type="button" class="ly-b" data-m="rel" aria-pressed="false">Reliability</button><button type="button" class="ly-b" data-m="cold" aria-pressed="false">Frost tonight</button></div>
<div class="ly-ov" role="group" aria-label="Add to the map"><button type="button" class="ly-t" data-o="alerts" aria-pressed="false">Weather alerts</button><button type="button" class="ly-t" data-o="water" aria-pressed="false">Water breaks</button></div>
</div><style>#ly button{font:inherit;cursor:pointer;margin:0}
#ly .ly-seg{display:flex;border:2px solid var(--link,#1a4480);border-radius:8px;overflow:hidden}
#ly .ly-seg button{flex:1 1 0;min-width:0;min-height:42px;padding:6px 4px;border:0;border-left:1px solid var(--link,#1a4480);border-radius:0;background:transparent;color:var(--link,#1a4480);font-size:15px;font-weight:700;line-height:1.15}
#ly .ly-seg button:first-child{border-left:0}#ly .ly-seg button[aria-pressed=true]{background:#1a4480;color:#fff}
#ly .ly-ov{display:flex;gap:8px;margin-top:8px}#ly .ly-ov button{flex:1 1 0;min-width:0;min-height:38px;padding:4px 10px;border:1.5px solid var(--link,#1a4480);border-radius:999px;background:transparent;color:var(--link,#1a4480);font-size:14px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:7px}
#ly .ly-ov button::before{content:"";width:13px;height:13px;flex:none;border:2px solid currentColor;border-radius:3px;box-sizing:border-box}
#ly .ly-ov button[aria-pressed=true]{background:#1a4480;border-color:#1a4480;color:#fff}#ly .ly-ov button[aria-pressed=true]::before{background:#fff;box-shadow:inset 0 0 0 2px #1a4480}</style>`;   // (Dec 12, owner: "a variety of sizes ... neater and a bit more compact") one even row for what the map shows, a row of add-ons below


export const layersScript = powerKey => `<script>(function(){
var bar=document.getElementById("ly");if(!bar||!window.fetch)return;var fig=bar.nextElementSibling;while(fig&&fig.tagName!=="FIGURE")fig=fig.nextElementSibling;if(!fig)return;
var svg=fig.querySelector("svg"),cap=fig.querySelector("figcaption"),note=fig.parentNode.querySelector(".ly-note"),rp=document.getElementById("rp");
var paths={};fig.querySelectorAll("path[data-slug]").forEach(function(p){paths[p.getAttribute("data-slug")]=p;if(!p.getAttribute("data-live"))p.setAttribute("data-live",p.getAttribute("fill"));p.setAttribute("data-ttl",(p.querySelector("title")||{}).textContent||"");});
var REL=${JSON.stringify(REL_STEPS)},COLD=${JSON.stringify(COLD_STEPS)},PK=cap.innerHTML,PN=note?note.textContent:"",D=null,mode="power",on={alerts:false,water:false,potholes:false};
var NAMES=${JSON.stringify(Object.fromEntries(COUNTIES.map(c => [c.slug, c.name])))},GRAY="#c9ccd0";
function step(S,v){if(v===null||v===undefined)return GRAY;for(var i=0;i<S.length;i++)if(v<S[i][0])return S[i][1];return S[S.length-1][1];}
function key(S,extra){return S.map(function(x){return '<span style="display:inline-flex;align-items:center;gap:5px"><i style="width:14px;height:14px;border-radius:2px;background:'+x[1]+';border:1px solid #c6cace"></i>'+x[2]+'</span>';}).join("")+(extra||"");}
var NOD='<span style="display:inline-flex;align-items:center;gap:5px"><i style="width:14px;height:14px;border-radius:2px;background:'+GRAY+';border:1px solid #c6cace"></i>no reading</span>';
function ttl(k,t){var p=paths[k];var e=p.querySelector("title");if(e)e.textContent=t;if(p.parentNode)p.parentNode.setAttribute("aria-label",t);}
function paint(){var dcp=fig.querySelector("path.dcp");if(dcp){dcp.style.fill="";dcp.setAttribute("fill",mode==="power"?dcp.getAttribute("data-live"):GRAY);}${"" /* (Dec 14) the District has only live outages so far */}
for(var k in paths){var p=paths[k];
 if(mode==="power"){p.style.fill="";p.setAttribute("fill",p.getAttribute("data-live"));ttl(k,p.getAttribute("data-ttl"));}
 else if(mode==="rel"){var h=D.rel?D.rel.by[k]:null;h=(h===undefined&&D.rel)?0:h;p.style.fill="";p.setAttribute("fill",step(REL,h));ttl(k,NAMES[k]+": "+(h===null||h===undefined?"no reading":h+" hours without power in notable outages, "+D.rel.period));}
 else{var c=D.cold?D.cold.by[k]:null,f=step(COLD,c);p.setAttribute("fill",f.indexOf("var(")===0?"#f0f0f0":f);p.style.fill=f;ttl(k,NAMES[k]+": "+(c===null||c===undefined?"no forecast":(c<=28?"hard freeze":c<=32?"freeze":c<=36?"frost possible":"no frost")+" "+(D.cold.night||"tonight")+" (low "+c+"°F)"));}
 var a=on.alerts&&D.alerts[k];p.setAttribute("stroke",a?(a.level==="warning"?"#b50909":a.level==="watch"?"#c05600":"#565c65"):"#fff");p.setAttribute("stroke-width",a?3:1.2);
 if(a){var e=p.querySelector("title");if(e)e.textContent+=" · Weather "+a.level+": "+a.text;}}
 if(on.alerts){var n=0;for(var j in paths)if(D.alerts[j]){svg.appendChild(paths[j].parentNode);n++;}}
 var cl=svg.querySelector(".cl");if(cl)svg.appendChild(cl);   // (Dec 12, owner: a county name vanished under the weather-alert outline) names stay on top
 var old=svg.querySelectorAll(".ly-w");old.forEach(function(x){x.remove();});
 if(on.water)for(var w in D.water){var q=paths[w];if(!q)continue;var bb=q.getBBox(),t=D.water[w].breaks+D.water[w].leaks;if(!t)continue;
  var g=document.createElementNS("http://www.w3.org/2000/svg","g");g.setAttribute("class","ly-w");g.setAttribute("pointer-events","none");
  var cx=bb.x+bb.width/2,cy=bb.y+bb.height/2;g.innerHTML='<circle cx="'+cx+'" cy="'+cy+'" r="20" fill="#fff" stroke="#005ea2" stroke-width="2.5"/><text x="'+cx+'" y="'+cy+'" text-anchor="middle" dominant-baseline="central" font-size="18" font-weight="700" fill="#005ea2">'+t+'</text>';svg.appendChild(g);}
 svg.querySelectorAll(".ly-p").forEach(function(x){x.remove();});
 if(on.potholes&&D.potholes){var pg=document.createElementNS("http://www.w3.org/2000/svg","g");pg.setAttribute("class","ly-p");var h="";
  D.potholes.dots.forEach(function(d){h+='<circle cx="'+d[0]+'" cy="'+d[1]+'" r="4.5" fill="#1b1b1b" stroke="#fff" stroke-width="1.5"><title>Pothole reported '+d[3]+(d[2]?' - '+d[2].replace(/[<&]/g,""):"")+'</title></circle>';});
  for(var pk in D.potholes.counts){var pq=paths[pk];if(!pq)continue;var pb=pq.getBBox(),px=pb.x+pb.width/2-24,py=pb.y+pb.height/2+14;
   h+='<g pointer-events="none"><rect x="'+px+'" y="'+py+'" width="30" height="24" rx="4" fill="#3d4551"/><text x="'+(px+15)+'" y="'+(py+12)+'" text-anchor="middle" dominant-baseline="central" font-size="15" font-weight="700" fill="#fff">'+D.potholes.counts[pk]+'</text></g>';}
  pg.innerHTML=h;svg.appendChild(pg);}
 var ex="";if(on.alerts)ex+='<span style="display:inline-flex;align-items:center;gap:5px"><i style="width:14px;height:14px;border:3px solid #b50909;border-radius:2px"></i>warning</span><span style="display:inline-flex;align-items:center;gap:5px"><i style="width:14px;height:14px;border:3px solid #c05600;border-radius:2px"></i>watch</span><span style="display:inline-flex;align-items:center;gap:5px"><i style="width:14px;height:14px;border:3px solid #565c65;border-radius:2px"></i>advisory</span>';
 if(on.water)ex+='<span style="display:inline-flex;align-items:center;gap:5px"><i style="width:14px;height:14px;border:2px solid #005ea2;border-radius:50%;background:#fff"></i>number of open water main breaks and leaks (WSSC)</span>';
 if(on.potholes&&D.potholes)ex+='<span style="display:inline-flex;align-items:center;gap:5px"><i style="width:10px;height:10px;border-radius:50%;background:#1b1b1b;border:2px solid #fff;box-shadow:0 0 0 1px #1b1b1b"></i>open pothole report (Baltimore City)</span><span style="display:inline-flex;align-items:center;gap:5px"><i style="width:16px;height:12px;border-radius:3px;background:#3d4551"></i>open pothole reports by county (no street given)</span>';
 cap.innerHTML=(mode==="power"?PK:mode==="rel"?key(REL,NOD):key(COLD,NOD))+ex;
 if(note)note.innerHTML=mode==="power"?PN:mode==="rel"?"Hours each county spent in notable outages (1% of customers or 1,000 out), "+(D.rel?D.rel.period:"")+", from Local Signals' archive. Tap a county for its full report.":"Frost risk "+(D.cold&&D.cold.night||"tonight")+", from the National Weather Service's forecast low. Frost possible: cover tender plants. Freeze: bring potted plants in and drain outdoor hoses. Hard freeze: protect pipes too. <a href='/alerts#frost'>Get an email before the first frost</a>.";
 if(rp)rp.style.display=mode==="power"?"":"none";var tg=fig.querySelector(".rp-tag");if(tg)tg.style.visibility=mode==="power"?"":"hidden";}   // (Dec 10, owner: "the card could stay on all layers")
bar.addEventListener("click",function(ev){var b=ev.target.closest("button");if(!b||!D)return;
 if(b.dataset.m){if(mode==="power"&&b.dataset.m!=="power"&&rp){var s=document.getElementById("rp-s");if(s&&+s.value<+s.max){s.value=s.max;s.dispatchEvent(new Event("input"));}}
  mode=b.dataset.m;bar.querySelectorAll(".ly-b").forEach(function(x){x.setAttribute("aria-pressed",String(x===b));});}
 else{on[b.dataset.o]=!on[b.dataset.o];b.setAttribute("aria-pressed",String(on[b.dataset.o]));}paint();});
fetch("/api/layers").then(function(r){return r.ok?r.json():null;}).then(function(d){if(!d)return;D=d;
 if(!d.rel)bar.querySelector('[data-m=rel]').remove();if(!d.cold)bar.querySelector('[data-m=cold]').remove();else if(d.cold.short)bar.querySelector('[data-m=cold]').textContent='Frost '+d.cold.short;
 if(!Object.keys(d.water).length)bar.querySelector('[data-o=water]').remove();

 var a=Object.keys(d.alerts).length,ab=bar.querySelector('[data-o=alerts]');if(!a)ab.remove();   // (Dec 12, owner) no count on the button - turning it on shows them
 var ov=bar.querySelector(".ly-ov");if(ov&&!ov.querySelector("button"))ov.remove();bar.hidden=false;bar.style.display="block";}).catch(function(){});
})();</script>`;
