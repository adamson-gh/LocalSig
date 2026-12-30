// (Dec 29, owner: "Add grid warnings") PJM's official emergency postings (emergencyprocedures.pjm.com), not its news blog.
// Each posting has a public page at viewposting.jsf?id=N, and the ids run in order with no gaps, so every 15 minutes the
// worker asks for the ids after the last one it kept (a few requests a run; PJM allows 1,200 a minute) and re-reads the
// ones still running in case PJM ends them early. Only the kinds that matter to a household, and only for Maryland's
// areas, become a Be ready alert with plain words and steps. Alerting (push and email) is unchanged.
export const EP = { name: "PJM Emergency Procedures", page: "https://emergencyprocedures.pjm.com/", post: id => `https://emergencyprocedures.pjm.com/ep/pages/viewposting.jsf?id=${id}` };
export const EP_START = 105628;   // the last posting on Dec 29, 2026 (Dec 14); a fresh database starts after it
export const EP_PROBE = 12;       // at most this many new ids a run; the next run carries on

// Maryland's power areas in PJM's region names (regions.jsf): the zones, and the wide regions that include them
const MD_ZONE = { BGE: "BGE", PEPCO: "Pepco", SMECO: "SMECO", DPL: "Delmarva Power", "FE-AP": "Potomac Edison" };
const MD_WIDE = /^(?:PJM-RTO|RTO|MIDATL|MAD)$/;
const zoneOf = r => Object.keys(MD_ZONE).find(z => r === z || r.startsWith(z + "_"));

// the kinds that reach homes, mildest first. lvl: minor = a heads-up, notable = act today, major = outages possible or under way
export const KINDS = [
  { re: /^(?:Hot|Cold) Weather Alert$/, lvl: "minor", key: "weather",
    t: w => `${w} weather alert for the grid`,
    fy: "PJM expects very high demand from the weather. The grid normally handles it - this is a heads-up.",
    s: ["Run the dryer and dishwasher outside the evening peak, about 4 to 9 PM.", "Keep phones and backup batteries charged."] },
  { re: /^Maximum Generation Emergency\/Load Management Alert|^Voltage Reduction Alert|^Primary Reserve (?:Alert|Warning)/, lvl: "notable", key: "short",
    t: () => "The grid may run short",
    fy: "PJM may need every power plant running and may ask large users to cut back. Outages for homes are still rare.",
    s: ["Hold off on big loads in the evening peak, about 4 to 9 PM.", "Charge phones and backup batteries now.", "Pre-heat or pre-cool the house before the peak."] },
  { re: /Load Mgmt Reduction Action|Curtailment of Non-Essential Building Load|Deploy All Resources|Maximum Generation Emergency Action|Emergency Use of Back-Up Generator|Voltage Reduction Warning|^Voltage Reduction Action/, lvl: "notable", key: "steps",
    t: () => "Grid emergency steps under way",
    fy: "PJM is asking large users to cut back to keep the power on. Saving power at home helps.",
    s: ["Hold off on the dryer, dishwasher and car charging until it ends.", "Set the thermostat a few degrees easier for now.", "Charge phones and backup batteries."] },
  { re: /^Manual Load Dump Warning/, lvl: "major", key: "warn",
    t: () => "Rolling outages possible",
    fy: "The grid is close to running short. Utilities may switch power off to some areas in turns to protect the rest.",
    s: ["Charge phones and backup batteries now.", "Fill a few jugs of water and keep a flashlight at hand.", "Keep the fridge and freezer closed if the power goes off."] },
  { re: /^Manual Load Dump Action|^Load Shed Directive/, lvl: "major", key: "shed",
    t: () => "Rolling outages under way",
    fy: "Utilities are switching power off to some areas in turns to protect the grid. Yours may go off with little notice.",
    s: ["Keep phones charged and use them sparingly.", "Keep the fridge and freezer closed.", "Turn off big appliances so the power comes back gently."] },
];
// local (transmission) versions count only when a Maryland zone is named: "Transmission Security - Manual Load Dump Action"
const kindOf = type => { const t = String(type || "").replace(/^Transmission Security - /, "").replace(/Potential PAI$/, "").trim(); return KINDS.find(k => k.re.test(t)) || null; };

