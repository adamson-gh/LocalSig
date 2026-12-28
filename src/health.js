// (Dec 9, 2026, owner: "how do we keep it auto maintained?" -> rule said back -> "all of them") /health: one private report on the site's
// own daily jobs - when each collector last succeeded, email failures, the alert lists against their caps, the size of the biggest
// tables, and how old the civic line is. Morty reads it nightly; the Agents page speaks up only when something is late or failing.
import { CIVIC } from "./news.js";
import { MAX_EMAIL_SUBS } from "./email_alerts.js";
import { MAX_SUBS } from "./alerts.js";
import { PRODUCTS } from "./products.js";
import { errorFacts } from "./errors.js";

// how long each job may go without a success before it's late (hours)
export const LATE = { outage_archive: 2, water: 2, river: 8, forecast: 8, prices: 36, reliability: 30, dc: 1 };
const H = 36e5;

/** Pure: the facts -> [{name, ok, detail}] (ok false = needs the owner). */
export function judge(f, now = Date.now()) {
  const age = ts => ts ? (now - Date.parse(ts)) / H : Infinity, hrs = h => h === Infinity ? "never" : h < 1 ? "under an hour ago" : Math.round(h) + " hours ago";
  const out = [];
  if (f.query_errors) out.push({ name: "database", ok: false, detail: `${f.query_errors} database read${f.query_errors === 1 ? "" : "s"} failed in this report - "${f.query_error}" - so the lines below may be wrong` });
  const lateItem = (name, ts, max, what) => out.push({ name, ok: age(ts) <= max, detail: `${what}: last ${hrs(age(ts))}` });
  lateItem("outage_archive", f.last_reading, LATE.outage_archive, "newest outage reading");
  lateItem("reliability", f.reliability_computed, LATE.reliability, "reliability numbers worked out");
  for (const n of ["water", "river", "forecast"]) lateItem(n, f.runs[n], LATE[n], n + " collector succeeded");
  // (Dec 21) DC GIS can change its layer without notice: an hour without a good read needs a look, with the reason it failed
  if ("dc" in f.runs) out.push({ name: "dc", ok: age(f.runs.dc) <= LATE.dc, detail: `Washington, DC outage feed: last good read ${hrs(age(f.runs.dc))}` + (age(f.runs.dc) > LATE.dc && f.dc_why ? ` - ${f.dc_why}` : "") });
  if (f.prices_on) lateItem("prices", f.runs.prices, LATE.prices, "electricity prices checked");
  out.push({ name: "email", ok: !f.email_errors_24h, detail: f.email_errors_24h ? `${f.email_errors_24h} email(s) couldn't be sent in the last day` : "no email failures" });
  out.push({ name: "email_cap", ok: f.email_subs < MAX_EMAIL_SUBS * 0.85, detail: `${f.email_subs} of ${MAX_EMAIL_SUBS} email alert addresses` });
  out.push({ name: "alert_cap", ok: f.alert_subs < MAX_SUBS * 0.85, detail: `${f.alert_subs} of ${MAX_SUBS} phone alert sign-ups` });
  out.push({ name: "calls_table", ok: f.calls_rows < 3e6, detail: `${f.calls_rows} visit-log rows (prune old ones past 3 million)` });
  const civicDays = Math.floor((now - Date.parse(CIVIC.asOf + "T12:00:00Z")) / 864e5);
  out.push({ name: "civic_line", ok: civicDays <= 60, detail: `The Local Signal's civic line is ${civicDays} days old` + (civicDays > 60 ? " - check for newer Commission decisions" : "") });
  // (Dec 13, owner: sponsor sign-ups) a sign-up waiting for his decision - Morty's "sponsor requests" shows it
  if (f.sponsors_waiting != null) out.push({ name: "sponsors", ok: !f.sponsors_waiting, detail: f.sponsors_waiting ? `${f.sponsors_waiting} sponsor sign-up${f.sponsors_waiting === 1 ? "" : "s"} waiting for you - say "sponsor requests"` : "no sponsor sign-ups waiting" });
  // (Dec 13) installers on the outreach list waiting for his "send these"
  if (f.outreach_waiting != null) out.push({ name: "outreach", ok: !f.outreach_waiting, detail: f.outreach_waiting ? `${f.outreach_waiting} installer${f.outreach_waiting === 1 ? "" : "s"} ready to email about the sponsor spot - say "outreach"` : "no outreach waiting" });
  // (Dec 11, owner: "yes proceed") page crashes, browser script errors and quiet fallbacks in the last day - flagged whenever there are any
  const er = f.errors || {};
  for (const [k, what] of [["crash", "page crash"], ["browser", "browser script error"], ["fallback", "part left off a page"]]) {
    const top = (er.top || []).filter(t => t.startsWith(k + " ")).map(t => t.slice(k.length + 1)).join("; ");
    out.push({ name: "errors_" + k, ok: !er[k], detail: er[k] ? `${er[k]} ${what}${er[k] === 1 ? "" : "s"} in the last day` + (top ? ` - ${top}` : "") : `no ${what}s` });
  }
  return out;
}
export async function healthFacts(env) {
  // (Dec 17: every collector read "last never" and the sponsor line vanished while the database held today's readings - every
  // query here was failing and the report hid it) a failing query is counted and its first message kept, so the report says so
  const failed = { n: 0, first: "" };
  const one = async (sql, ...a) => { try { return (await env.DB.prepare(sql).bind(...a).first()) || {}; } catch (e) { failed.n++; failed.first = failed.first || String(e && e.message || e).slice(0, 160); return {}; } };
  const runs = {};
  for (const n of ["water", "river", "forecast", "prices", "dc"]) runs[n] = (await one("SELECT max(ts) t FROM collector_runs WHERE name = ? AND status = 'ok'", n)).t || null;
  const facts = { last_reading: (await one("SELECT max(ts_utc) t FROM outage_time")).t || null, reliability_computed: (await one("SELECT max(computed) t FROM reliability")).t || null, runs,
    prices_on: false,   // (Dec 28) prices retired - EIA blocks this host email_errors_24h: (await one("SELECT count(*) n FROM collector_runs WHERE name = 'email' AND status = 'error' AND ts >= ?", new Date(Date.now() - 864e5).toISOString())).n || 0,
    email_subs: (await one("SELECT count(*) n FROM email_subs")).n || 0, sponsors_waiting: (await one("SELECT count(*) n FROM sponsor_requests WHERE status = 'pending'")).n ?? null, outreach_waiting: (await one("SELECT count(*) n FROM outreach WHERE status = 'proposed'")).n ?? null, alert_subs: (await one("SELECT count(*) n FROM alert_subs")).n || 0, calls_rows: (await one("SELECT count(*) n FROM calls")).n || 0, errors: await errorFacts(env) };
  facts.dc_why = (await one("SELECT detail d FROM collector_runs WHERE name = 'dc' AND status <> 'ok' ORDER BY ts DESC LIMIT 1")).d || "";
  facts.query_errors = failed.n; facts.query_error = failed.first;
  return facts;
}
export async function health(env) {
  const f = await healthFacts(env);
  const items = judge(f);
  return { checked: new Date().toISOString(), ok: items.every(i => i.ok), items, product_links: PRODUCTS.filter(p => p.url).map(p => ({ id: p.id, url: p.url })) };
}
