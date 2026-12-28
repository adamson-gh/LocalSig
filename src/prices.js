import { analysisHtml } from "./price_watch.js";
import { solarQuoteHtml, QUOTE_CSS } from "./quote.js";   // (Dec 12, owner) the solar spot   // (Dec 12, owner) the analysis above the chart
// (Dec 9, 2026, owner: "If we had a basic data set and tracker of energy prices, we could include what direction that's heading in"
// -> rule said back -> "yes") Once a day: Maryland's average residential electricity price, by month, from the U.S. Energy
// Information Administration (and the U.S. average, for comparison). Direction is the latest month against the same month a year
// earlier - bills swing with the seasons. EIA runs about two months behind, so the month is always named. Needs the EIA_KEY secret.
const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const PRICE_SRC = { name: "U.S. Energy Information Administration", page: "https://www.eia.gov/electricity/data/browser/" };
export const priceUrl = key => "https://api.eia.gov/v2/electricity/retail-sales/data/?api_key=" + encodeURIComponent(key) +
  "&frequency=monthly&data[0]=price&facets[stateid][]=MD&facets[stateid][]=US&facets[sectorid][]=RES&sort[0][column]=period&sort[0][direction]=desc&length=60";

/** Pure: EIA's answer -> [{month: "2026-09", area: "MD"|"US", cents}] (rows without a price are left out). */
export function parsePrices(j) {
  return ((j && j.response && j.response.data) || []).map(r => ({ month: String(r.period || ""), area: String(r.stateid || ""), cents: Number(r.price) }))
    .filter(r => /^\d{4}-\d\d$/.test(r.month) && (r.area === "MD" || r.area === "US") && Number.isFinite(r.cents) && r.cents > 0);
}
// (Dec 28, owner: "Yes" - retire it) since Dec 18 EIA answers this site's host with "Access Denied" (the owner's PC still gets data).
// The page keeps the last prices saved, with their month; no daily attempt, no health warning.
export const PRICES_COLLECT = false;
export async function collectPrices(env, { fetcher } = {}) {
  if (!env || !env.DB) return { status: "no database" };
  if (!env.EIA_KEY) return { status: "no key" };
  // (Dec 27) since Dec 18 EIA has answered the worker with an HTML page (this PC still gets JSON): say what came back, not a parse error
  const res = await (fetcher || fetch)(priceUrl(env.EIA_KEY), { headers: { "user-agent": "Local Signals (Maryland outage guidance)", accept: "application/json" } });
  const body = await res.text();
  let j;
  try { j = JSON.parse(body); } catch (e) {
    const t = (body.match(/<title>([\s\S]*?)<\/title>/i) || [, ""])[1].replace(/\s+/g, " ").trim().slice(0, 80);
    throw new Error(`EIA answered ${res.status || "?"} ${res.headers && res.headers.get ? (res.headers.get("content-type") || "").slice(0, 30) : ""} ${t || body.replace(/\s+/g, " ").slice(0, 80)}`.trim());
  }
  const rows = parsePrices(j);
  const now = new Date().toISOString().slice(0, 19) + "Z";
  if (rows.length) await env.DB.batch(rows.map(r => env.DB.prepare("INSERT OR REPLACE INTO energy_price (month, area, cents, fetched) VALUES (?, ?, ?, ?)").bind(r.month, r.area, r.cents, now)));
  await env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'prices', 'ok', ?)").bind(now, rows.length + " months").run().catch(() => null);
  return { status: "ok", rows: rows.length };
}
export async function priceRows(env) {
  if (!env || !env.DB) return [];
  try { return (await env.DB.prepare("SELECT month, area, cents FROM energy_price ORDER BY month").all()).results || []; } catch (e) { return []; }
}

/** Pure: rows -> the latest Maryland month against the same month a year earlier, or null. */
export function priceTrend(rows) {
  const md = new Map((rows || []).filter(r => r.area === "MD").map(r => [r.month, r.cents])), us = new Map((rows || []).filter(r => r.area === "US").map(r => [r.month, r.cents]));
  const month = [...md.keys()].sort().pop();
  if (!month) return null;
  const ago = (+month.slice(0, 4) - 1) + month.slice(4), was = md.get(ago);
  return { month, cents: md.get(month), yearAgo: was ?? null, pct: was ? Math.round((md.get(month) / was - 1) * 100) : null, us: us.get(month) ?? null };
}
export const monthName = m => MON[+m.slice(5, 7) - 1] + " " + m.slice(0, 4);
const c1 = c => (Math.round(c * 10) / 10).toFixed(1);

