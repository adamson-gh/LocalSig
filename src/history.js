// (Dec 4, 2026, owner: "Yes" - a public history page per ZIP, with a "get access" sign-up) the outage archive (src/archive.js) read
// back as a ZIP code's history: how often it lost power, for how long, its worst readings. Free; the sign-up asks who'd want more.
// Readings are every 15 minutes; a ZIP with no row in a reading had 0 outages (implied zeros, see schema.sql).

const STEP_MS = 15 * 60 * 1000;
const GAP_MS = 50 * 60 * 1000;          // readings further apart than this break an outage (the archive had a gap)
export const isZip = z => /^2[01]\d{3}$/.test(String(z || "")) && +String(z).slice(0, 3) >= 206 && +String(z).slice(0, 3) <= 219;

// UTC stamp -> Maryland calendar day (YYYY-MM-DD)
const MD_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
export const mdDay = ts => MD_DAY.format(new Date(ts));
const MD_TIME = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
export const mdWhen = ts => MD_TIME.format(new Date(ts));

/** Pure: reading times (UTC, sorted) + this ZIP's rows -> the summary. Exported for tests. */
export function summarize(zip, times, rows, now = Date.now()) {
  const out = new Map(rows.map(r => [r.ts_utc, +r.outages || 0]));
  const res = { zip, readings: times.length, from: times[0] || null, to: times[times.length - 1] || null, days: 0,
                readings_out: 0, share_pct: 0, outages: 0, hours_out: 0, longest: null, worst: null, recent: [], daily: [] };
  if (!times.length) return res;
  res.days = Math.max(1, Math.round((Date.parse(res.to) - Date.parse(res.from)) / 864e5));
  const events = [];
  let cur = null, prevT = null;
  const close = () => { if (cur) { cur.hours = Math.round(((Date.parse(cur.end) - Date.parse(cur.start)) + STEP_MS) / 36e5 * 10) / 10; events.push(cur); cur = null; } };
  const daily = new Map();
  for (const t of times) {
    const v = out.get(t) || 0, tm = Date.parse(t), d = mdDay(t);
    if (!daily.has(d)) daily.set(d, 0);
    if (prevT !== null && tm - prevT > GAP_MS) close();
    if (v > 0) {
      res.readings_out++;
      daily.set(d, Math.max(daily.get(d), v));
      if (!res.worst || v > res.worst.outages) res.worst = { ts: t, outages: v };
      if (!cur) cur = { start: t, end: t, peak: v };
      else { cur.end = t; cur.peak = Math.max(cur.peak, v); }
    } else close();
    prevT = tm;
  }
  close();
  res.share_pct = Math.round(1000 * res.readings_out / times.length) / 10;
  res.outages = events.length;
  res.hours_out = Math.round(res.readings_out * STEP_MS / 36e5 * 10) / 10;   // each reading with an outage stands for 15 minutes
  res.longest = events.reduce((a, e) => (!a || e.hours > a.hours ? e : a), null);
  res.recent = events.slice(-5).reverse();
  res.daily = [...daily.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([d, max]) => ({ d, max }));
  return res;
}

/** The ZIP's history from D1 over the last `days` days. */
export async function zipHistory(env, zip, days = 90) {
  if (!env || !env.DB) return null;
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 19) + "Z";
  const times = ((await env.DB.prepare("SELECT ts_utc FROM outage_time WHERE status IN ('ok','zip_only') AND ts_utc >= ? ORDER BY ts_utc")
    .bind(since).all()).results || []).map(r => r.ts_utc);
  const rows = (await env.DB.prepare("SELECT ts_utc, outages FROM outage_zip WHERE zip = ? AND ts_utc >= ? ORDER BY ts_utc")
    .bind(String(zip), since).all()).results || [];
  return summarize(String(zip), times, rows);
}

// ---- the sign-up ("get access")
const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[A-Za-z]{2,24}$/;
export function readSignup(f) {
  const email = String(f.get("email") || "").trim(), use = String(f.get("use") || "").trim().slice(0, 400);
  const zip = String(f.get("zip") || "").trim(), trap = String(f.get("website") || "");
  if (trap) return { spam: true };
  if (!EMAIL.test(email)) return { error: "That email address doesn't look right." };
  return { email: email.toLowerCase(), use, zip3: isZip(zip) ? zip.slice(0, 3) : null };
}
export async function saveSignup(env, s) {
  if (!env || !env.DB) return { error: "Sign-ups aren't open right now." };
  const hour = new Date(Date.now() - 36e5).toISOString();
  const n = (await env.DB.prepare("SELECT count(*) n FROM access_requests WHERE ts >= ?").bind(hour).first()) || {};
  if ((n.n || 0) >= 30) return { error: "Too many sign-ups this hour - please try again later." };
  const dup = await env.DB.prepare("SELECT 1 x FROM access_requests WHERE email = ?").bind(s.email).first();
  if (dup) return { ok: true, again: true };
  await env.DB.prepare("INSERT INTO access_requests (ts, email, use, zip3) VALUES (?, ?, ?, ?)")
    .bind(new Date().toISOString(), s.email, s.use, s.zip3).run();
  return { ok: true };
}
