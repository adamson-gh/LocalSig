// (Dec 13, owner: "start where is best" - Search Console: 34 pages indexed, 132 "crawled - currently not indexed", town and ZIP pages
// ranking around 9-11 for "power outage <town> md") each ZIP page answers the questions people search, from its own numbers: who the
// power company is and how to report, how long outages here usually last, whether it's out right now, the last outage, and alerts.
// Shown as a short section and as FAQPage structured data. No thresholds in the words.
const escJson = s => JSON.stringify(s).replace(/</g, "\\u003c");

/** -> { html, ld }. cos: [{ name, phone }]; typical / last: plain sentences already worded, or "". */
export function zipFaq({ origin, esc, zip, place, countyName, cos = [], typical = "", last = "", now = "" }) {
  const nm = place ? `${place} (${zip})` : `ZIP ${zip}`;
  const qa = [];
  if (cos.length) qa.push([`Who is the power company for ZIP ${zip}?`, cos.length === 1
    ? `${cos[0].name} serves ZIP ${zip}${countyName ? ` in ${countyName}` : ""}. To report an outage, call ${cos[0].phone}.`
    : `ZIP ${zip}${countyName ? ` in ${countyName}` : ""} is served by ${cos.slice(0, -1).map(c => c.name).join(", ")} and ${cos[cos.length - 1].name} - yours is the one on your bill. To report an outage: ${cos.map(c => `${c.name} ${c.phone}`).join("; ")}.`]);
  if (now) qa.push([`Is the power out in ${nm} right now?`, `${now} Local Signals checks the utilities' outage numbers every 15 minutes.`]);
  if (typical) qa.push([`How long do power outages in ${nm} usually last?`, typical]);
  if (last) qa.push([`When was the last power outage in ${nm}?`, last]);
  qa.push([`How can I get an alert when the power goes out in ${nm}?`, `Local Signals can send a phone notification or an email when power goes out in ZIP ${zip} and again when it's back. Sign up on the alerts page; it's free.`]);
  const html = `<section class="card zq"><h2>Power in ${esc(nm)}: questions</h2>${qa.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}${/alerts page/.test(a) ? ` <a href="${origin}/alerts">Get alerts</a>` : ""}</p>`).join("")}</section>`;
  const ld = `<script type="application/ld+json">${escJson({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) })}</script>`;
  return { html, ld };
}
export const ZQ_CSS = `.zq h3{font-size:16px;margin:14px 0 4px}.zq h3:first-of-type{margin-top:6px}.zq p{margin:0}`;

/** (Dec 13) the town page's questions: its ZIP codes, whether it's out now, the power companies, alerts. */
export function townFaq({ origin, esc, town, cos = [], now = "" }) {
  const qa = [[`Which ZIP codes are in ${town.name}, MD?`, `${town.name} covers ZIP codes ${town.zips.slice(0, -1).join(", ")} and ${town.zips[town.zips.length - 1]}${town.counties.length ? `, in ${town.counties.map(c => c.name).join(" and ")}` : ""}. Each has its own page with how long outages there usually last.`]];
  if (now) qa.push([`Is the power out in ${town.name} right now?`, `${now} Local Signals checks the utilities' outage numbers every 15 minutes.`]);
  if (cos.length) qa.push([`Who is the power company in ${town.name}?`, (cos.length === 1 ? `${cos[0].name} serves ${town.name}.` : `${town.name} is served by ${cos.slice(0, -1).map(c => c.name).join(", ")} and ${cos[cos.length - 1].name} - yours is the one on your bill.`) + ` To report an outage: ${cos.map(c => `${c.name} ${c.phone}`).join("; ")}.`]);
  qa.push([`How can I get an alert when the power goes out in ${town.name}?`, `Local Signals can send a phone notification or an email when power goes out and again when it's back. Sign up on the alerts page; it's free.`]);
  const html = `<section class="card zq"><h2>Power in ${esc(town.name)}: questions</h2>${qa.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}${/alerts page/.test(a) ? ` <a href="${origin}/alerts">Get alerts</a>` : ""}</p>`).join("")}</section>`;
  const ld = `<script type="application/ld+json">${escJson({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) })}</script>`;
  return { html, ld };
}
