// (Dec 4, owner: "Go") Evidence records: a printable, citable record of what the State's outage feed reported for one ZIP code or
// county over a date range - with its source, the times Local Signals read it, the gaps, a SHA-256 fingerprint of the exact readings
// (the CSV download, byte for byte) and a ready-made citation.
// The rule: a record shows only what the state feed reported, with source, retrieval times and a checkable fingerprint, and never
// claims more than ZIP-level (or county-level), utility-reported data supports.
import { summarize, countySummary, countyArea, mdDay, isZip, STEP_MS, GAP_MS } from "./history.js";
import { SRC } from "./sources.js";

export const MAX_DAYS = 92;   // (Dec 5) 31 for a few hours while a ZIP record scanned every ZIP's rows; the ZIP index (outage_zip_zip) is back
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const HOUR = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" });
const iso = t => new Date(t).toISOString().slice(0, 19) + "Z";

/** Midnight Maryland time at the start of a YYYY-MM-DD day, as UTC ISO; null for a day that doesn't exist. */
export function mdMidnight(d) {
  if (!DAY.test(String(d || ""))) return null;
  const [y, m, dd] = d.split("-").map(Number);
  for (const h of [4, 5]) {
    const t = Date.UTC(y, m - 1, dd, h);
    if (mdDay(t) === d && +HOUR.format(new Date(t)) % 24 === 0) return iso(t);
  }
  return null;
}
export const addDays = (d, n) => { const [y, m, dd] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, dd + n, 12)).toISOString().slice(0, 10); };

/** from/to as Maryland days (YYYY-MM-DD, both included) -> the range, or { error }. Missing: the last 30 days up to today. */
export function parseRange(from, to, now = Date.now()) {
  const today = mdDay(now);
  to = to || today;
  from = from || addDays(to, -29);
  if (!mdMidnight(from) || !mdMidnight(to)) return { error: "Dates must be real days written YYYY-MM-DD, e.g. 2026-11-01." };
  if (from > to) return { error: "The start date is after the end date." };
  if (to > today) return { error: "The end date is in the future." };
  const days = Math.round((Date.parse(mdMidnight(addDays(to, 1))) - Date.parse(mdMidnight(from))) / 864e5);
  if (days > MAX_DAYS) return { error: `One record covers at most ${MAX_DAYS} days - make two records for a longer stretch.` };
  return { from, to, days, start: mdMidnight(from), end: mdMidnight(addDays(to, 1)) };
}

/** The canonical readings file: one line per reading Local Signals has in the range, 0 when no customers were out. Its SHA-256 is the
 *  record's fingerprint, so anyone can check a downloaded copy. Pure. */
export function readingsCsv(kind, subject, times, rows) {
  if (kind === "zip") {
    const v = new Map(rows.map(r => [r.ts_utc, +r.outages || 0]));
    return "ts_utc,zip,customers_out\n" + times.map(t => `${t},${subject},${v.get(t) || 0}`).join("\n") + (times.length ? "\n" : "");
  }
  return "ts_utc,county,customers_out,customers_served\n" + rows.map(r => `${r.ts_utc},${subject},${+r.outages || 0},${+r.customers || 0}`).join("\n") + (rows.length ? "\n" : "");
}
export async function sha256(text) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}

// (Dec 6, owner: "the yyyy-mm-dd format is bad") dates people read: "Nov 7 to Dec 6, 2026"
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dayText = d => `${MON[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}, ${d.slice(0, 4)}`;
export const spanText = (a, b) => a.slice(0, 4) === b.slice(0, 4) ? `${MON[+a.slice(5, 7) - 1]} ${+a.slice(8, 10)} to ${dayText(b)}` : `${dayText(a)} to ${dayText(b)}`;
/** Stretches with no reading (longer than the gap that splits an outage), including at the start and end of the range. Pure. */
export function gapsIn(times, start, end, now = Date.now()) {
  const stop = Math.min(Date.parse(end), now), out = [];
  let prev = Date.parse(start) - STEP_MS;
  for (const t of [...times.map(Date.parse), stop]) {   // the end acts as the next expected reading
    if (t - prev > GAP_MS) out.push({ from: iso(prev + STEP_MS), to: iso(t - STEP_MS), hours: Math.round((t - prev - STEP_MS) / 36e5 * 10) / 10 });
    prev = t;
  }
  return out.filter(g => Date.parse(g.to) >= Date.parse(g.from));
}

export const LIMITS = [
  "This shows what the utilities reported to the State of Maryland, as the State published it, read by Local Signals every 15 minutes. Local Signals did not check it on the ground.",
  "It counts customers out across the whole area named. It does not show whether any one address lost power.",
  "Readings are 15 minutes apart, so starts and ends are accurate to about 15 minutes, and an outage shorter than that may not appear.",
  "Where Local Signals has no reading (see Gaps), this record says nothing either way.",
  "This is not an official record or certification from the State or any utility. For one, ask your utility or the Maryland Public Service Commission.",
  "If Local Signals later fills a gap from the State's records, a new record for the same dates gets a new fingerprint. Keep the CSV you downloaded with this record.",
];

