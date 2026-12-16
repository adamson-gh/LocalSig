// (Dec 12, 2026, owner: "research why they rose and track it automatically and well enough to inform our visitors of something
// noteworthy and relevant possibly even action steps ... ways to pay less could also lead to solar") the analysis on /prices.
// Automatic: every number and every "notable" line is worked out from the EIA months already saved (priceFacts, notable), each
// time the page is drawn, so a new month changes the page with no one touching it. Dated: EVENTS are the scheduled things that
// move Maryland bills (auctions, rate decisions, supply price resets), each with its source; the page shows the ones still ahead
// and the latest ones behind, by today's date. Keep at least two ahead - test/test_price_watch.mjs warns when they run out.
const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const mName = m => MON[+m.slice(5, 7) - 1] + " " + m.slice(0, 4);
const c1 = c => (Math.round(c * 10) / 10).toFixed(1);
export const TYPICAL_KWH = 900;   // the OPC's example home ("a customer who uses an average of 900 kWh per month", BGE guide, Aug 2026)

/** Pure: the saved EIA rows -> the facts the analysis says. null without Maryland data. */
export function priceFacts(rows) {
  const md = new Map(), us = new Map();
  for (const r of rows || []) (r.area === "MD" ? md : r.area === "US" ? us : new Map()).set(r.month, Number(r.cents));
  const months = [...md.keys()].sort();
  if (!months.length) return null;
  const last = months[months.length - 1], cents = md.get(last);
  const back = n => { const d = new Date(Date.UTC(+last.slice(0, 4), +last.slice(5, 7) - 1 - n, 1)); return d.toISOString().slice(0, 7); };
  const pct = (a, b) => Number.isFinite(a) && Number.isFinite(b) && b ? Math.round((a / b - 1) * 1000) / 10 : null;
  const y1 = back(12), y2 = back(24), m1 = back(1);
  const max = months.reduce((a, m) => md.get(m) > md.get(a) ? m : a, months[0]);
  const prevMax = months.slice(0, -1).reduce((a, m) => a === null || md.get(m) > md.get(a) ? m : a, null);
  const gapNow = Number.isFinite(us.get(last)) ? cents - us.get(last) : null, gapThen = Number.isFinite(us.get(y1)) && Number.isFinite(md.get(y1)) ? md.get(y1) - us.get(y1) : null;
  const from2 = md.has(y2) ? y2 : months[0];
  return {
    month: last, cents, us: us.get(last) ?? null, first: months[0],
    yoy: pct(cents, md.get(y1)), mom: pct(cents, md.get(m1)),
    two: { month: from2, cents: md.get(from2), pct: pct(cents, md.get(from2)) },
    gap: gapNow === null ? null : { cents: Math.round(gapNow * 10) / 10, pct: pct(cents, us.get(last)), was: gapThen === null ? null : Math.round(gapThen * 10) / 10 },
    record: { month: max, cents: md.get(max), isLatest: max === last && prevMax !== null && cents > md.get(prevMax) },
    bill: { now: Math.round(TYPICAL_KWH * cents / 100), then: Math.round(TYPICAL_KWH * md.get(from2) / 100) },
  };
}

/** Pure: what's worth telling a visitor this month, most important first - a record, a big year-over-year rise, a jump from the
 *  month before, the gap with the U.S. widening, or prices easing. Each { level: "up"|"down", text }. */
export function notable(f) {
  if (!f) return [];
  const out = [];
  if (f.record.isLatest) out.push({ level: "up", text: `A new high: ${c1(f.cents)}¢ per kilowatt-hour in ${mName(f.month)}, the most Maryland homes have paid since Local Signals' records begin (${mName(f.first)}).` });
  if (f.yoy !== null && f.yoy >= 8) out.push({ level: "up", text: `Up ${Math.round(f.yoy)}% from a year earlier - well above the usual yearly rise.` });
  if (f.mom !== null && f.mom >= 5) out.push({ level: "up", text: `Up ${Math.round(f.mom)}% from the month before.` });
  if (f.gap && f.gap.was !== null && f.gap.cents - f.gap.was >= 0.8) out.push({ level: "up", text: `Maryland's gap over the U.S. average grew to ${c1(f.gap.cents)}¢ from ${c1(f.gap.was)}¢ a year earlier.` });
  if (f.yoy !== null && f.yoy <= -3) out.push({ level: "down", text: `Down ${Math.abs(Math.round(f.yoy))}% from a year earlier.` });
  return out;
}

