// LocalSig - public Maryland signals: power outages, weather alerts, water notices and grid alerts by county, with what to do.
// Doors: MCP (POST /mcp, Streamable HTTP, stateless JSON responses), a plain JSON API (/api/...), and pages for people.
// Public data only; nothing about the person asking is stored.
import { COUNTIES, findCounty } from "./counties.js";
import { SRC, fetchAll, when } from "./sources.js";
import { forCounty, forZip, statewide, ADVICE, UTILITIES, REPORT_SRC } from "./signals.js";
import { logCall, agentOf, stats } from "./log.js";
import { collect, status as archiveStatus } from "./archive.js";

export const VERSION = "0.1.5";
const PROTOCOLS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const INSTRUCTIONS = "LocalSig answers what is going on right now in a Maryland county or ZIP code: power outages (State of Maryland data, " +
  "refreshed by the utilities every 15 minutes), National Weather Service alerts, WSSC Water notices (Montgomery and Prince George's) and " +
  "PJM grid alerts - each with general advice on what to do, its source and a link. Call get_signals with a county (e.g. 'Montgomery'), " +
  "or get_zip with a 5-digit Maryland ZIP code. Maryland only.";

const TOOLS = [
  { name: "get_signals", title: "Local outage guidance for a Maryland county",
    description: "Power outages, weather alerts, water notices and grid alerts for one Maryland county right now, each with what to do, its source and link. " +
      "status is 'all clear', 'heads up', 'act now' or 'can't tell' (a source could not be read). Use this for 'is the power out in X', 'anything I should know in X county', 'is it safe to ...'. " +
      "For one ZIP code's outage count use get_zip; for every county at once, list_counties; for general advice with no place, get_advice. An unknown county name returns an error that points to list_counties.",
    inputSchema: { type: "object", properties: { county: { type: "string", description: "A Maryland county or Baltimore City, e.g. 'Montgomery', 'Prince George's', 'Baltimore City'" } }, required: ["county"] },
    annotations: { readOnlyHint: true, openWorldHint: true } },
  { name: "get_zip", title: "Power outages in a Maryland ZIP code",
    description: "How many customers are without power in one Maryland ZIP code right now (State of Maryland data): the count, the ZIP's place name when known, what to do when people are out, and the source link. For weather and water, call get_signals with the county. A ZIP outside Maryland (they start 206-219) or a malformed one returns an error saying LocalSig covers Maryland only.",
    inputSchema: { type: "object", properties: { zip: { type: "string", description: "5-digit Maryland ZIP code, e.g. '21201'" } }, required: ["zip"] },
    annotations: { readOnlyHint: true, openWorldHint: true } },
  { name: "list_counties", title: "Maryland counties and their outage levels",
    description: "All 24 Maryland areas (23 counties and Baltimore City), always all 24, each with the percent of its customers without power right now, the count, and a level: ok, notable or major ('?' when the state's data couldn't be read). Use this for 'where in Maryland is the power out' or 'which county is worst'; then get_signals for one county's details and advice.",
    inputSchema: { type: "object", properties: {} }, annotations: { readOnlyHint: true, openWorldHint: true } },
  { name: "get_advice", title: "General advice for a kind of event",
    description: "Returns LocalSig's general advice for one kind of event as a short paragraph (a few sentences, from ready.gov and the utilities), not tied to any place. Use it when someone asks what to do in general; get_signals already includes advice for whatever is happening in a county now.",
    inputSchema: { type: "object", properties: { event: { type: "string", enum: Object.keys(ADVICE), description: "power: before the power goes out; power_out: once yours is out; tornado, flood, wind, winter, heat, cold: weather; weather: any other weather alert; water_boil: a boil-water notice; water_essential: essential use only; water_out: no water; water_lifted: a notice was lifted; grid: the regional grid is strained." } }, required: ["event"] },
    annotations: { readOnlyHint: true, openWorldHint: false } },
];

