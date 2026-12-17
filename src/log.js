import { surveyCounts } from "./survey.js";
// What was asked, never who: no IPs, no accounts; a ZIP code is kept as its first 3 digits. A logging hiccup never costs an answer.
export const CRAWLERS = ["ClaudeBot", "Claude-SearchBot", "GPTBot", "OAI-SearchBot", "Googlebot", "Google-Extended", "bingbot", "Applebot", "PerplexityBot",
  "Meta-ExternalAgent", "Amazonbot", "Bytespider", "CCBot", "DuckAssistBot", "YandexBot", "Baiduspider", "AhrefsBot", "SemrushBot",
  // (Dec 14, owner: "Yes" - keep the people count honest) Google's page testers run the page like a browser and would count as new people
  "Google-InspectionTool", "GoogleOther", "Chrome-Lighthouse", "Google-PageRenderer", "Google-Read-Aloud", "AdsBot-Google", "Mediapartners-Google", "Storebot-Google"];
export const SELF_UA = "localsig-self-test";   // the owner's fresh-agent test - counted on its own
// (Dec 5, owner: "Yes all") the owner's own browsers: a cookie set by a link only Morty can make (from the stats key) - their visits are
// counted on their own, not as visitors. It marks his browser only; nothing about anyone else changes.
export const OWNER_UA = "localsig-owner";
// (Dec 8, owner: "Yes" - the Dec 7 spike walked every county at 4 AM as a plain browser) a visitor loading more than BURST_LIMIT
// pages or API answers in BURST_MIN minutes is logged as automatic. The visitor is told apart by a hash of address + browser + day,
// kept only as a counter at the edge for those minutes - never in the database, gone the next day.
export const BURST_UA = "auto-burst", BURST_LIMIT = 30, BURST_MIN = 10;
const burstMem = new Map();   // where there's no edge cache (tests), and a first count within one worker
export async function burstCheck(request, origin, ctx, now = Date.now()) {
  try {
    const who = (request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "") + "|" + (request.headers.get("user-agent") || "") + "|" + new Date(now).toISOString().slice(0, 10);
    const h = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(who)))).slice(0, 8).map(b => b.toString(16).padStart(2, "0")).join("");
    const key = `${origin}/__burst/${h}/${Math.floor(now / (BURST_MIN * 60e3))}`;
    const c = typeof caches !== "undefined" && caches.default;
    let n = 0;
    if (c) { const hit = await c.match(key); n = hit ? (await hit.json()).n || 0 : 0; }
    else n = burstMem.get(key) || 0;
    n += 1;
    if (c) { const p = c.put(key, new Response(JSON.stringify({ n }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + (BURST_MIN * 60 + 60) } })); if (ctx && ctx.waitUntil) ctx.waitUntil(p); }
    else { burstMem.set(key, n); if (burstMem.size > 5000) burstMem.clear(); }
    return n > BURST_LIMIT;
  } catch { return false; }
}
export async function ownerToken(key) {
  if (!key) return null;
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key + "|owner"));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
export async function isOwner(request, env) {
  const m = /(?:^|;\s*)ls_owner=([a-f0-9]{32})/.exec(request.headers.get("cookie") || "");
  return !!(m && env && env.STATS_KEY && m[1] === await ownerToken(env.STATS_KEY));
}
// agents acting for a person right now (a user asked them) - never counted as crawlers, whatever their user agent says
const USER_AGENTS = ["ChatGPT-User", "Claude-User", "Perplexity-User", "MistralAI-User"];
// (Dec 5) unnamed bots: directory and registry crawlers (EuKollab, KitScout, BrickBlueBot ...) say so in their user agent or client name
const GENERIC_BOT = ["bot", "crawl", "spider", "+http", "livecheck", "scanner", "registry"];
const KNOWN_AGENTS = ["ChatGPT-User", "OAI-SearchBot", "GPTBot", "Claude-User", "Claude-SearchBot", "ClaudeBot", "Claude-Code", "Perplexity-User",
  "PerplexityBot", "Google-Extended", "Googlebot", "bingbot", "Applebot", "Meta-ExternalAgent", "Amazonbot", "Bytespider", "CCBot", "DuckAssistBot",
  "MistralAI-User", "cohere-ai", "Cursor", "python-httpx", "node", "curl", SELF_UA];
