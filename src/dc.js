// (Dec 21, 2026, owner) Washington, DC: DC GIS (OCTO) approved reading their Pepco outages-by-ZIP layer. Their terms and the owner's
// rule: one read every 15 minutes, at most 2,000 records a call, credit Open Data DC, send people to Pepco to report an outage. The
// layer can change without notice, so the last good reading is kept and shown with its age, and a failed read is logged - never a zero.
// One reader: the 15-minute job (collectDc). Pages, the API and agents only read what it stored (readDc), so visits never reach DC.
import { SRC, parseDc, eastern, DC_CUSTOMERS } from "./sources.js";

export const DC_LATE_MS = 35 * 6e4;     // two missed reads: the numbers are shown as the last good ones, with their age
export const DC_FROZEN_MS = 3 * 36e5;   // the feed answers but its own time hasn't moved: same line as the State's feed (frozenSince)
export const DC_EMPTY_OK = 4;           // the layer lists only ZIPs with outages, so an empty list is "no outages" or a broken layer;
                                        // it counts as no outages once 4 reads in a row (an hour) agree
const iso = ms => new Date(ms).toISOString().slice(0, 16) + "Z";
const said = e => String((e && e.message) || e).replace(/\s+/g, " ").slice(0, 200);

async function logRun(env, now, status, detail) {
  try { await env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'dc', ?, ?)").bind(new Date(now).toISOString().slice(0, 19) + "Z", status, detail).run(); }
  catch (e) { console.error("dc: run not logged - " + said(e)); }
}
/** One live read, checked. Throws on anything that isn't a readable outage list. */
export async function fetchDc(fetcher, { now = Date.now(), timeoutMs = 10000 } = {}) {
  let timer;
  try {
    const limit = new Promise((_, no) => { timer = setTimeout(() => no(new Error("no answer in " + timeoutMs / 1000 + " seconds")), timeoutMs); });
    const d = await Promise.race([(async () => {
      const r = await fetcher(SRC.dc.url, { headers: { "User-Agent": "Local Signals (localsignals.org)", "Accept": "application/json" } });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return JSON.parse(await r.text());
    })(), limit]);
    return parseDc(d, now);
  } finally { clearTimeout(timer); }
}
/** (Dec 14) keep one reading: the total, and the ZIPs with customers out */
export async function storeDc(env, v, now = Date.now()) {
  const ts = iso(now), zs = Object.entries(v.zips);
  await env.DB.batch([env.DB.prepare("INSERT OR IGNORE INTO dc_time (ts_utc, total, as_of) VALUES (?, ?, ?)").bind(ts, v.total.out, v.total.as_of || null),
    ...zs.map(([z, r]) => env.DB.prepare("INSERT OR IGNORE INTO dc_zip (ts_utc, zip, outages) VALUES (?, ?, ?)").bind(ts, z, r.out))]);
  return zs.length;
}
/** Every 15 minutes: read, check, store, log. -> {v} for the alerts, or {error}: an unread feed changes no alert. Never throws. */
export async function collectDc(env, { fetcher = fetch, now = Date.now(), timeoutMs } = {}) {
  let v;
  try { v = await fetchDc(fetcher, { now, timeoutMs }); }
  catch (e) { if (env && env.DB) await logRun(env, now, "error", said(e)); return { error: said(e).slice(0, 60) }; }
  if (!env || !env.DB) return { v };
  try {
    if (!v.rows) {
      const last = (await env.DB.prepare("SELECT status, detail FROM collector_runs WHERE name = 'dc' ORDER BY ts DESC LIMIT ?").bind(DC_EMPTY_OK - 1).all()).results || [];
      const prev = await env.DB.prepare("SELECT total FROM dc_time ORDER BY ts_utc DESC LIMIT 1").first();
      const sure = (prev && prev.total === 0) || (last.length === DC_EMPTY_OK - 1 && last.every(r => r.status === "empty"));
      if (!sure) { await logRun(env, now, "empty", "the layer listed no ZIP codes - kept the last good reading until it's confirmed"); return { error: "empty" }; }
    }
    const n = await storeDc(env, v, now);
    await logRun(env, now, "ok", `${n} ZIP codes with outages`);
    return { v };
  } catch (e) { await logRun(env, now, "error", "not stored: " + said(e)); return { error: "not stored" }; }
}
/** The newest stored reading, however old: {v, read_at, stale_at?, frozen_at?} (Maryland time), or {error} when there is none. */
export async function readDc(env, now = Date.now()) {
  const t = await env.DB.prepare("SELECT ts_utc, total, as_of FROM dc_time ORDER BY ts_utc DESC LIMIT 1").first();
  if (!t) return { error: "no reading yet" };
  const rows = (await env.DB.prepare("SELECT zip, outages FROM dc_zip WHERE ts_utc = ?").bind(t.ts_utc).all()).results || [];
  const at = Date.parse(t.ts_utc), read_at = eastern(new Date(at)), as_of = t.as_of || read_at;
  const v = { zips: Object.fromEntries(rows.map(r => [r.zip, { out: r.outages, name: "Washington", as_of }])),
    total: { out: t.total, customers: DC_CUSTOMERS, percent: Math.round(t.total / DC_CUSTOMERS * 10000) / 100, as_of } };
  if (now - at > DC_LATE_MS) return { v, read_at, stale_at: read_at };
  if (t.as_of) {   // answering, but Pepco's own time hasn't moved for 3 hours: when did we first see it?
    const f = await env.DB.prepare("SELECT max(ts_utc) t FROM dc_time WHERE ts_utc >= ? AND (as_of IS NULL OR as_of <> ?)").bind(iso(now - 7 * 864e5), t.as_of).first();
    const first = await env.DB.prepare("SELECT min(ts_utc) t FROM dc_time WHERE ts_utc > ?").bind((f && f.t) || iso(now - 7 * 864e5)).first();
    if (first && first.t && now - Date.parse(first.t) >= DC_FROZEN_MS) return { v, read_at, frozen_at: eastern(new Date(Date.parse(first.t))) };
  }
  return { v, read_at };
}
/** No database (the stdio server on someone's own computer): a live read, held 15 minutes; if the next one fails, the held one with its time. */
let held = null;
export async function liveDc({ fetcher = fetch, now = Date.now() } = {}) {
  if (held && now - held.at < 15 * 6e4) return { v: held.v };
  try { const v = await fetchDc(fetcher, { now }); held = { v, at: now }; return { v }; }
  catch (e) { return held ? { v: held.v, stale_at: eastern(new Date(held.at)) } : { error: said(e).slice(0, 60) }; }
}
/** When DC's numbers aren't current: the time they're from (Maryland time), else "". */
export const dcOld = snap => (snap && snap.dc && snap.dc.v && (snap.dc.stale_at || snap.dc.frozen_at)) || "";
/** "25 min", "3 hours", "2 days" - how old a Maryland-time stamp is */
export function ageOf(at, now = Date.now()) {
  const m = Math.max(0, Math.round((Date.parse(eastern(new Date(now)) + "Z") - Date.parse(at + "Z")) / 6e4)), h = Math.round(m / 60), d = Math.round(h / 24);
  return m < 60 ? `${m} min` : h < 48 ? `${h} hour${h === 1 ? "" : "s"}` : `${d} days`;
}