export async function run(name, args, snap) {
  if (name === "get_advice" || name === "what_to_do") {
    const t = ADVICE[String(args.event || "").toLowerCase()];
    return t ? { text: t, data: { event: args.event, what_to_do: t } } : { error: true, text: "Unknown event. Use one of: " + Object.keys(ADVICE).join(", "), data: {} };
  }
  if (name === "get_signals") {
    const r = forCounty(args.county || "", snap);
    if (!r) return { error: true, text: `LocalSig doesn't know the Maryland county "${String(args.county || "").slice(0, 40)}". Call list_counties for the names.`, data: {} };
    const body = r.signals.map(s => `- [${s.level}] ${s.text}${s.what_to_do ? " What to do: " + s.what_to_do : ""} (${s.source}: ${s.link})`).join("\n");
    const p = r.signals.find(s => s.kind === "power");
    const outTip = p && (p.level === "notable" || p.level === "major") ? `\n${ADVICE.power_out} Report lines: ${UTILITIES.map(u => u.name + " " + u.phone).join("; ")} (${REPORT_SRC}).` : "";
    return { text: `${r.answer}\n${body}${outTip}\n${r.credit}. Times are Maryland time; checked ${when(r.checked)}.`, data: r };
  }
  if (name === "get_zip") {
    const r = forZip(args.zip, snap);
    if (!r) return { error: true, text: "That isn't a Maryland ZIP code (they start 206-219). LocalSig covers Maryland only.", data: {} };
    return { text: `${r.answer}${r.what_to_do ? " What to do: " + r.what_to_do + " " + ADVICE.power_out : ""} (${r.source}: ${r.link}). ${r.credit}. Times are Maryland time.`, data: r };
  }
  if (name === "list_counties") {
    const rows = statewide(snap);
    return { text: rows.map(r => `${r.name}: ${r.percent === null ? "?" : r.percent + "%"} without power (${r.level})`).join("\n"), data: { counties: rows, checked: snap.fetched } };
  }
  return null;
}

async function mcp(request, snapFn, env, ctx) {
  const ua = agentOf(request.headers.get("user-agent"));
  if (request.method !== "POST") return new Response("LocalSig's MCP endpoint takes POST requests (Streamable HTTP).", { status: 405, headers: { Allow: "POST" } });
  const raw = await request.text();
  if (raw.length > 16384) return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Request too large" } }, 413);
  let msg;
  try { msg = JSON.parse(raw); } catch { return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400); }
  if (Array.isArray(msg)) return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Batches aren't supported" } }, 400);
  if (msg.id === undefined) return new Response(null, { status: 202 });
  const reply = result => json({ jsonrpc: "2.0", id: msg.id, result });
  const fail = (code, message) => json({ jsonrpc: "2.0", id: msg.id, error: { code, message } });
  const p = msg.params || {};
  switch (msg.method) {
    case "initialize": {
      const v = PROTOCOLS.includes(p.protocolVersion) ? p.protocolVersion : PROTOCOLS[0];
      const ci = p.clientInfo || {};
      logCall(env, ctx, { kind: "mcp_init", client: `${ci.name || "?"} ${ci.version || ""}`.trim(), ua });
      return reply({ protocolVersion: v, capabilities: { tools: { listChanged: false } }, serverInfo: { name: "localsig", title: "LocalSig", version: VERSION }, instructions: INSTRUCTIONS });
    }
    case "ping": return reply({});
    case "tools/list": logCall(env, ctx, { kind: "mcp_list", ua }); return reply({ tools: TOOLS });
    case "tools/call": {
      if (!TOOLS.some(t => t.name === p.name)) return fail(-32602, "Unknown tool: " + p.name);
      let out;
      try { out = await run(p.name, p.arguments || {}, p.name === "get_advice" ? null : await snapFn()); }
      catch (e) { return fail(-32603, "LocalSig hit an internal error answering that. Try again in a minute."); }
      const a = p.arguments || {}, d = out.data || {};
      logCall(env, ctx, { kind: "mcp_call", ua, tool: p.name, county: (d.county && d.county.slug) || a.county, zip: a.zip,
                          status: out.error ? "unknown" : d.status || (d.zip ? (d.out ? "outages" : "none") : null) });
      return reply({ content: [{ type: "text", text: out.text }], structuredContent: out.data, isError: !!out.error });
    }
    default: return fail(-32601, "Method not found: " + msg.method);
  }
}

