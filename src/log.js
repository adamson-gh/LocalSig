// What was asked, never who: no IPs, no accounts; a ZIP code is kept as its first 3 digits. A logging hiccup never costs an answer.
export const CRAWLERS = ["ClaudeBot", "Claude-SearchBot", "GPTBot", "OAI-SearchBot", "Googlebot", "Google-Extended", "bingbot", "Applebot", "PerplexityBot",
  "Meta-ExternalAgent", "Amazonbot", "Bytespider", "CCBot", "DuckAssistBot", "YandexBot", "Baiduspider", "AhrefsBot", "SemrushBot"];
export const SELF_UA = "localsig-self-test";   // the owner's fresh-agent test - counted on its own
const KNOWN_AGENTS = ["ChatGPT-User", "OAI-SearchBot", "GPTBot", "Claude-User", "Claude-SearchBot", "ClaudeBot", "Claude-Code", "Perplexity-User",
  "PerplexityBot", "Google-Extended", "Googlebot", "bingbot", "Applebot", "Meta-ExternalAgent", "Amazonbot", "Bytespider", "CCBot", "DuckAssistBot",
  "MistralAI-User", "cohere-ai", "Cursor", "python-httpx", "node", "curl", SELF_UA];
export function agentOf(ua) {
  const s = String(ua || "");
  return KNOWN_AGENTS.find(a => s.toLowerCase().includes(a.toLowerCase())) || (/mozilla/i.test(s) ? "browser" : s.slice(0, 60));
}
export function logCall(env, ctx, row) {
  if (!env || !env.DB) return;
  const cut = (v, n = 60) => (v == null || v === "" ? null : String(v).slice(0, n));
  try {
    const stmt = env.DB.prepare("INSERT INTO calls (ts, kind, client, ua, tool, county, zip3, status) VALUES (?,?,?,?,?,?,?,?)")
      .bind(new Date().toISOString(), cut(row.kind, 20), cut(row.client, 80), cut(row.ua), cut(row.tool, 40), cut(row.county, 40),
            /^\d{3}/.test(String(row.zip || "")) ? String(row.zip).slice(0, 3) : null, cut(row.status, 20));
    const p = stmt.run().catch(() => {});
    if (ctx && ctx.waitUntil) ctx.waitUntil(p);
  } catch {}
}
const NOT_CRAWL = "(" + CRAWLERS.map(c => `coalesce(ua, '') NOT LIKE '%${c}%'`).join(" AND ") + ` AND coalesce(ua, '') NOT LIKE '%${SELF_UA}%')`;
const IS_CRAWL = "(" + CRAWLERS.map(c => `coalesce(ua, '') LIKE '%${c}%'`).join(" OR ") + ")";
const PROBE_SQL = "(" + ["probe", "monitor", "mcpbeat", "sentinel", "uptime", "healthcheck", "statuscake", "pingdom"].map(w => `lower(coalesce(client, '') || ' ' || coalesce(ua, '')) LIKE '%${w}%'`).join(" OR ") + ")";
const REAL = `${NOT_CRAWL} AND NOT ${PROBE_SQL} AND kind IN ('mcp_call', 'api', 'page')`;

// the owner's counts (key in the STATS_KEY secret)
export async function stats(request, env, json) {
  const key = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!env.STATS_KEY || key !== env.STATS_KEY) return json({ error: "not allowed" }, 403);
  if (!env.DB) return json({ error: "no database bound" }, 500);
  const days = Math.min(90, Math.max(1, +new URL(request.url).searchParams.get("days") || 7));
  const since = new Date(Date.now() - days * 864e5).toISOString();
  const q = sql => env.DB.prepare(sql).bind(since).all().then(r => r.results).catch(() => []);
  const one = async sql => ((await q(sql))[0] || {}).n || 0;
  return json({ days,
    real_questions: await one(`SELECT count(*) n FROM calls WHERE ts >= ? AND ${REAL}`),
    real_by_day: await q(`SELECT substr(ts,1,10) day, count(*) n FROM calls WHERE ts >= ? AND ${REAL} GROUP BY day ORDER BY day`),
    by_door: await q(`SELECT kind, count(*) n FROM calls WHERE ts >= ? AND ${REAL} GROUP BY kind ORDER BY n DESC`),
    by_tool: await q(`SELECT tool, count(*) n FROM calls WHERE ts >= ? AND ${REAL} AND tool IS NOT NULL GROUP BY tool ORDER BY n DESC`),
    by_agent: await q(`SELECT coalesce(client, ua) agent, count(*) n FROM calls WHERE ts >= ? AND ${REAL} GROUP BY agent ORDER BY n DESC LIMIT 15`),
    top_counties: await q(`SELECT county, count(*) n FROM calls WHERE ts >= ? AND ${REAL} AND county IS NOT NULL GROUP BY county ORDER BY n DESC LIMIT 10`),
    unknown_asks: await q(`SELECT county, count(*) n FROM calls WHERE ts >= ? AND ${REAL} AND status = 'unknown' GROUP BY county ORDER BY n DESC LIMIT 10`),
    mcp_connects: await one(`SELECT count(*) n FROM calls WHERE ts >= ? AND kind = 'mcp_init' AND ${NOT_CRAWL} AND NOT ${PROBE_SQL}`),
    self_tests: await one(`SELECT count(*) n FROM calls WHERE ts >= ? AND coalesce(ua, '') LIKE '%${SELF_UA}%'`),
    probe_calls: await one(`SELECT count(*) n FROM calls WHERE ts >= ? AND ${PROBE_SQL}`),
    crawl_total: await one(`SELECT count(*) n FROM calls WHERE ts >= ? AND ${IS_CRAWL}`),
  });
}