const unesc = s => String(s || "").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const cell = (h, label) => { const m = new RegExp(`<label>${label}<\\/label><\\/td>\\s*<td>([\\s\\S]*?)<\\/td>`).exec(h); return m ? unesc(m[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim() : ""; };
// "05.18.2026 17:00" (Eastern) -> "2026-05-18T17:00"
const local = s => { const m = /(\d\d)\.(\d\d)\.(\d{4}) (\d\d):(\d\d)/.exec(s || ""); return m ? `${m[3]}-${m[1]}-${m[2]}T${m[4]}:${m[5]}` : ""; };

/** One posting page -> {id, type, priority, start, end, regions, text}, or null when the id doesn't exist (yet). */
export function parsePosting(html, id) {
  const h = String(html || ""), type = unesc((/txtMessageTypeName"[^>]*>([^<]+)/.exec(h) || [])[1] || "").trim();
  if (!type) return null;
  return { id: +id, type, priority: unesc((/txtPriority"[^>]*>([^<]+)/.exec(h) || [])[1] || "").trim(),
    start: local(cell(h, "Effective Start Time:")), end: local(cell(h, "Effective End Time:")),
    regions: [...h.matchAll(/class="region-name"[^>]*>([^<]+)</g)].map(m => m[1].trim()),
    text: unesc(((/id="frmPosting:txtMessage"[^>]*>(?:<span[^>]*>)?([\s\S]*?)<\/(?:span|div)>/.exec(h) || [])[1] || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 600) };
}

/** Does a posting matter to Maryland homes? Its kind and, for a local posting, a Maryland zone. -> the kind, or null */
export function forMaryland(p) {
  if (!p) return null;
  const k = kindOf(p.type); if (!k) return null;
  const md = (p.regions || []).some(r => MD_WIDE.test(r) || zoneOf(r));
  if (!md) return null;
  if (/^Transmission Security/.test(p.type) && !(p.regions || []).some(zoneOf)) return null;
  return k;
}

export const nowLocal = (ms = Date.now()) => new Date(ms).toLocaleString("sv-SE", { timeZone: "America/New_York" }).replace(" ", "T").slice(0, 16);

/** The Be ready alerts for the postings in force (or starting within 36 hours), worst first, one per kind. */
export function gridAlerts(posts, now = Date.now()) {
  const n = nowLocal(now), soon = nowLocal(now + 36 * 36e5), rank = { major: 3, notable: 2, minor: 1 }, seen = new Set(), out = [];
  const live = (posts || []).map(p => ({ p, k: forMaryland(p) })).filter(x => x.k && (!x.p.end || x.p.end >= n) && (!x.p.start || x.p.start <= soon))
    .sort((a, b) => (rank[b.k.lvl] - rank[a.k.lvl]) || (b.p.id - a.p.id));
  for (const { p, k } of live) {
    if (seen.has(k.key)) continue; seen.add(k.key);
    const zones = [...new Set((p.regions || []).map(zoneOf).filter(Boolean).map(z => MD_ZONE[z]))];
    const area = (p.regions || []).some(r => MD_WIDE.test(r)) || !zones.length ? "" : ` · ${zones.join(" and ")} area${zones.length > 1 ? "s" : ""}`;
    const starts = p.start && p.start > n ? ` · from ${dayWord(p.start, n)}` : p.end ? ` · until ${dayWord(p.end, n)}` : "";
    out.push({ level: k.lvl, kind: k.key, t: k.t(/^Hot/.test(p.type) ? "Hot" : "Cold") + area + starts, fy: k.fy, s: k.s, link: EP.post(p.id), id: p.id, start: p.start, end: p.end });
  }
  return out;
}
// "2026-05-19T23:59" -> "11:59 PM today" / "tomorrow 5 PM" / "Tuesday 5 PM"
function dayWord(t, n) {
  const [d, hm] = t.split("T"), [h, m] = hm.split(":").map(Number), clock = (h === 23 && m === 59) ? "the end of the day" : `${h % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""} ${h < 12 ? "AM" : "PM"}`;
  const today = n.slice(0, 10), tmr = new Date(Date.parse(today + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
  const day = d === today ? "today" : d === tmr ? "tomorrow" : new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
  return clock === "the end of the day" ? `the end of ${day === "today" ? "today" : day}` : `${day} ${clock}`;
}

/** Every 15 minutes: read the new ids and re-read the running ones. Keeps every posting (the record), returns counts. */
export async function pollGrid(env, { fetcher = fetch, now = Date.now() } = {}) {
  const UA = { "User-Agent": "Local Signals (public Maryland signals)" };
  const get = async id => { const r = await fetcher(EP.post(id), { headers: UA }); if (!r.ok) throw new Error("HTTP " + r.status); return parsePosting(await r.text(), id); };
  const last = ((await env.DB.prepare("SELECT MAX(id) AS m FROM grid_posts").first()) || {}).m || EP_START;
  // (Dec 29, check of the first live runs) "no new posting" and "PJM sent us a page we can't read" looked the same. The last known
  // posting always exists, so it is read first: if it doesn't parse, the run is an error (collector_runs), not a quiet "nothing new".
  if (!(await get(last))) throw new Error(`PJM posting ${last} unreadable - the page may have changed or refused the request`);
  let added = 0, id = last + 1;
  for (; id <= last + EP_PROBE; id++) {
    const p = await get(id); if (!p) break;
    await save(env, p, now); added++;
  }
  // running ones (Maryland kinds only) may be ended early: read them again
  const n = nowLocal(now), live = ((await env.DB.prepare("SELECT id, type, regions FROM grid_posts WHERE md = 1 AND (end_at = '' OR end_at >= ?) ORDER BY id DESC LIMIT 6").bind(n).all()).results || []);
  let rechecked = 0;
  for (const r of live) { try { const p = await get(r.id); if (p) { await save(env, p, now); rechecked++; } } catch {} }
  return { added, rechecked, last: id - 1 };
}
async function save(env, p, now) {
  await env.DB.prepare("INSERT OR REPLACE INTO grid_posts (id, type, priority, start_at, end_at, regions, text, md, seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(p.id, p.type, p.priority, p.start, p.end, p.regions.join(","), p.text, forMaryland(p) ? 1 : 0, new Date(now).toISOString().slice(0, 19) + "Z").run();
}

/** For pages: the Maryland postings that may still be in force. */
export async function readGrid(env, now = Date.now()) {
  const rows = ((await env.DB.prepare("SELECT id, type, priority, start_at, end_at, regions, text FROM grid_posts WHERE md = 1 AND (end_at = '' OR end_at >= ?) ORDER BY id DESC LIMIT 20").bind(nowLocal(now)).all()).results || []);
  const run = ((await env.DB.prepare("SELECT ts FROM collector_runs WHERE name = 'grid' AND status = 'ok' ORDER BY ts DESC LIMIT 1").first().catch(() => null)) || {}).ts || "";
  return { posts: rows.map(r => ({ id: r.id, type: r.type, priority: r.priority, start: r.start_at, end: r.end_at, regions: String(r.regions || "").split(",").filter(Boolean), text: r.text })), checked: run };
}