export function agentOf(ua) {
  const s = String(ua || "");
  return KNOWN_AGENTS.find(a => s.toLowerCase().includes(a.toLowerCase())) || (/mozilla/i.test(s) ? "browser" : s.slice(0, 60));
}
// (Dec 10, owner: "we should see what people are submitting so that we can adjust") for a lookup the site couldn't answer, what was
// typed: letters, digits, spaces and . , ' - only, 30 characters. Never kept for an answered lookup, never anything about who asked.
export const askedText = v => { const s = String(v == null ? "" : v).replace(/[^A-Za-z0-9 .,'-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 30); return s || null; };
export function logCall(env, ctx, row) {
  if (!env || !env.DB) return;
  const cut = (v, n = 60) => (v == null || v === "" ? null : String(v).slice(0, n));
  try {
    const asked = row.status === "unknown" ? askedText(row.asked != null ? row.asked : row.zip != null && row.zip !== "" ? row.zip : row.county) : null;
    // (Dec 17, owner: "Yes" - the stats re-checked every row's user agent 27 times and overloaded the database) who it was - a real
    // visitor, a crawler, a monitor - is worked out once, here, by the same SQL the counts used, and kept with the row (r, nc, cr, pr)
    const stmt = env.DB.prepare(`INSERT INTO calls (ts, kind, client, ua, tool, county, zip3, status, asked, r, nc, cr, pr) SELECT ts, kind, client, ua, tool, county, zip3, status, asked, ${FLAGS} FROM (SELECT ? ts, ? kind, ? client, ? ua, ? tool, ? county, ? zip3, ? status, ? asked)`)
      .bind(new Date().toISOString(), cut(row.kind, 20), cut(row.client, 80), cut(row.ua), cut(row.tool, 40), cut(row.county, 40),
            /^\d{3}/.test(String(row.zip || "")) ? String(row.zip).slice(0, 3) : null, cut(row.status, 20), asked);
    const p = stmt.run().catch(() => {});
    if (ctx && ctx.waitUntil) ctx.waitUntil(p);
  } catch {}
}
const WHO = "lower(coalesce(client, '') || ' ' || coalesce(ua, ''))";
const IS_CRAWL = "((" + CRAWLERS.map(c => `coalesce(ua, '') LIKE '%${c}%'`).join(" OR ") + " OR " + GENERIC_BOT.map(w => `${WHO} LIKE '%${w}%'`).join(" OR ") +
  ") AND NOT (" + USER_AGENTS.map(c => `coalesce(ua, '') LIKE '%${c}%'`).join(" OR ") + "))";
// (Dec 10, owner: "yes") the owner's own check scripts ("Morty-check", Dec 4-6) are his, not visitors
const NOT_CRAWL = `(NOT ${IS_CRAWL} AND coalesce(ua, '') NOT LIKE '%${SELF_UA}%' AND coalesce(ua, '') NOT LIKE '%${OWNER_UA}%' AND coalesce(ua, '') NOT LIKE '%Morty-check%' AND coalesce(ua, '') <> '${BURST_UA}')`;
// (Dec 9, owner: "yes") MCP directory and uptime checkers too: prober, liveness, catalog, directory, index, census
// (Dec 11) and the directory bots that call each tool with no arguments (BrickBlueBot, ProngBot, KitScout's LiveCheck and free-test)
const PROBE_SQL = "(" + ["probe", "monitor", "mcpbeat", "sentinel", "uptime", "healthcheck", "statuscake", "pingdom", "liveness", "catalog", "directory", "index", "census", "bot", "livecheck", "free-test"].map(w => `lower(coalesce(client, '') || ' ' || coalesce(ua, '')) LIKE '%${w}%'`).join(" OR ") + ")";
const REAL = `${NOT_CRAWL} AND NOT ${PROBE_SQL} AND kind IN ('mcp_call', 'api', 'page')`;
// (Dec 9, owner: "yes") a person's page view is the browser's own "seen" signal (worker.js withSeen) - a page fetched by something that
// never shows it isn't one. Agents and the API are counted by their requests, as before. SEEN_START: the first day of seen signals.
// (Dec 9, owner: "yes") an API or MCP request labeled "browser" or with no label is a script: the site's own pages never call the API
const REAL_V = `${NOT_CRAWL} AND NOT ${PROBE_SQL} AND (kind = 'seen' OR (kind IN ('mcp_call', 'api') AND coalesce(ua, '') NOT IN ('browser', '')) OR (kind = 'page' AND (` + USER_AGENTS.map(c => `coalesce(ua, '') LIKE '%${c}%'`).join(" OR ") + `)))`;   // a person's agent reading a page for them still counts
export const SEEN_START = "2026-12-09";
// (Dec 17) the four answers kept on each row - also what scripts/backfill_calls_flags.mjs fills in for rows logged before
export const FLAGS = `(${REAL_V}), (${NOT_CRAWL}), (${IS_CRAWL}), (${PROBE_SQL})`;
export const FLAG_SET = `r = (${REAL_V}), nc = (${NOT_CRAWL}), cr = (${IS_CRAWL}), pr = (${PROBE_SQL})`;

async function countAll(env, table) {   // a table's row count; null if it can't be read
  try { const r = await env.DB.prepare("SELECT count(*) n FROM " + table).first(); return (r && r.n) || 0; } catch (e) { return null; }
}
// the owner's counts (key in the STATS_KEY secret)
export async function stats(request, env, json) {
  const key = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!env.STATS_KEY || key !== env.STATS_KEY) return json({ error: "not allowed" }, 403);
  if (!env.DB) return json({ error: "no database bound" }, 500);
  const u = new URL(request.url), days = Math.min(90, Math.max(1, +u.searchParams.get("days") || 7));
  // (Dec 17) kept 15 minutes at the edge, so opening the Agents page again doesn't count everything again; ?fresh=1 skips it
  const cache = typeof caches !== "undefined" && caches.default, ck = `${u.origin}/__stats/${days}`;
  if (cache && u.searchParams.get("fresh") !== "1") { const hit = await cache.match(ck); if (hit) return json({ ...(await hit.json()), cached: true }); }
  const since = new Date(Date.now() - days * 864e5).toISOString();
  // (Dec 17: the daily page-view bars read 0 every day while by_page counted 700 - a later query was failing quietly) failures are
  // counted and the first messages returned as _failed, so the owner's page can say a number is missing rather than zero
  const failed = [];
  const q = sql => env.DB.prepare(sql).bind(since).all().then(r => r.results).catch(e => { failed.push(String(e && e.message || e).slice(0, 160) + " | " + sql.slice(0, 60)); return null; });   // null = couldn't read, never a quiet 0
  const one = async sql => { const r = await q(sql); return r == null ? null : (r[0] || {}).n || 0; };
  const out = { days, seen_start: SEEN_START,
    real_questions: await one(`SELECT count(*) n FROM calls WHERE ts >= ? AND r = 1`),
    real_by_day: await q(`SELECT substr(ts,1,10) day, count(*) n FROM calls WHERE ts >= ? AND r = 1 GROUP BY day ORDER BY day`),
    by_door: await q(`SELECT kind, count(*) n FROM calls WHERE ts >= ? AND r = 1 GROUP BY kind ORDER BY n DESC`),
    by_tool: await q(`SELECT tool, count(*) n FROM calls WHERE ts >= ? AND r = 1 AND tool IS NOT NULL GROUP BY tool ORDER BY n DESC`),
    by_agent: await q(`SELECT coalesce(client, ua) agent, count(*) n FROM calls WHERE ts >= ? AND r = 1 GROUP BY agent ORDER BY n DESC LIMIT 15`),
    top_counties: await q(`SELECT county, count(*) n FROM calls WHERE ts >= ? AND r = 1 AND county IS NOT NULL GROUP BY county ORDER BY n DESC LIMIT 10`),
    unknown_asks: await q(`SELECT coalesce(asked, county, 'ZIP ' || zip3 || '..') county, count(*) n FROM calls WHERE ts >= ? AND nc = 1 AND pr = 0 AND kind IN ('mcp_call', 'api', 'page') AND status = 'unknown' AND coalesce(nullif(trim(asked), ''), county, zip3) IS NOT NULL GROUP BY 1 ORDER BY n DESC LIMIT 10`),   // (Dec 14) lookups that named nothing (bots, blank forms) aren't misses   // (Dec 11) a ZIP page that found nothing shows its first 3 digits   // (Dec 10) what was typed
    mcp_connects: await one(`SELECT count(*) n FROM calls WHERE ts >= ? AND kind = 'mcp_init' AND nc = 1 AND NOT pr = 1`),
    self_tests: await one(`SELECT count(*) n FROM calls WHERE ts >= ? AND coalesce(ua, '') LIKE '%${SELF_UA}%'`),
    probe_calls: await one(`SELECT count(*) n FROM calls WHERE ts >= ? AND pr = 1`),
    crawl_total: await one(`SELECT count(*) n FROM calls WHERE ts >= ? AND cr = 1`),
    // (Dec 5, owner: "Yes all") his own visits, each page's views, and the two lists people join
    owner_views: await one(`SELECT count(*) n FROM calls WHERE ts >= ? AND kind <> 'seen' AND coalesce(ua, '') LIKE '%${OWNER_UA}%'`),
    // (Dec 13, owner: "Yes") different people: a seen row marked "new"/"back" is one browser's first view that day (worker.js
    // seenScript). Days are Maryland days (UTC-5; off by an hour in summer). One person on two devices counts twice.
    visitors_by_day: await q(`SELECT substr(datetime(ts, '-5 hours'), 1, 10) day, sum(status = 'new') new, sum(status = 'back') back FROM calls WHERE ts >= ? AND r = 1 AND kind = 'seen' AND status IN ('new', 'back') GROUP BY day ORDER BY day`),
    by_page: await q(`SELECT tool, count(*) n FROM calls WHERE ts >= ? AND r = 1 AND kind = 'seen' GROUP BY tool ORDER BY n DESC`),
    alert_subscribers: await countAll(env, "alert_subs"),
    signups: await countAll(env, "access_requests"),
    survey: await surveyCounts(env, since),
    // (Dec 9, owner: "Yes") whole-home quote requests waiting, by county - counts only (the requests themselves: /quote/list)
    quotes_by_county: await (async () => { try { return (await env.DB.prepare("SELECT coalesce(county, '') county, count(*) n FROM quote_requests GROUP BY county ORDER BY n DESC").all()).results || []; } catch (e) { return []; } })(),
    // (Dec 9, owner: "build the county spots and the stats") Be ready views by county - the number a county sponsor is sold on
    ready_by_county: await q(`SELECT coalesce(county, '') county, count(*) n FROM calls WHERE ts >= ? AND r = 1 AND kind = 'seen' AND tool = 'ready' GROUP BY county ORDER BY n DESC`),
    // (Dec 8, owner: "#2") the HOA cards: views of each ZIP's card on other sites, and taps through to the ZIP page (?ref=card-<zip>)
    cards: await q(`SELECT substr(tool, 8) zip, count(*) n FROM calls WHERE ts >= ? AND r = 1 AND kind = 'seen' AND tool LIKE 'widget:%' GROUP BY zip ORDER BY n DESC`),
    card_taps: await q(`SELECT substr(tool, 6) zip, count(*) n FROM calls WHERE ts >= ? AND kind = 'ref' AND tool LIKE 'card-%' AND nc = 1 GROUP BY zip ORDER BY n DESC`),
    // (Dec 8, owner: "Yes") views logged as automatic - a visitor going faster than BURST_LIMIT in BURST_MIN minutes
    pages_fetched: await one(`SELECT count(*) n FROM calls WHERE ts >= ? AND nc = 1 AND pr = 0 AND kind IN ('mcp_call', 'api', 'page') AND kind = 'page'`),   // (Dec 9) page fetches that look like people, shown or not
    automatic: await one(`SELECT count(*) n FROM calls WHERE ts >= ? AND ua = '${BURST_UA}' AND kind <> 'seen'`),
    // (Dec 8, owner: "probably me and the testers yesterday") the shape of page views, to tell people from something automatic:
    // views per hour (people come in bursts and sleep; a loop is flat), and how many different counties/ZIP areas were viewed
    by_hour: await q(`SELECT substr(ts,1,13) hour, count(*) n FROM calls WHERE ts >= ? AND r = 1 AND kind = 'seen' GROUP BY hour ORDER BY hour`),
    page_spread: await q(`SELECT tool, count(*) n, count(DISTINCT coalesce(county, '') || '|' || coalesce(zip3, '')) places FROM calls WHERE ts >= ? AND nc = 1 AND pr = 0 AND kind IN ('mcp_call', 'api', 'page') AND kind = 'page' GROUP BY tool ORDER BY n DESC`),
    // (Dec 8, owner: "let's go" - the sponsor pitch) Be ready tile clicks by product id; visitors only, never who
    clicks: await q(`SELECT tool, count(*) n FROM calls WHERE ts >= ? AND kind = 'click' AND nc = 1 GROUP BY tool ORDER BY n DESC`),
    downloads: await q(`SELECT tool, count(*) n FROM calls WHERE ts >= ? AND kind = 'download' AND nc = 1 GROUP BY tool ORDER BY n DESC`),   // (Dec 9) /data files
    searches: await q(`SELECT tool, count(*) n FROM calls WHERE ts >= ? AND kind = 'search' AND nc = 1 GROUP BY tool ORDER BY n DESC`),   // (Dec 12) header / box-home / box-zip
    from_links: await q(`SELECT tool ref, count(*) n FROM calls WHERE ts >= ? AND kind = 'ref' GROUP BY tool ORDER BY n DESC`),   // (Dec 6) ?ref=weekly visits   // (Dec 6) the one-tap question: answers only, never who
  };
  out._failed = failed.slice(0, 5); out._failed_n = failed.length;
  if (cache && !failed.length) await cache.put(ck, new Response(JSON.stringify(out), { headers: { "content-type": "application/json", "cache-control": "public, max-age=900" } }));
  return json(out);
}
