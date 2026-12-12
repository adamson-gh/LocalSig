import { ART } from "./products.js";
import { POWER_BY_COUNTY, lineOf } from "./free_ways.js";
import { periodText, rankText, hrsText, EARLY_NOTE } from "./reliability.js";
// (Dec 9, 2026, owner: "forget the selling angle for a minute, how can we use the data to make life better for the individual person?"
// -> "all of them") Five short guides for the moments people are in: is it just me, your options when outages keep happening (with the
// free outage record as proof), help with the bill, households that depend on power, and where to go in a long outage. Facts only,
// from the agencies themselves, checked on CHECKED - re-check numbers and programs when you touch this file (docs/SOP.md).
export const CHECKED = "December 9, 2026";
const PSC_CAD = { phone: "410-767-8028", tollFree: "1-800-492-0474", hours: "weekdays 9 a.m. to 4 p.m.", url: "https://psc.maryland.gov/get-help/" };
const DHS_ENERGY = { phone: "1-800-332-6347", apply: "https://MarylandBenefits.gov", url: "https://dhs.maryland.gov/office-of-home-energy-programs/" };
const WARMING_LIST = "https://health.maryland.gov/preparedness/Pages/Warming-Center-Contact-List-2026.aspx";
// counties' own lines for warming centers and shelter, from the Maryland Department of Health's list (WARMING_LIST); others: the list
export const COUNTY_LINES = {
  montgomery: "Call 311. Daytime warming centers: 240-907-2688. Emergency shelter: 240-777-4000.",
  "prince-georges": "Warming centers: 301-883-7879. Overnight shelter hotline: 1-888-731-0999.",
  frederick: "Shelters and warming centers: 301-600-1029 (press 9).",
};
export const GUIDES = [
  { slug: "just-me", title: "Power out, but the map shows nothing?", short: "Is it just me?" },
  { slug: "rights", title: "Outages keep happening: your options", short: "Your options" },
  { slug: "bill", title: "Help with your electric bill", short: "Bill help" },
  { slug: "medical", title: "When someone at home depends on power", short: "Medical equipment" },
  { slug: "long-outage", title: "A long outage: where to go", short: "Long outages" },
];
// (Dec 11, owner: "get rid of #4 ... instead put an ad", then "changing the ad from the bluetti to the overall be prepared page")
// a box after the steps, never inside them (selling rule 1), sending people to Be ready, where the free ways come first (rule 2)
// and the calculator finds the right size. Not a paid link itself, so no label. 15px above it: 25% more than the 12px gap before.
function rightsAd(origin, zip = "", { title = "Make the next outage easier", text = "Two quick taps show how much backup power would keep your phone, fridge or medical device running.", button = "Plan for the next one" } = {}) {
  // (Dec 11, owner: "the right half ... looks sparse, unbalanced") a drawing, the words and the button side by side on a wide
  // screen, in a light navy band; stacked on a phone with a full-width button. The drawing is Be ready's own small power station.
  return `<style>.rb{display:flex;align-items:center;gap:18px;margin:15px 0 12px;padding:16px 18px;background:var(--tint);border:1px solid var(--tintline);border-left:4px solid var(--link);border-radius:8px}.rb svg{width:64px;height:64px;flex:none}.rb .tx{flex:1;min-width:0}.rb .tx b{display:block;font-size:17px;margin-bottom:2px}.rb .tx p{margin:0;color:var(--soft)}.rb a{flex:none;display:inline-block;font-weight:700;background:#1a4480;color:#fff;border-radius:6px;padding:10px 16px;min-height:44px;line-height:24px;text-decoration:none;box-sizing:border-box;text-align:center}@media (max-width:600px){.rb{flex-wrap:wrap;gap:12px}.rb svg{width:52px;height:52px}.rb .tx{flex:1 1 60%}.rb a{width:100%}}</style>
<div class="rb ad"><svg viewBox="0 0 72 72" fill="none" stroke="#1a4480" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART["jackery-1000-v2"]}</svg>
<div class="tx"><b>${title}</b><p>${text}</p></div>
<a href="${origin}/ready${zip ? "?zip=" + zip : ""}">${button}</a></div>`;
}
const tel = n => `<a href="tel:${n.replace(/[^\d]/g, "")}">${n}</a>`;

