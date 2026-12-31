// (Dec 9, 2026, owner: "a 10 or 20 second micro article with the feel of a newspaper ... any civic or political energy issue
// relevant?") "The Local Signal": a short item on the home page and /news, written from the outage archive each day - where the
// power stayed out longest - then one line on the public process that governs it (the Public Service Commission), facts only,
// with sources. Same impartial rule as everything else: numbers and context, no blame, no politics.
import { COUNTIES } from "./counties.js";
import { ZIPS_BY_COUNTY } from "./zipcounty.js";
import { allReliability, periodText, EARLY_NOTE } from "./reliability.js";
import { hm } from "./hours.js";
import { priceRows, priceTrend, priceLine } from "./prices.js";
import { lead } from "./nuggets.js";

// The civic line: public record only, dated. Change it when the Commission decides something new (docs/SOP.md).
export const CIVIC = {
  asOf: "2026-12-09",
  text: "The Maryland Public Service Commission sets reliability standards for each utility and decides rates; in August it approved less than half of Pepco's requested increase.",
  sources: [["Electricity prices: U.S. Energy Information Administration", "https://www.eia.gov/electricity/data/browser/"],
            ["Maryland PSC news", "https://psc.maryland.gov/news-events/news-notices-orders/"],
            ["Reliability standards (DNR PPRP)", "https://dnr.maryland.gov/pprp/Documents/Transmission-Distribution-System-Planning-Reliability_Oct2024.pdf"]],
};
const placeOf = z => { for (const zs of Object.values(ZIPS_BY_COUNTY)) { const f = zs.find(x => x[0] === z); if (f) return f[1]; } return ""; };
const nameOf = slug => (COUNTIES.find(c => c.slug === slug) || { name: slug }).name;
const hrs = h => hm(h, { long: true }).replace(/\bmin\b/, "minutes");

/** Pure: reliability rows -> the item, or null when there's too little to say. Exported for tests. */
export function newsItem(zips, counties, home = "montgomery", price = null) {
  const z = (zips || []).filter(r => r.hours > 0).sort((a, b) => b.hours - a.hours)[0];
  const c = (counties || []).filter(r => r.hours > 0).sort((a, b) => b.hours - a.hours)[0];
  if (!z || !c) return null;
  const mine = (counties || []).find(r => r.k === home);
  const period = periodText(z.days || 0), place = placeOf(z.k);
  const lines = [
    // (Dec 30, owner: "check for stuck readings") the hours are real readings, but they add up several outages - never "an outage for"
    `${place ? place + "'s " : ""}ZIP ${z.k} had outages adding up to ${hrs(z.hours)} ${period}, more than any other Maryland ZIP code, State outage readings show.`,
    `${nameOf(c.k)} led the counties at ${hrs(c.hours)}.`,
  ];
  if (mine && mine.k !== c.k && mine.outages > 0)
    lines.push(`In ${nameOf(mine.k)}, ${mine.outages} ${mine.outages === 1 ? "outage" : "outages"} added up to ${hrs(mine.hours)}${mine.outages > 1 && mine.typical > 0 ? `; the typical one was over in ${hrs(mine.typical)}` : ""}.`);
  // (Dec 9, owner: "yes yes") the direction of prices, once EIA's numbers are in
  const pl = priceLine(price);
  if (pl) lines.push(pl);
  return { headline: "Where Maryland's power stayed out longest", lines, zip: z.k, early: (z.days || 0) < 60, civic: CIVIC };
}
export async function newsData(env, now = Date.now()) {
  const n = newsItem(await allReliability(env, "zip"), await allReliability(env, "county"), "montgomery", priceTrend(await priceRows(env)));
  let L = null;
  try { L = await lead(env, now); } catch (e) {}
  return withLead(n, L);
}
/** (Dec 10, owner: "yes") the day's most notable item leads; the outage story follows in brief. Pure; exported for tests. */
export function withLead(n, L) {
  if (!L) return n;
  return { ...(n || { zip: null, early: false }), headline: L.headline, lines: [L.line], also: n ? n.lines.slice(0, 2) : [], civic: CIVIC, lead: L };
}

// (Dec 9, owner: "not digging the main page now that we added that article... the differences in style") the site's own type and
// colors; the newspaper feel comes from the kicker, the rule and the dateline, not a different font
export const NEWS_CSS = `.nw-more>summary{cursor:pointer;font-weight:700;color:var(--link);min-height:44px;display:flex;align-items:center}.news{border-top:3px solid var(--ink);padding:10px 0 4px;margin:26px 0 8px}
.news .kick{display:flex;justify-content:space-between;font-size:12px;font-weight:700;letter-spacing:0;text-transform:none;color:var(--soft);margin-bottom:6px}
.news h2{font-size:22px;line-height:1.2;margin:2px 0 8px}.news p{line-height:1.55;margin:0 0 8px}.news .dl{font-weight:700}`;
const day = iso => new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "America/New_York", month: "long", day: "numeric", year: "numeric" });

/** The item's HTML: short on the home page (a link to /news), whole on /news (sources, the early note). */
// (Dec 10, owner: "the local signal article is dated tomorrow") the dateline is the Maryland day, not the UTC one (8 PM on, UTC is tomorrow)
const mdToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
export function newsHtml(origin, n, esc, { full = false, today = mdToday() } = {}) {
  if (!n) return "";
  return `<style>${NEWS_CSS}</style><article class="news"><div class="kick"><span>The Local Signal</span><span>${esc(day(today))}</span></div>
<h2>${esc(n.headline)}</h2>
<p><span class="dl">MARYLAND —</span> ${n.lines.map(esc).join(" ")}</p>
${(() => { const rest = `${n.also && n.also.length ? `<p><b>Also:</b> ${n.also.map(esc).join(" ")}</p>` : ""}<p>${esc(n.civic.text)}</p>`;   // (Dec 15, owner) the home page shows the lead; the rest is a tap away
  return full ? rest : `<details class="nw-more"><summary>Read the rest</summary>${rest}</details>`; })()}
${full ? `<p class="src">${n.lead ? `Lead item: <a href="${esc(n.lead.source[1])}" rel="noopener">${esc(n.lead.source[0])}</a>. ` : ""}${n.early ? esc(EARLY_NOTE) + " " : ""}Outage numbers: the State of Maryland's outage readings, every 15 minutes, kept by Local Signals and updated daily. ${n.zip ? `<a href="${origin}/zip/${esc(n.zip)}">ZIP ${esc(n.zip)}</a>, ` : ""}<a href="${origin}/reliability">every county and ZIP</a>${[...n.lines, ...(n.also || [])].some(l => /kilowatt-hour/.test(l)) ? `, <a href="${origin}/prices">electricity prices by month</a>` : ""}. <a href="${origin}/help/bill">Help with your electric bill</a>. Civic line as of ${esc(day(n.civic.asOf))}: ${n.civic.sources.map(([t, u]) => `<a href="${esc(u)}" rel="noopener">${esc(t)}</a>`).join(", ")}.</p>`
  : `<p class="src"><a href="${origin}/news">Sources and the full numbers</a></p>`}</article>`;
}