// ---------- pages ----------
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj, null, 1), { status, headers: { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "cache-control": "public, max-age=120" } });
}
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const CSS = `:root{--ink:#1b1c1e;--mute:#62656b;--line:#e3e3df;--accent:#2457d6;--ok:#13795b;--okbg:#e6f4ee;--warn:#9a6200;--warnbg:#fdf1dc;--bad:#b3261e;--badbg:#fbe7e5}
*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;color:var(--ink);background:#fafaf8}
.in{max-width:760px;margin:0 auto;padding:0 16px}header{border-bottom:1px solid var(--line);background:#fff}header .in{display:flex;flex-wrap:wrap;gap:4px 16px;align-items:baseline;padding:12px 16px}
header b{font-size:18px}header a{color:var(--ink);text-decoration:none}nav a{color:var(--mute);font-size:14px;margin-right:12px}
h1{font-size:24px;margin:20px 0 4px}h2{font-size:18px;margin:24px 0 8px}.sub{color:var(--mute);margin:0 0 16px}
.card{background:#fff;border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin:10px 0}
.lvl{display:inline-block;font-size:12px;font-weight:600;padding:1px 8px;border-radius:99px;margin-right:6px;text-transform:uppercase;letter-spacing:.03em}
.ok{background:var(--okbg);color:var(--ok)}.notable,.minor{background:var(--warnbg);color:var(--warn)}.major{background:var(--badbg);color:var(--bad)}.unknown{background:#eee;color:var(--mute)}
.todo{margin:6px 0 0;padding-left:10px;border-left:3px solid var(--accent)}.src{font-size:13px;color:var(--mute);margin-top:6px}.src a{color:var(--mute)}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line);border-radius:10px}td,th{padding:7px 10px;border-bottom:1px solid var(--line);text-align:left;font-size:15px}
td a{color:var(--accent);text-decoration:none}form{display:flex;gap:8px;flex-wrap:wrap}input{font:inherit;padding:8px 10px;border:1px solid var(--line);border-radius:8px;width:9em}
button{font:inherit;padding:8px 14px;border:0;border-radius:8px;background:var(--accent);color:#fff}code{overflow-wrap:anywhere;font-size:14px}
summary{cursor:pointer}details.card p{margin:8px 0 0}ul.steps,ul.utl{margin:4px 0 8px;padding-left:22px}ul.steps li,ul.utl li{margin:3px 0}ul.utl{font-size:15px}ul.utl a{color:var(--accent)}footer{color:var(--mute);font-size:13px;margin:28px 0 40px}footer a{color:var(--mute)}`;
function page(origin, title, body, snap) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="Power outages, weather alerts, water notices and grid alerts by Maryland county, with what to do."><style>${CSS}</style></head><body>
<header><div class="in"><a href="${origin}/"><b>LocalSig</b></a><nav><a href="${origin}/">Maryland</a><a href="${origin}/about">About &amp; sources</a><a href="${origin}/agents">For agents</a></nav></div></header>
<main class="in">${body}</main><footer class="in">LocalSig ${VERSION} · ${snap ? "checked " + esc(when(snap.fetched)) + " (Maryland time)" : ""} · ${esc(SRC.outages.credit)} · weather: National Weather Service · public data only, nothing about you is kept.</footer></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=120" } });
}
// (Nov 27) what to do once your own power is out, and where to report it (the power company is on the bill)
// (Nov 28, owner: "looks like a wall of text") one step per line, one power company per line
const outSteps = () => ADVICE.power_out.replace(/^If your power is out: /, "").replace(/ \(numbers below\)/, " (below)").split(/(?<=\.)\s+(?=[A-Z])/).map(t => t[0].toUpperCase() + t.slice(1));
const outBlock = (title = "If your power is out") => `${title ? `<p class="todo"><b>${esc(title)}:</b></p>` : ""}<ul class="steps">${outSteps().map(t => `<li>${esc(t)}</li>`).join("")}</ul>
<p class="todo"><b>Report an outage</b> - your power company is on your bill:</p><ul class="utl">${UTILITIES.map(u => `<li><a href="${esc(u.link)}" rel="noopener">${esc(u.name)}</a> ${esc(u.phone)}</li>`).join("")}</ul>
<p class="src">Not sure which? List: <a href="https://psc.maryland.gov/?p=219">Maryland PSC</a>. Advice: <a href="https://www.ready.gov/power-outages">ready.gov</a>.</p>`;
const lvl = l => `<span class="lvl ${esc(l)}">${esc({ ok: "normal", notable: "notable", major: "major", minor: "minor", unknown: "unknown" }[l] || l)}</span>`;