export function guideBody(slug, origin, esc, { county = "", zip = "", place = "", rel = null } = {}) {
  const src = (t, u) => `<a href="${u}" rel="noopener">${esc(t)}</a>`;
  const back = `<p class="src">Checked ${CHECKED}. <a href="${origin}/help">All guides</a> · <a href="${origin}/">Check your ZIP code</a></p>`;
  switch (slug) {
    case "just-me": {
      // (Dec 12, owner: "yes") with ?zip=: the county's power company numbers in the report step; a step for outages that keep
      // happening (to Too many outages? for that ZIP); room between steps; the Be ready box after the free steps (selling rule 1)
      const cos = (POWER_BY_COUNTY[county] || []).map(c => `${esc(c)}: <a style="white-space:nowrap" href="tel:${lineOf(c, county).replace(/[^\d]/g, "")}">${lineOf(c, county)}</a>`);
      const zq = zip ? "?zip=" + esc(zip) : "";
      return `<h1>Power out, but the map shows nothing?</h1>
<p class="sub">The map shows outages the power company knows about, read every 15 minutes. A fresh outage, or one that's just your home, may not be on it yet.</p>
<ol class="steps roomy"><li><b>Look outside.</b> Are neighbors' lights and streetlights out too? If they are, it's the area - report it anyway; the company counts reports to find the problem.</li>
<li><b>If it's only your home, check your breaker panel.</b> A tripped main breaker or a few tripped breakers can look like an outage. Reset a breaker once; if it trips again, leave it off and call an electrician.</li>
<li><b>Still out? Report it to your power company.</b> By phone, app or its outage map - don't assume someone else has. Your report is what puts your home on the map.${cos.length ? `<br>${cos.join(" · ")}${cos.length > 1 ? " - yours is on your bill." : ""}` : ""}</li>
<li><b>Lights blinked but came back?</b> That's usually the company's equipment clearing a brief fault (a branch, an animal) and switching back on. One blink is normal.</li>
<li><b>Does this keep happening?</b> Outages or blinks again and again aren't something to live with. <a href="${origin}/help/rights${zq}">See your options${zip ? " for ZIP " + esc(zip) : ""}</a> - ${zip ? "this ZIP's" : "your ZIP's"} outage numbers, a printable record, and who to complain to.</li>
<li><b>See a wire down?</b> Stay far away and keep others away - treat it as live - and call your power company or 911.</li></ol>
${rightsAd(origin, zip, { title: "Keep your phone, Wi-Fi and fridge running next time", text: "Your own backup power, sized for your home - two quick taps show how much you'd need." })}
${back}`;
    }
    case "rights": {
      // (Dec 11, owner: "apply the same standard to the outages keep happening options") with ?zip=: the ZIP's own numbers up top,
      // the county's power companies to call, a direct link to its printable record, and Be ready for that ZIP
      const where = zip ? `ZIP ${esc(zip)}${place ? " (" + esc(place) + ")" : ""}` : "";
      const n = rel ? Number(rel.outages) || 0 : 0;
      const mine = where && rel ? `<div class="card"><b>${where}:</b> ${n ? `${n} outage${n === 1 ? "" : "s"} ${esc(periodText(Number(rel.days) || 0))}, about ${esc(hrsText(Number(rel.hours) || 0))} without power in all. ` : ""}${esc(rankText(rel.better_outages_pct, n, "ZIP codes", "outages"))}.${Number(rel.days) < 60 ? " " + EARLY_NOTE : ""}</div>` : "";
      const cos = (POWER_BY_COUNTY[county] || []).map(c => `${esc(c)}: <a style="white-space:nowrap" href="tel:${lineOf(c, county).replace(/[^\d]/g, "")}">${lineOf(c, county)}</a>`);
      return `<h1>Outages keep happening: your options</h1>
<p class="sub">Maryland's Public Service Commission sets reliability standards for each power company and handles complaints about them.</p>
${mine}<ol class="steps roomy"><li><b>Start with your power company.</b> Tell them how often and how long you've lost power. Write down the date and who you spoke to. The Commission asks you to give the company a chance first.${cos.length ? ` ${cos.join(" · ")}${cos.length > 1 ? " - yours is on your bill." : ""}` : ""}</li>
<li><b>Bring proof.</b> ${zip ? `<a href="${origin}/evidence/${esc(zip)}">The printable outage record for ${where}</a>` : `Your ZIP code's printable outage record on Local Signals`} lists each outage - when it started, when it ended, how many were out - from the State's own readings.${zip ? "" : ` Find it on your ZIP's page under "printable outage record".`}</li>
<li><b>Not resolved? File a complaint with the Commission's Consumer Affairs Division</b> File <a href="${PSC_CAD.url}" rel="noopener">online</a>, or call ${tel(PSC_CAD.phone)} (toll free ${tel(PSC_CAD.tollFree)}), ${PSC_CAD.hours}</li></ol>${rightsAd(origin, zip)}
<p class="src">Sources: ${src("Maryland Public Service Commission - Get help", PSC_CAD.url)} · ${src("Office of People's Counsel - How to file a complaint", "https://opc.maryland.gov/Get-Help/Filing-a-Complaint")}</p>${back}`;
    }
    case "bill": return `<h1>Help with your electric bill</h1>
<p class="sub">Maryland's Office of Home Energy Programs helps households with heating and electric bills, and with past-due amounts. It's year-round, it's based on income, and you don't need a shut-off notice to apply.</p>
<ul class="steps"><li><b>Apply</b> at ${src("MarylandBenefits.gov", DHS_ENERGY.apply)} or call the Maryland Department of Human Services at ${tel(DHS_ENERGY.phone)}.</li>
<li><b>Apply before a shut-off notice if you can</b> - help reaches your account sooner.</li>
<li><b>Ask your power company</b> about payment plans and its own assistance programs.</li></ul>
<p class="src">Programs include the Maryland Energy Assistance Program (heating), the Electric Universal Service Program (electric bills) and arrearage help (past-due bills). Source: ${src("Office of Home Energy Programs", DHS_ENERGY.url)}. Prices: <a href="${origin}/prices">Maryland electricity prices by month</a>.</p>${back}`;
    case "medical": return `<h1>When someone at home depends on power</h1>
<p class="sub">Oxygen, a ventilator, a powered wheelchair, medicine that must stay cold: an outage is a bigger deal. A little planning helps.</p>
<ol class="steps"><li><b>File a medical certification with your power company.</b> A doctor, nurse practitioner or physician assistant signs the Public Service Commission's form. It lets the company know, and it can pause a shut-off for unpaid bills for up to 30 days at a time. It doesn't put your home first in line when an outage is being fixed - so plan for outages too.</li>
<li><b>Have a backup plan for the device:</b> how long its battery lasts, a charged spare or a power station, and where you'd go if the outage runs long.</li>
<li><b>Get an alert for your ZIP code</b> so you know the moment the power's out nearby, and when it's back: <a href="${origin}/alerts">Local Signals alerts</a>.</li>
<li><b>If the outage runs long,</b> counties open warming and cooling centers, and people have charged medical devices at them and at fire stations. See <a href="${origin}/help/long-outage">where to go</a>. In an emergency, call 911.</li></ol>
<p class="src">Source: ${src("Maryland regulation on serious illness and life-support equipment (COMAR 20.31.03.01)", "https://www.law.cornell.edu/regulations/maryland/COMAR-20-31-03-01")}. Ask your power company for the form.</p>${back}`;
    case "long-outage": return `<h1>A long outage: where to go</h1>
<p class="sub">When it's very cold or very hot and the power is out for a while, counties open warming and cooling centers - usually recreation centers, senior centers and libraries.</p>
${county && COUNTY_LINES[county] ? `<div class="card"><b>Your county:</b> ${esc(COUNTY_LINES[county])}</div>` : ""}
<ul class="steps"><li><b>Montgomery County:</b> ${esc(COUNTY_LINES.montgomery)}</li><li><b>Prince George's County:</b> ${esc(COUNTY_LINES["prince-georges"])}</li><li><b>Frederick County:</b> ${esc(COUNTY_LINES.frederick)}</li>
<li><b>Every other county:</b> the ${src("Maryland Department of Health's list of local warming-center contacts", WARMING_LIST)}.</li></ul>
<p>Before you go: bring phone chargers, medicines and anything a medical device needs. Never run a generator, grill or camp stove indoors or in a garage.</p>
<p class="src">Source: ${src("Maryland Department of Health - local warming center contacts", WARMING_LIST)}. Centers open when the county activates them; call first.</p>${back}`;
  }
  return null;
}
export function helpHub(origin, esc) {
  return `<h1>Help</h1><p class="sub">Short guides for the moments people are in, from the agencies themselves.</p>
${GUIDES.map(g => `<div class="card"><a href="${origin}/help/${g.slug}"><b>${esc(g.title)}</b></a></div>`).join("")}<p class="src">Checked ${CHECKED}.</p>`;
}