/** The Local Signal's sentence: the month, the price, the direction against a year earlier, and whose figures they are. */
export function priceLine(t) {
  if (!t) return "";
  const dir = t.pct === null ? "" : Math.abs(t.pct) < 1 ? ", about the same as a year earlier" : `, ${t.pct > 0 ? "up" : "down"} ${Math.abs(t.pct)}% from a year earlier`;
  return `Maryland homes paid an average of ${c1(t.cents)}¢ per kilowatt-hour in ${MON[+t.month.slice(5, 7) - 1]}${dir}, federal figures show.`;
}

/** /prices: Maryland against the U.S., the last 24 months, as a line chart and a table. */
export function pricesBody(origin, rows, esc) {
  const t = priceTrend(rows);
  if (!t) return `<h1>Electricity prices</h1><p>No prices saved yet - they arrive once a day from the ${esc(PRICE_SRC.name)}.</p>`;
  const months = [...new Set(rows.map(r => r.month))].sort().slice(-24);
  const val = (a, m) => (rows.find(r => r.area === a && r.month === m) || {}).cents;
  const all = months.flatMap(m => [val("MD", m), val("US", m)]).filter(Number.isFinite);
  const lo = Math.floor(Math.min(...all)) - 1, hi = Math.ceil(Math.max(...all)) + 1, W = 640, H = 230, L = 42, B = 28;
  const x = i => L + (months.length < 2 ? 0 : i * (W - L - 8) / (months.length - 1)), y = c => 8 + (hi - c) * (H - B - 8) / (hi - lo);
  const path = a => months.map((m, i) => Number.isFinite(val(a, m)) ? `${x(i).toFixed(1)},${y(val(a, m)).toFixed(1)}` : null).filter(Boolean).join(" ");
  const ticks = [lo, Math.round((lo + hi) / 2), hi];
  const svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Average residential electricity price, Maryland and U.S., cents per kilowatt-hour" style="display:block;height:auto">
${ticks.map(c => `<line x1="${L}" x2="${W - 8}" y1="${y(c)}" y2="${y(c)}" stroke="#e0e3e6" style="stroke:var(--line)"/><text x="${L - 6}" y="${y(c) + 4}" font-size="15" text-anchor="end" fill="#565c65" style="fill:var(--mute)">${c}¢</text>`).join("")}
<polyline points="${path("US")}" fill="none" stroke="#8d9297" stroke-width="2"/><polyline points="${path("MD")}" fill="none" stroke="#1a4480" stroke-width="2"/>
<text x="${L}" y="${H - 6}" font-size="15" fill="#565c65" style="fill:var(--mute)">${esc(monthName(months[0]))}</text><text x="${W - 8}" y="${H - 6}" font-size="15" text-anchor="end" fill="#565c65" style="fill:var(--mute)">${esc(monthName(months[months.length - 1]))}</text></svg>`;
  // (Dec 15, owner: a tester found the page overwhelming - "a comparison was enough", "I liked the original for its simplicity",
  // the help sources were the useful part. Owner: "make the extra data available if someone taps for it") The short version
  // shows by default: the price, three numbers, the bill, help, the chart. Everything else opens with a tap.
  const an = analysisHtml(origin, rows, esc), cut = an.indexOf("<!--more-->"), top = cut < 0 ? an : an.slice(0, cut), more = cut < 0 ? "" : an.slice(cut + 11);
  return `<h1>Electricity prices</h1>
<p class="sub">${esc(priceLine(t))}</p>
<style>${QUOTE_CSS}</style>${top}
<figure style="margin:16px 0 8px;background:var(--band);border-radius:6px;padding:10px">${svg}
<figcaption style="display:flex;gap:14px;font-size:12px;color:var(--soft);margin-top:6px"><span><i style="display:inline-block;width:14px;height:3px;background:var(--link);vertical-align:middle"></i> Maryland</span><span><i style="display:inline-block;width:14px;height:3px;background:#8d9297;vertical-align:middle"></i> U.S. average</span></figcaption></figure>
<h2 style="margin-top:22px">More detail</h2>${more}
<details class="pw-more"><summary><span>Month by month<small>Maryland and U.S. prices, last 24 months</small></span></summary><div><table><tr><th>Month</th><th>Maryland</th><th>U.S.</th></tr>${months.slice().reverse().map(m => `<tr><td>${esc(monthName(m))}</td><td class="num">${Number.isFinite(val("MD", m)) ? c1(val("MD", m)) + "¢" : "-"}</td><td class="num">${Number.isFinite(val("US", m)) ? c1(val("US", m)) + "¢" : "-"}</td></tr>`).join("")}</table></div></details>
${solarQuoteHtml(esc)}
<p class="src">Average price homes paid per kilowatt-hour, everything on the bill divided by the electricity used. Source: <a href="${esc(PRICE_SRC.page)}" rel="noopener">${esc(PRICE_SRC.name)}</a>, about two months behind; checked once a day. <a href="${origin}/news">The Local Signal</a> · <a href="${origin}/help/bill">Help with your electric bill</a></p>`;
}