// The dated things that move Maryland bills. date: when it takes effect or is expected (first of the month when only the month
// is known); when: how to say it if the exact day isn't known. Sources are the agencies' own pages where there is one.
const OPC_BGE = "https://opc.maryland.gov/Consumer-Learning/Utility-Rates-and-Basics/BGE";
const PJM_2728 = "https://insidelines.pjm.com/pjm-auction-procures-134479-mw-of-generation-resources/";
const PJM_2829 = "https://insidelines.pjm.com/pjm-capacity-auction-procures-138318-mw-of-generation-resources-as-work-continues-to-address-growing-electricity-demand/";
export const EVENTS = [
  { date: "2025-06-01", title: "Power-plant capacity costs jump more than 800%", text: "PJM's auction for June 2025 to May 2026 cleared at $269.92 per megawatt-day, up from $28.92 - the main reason bills rose from mid-2025. BGE spread its share over fall and spring.", src: "https://www.utilitydive.com/news/maryland-bge-pepco-electricity-bill-pjm-capacity-auction-opc-ratepayer/724319/", srcName: "Utility Dive" },
  { date: "2026-06-01", title: "Capacity costs at the cap: $329.17", text: "The June 2026 to May 2027 auction hit its price cap, about 22% above the year before.", src: "https://conduitstreet.mdcounties.org/2025/07/24/pjm-auction-maxes-out-maryland-faces-higher-energy-costs-again/", srcName: "Maryland Association of Counties" },
  { date: "2026-08-28", title: "Pepco delivery rates up about $3.94 a month", text: "The PSC approved about $51 million of Pepco's $120 million request.", src: "https://opc.maryland.gov/Consumer-Learning/Utility-Bill-Basics/Pepco", srcName: "Office of People's Counsel" },
  { date: "2027-01-15", when: "Early 2027", title: "Decision on BGE's delivery-rate request", text: "BGE asked for $156.1 million, about $8 a month for an average home; the People's Counsel says rates should go down $43.9 million instead. BGE customers can comment to the PSC.", src: OPC_BGE, srcName: "Office of People's Counsel" },
  { date: "2027-02-01", when: "February 2027", title: "Extra capacity auction for 2027-28", text: "PJM buys more capacity after the region fell short of its reliability target in the main auction.", src: PJM_2728, srcName: "PJM" },
  { date: "2027-06-01", title: "Capacity costs stay at a record $333.44", text: "The June 2027 to May 2028 auction cleared at its cap again - about the same as this year, so little change on bills. Nearly all the growth in demand was data centers.", src: PJM_2728, srcName: "PJM" },
  { date: "2028-06-01", title: "Capacity costs at $325, the cap", text: "The June 2028 to May 2029 auction cleared at its cap, slightly lower - capacity costs stay high through May 2029.", src: PJM_2829, srcName: "PJM" },
];
const sosEvents = year => [
  { date: `${year}-06-01`, title: "New supply prices start", text: "The utilities' standard supply price (Standard Offer Service) resets for BGE, Pepco, Delmarva Power and Potomac Edison customers.", src: "https://www.psc.state.md.us/electricity/standard-offer-service", srcName: "Maryland PSC", auto: true },
  { date: `${year}-10-01`, title: "Supply prices reset again", text: "BGE, Pepco and Delmarva Power customers' standard supply price changes for the winter.", src: "https://www.psc.state.md.us/electricity/standard-offer-service", srcName: "Maryland PSC", auto: true },
];
/** The events around `now`: { ahead: next 4, behind: latest 3 }. The supply-price resets are added for every year automatically. */
export function eventsAround(now = Date.now(), list = EVENTS) {
  const y = new Date(now).getUTCFullYear(), today = new Date(now).toISOString().slice(0, 10);
  const all = [...list, ...sosEvents(y - 1), ...sosEvents(y), ...sosEvents(y + 1)].sort((a, b) => a.date.localeCompare(b.date));
  return { ahead: all.filter(e => e.date > today).slice(0, 4), behind: all.filter(e => e.date <= today && !e.auto).slice(-3).reverse() };
}
const dayText = e => e.when || `${MON[+e.date.slice(5, 7) - 1]} ${+e.date.slice(8, 10)}, ${e.date.slice(0, 4)}`;

