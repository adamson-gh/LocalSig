// (Dec 3, plan #315) Local Signals' outage archive: Maryland's public outage feeds keep only 3 weeks, so Local Signals keeps every
// 15-minute reading. Minimal on purpose - nothing public is built on it until people ask.
//   outage_county(ts_utc, area, outages, customers)  - all 24 areas every reading (zeros included: 24 rows is small)
//   outage_zip(ts_utc, zip, outages)                   - only ZIPs with outages > 0 (owner: "Use implied zeros")
//   zip_set(set_id, zips)                              - the ZIPs the state listed, stored once per change
//   outage_time(ts_utc, ts_src, set_id, status)        - one row per reading: a listed ZIP with no outage_zip row had 0
//   outage_fix(...)                                    - a reading the state changed after we stored it (newest kept)
// The same shape() is used by the hourly Worker pull and the PC's backfill (scripts/archive_backfill.mjs), so both write
// identical rows; tests rebuild the zeros exactly (rebuild()).

export const FEEDS = {
  county: { id: "uxq4-6wxf", name: "Maryland power outages by county (MDEM via Maryland Open Data)" },
  zip: { id: "nktk-ei6p", name: "Maryland power outages by ZIP code (MDEM via Maryland Open Data)" },
};
export const feedUrl = (feed, since, limit = 2000, offset = 0) =>
  `https://opendata.maryland.gov/resource/${FEEDS[feed].id}.json?` + new URLSearchParams({
    $where: since ? `dt_stamp >= '${since}'` : "dt_stamp IS NOT NULL", $order: "dt_stamp, uid", $limit: String(limit), $offset: String(offset) });