/** Pure: the record from the readings. meta: { origin, version, now, name, place } */
export async function buildRecord(kind, subject, range, times, rows, meta) {
  const now = meta.now || Date.now();
  const s = kind === "zip" ? summarize(subject, times, rows, now, true) : countySummary(subject, meta.name, rows, true);
  const csv = readingsCsv(kind, subject, kind === "zip" ? times : null, rows);
  const hash = await sha256(csv);
  const readT = kind === "zip" ? times : rows.map(r => r.ts_utc);
  // (Dec 6, owner's printout: "1, 120.5 h" of gaps, 82.8% of readings) days before Local Signals' archive began aren't missing readings:
  // they're said apart, and the coverage and gaps count from the archive's first reading
  const a0 = meta.archive_start && Date.parse(meta.archive_start) > Date.parse(range.start) ? meta.archive_start : null;
  const from0 = a0 && Date.parse(a0) < Math.min(Date.parse(range.end), now) ? a0 : a0 ? iso(Math.min(Date.parse(range.end), now)) : range.start;
  const expected = Math.max(1, Math.round((Math.min(Date.parse(range.end), now) - Date.parse(from0)) / STEP_MS) + (a0 ? 1 : 0));
  const gaps = gapsIn(readT, a0 ? iso(Date.parse(from0) - 0) : range.start, range.end, now).filter(g => !a0 || Date.parse(g.from) >= Date.parse(from0));
  const path = kind === "zip" ? `/evidence/${subject}` : `/evidence/county/${subject}`;
  const q = `?from=${range.from}&to=${range.to}`;
  const label = kind === "zip" ? `ZIP ${subject}${meta.place ? " (" + meta.place + ")" : ""}` : meta.name;
  const id = hash.slice(0, 12);
  const page = meta.origin + path + q;
  return {
    record: "Local Signals power outage record", id, version: meta.version, generated: iso(now),
    kind, subject, label, range: { from: range.from, to: range.to, days: range.days, timezone: "America/New_York (dates); UTC (ts)" },
    source: { name: kind === "zip" ? "Maryland power outages by ZIP code" : "Maryland power outages by county", data_from: SRC.outages.name,
              page: SRC.outages.page, credit: SRC.outages.credit, archive: "Local Signals keeps every 15-minute reading the State publishes (the State's feed keeps about 3 weeks)." },
    outage_means: kind === "zip" ? "a stretch of readings with any customers out in this ZIP code" : "a stretch of readings with 1% of the county's customers or 1,000 customers out, or more",
    readings: readT.length, expected_readings: expected, coverage_pct: Math.min(100, Math.round(1000 * readT.length / expected) / 10),
    first_reading: readT[0] || null, last_reading: readT[readT.length - 1] || null,
    before_archive: a0 ? { from: range.start, to: a0, hours: Math.round((Math.min(Date.parse(a0), Date.parse(range.end)) - Date.parse(range.start)) / 36e5 * 10) / 10, archive_began: a0 } : null,
    gaps: { count: gaps.length, hours: Math.round(gaps.reduce((a, g) => a + g.hours, 0) * 10) / 10, list: gaps.slice(0, 50) },
    summary: { outages: s.outages, hours_out: s.hours_out, typical_hours: s.typical_hours || 0, longest: s.longest, worst: s.worst,
               ...(kind === "county" ? { customers: s.customers } : {}) },
    outages: (s.events || []).map(x => ({ ...x, possibly_stale: (x.flat || 0) >= 96 })),   // (Dec 5) the same count 24 h or more: possibly a stale report
    fingerprint: { algorithm: "SHA-256", of: "the CSV download of this record, byte for byte", value: hash },
    links: { page, csv: page + "&format=csv", json: page + "&format=json" },
    citation: `Local Signals. "Power outage record: ${label}, ${spanText(range.from, range.to)}." Data: ${SRC.outages.credit.replace(/^Power outage data: /, "")}, archived by Local Signals. Record ${id}, SHA-256 ${hash}. ${page}. Retrieved ${dayText(mdDay(now))}.`,
    limits: LIMITS,
    csv,
  };
}

/** Read the range from D1 and build the record. place: a ZIP's place name if known. */
export async function zipRecord(env, zip, range, meta) {
  if (!env || !env.DB || !isZip(zip)) return null;
  try { return await zipRecord0(env, zip, range, meta); } catch (e) { return null; }
}
async function zipRecord0(env, zip, range, meta) {
  meta = { ...meta, archive_start: ((await env.DB.prepare("SELECT min(ts_utc) t FROM outage_time").first()) || {}).t || null };
  const times = ((await env.DB.prepare("SELECT ts_utc FROM outage_time WHERE status IN ('ok','zip_only') AND ts_utc >= ? AND ts_utc < ? ORDER BY ts_utc")
    .bind(range.start, range.end).all()).results || []).map(r => r.ts_utc);
  const rows = (await env.DB.prepare("SELECT ts_utc, outages FROM outage_zip WHERE zip = ? AND ts_utc >= ? AND ts_utc < ? ORDER BY ts_utc")
    .bind(String(zip), range.start, range.end).all()).results || [];
  return buildRecord("zip", String(zip), range, times, rows, meta);
}
export async function countyRecord(env, county, range, meta) {
  if (!env || !env.DB) return null;
  try { return await countyRecord0(env, county, range, meta); } catch (e) { return null; }
}
async function countyRecord0(env, county, range, meta) {
  meta = { ...meta, archive_start: ((await env.DB.prepare("SELECT min(ts_utc) t FROM outage_time").first()) || {}).t || null };
  const area = await countyArea(env, county);
  const rows = !area ? [] : (await env.DB.prepare("SELECT ts_utc, outages, customers FROM outage_county WHERE area = ? AND ts_utc >= ? AND ts_utc < ? ORDER BY ts_utc")
    .bind(area, range.start, range.end).all()).results || [];
  return buildRecord("county", county.slug, range, null, rows, { ...meta, name: county.name });
}