/** The analysis block for /prices (above the chart). */
export function analysisHtml(origin, rows, esc, now = Date.now()) {
  const f = priceFacts(rows);
  if (!f) return "";
  const n = notable(f), ev = eventsAround(now);
  const tile = (big, small) => `<div><b>${big}</b><span>${small}</span></div>`;
  const a = (u, t) => `<a href="${esc(u)}" rel="noopener">${esc(t)}</a>`;
  return `<style>.pw-t{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:12px 0}.pw-t div{background:var(--band);border-radius:10px;padding:12px}.pw-t b{display:block;font-size:26px;font-weight:800;line-height:1.1}.pw-t span{font-size:14px;color:var(--soft)}
.pw-n{border:2px solid var(--link);border-radius:10px;padding:12px 14px;margin:12px 0}.pw-n p{margin:4px 0 0}.pw-k{margin:0;font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--link)}
.pw-e{list-style:none;padding:0;margin:8px 0;display:flex;flex-direction:column;gap:10px}.pw-e li{border-left:3px solid var(--line);padding-left:12px}.pw-e b{display:block}.pw-e small{color:var(--soft);font-size:13px}
.pw-m{padding-left:22px}.pw-m li{margin:0 0 10px}.pw-m li b:first-child{display:block}
.pw-help{background:var(--tint);border:1px solid var(--tintline);border-radius:10px;padding:12px 14px;margin:14px 0}.pw-help p{margin:0}
.pw-more{border:1px solid var(--line);border-radius:10px;margin:10px 0;background:var(--bg)}.pw-more>summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px 16px;min-height:48px;font-weight:700;color:var(--ink)}.pw-more>summary::-webkit-details-marker{display:none}.pw-more>summary::after{content:"+";font-size:22px;line-height:1;color:var(--link)}.pw-more[open]>summary::after{content:"−"}.pw-more>summary small{display:block;font-weight:400;color:var(--mute);font-size:14px}.pw-more>div{padding:0 16px 14px}.pw-more h3{font-size:17px;margin:14px 0 6px}</style>
<div class="pw-t num">${tile(`${c1(f.cents)}¢`, `per kWh in Maryland, ${esc(mName(f.month))}`)}${f.two.pct !== null ? tile(`${f.two.pct > 0 ? "+" : ""}${Math.round(f.two.pct)}%`, `since ${esc(mName(f.two.month))}`) : ""}${f.gap ? tile(`${Math.round(f.gap.pct)}%`, "above the U.S. average") : ""}</div>
<p><b>Your bill:</b> a home using ${TYPICAL_KWH} kWh a month pays about <b>$${f.bill.now}</b> at today's average price, against about $${f.bill.then} in ${esc(mName(f.two.month))} - <b>$${f.bill.now - f.bill.then} a month more</b>, or about $${(f.bill.now - f.bill.then) * 12} a year. <span class="src">Average prices include every charge on the bill; yours depends on your utility and how much you use.</span></p>
<div class="pw-help"><p><b>Bills hard to pay?</b> <a href="${origin}/help/bill">Energy assistance and payment plans</a> — free, and worth asking about before a shut-off notice.</p></div>
<!--more-->
<details class="pw-more"><summary><span>Why prices rose<small>Grid capacity costs, delivery rates, plants kept open</small></span></summary><div>
${n.length ? `<div class="pw-n"><p class="pw-k">Notable this month</p>${n.map(x => `<p>${esc(x.text)}</p>`).join("")}</div>` : ""}
<ol class="steps roomy">
<li><b>Power-plant "capacity" costs.</b> Every utility pays the region's grid operator, PJM, to keep enough power plants ready for the hottest and coldest days. That price jumped more than 800% for June 2025 on, and the last three auctions have all hit the price cap. Data centers drive much of the new demand - nearly 5,100 of the 5,250 megawatts added in the latest auction. Capacity costs stay near these levels through May 2029. ${a(PJM_2728, "PJM")} · ${a("https://opc.maryland.gov/Rising-Fall-Electricity-Rates", "Office of People's Counsel")}</li>
<li><b>Delivery rates.</b> The utilities' own charges for poles, wires and crews keep rising: Pepco got about $3.94 a month more in August 2026, and BGE has asked for about $8 more, with a decision expected early 2027. ${a(OPC_BGE, "Office of People's Counsel")}</li>
<li><b>Keeping old plants open.</b> Two Baltimore-area power plants that planned to close (Brandon Shores and Wagner) are being paid to keep running for grid reliability - a "reliability must-run" charge on BGE-area bills. ${a("https://content.govdelivery.com/accounts/MDOPC/bulletins/3aec966", "Office of People's Counsel")}</li></ol>
</div></details>
<details class="pw-more"><summary><span>Coming up<small>Rate decisions and auctions on the calendar</small></span></summary><div>
${ev.ahead.length ? `<ul class="pw-e">${ev.ahead.map(e => `<li><small>${esc(dayText(e))}</small><b>${esc(e.title)}</b>${esc(e.text)} <small>${a(e.src, e.srcName)}</small></li>`).join("")}</ul>` : `<p class="src">Nothing scheduled that Local Signals tracks.</p>`}
${ev.behind.length ? `<h3>What already happened</h3><ul class="pw-e">${ev.behind.map(e => `<li><small>${esc(dayText(e))}</small><b>${esc(e.title)}</b>${esc(e.text)} <small>${a(e.src, e.srcName)}</small></li>`).join("")}</ul>` : ""}
</div></details>
<details class="pw-more"><summary><span>Ways to lower your bill<small>Supplier check, budget billing, rebates, solar</small></span></summary><div>
<ol class="pw-m">
<li><b>Check who supplies your power.</b> Your bill shows the utility's "price to compare." If you buy from a separate supplier, compare its rate with that every few months - supplier rates often run higher. ${a("https://www.mdelectricchoice.com/", "Maryland Electric Choice (PSC)")}</li>
<li><b>Ask about budget billing.</b> It evens out the big winter, summer and fall-spring swings into one steady amount, so a capacity-cost month doesn't land all at once.</li>
<li><b>Use less in the expensive months.</b> Your utility's EmPOWER Maryland programs offer rebates on smart thermostats, insulation and home energy checks.</li>
<li><b>Help if bills are hard to pay.</b> <a href="${origin}/help/bill">Energy assistance and payment plans</a> - free, and worth asking before a shut-off notice.</li>
<li><b>Weigh solar carefully.</b> The 30% federal tax credit ended for systems homeowners buy and install after 2025; leased systems and power-purchase agreements can still get it through the installer. Maryland still credits the power your panels send back at the full retail rate, and income-qualified homes can get state rebates. ${a("https://energy.maryland.gov/residential/Pages/incentives/Maryland-Solar-Access-Program.aspx", "Maryland Solar Access Program")} · ${a("https://www.energysage.com/solar/solar-tax-credit-explained/", "EnergySage")}</li>
<li><b>Community solar for renters and condo owners.</b> Renters and condo owners can subscribe to a share of a solar farm and get bill credits - typically 5 to 10% off. ${a("https://psc.maryland.gov/?p=1890", "Maryland PSC")}</li>
<li><b>Comment on rate requests.</b> BGE customers can comment to the PSC on the delivery-rate request before the decision. ${a("https://psc.maryland.gov/online-services/file-a-public-comment/", "File a public comment")}</li></ol></div></details>`;
}

/** One line for the home page, linking to the analysis - the notable line when there is one. */
export function homePriceLine(origin, rows, esc) {
  const f = priceFacts(rows);
  if (!f) return "";
  const n = notable(f)[0];
  const lead = n ? n.text : `Maryland homes paid ${c1(f.cents)}¢ per kWh in ${mName(f.month)}${f.two.pct !== null ? `, ${f.two.pct >= 0 ? "up" : "down"} ${Math.abs(Math.round(f.two.pct))}% in two years` : ""}.`;
  return `<p class="src" style="font-size:15px"><b>Electricity prices:</b> ${esc(lead)} <a href="${origin}/prices" style="font-weight:700">Why, what's next, and how to pay less</a></p>`;
}