const short = (t, n) => t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, "") + "…";   // cut at a word
function homePage(origin, snap) {
  const rows = statewide(snap).sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1));
  // (Nov 28: in the fresh-agent test, agents that only read pages answered weather, water and grid questions from this page alone -
  // it showed power only) each county's other alerts in one short column, the grid once above the table, and "Maryland only" said
  const alerts = slug => {
    const r = forCounty(slug, snap);
    const a = (r ? r.signals : []).filter(x => x.kind !== "power" && x.kind !== "grid" && x.level !== "ok" && x.level !== "unknown")
      .map(x => x.kind === "water" ? "Water: " + short(x.text.replace(/^WSSC Water: /, "").replace(/\.$/, ""), 44) : x.text.replace(/ until .*|\.$/g, ""));
    return a.length ? a.slice(0, 2).map(esc).join("; ") : "none";
  };
  const g = forCounty(COUNTIES[0].slug, snap), grid = g ? g.signals.find(x => x.kind === "grid") : null;
  // (Nov 27, owner: title "Local Outage Guidance"; the subtitle ends with when it was checked)
  return page(origin, "Local Outage Guidance - LocalSig (Maryland)", `<h1>Local Outage Guidance</h1>
<p class="sub">Maryland only. Power outages, weather alerts, water notices and grid alerts by county, with what to do. Public data, checked ${esc(when(snap.fetched))}.</p>
<div class="card"><form action="${origin}/zip" method="get"><label>Your ZIP code: <input name="zip" inputmode="numeric" pattern="2[01][0-9]{3}" placeholder="21201" required></label><button>Check</button></form></div>
${grid ? `<p class="src"><b>Grid (PJM, the whole region):</b> ${esc(grid.text.replace(/ - outages here are local.*$/, "."))}</p>` : ""}
<table><tr><th>County</th><th>Without power</th><th>Weather &amp; water alerts</th></tr>${rows.map(r => `<tr><td><a href="${origin}/county/${r.slug}">${esc(r.name)}</a></td><td>${r.percent === null ? "?" : esc(r.percent) + "% (" + esc(Number(r.out).toLocaleString("en-US")) + ")"} ${lvl(r.level)}</td><td>${alerts(r.slug)}</td></tr>`).join("")}</table>
<p class="src">A county's page has its full report and what to do: <a href="${origin}/county/montgomery">/county/montgomery</a> · JSON: <a href="${origin}/api/signals?county=montgomery">/api/signals?county=montgomery</a>, <a href="${origin}/api/zip?zip=21201">/api/zip?zip=21201</a> · MCP: <code>${origin}/mcp</code></p>`, snap);
}
function countyPage(origin, r, snap) {
  return page(origin, `${r.county.name} - LocalSig`, `<h1>${esc(r.county.name)}</h1><p class="sub">${lvl(r.status === "all clear" ? "ok" : r.status === "act now" ? "major" : r.status === "can't tell" ? "unknown" : "notable")} ${esc(r.answer)}</p>
${r.signals.map(s => `<div class="card">${lvl(s.level)}<b>${esc({ power: "Power", weather: "Weather", water: "Water", grid: "Grid" }[s.kind])}</b> - ${esc(s.text)}
${s.what_to_do ? `<p class="todo"><b>What to do:</b> ${esc(s.what_to_do)}</p>` : ""}${s.kind === "power" && (s.level === "notable" || s.level === "major") ? outBlock() : ""}<div class="src">Source: <a href="${esc(s.link)}" rel="noopener">${esc(s.source)}</a></div></div>`).join("")}
${r.signals.some(s => s.kind === "power" && (s.level === "notable" || s.level === "major")) ? "" : `<details class="card"><summary><b>If your power goes out</b></summary>${outBlock(null)}</details>`}
<p class="src">${r.county.slug === "montgomery" || r.county.slug === "prince-georges" ? "" : "Water notices: LocalSig reads WSSC Water (Montgomery and Prince George's) only - check your own water utility. "}JSON: <a href="${origin}/api/signals?county=${r.county.slug}">/api/signals?county=${r.county.slug}</a></p>`, snap);
}
function zipPage(origin, z, snap) {
  return page(origin, `ZIP ${z.zip} - LocalSig`, `<h1>ZIP ${esc(z.zip)}${z.name ? " · " + esc(z.name) : ""}</h1><div class="card">${lvl(z.out >= 50 ? "notable" : "ok")}${esc(z.answer)}
${z.what_to_do ? `<p class="todo"><b>What to do:</b> ${esc(z.what_to_do)}</p>` : ""}${z.out > 0 ? outBlock() : ""}<div class="src">Source: <a href="${esc(z.link)}" rel="noopener">${esc(z.source)}</a></div></div>
${z.out > 0 ? "" : `<details class="card"><summary><b>If your power goes out</b></summary>${outBlock(null)}</details>`}
<p class="sub">For weather and water notices, open your county on the <a href="${origin}/">Maryland page</a>.</p>`, snap);
}
// (Nov 27, owner: "the 'for agents' nav menu opens a txt file on screen") a page for people setting up an agent; llms.txt stays for agents
function agentsPage(origin, snap) {
  const tools = TOOLS.map(t => `<div class="card"><b><code>${esc(t.name)}</code></b>${Object.keys(t.inputSchema.properties || {}).length ? " (" + Object.keys(t.inputSchema.properties).map(esc).join(", ") + ")" : ""} - ${esc(t.description)}</div>`).join("");
  return page(origin, "For agents - LocalSig", `<h1>For agents</h1>
<p class="sub">LocalSig answers AI agents and apps the same way it answers people: public data, sources linked, nothing about the asker kept.</p>
<h2>MCP</h2><div class="card">Endpoint (Streamable HTTP, no key): <code>${origin}/mcp</code><br>Add it as a remote MCP server in your agent or app.</div>
<h2>Tools</h2>${tools}
<h2>JSON</h2><div class="card"><a href="${origin}/api/signals?county=montgomery">/api/signals?county=montgomery</a> - one county's signals, status and what to do<br>
<a href="${origin}/api/zip?zip=21201">/api/zip?zip=21201</a> - customers without power in one ZIP code<br>
<a href="${origin}/api/counties">/api/counties</a> - every county's share without power<br>Times are Maryland time (America/New_York), written YYYY-MM-DDTHH:MM.</div>
<h2>Pages</h2><div class="card"><code>/county/&lt;name&gt;</code> (e.g. <a href="${origin}/county/prince-georges">/county/prince-georges</a>) · <code>/zip?zip=&lt;zip&gt;</code> · a plain-text summary for agents: <a href="${origin}/llms.txt">llms.txt</a></div>`, snap);
}
function aboutPage(origin, snap) {
  return page(origin, "About LocalSig", `<h1>About &amp; sources</h1>
<p>LocalSig puts Maryland's public signals in one place, with plain advice. It reads these sources and links back to each:</p>
<div class="card"><b>Power outages</b> - ${esc(SRC.outages.name)}. The utilities send their numbers every 15 minutes; counties and ZIP codes. <a href="${SRC.outages.page}">State outage map</a>. Data: State of Maryland.</div>
<div class="card"><b>Weather alerts</b> - National Weather Service warnings, watches and advisories, by county. <a href="https://www.weather.gov/">weather.gov</a></div>
<div class="card"><b>Water notices</b> - WSSC Water's live notices (Montgomery and Prince George's). <a href="${SRC.water.page}">wsscwater.com/news</a></div>
<div class="card"><b>Grid alerts</b> - PJM, the regional grid operator: hot and cold weather alerts, maximum generation, load management. <a href="${SRC.grid.page}">PJM Inside Lines</a></div>
<p>The advice is general - follow your utility's and emergency officials' instructions first. In an emergency call 911.</p>
<p>Privacy: LocalSig counts what was asked - which county, which tool or page, which kind of agent - never who. No IP addresses, no accounts, and a ZIP code is kept only as its first 3 digits.</p>`, snap);
}
const llms = origin => `# LocalSig - Local Outage Guidance\n> Local outage guidance for a Maryland county or ZIP code: power outages, weather alerts, water notices and grid alerts right now - each with what to do, its source and link. Public data, Maryland only.\n\n## For agents\n- MCP (Streamable HTTP, no key): ${origin}/mcp - tools: get_signals(county), get_zip(zip), list_counties(), get_advice(event)\n- JSON: ${origin}/api/signals?county=montgomery · ${origin}/api/zip?zip=21201 · ${origin}/api/counties\n- Pages: ${origin}/county/<slug> (e.g. ${origin}/county/prince-georges) · ${origin}/zip?zip=21201\n\n## Counties\n${COUNTIES.map(c => `- ${c.name}: ${origin}/county/${c.slug}`).join("\n")}\n`;

