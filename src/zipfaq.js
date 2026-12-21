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
  const html = `<section class="card zq"><h2>Power in ${esc(nm)}: questions</h2>${qa.map(([q, a]) => `<details class="zq-q"><summary><h3>${esc(q)}</h3></summary><p>${esc(a)}${/alerts page/.test(a) ? ` <a href="${origin}/alerts">Get alerts</a>` : ""}</p></details>`).join("")}</section>`;
  const ld = `<script type="application/ld+json">${escJson({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) })}</script>`;
  return { html, ld };
}
export const ZQ_CSS = `.zq>h2{margin-top:4px}.zq-q{border-top:1px solid var(--line)}.zq-q:first-of-type{border-top:0}.zq-q>summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:48px;padding:6px 0}.zq-q>summary::-webkit-details-marker{display:none}.zq-q>summary::after{content:"+";font-size:22px;color:var(--link);flex:none}.zq-q[open]>summary::after{content:"−"}.zq h3{font-size:16px;margin:0}.zq p{margin:0 0 12px}`;

/** (Dec 13) the town page's questions: its ZIP codes, whether it's out now, the power companies, alerts. */
export function townFaq({ origin, esc, town, cos = [], now = "" }) {
  const qa = [[`Which ZIP codes are in ${town.name}, MD?`, `${town.name} covers ZIP codes ${town.zips.slice(0, -1).join(", ")} and ${town.zips[town.zips.length - 1]}${town.counties.length ? `, in ${town.counties.map(c => c.name).join(" and ")}` : ""}. Each has its own page with how long outages there usually last.`]];
  if (now) qa.push([`Is the power out in ${town.name} right now?`, `${now} Local Signals checks the utilities' outage numbers every 15 minutes.`]);
  if (cos.length) qa.push([`Who is the power company in ${town.name}?`, (cos.length === 1 ? `${cos[0].name} serves ${town.name}.` : `${town.name} is served by ${cos.slice(0, -1).map(c => c.name).join(", ")} and ${cos[cos.length - 1].name} - yours is the one on your bill.`) + ` To report an outage: ${cos.map(c => `${c.name} ${c.phone}`).join("; ")}.`]);
  qa.push([`How can I get an alert when the power goes out in ${town.name}?`, `Local Signals can send a phone notification or an email when power goes out and again when it's back. Sign up on the alerts page; it's free.`]);
  const html = `<section class="card zq"><h2>Power in ${esc(town.name)}: questions</h2>${qa.map(([q, a]) => `<details class="zq-q"><summary><h3>${esc(q)}</h3></summary><p>${esc(a)}${/alerts page/.test(a) ? ` <a href="${origin}/alerts">Get alerts</a>` : ""}</p></details>`).join("")}</section>`;
  const ld = `<script type="application/ld+json">${escJson({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) })}</script>`;
  return { html, ld };
}

/** (Dec 13, owner: "we haven't really utilized the county pages") every ZIP code in the county, linked, with its live count; and the
 * county's questions. zips: [{ zip, place, out }] already sorted. */
export function countyExtras({ origin, esc, county, zips = [], cos = [], err = false, total: whole = null }) {
  const outZ = zips.filter(z => z.out > 0), total = whole ?? outZ.reduce((a, z) => a + z.out, 0);
  const grid = `<section class="card"><h2>Every ZIP code in ${esc(county.name)}</h2><p class="src">${zips.length} ZIP codes. Tap one for how long outages there usually last, its last 30 days and alerts.</p>
${(() => {   // (Dec 16, owner: "do them next" - show some, the rest on a tap) ZIP codes with outages show; the full list opens
  const li = z => `<li><a href="${origin}/zip/${z.zip}"><b>${esc(z.zip)}</b> ${esc(z.place || "")}${!err && z.out > 0 ? ` <span class="cz-out">${z.out === 4 ? "1–4" : esc(String(z.out))} out</span>` : ""}</a></li>`;
  const now = err ? [] : outZ.slice(0, 8);
  return `${now.length ? `<p class="todo" style="margin:10px 0 4px"><b>Out right now</b></p><ul class="cz">${now.map(li).join("")}</ul>` : err ? "" : `<p style="margin:10px 0 0">No ZIP code here has an outage right now.</p>`}
<details class="more-d"><summary>All ${zips.length} ZIP codes</summary><ul class="cz">${zips.map(li).join("")}</ul></details>`; })()}</section>`;
  const qa = [];
  if (cos.length) qa.push([`Who is the power company in ${county.name}?`, (cos.length === 1 ? `${cos[0].name} serves ${county.name}.` : `${county.name} is served by ${cos.slice(0, -1).map(c => c.name).join(", ")} and ${cos[cos.length - 1].name} - yours is the one on your bill.`) + ` To report an outage: ${cos.map(c => `${c.name} ${c.phone}`).join("; ")}.`]);
  if (!err) qa.push([`Is the power out in ${county.name} right now?`, total > 0 ? `Yes, ${total} ${total === 1 ? "customer" : "customers"} without power across ${outZ.length} of its ${zips.length} ZIP codes. Local Signals checks every 15 minutes.` : `No, no customers are reported without power in any of its ${zips.length} ZIP codes right now. Local Signals checks every 15 minutes.`]);
  qa.push([`How many ZIP codes are in ${county.name}?`, `${zips.length}. Each has its own page on Local Signals with live outage numbers and how long outages there usually last.`]);
  qa.push([`How can I get an alert when the power goes out in ${county.name}?`, `Local Signals can send a phone notification or an email when power goes out for your ZIP code or the whole county, and again when it's back. Sign up on the alerts page; it's free.`]);
  const faq = `<section class="card zq"><h2>Power in ${esc(county.name)}: questions</h2>${qa.map(([q, a]) => `<details class="zq-q"><summary><h3>${esc(q)}</h3></summary><p>${esc(a)}${/alerts page/.test(a) ? ` <a href="${origin}/alerts">Get alerts</a>` : ""}</p></details>`).join("")}</section>`;
  const ld = `<script type="application/ld+json">${escJson({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) })}</script>`;
  return { grid, faq, ld };
}
export const CZ_CSS = `.cz{list-style:none;padding:0;margin:10px 0 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:6px}.cz a{display:block;border:1px solid var(--line);border-radius:8px;padding:8px 10px;text-decoration:none;color:var(--ink);font-size:15px}.cz a:hover{border-color:var(--accent)}.cz b{color:var(--link)}.cz-out{display:inline-block;font-size:12px;font-weight:700;background:var(--warnbg);color:var(--warn);border-radius:4px;padding:1px 6px;margin-left:2px}`;