const n = v => Math.round(Number(v) || 0);
// the state's stamp is a Maryland clock time ("2026-12-03T00:16:05.000"); kept as given (ts_src) and as UTC (ts_utc)
export const src = s => String(s || "").slice(0, 19);
export function utcOf(s) {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d))?/.exec(s || "");
  if (!m) return "";
  const local = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`;
  for (const h of [5, 4]) {   // EST, then EDT; at the fall-back hour the earlier (EDT) reading is the one that comes first
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] + h, +m[5], +(m[6] || 0)));
    const back = d.toLocaleString("sv-SE", { timeZone: "America/New_York", hour12: false }).replace(" ", "T").slice(0, 16);
    if (back === local) return d.toISOString().slice(0, 19) + "Z";
  }
  return "";
}
// a short stable id for a set of ZIPs (FNV-1a + count) - the set itself is stored, so the id only has to be stable
export function setId(zips) {
  let h = 0x811c9dc5;
  for (const c of zips.join(",")) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0") + "-" + zips.length;
}

// rows from both feeds -> what gets stored. A reading missing from one feed is "county_only" / "zip_only" (filled in later).
export function shape(countyRows, zipRows) {
  const times = {}, county = [], zip = [], sets = {};
  const t = s => (times[src(s)] = times[src(s)] || { ts_src: src(s), ts_utc: utcOf(s), c: false, zips: null });
  for (const r of countyRows || []) {
    if (!r.dt_stamp || !r.area) continue;
    const x = t(r.dt_stamp); x.c = true;
    county.push({ ts_utc: x.ts_utc, area: String(r.area).trim(), outages: n(r.outages), customers: n(r.customers) });
  }
  for (const r of zipRows || []) {
    const z = String(r.area || "").trim().padStart(5, "0");
    if (!r.dt_stamp || !/^\d{5}$/.test(z)) continue;
    const x = t(r.dt_stamp); (x.zips = x.zips || []).push(z);
    if (n(r.outages) > 0) zip.push({ ts_utc: x.ts_utc, zip: z, outages: n(r.outages) });
  }
  const out = [];
  for (const x of Object.values(times)) {
    if (!x.ts_utc) continue;
    let set_id = null;
    if (x.zips) { const zs = [...new Set(x.zips)].sort(); set_id = setId(zs); sets[set_id] = zs.join(","); }
    out.push({ ts_utc: x.ts_utc, ts_src: x.ts_src, set_id, status: x.c && x.zips ? "ok" : x.c ? "county_only" : "zip_only" });
  }
  out.sort((a, b) => a.ts_utc < b.ts_utc ? -1 : 1);
  return { times: out, county, zip, sets };
}
// the full ZIP readings again, zeros included (what the state listed) - for tests and any future download
export function rebuild(times, sets, zipRows) {
  const by = {};
  for (const r of zipRows) (by[r.ts_utc] = by[r.ts_utc] || {})[r.zip] = r.outages;
  const out = {};
  for (const t of times) if (t.set_id) out[t.ts_utc] = Object.fromEntries(String(sets[t.set_id] || "").split(",").filter(Boolean).map(z => [z, (by[t.ts_utc] || {})[z] || 0]));
  return out;
}
// what changed for readings already stored: [{ts_utc, what, key, old, new}] (old/new null = row appeared/vanished)
export function changes(old, cur) {
  const out = [], idx = rows => Object.fromEntries(rows.map(r => [r.ts_utc + "|" + (r.area || r.zip), r]));
  for (const [what, a, b, f] of [["county", old.county, cur.county, r => `${r.outages}/${r.customers}`], ["zip", old.zip, cur.zip, r => String(r.outages)]]) {
    const A = idx(a), B = idx(b);
    for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
      const o = A[k] ? f(A[k]) : null, c = B[k] ? f(B[k]) : null;
      if (o !== c) out.push({ ts_utc: k.split("|")[0], what, key: k.split("|")[1], old: o, new: c });
    }
  }
  const T = Object.fromEntries(old.times.map(t => [t.ts_utc, t]));
  for (const t of cur.times) if (T[t.ts_utc] && T[t.ts_utc].set_id && t.set_id && T[t.ts_utc].set_id !== t.set_id) out.push({ ts_utc: t.ts_utc, what: "zip_set", key: "", old: T[t.ts_utc].set_id, new: t.set_id });
  return out;
}

// SQL for a shaped batch. fresh = INSERT OR IGNORE (backfill); the Worker passes replace = true for re-read readings.
export function statements(s, replace = false) {
  const verb = replace ? "INSERT OR REPLACE" : "INSERT OR IGNORE";
  return [
    ...Object.entries(s.sets).map(([id, zips]) => ["INSERT OR IGNORE INTO zip_set (set_id, zips) VALUES (?, ?)", [id, zips]]),
    ...s.times.map(t => [`${verb} INTO outage_time (ts_utc, ts_src, set_id, status) VALUES (?, ?, ?, ?)`, [t.ts_utc, t.ts_src, t.set_id, t.status]]),
    ...s.county.map(r => [`${verb} INTO outage_county (ts_utc, area, outages, customers) VALUES (?, ?, ?, ?)`, [r.ts_utc, r.area, r.outages, r.customers]]),
    ...s.zip.map(r => [`${verb} INTO outage_zip (ts_utc, zip, outages) VALUES (?, ?, ?)`, [r.ts_utc, r.zip, r.outages]]),
  ];
}

const run = async (env, status, detail) => {
  try { await env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, ?, ?, ?)").bind(new Date().toISOString(), "outage_archive", status, String(detail).slice(0, 300)).run(); } catch {}
};
// (Dec 10) Maryland Open Data (Socrata) answers 403 to unidentified requests over its shared limit - the Worker's shared Cloudflare
// addresses hit it from Dec 9 on. A free app token (Worker secret SOCRATA_TOKEN) gives Local Signals its own allowance.
export const socrataHeaders = (token, ua) => ({ "User-Agent": ua, Accept: "application/json", ...(String(token || "").trim() ? { "X-App-Token": String(token).trim() } : {}) });
export async function pull(feed, since, fetcher, limit = 2000, token = "") {
  let r = await fetcher(feedUrl(feed, since, limit), { headers: socrataHeaders(token, "Local Signals (public Maryland outage archive)") });
  // (Dec 10) a token the portal rejects ("Invalid app_token specified") must not stop the pull: try once without it, and say so
  let note = "";
  if (!r.ok && r.status === 403 && String(token || "").trim()) { const why = await r.clone().text().catch(() => "");
    if (/app_token/i.test(why)) { note = " [token rejected]"; r = await fetcher(feedUrl(feed, since, limit), { headers: socrataHeaders("", "Local Signals (public Maryland outage archive)") }); token = ""; } }
  // (Dec 10) a refusal records what answered: Socrata's own JSON error (a token or limit problem) or a bare web-server page (blocked before Socrata)
  if (!r.ok) { const ct = (r.headers && r.headers.get && r.headers.get("content-type")) || "", body = await r.text().catch(() => "");
    throw new Error(`${feed} HTTP ${r.status}${token ? " (token sent)" : ""}${note} ${ct.split(";")[0]} ${body.replace(/\s+/g, " ").slice(0, 120)}`.trim()); }
  const rows = await r.json();
  if (!Array.isArray(rows)) throw new Error(`${feed} unreadable`);
  // a full page may end partway through a reading: drop that reading, the next run reads it whole
  if (rows.length >= limit && rows.length) { const lastStamp = rows[rows.length - 1].dt_stamp; return rows.filter(x => x.dt_stamp !== lastStamp); }
  return rows;
}
// the hourly pull: everything from the newest complete reading on (that reading is read again, so a late change is caught)
export async function collect(env, { fetcher = fetch } = {}) {
  if (!env || !env.DB) return { status: "no database" };
  try {
    const last = await env.DB.prepare("SELECT ts_src FROM outage_time WHERE status = 'ok' ORDER BY ts_utc DESC LIMIT 1").first();
    const since = last ? last.ts_src : "";
    if (!since) { await run(env, "waiting", "empty archive - run the backfill from the PC first"); return { status: "waiting" }; }
    const tok = env.SOCRATA_TOKEN || "";
    const [c, z] = await Promise.all([pull("county", since, fetcher, 2000, tok), pull("zip", since, fetcher, 2000, tok)]);
    const cur = shape(c, z);
    if (!cur.times.length) { await run(env, "ok", "no new readings"); return { status: "ok", readings: 0 }; }
    const stamps = cur.times.map(t => t.ts_utc), ph = stamps.map(() => "?").join(",");
    const q = sql => env.DB.prepare(sql).bind(...stamps).all().then(r => r.results || []);
    const old = { times: await q(`SELECT ts_utc, set_id, status FROM outage_time WHERE ts_utc IN (${ph})`),
                  county: await q(`SELECT ts_utc, area, outages, customers FROM outage_county WHERE ts_utc IN (${ph})`),
                  zip: await q(`SELECT ts_utc, zip, outages FROM outage_zip WHERE ts_utc IN (${ph})`) };
    const had = new Set(old.times.map(t => t.ts_utc)), oldSet = Object.fromEntries(old.times.map(t => [t.ts_utc, t.set_id]));
    // compare a feed only where both the stored and the new reading have it: a county_only reading gaining its ZIPs is a fill, not a change
    const hasC = (rows, ts) => rows.some(r => r.ts_utc === ts);
    const cmpC = new Set(stamps.filter(ts => had.has(ts) && hasC(old.county, ts) && hasC(cur.county, ts)));
    const cmpZ = new Set(cur.times.filter(t => had.has(t.ts_utc) && t.set_id && oldSet[t.ts_utc]).map(t => t.ts_utc));
    const fixes = changes({ times: old.times.filter(t => cmpZ.has(t.ts_utc)), county: old.county.filter(r => cmpC.has(r.ts_utc)), zip: old.zip.filter(r => cmpZ.has(r.ts_utc)) },
                          { times: cur.times.filter(t => cmpZ.has(t.ts_utc)), county: cur.county.filter(r => cmpC.has(r.ts_utc)), zip: cur.zip.filter(r => cmpZ.has(r.ts_utc)) });
    // a stored reading is never downgraded: one the new pull has only partly is left as it was. (Dec 3: the free plan allows
    // 100k row writes a day for the whole account) a re-read reading is written again only if it was partial or changed
    const changed = new Set(fixes.map(f => f.ts_utc));
    const oldStatus = Object.fromEntries(old.times.map(t => [t.ts_utc, t.status]));
    const keep = cur.times.filter(t => !had.has(t.ts_utc) || (t.status === "ok" && (oldStatus[t.ts_utc] !== "ok" || changed.has(t.ts_utc))));
    const k = new Set(keep.map(t => t.ts_utc));
    const write = { times: keep, sets: Object.fromEntries(Object.entries(cur.sets).filter(([id]) => keep.some(t => t.set_id === id))), county: cur.county.filter(r => k.has(r.ts_utc)), zip: cur.zip.filter(r => k.has(r.ts_utc)) };
    const seen = new Date().toISOString();
    const stmts = [
      ...keep.filter(t => had.has(t.ts_utc) && t.set_id).map(t => ["DELETE FROM outage_zip WHERE ts_utc = ?", [t.ts_utc]]),
      ...statements(write, true),
      ...fixes.map(f => ["INSERT INTO outage_fix (ts_utc, what, key, old, new, seen) VALUES (?, ?, ?, ?, ?, ?)", [f.ts_utc, f.what, f.key, f.old, f.new, seen]]),
    ];
    for (let i = 0; i < stmts.length; i += 200) await env.DB.batch(stmts.slice(i, i + 200).map(([sql, args]) => env.DB.prepare(sql).bind(...args)));
    const added = stamps.filter(s => !had.has(s)).length;
    await run(env, "ok", `${added} new readings, ${fixes.length} changes, newest ${stamps[stamps.length - 1]}`);
    return { status: "ok", readings: added, changes: fixes.length };
  } catch (e) {
    await run(env, "failed", String(e && e.message || e));
    return { status: "failed", error: String(e && e.message || e) };
  }
}

// owner-only health: size, span, gaps (> 20 minutes between readings), how far behind, recent runs
export async function status(env, now = new Date()) {
  const one = async sql => (await env.DB.prepare(sql).first()) || {};
  const all = async sql => (await env.DB.prepare(sql).all()).results || [];
  const span = await one("SELECT count(*) readings, min(ts_utc) first, max(ts_utc) last, sum(status != 'ok') partial FROM outage_time");
  const gaps = await all(`SELECT prev, ts_utc FROM (SELECT ts_utc, lag(ts_utc) OVER (ORDER BY ts_utc) prev FROM outage_time)
                          WHERE prev IS NOT NULL AND (julianday(ts_utc) - julianday(prev)) * 1440 > 20 ORDER BY ts_utc DESC LIMIT 20`);
  const rows = { county: (await one("SELECT count(*) n FROM outage_county")).n || 0, zip: (await one("SELECT count(*) n FROM outage_zip")).n || 0,
                 zip_sets: (await one("SELECT count(*) n FROM zip_set")).n || 0, changes: (await one("SELECT count(*) n FROM outage_fix")).n || 0 };
  const runs = await all("SELECT ts, status, detail FROM collector_runs WHERE name = 'outage_archive' ORDER BY ts DESC LIMIT 10");
  const behind = span.last ? Math.round((now - new Date(span.last)) / 36e5 * 10) / 10 : null;
  return { readings: span.readings || 0, first: span.first || null, last: span.last || null, partial: span.partial || 0, hours_behind: behind,
           gaps: gaps.map(g => ({ from: g.prev, to: g.ts_utc })), rows, runs };
}