export default {
  // (Dec 3) hourly: keep every reading of the state's outage feeds, which only hold 3 weeks (src/archive.js)
  async scheduled(event, env, ctx, fetcher) { ctx.waitUntil(collect(env, { fetcher: fetcher || fetch })); },
  async fetch(request, env, ctx, fetcher) {
    const url = new URL(request.url), path = url.pathname.replace(/\/+$/, "") || "/", origin = url.origin;
    let snap = null;
    const snapFn = async () => (snap = snap || await fetchAll(fetcher || fetch));
    if (path === "/mcp") return mcp(request, snapFn, env, ctx);
    if (path === "/stats") return stats(request, env, json);
    if (path === "/archive/status") {   // (Dec 3) the owner's view of the outage archive - same key as /stats
      const key = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      if (!env.STATS_KEY || key !== env.STATS_KEY) return json({ error: "not allowed" }, 403);
      if (!env.DB) return json({ error: "no database bound" }, 500);
      return json(await archiveStatus(env));
    }
    const ua = agentOf(request.headers.get("user-agent"));
    const log = row => logCall(env, ctx, { ua, ...row });
    if (path === "/health") return json({ ok: true, version: VERSION });
    if (path === "/llms.txt") log({ kind: "llms_txt" });
    if (path === "/llms.txt") return new Response(llms(origin), { headers: { "content-type": "text/plain; charset=utf-8" } });
    if (path === "/api/counties") { log({ kind: "api", tool: "counties" }); const s = await snapFn(); return json({ counties: statewide(s), checked: s.fetched, timezone: "America/New_York", credit: SRC.outages.credit }); }
    if (path === "/api/signals") {
      const s = await snapFn(), r = forCounty(url.searchParams.get("county") || "", s);
      log({ kind: "api", tool: "county", county: r ? r.county.slug : url.searchParams.get("county"), status: r ? r.status : "unknown" });
      return r ? json(r) : json({ error: "Unknown Maryland county. See /api/counties for the names." }, 404);
    }
    if (path === "/api/zip") {
      const s = await snapFn(), r = forZip(url.searchParams.get("zip"), s);
      log({ kind: "api", tool: "zip", zip: url.searchParams.get("zip"), status: r ? (r.out ? "outages" : "none") : "unknown" });
      return r ? json(r) : json({ error: "Not a Maryland ZIP code (they start 206-219)." }, 400);
    }
    if (path === "/") { log({ kind: "page", tool: "home" }); return homePage(origin, await snapFn()); }
    if (path === "/about") return aboutPage(origin, await snapFn());
    if (path === "/agents") { log({ kind: "page", tool: "agents" }); return agentsPage(origin, null); }
    if (path === "/zip") {
      const s = await snapFn(), r = forZip(url.searchParams.get("zip"), s);
      log({ kind: "page", tool: "zip", zip: url.searchParams.get("zip"), status: r ? (r.out ? "outages" : "none") : "unknown" });
      return r ? zipPage(origin, r, s) : page(origin, "LocalSig", `<h1>Not a Maryland ZIP code</h1><p>Maryland ZIP codes start 206-219. <a href="${origin}/">Back</a></p>`, s);
    }
    const m = /^\/county\/([a-z-]+)$/.exec(path);
    if (m) {
      const s = await snapFn(), r = forCounty(findCounty(m[1]) || m[1], s);
      log({ kind: "page", tool: "county", county: r ? r.county.slug : m[1], status: r ? r.status : "unknown" });
      if (r) return countyPage(origin, r, s);
    }
    return page(origin, "Not found - LocalSig", `<h1>Not found</h1><p><a href="${origin}/">Maryland counties</a></p>`, null);
  },
};
