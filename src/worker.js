// LocalSig - public Maryland signals: power outages, weather alerts, water notices and grid alerts by county, with what to do.
// Doors: MCP (POST /mcp, Streamable HTTP, stateless JSON responses), a plain JSON API (/api/...), and pages for people.
// Public data only; nothing about the person asking is stored.
import { COUNTIES, findCounty } from "./counties.js";
import { SRC, fetchAll, when } from "./sources.js";
import { forCounty, forZip, statewide, ADVICE, UTILITIES, REPORT_SRC } from "./signals.js";
import { logCall, agentOf, stats } from "./log.js";
import { collect, status as archiveStatus } from "./archive.js";
import { zipHistory, countyHistory, cached, isZip, mdWhen, readSignup, saveSignup } from "./history.js";

export const VERSION = "0.1.6";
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
<main class="in">${body}</main><footer class="in">LocalSig ${VERSION} · ${snap ? "checked " + esc(when(snap.fetched)) + " (Maryland time) · " : ""}${esc(SRC.outages.credit)} · weather: National Weather Service · public data only, nothing about you is kept (unless you sign up for access).</footer></body></html>`,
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
<div class="card"><form action="${origin}/zip" method="get"><label>Your ZIP code: <input name="zip" inputmode="numeric" pattern="2[01][0-9]{3}" placeholder="21201" required></label><button>Check</button></form>
<p class="src">Or see a ZIP's <a href="${origin}/history">outage history</a> - how often it loses power, and for how long.</p></div>
${grid ? `<p class="src"><b>Grid (PJM, the whole region):</b> ${esc(grid.text.replace(/ - outages here are local.*$/, "."))}</p>` : ""}
<table><tr><th>County</th><th>Without power</th><th>Weather &amp; water alerts</th></tr>${rows.map(r => `<tr><td><a href="${origin}/county/${r.slug}">${esc(r.name)}</a></td><td>${r.percent === null ? "?" : esc(r.percent) + "% (" + esc(Number(r.out).toLocaleString("en-US")) + ")"} ${lvl(r.level)}</td><td>${alerts(r.slug)}</td></tr>`).join("")}</table>
<p class="src">A county's page has its full report and what to do: <a href="${origin}/county/montgomery">/county/montgomery</a> · JSON: <a href="${origin}/api/signals?county=montgomery">/api/signals?county=montgomery</a>, <a href="${origin}/api/zip?zip=21201">/api/zip?zip=21201</a> · MCP: <code>${origin}/mcp</code></p>`, snap);
}
function countyPage(origin, r, snap) {
  return page(origin, `${r.county.name} - LocalSig`, `<h1>${esc(r.county.name)}</h1><p class="sub">${lvl(r.status === "all clear" ? "ok" : r.status === "act now" ? "major" : r.status === "can't tell" ? "unknown" : "notable")} ${esc(r.answer)}</p>
${r.signals.map(s => `<div class="card">${lvl(s.level)}<b>${esc({ power: "Power", weather: "Weather", water: "Water", grid: "Grid" }[s.kind])}</b> - ${esc(s.text)}
${s.what_to_do ? `<p class="todo"><b>What to do:</b> ${esc(s.what_to_do)}</p>` : ""}${s.kind === "power" && (s.level === "notable" || s.level === "major") ? outBlock() : ""}<div class="src">Source: <a href="${esc(s.link)}" rel="noopener">${esc(s.source)}</a></div></div>`).join("")}
${r.signals.some(s => s.kind === "power" && (s.level === "notable" || s.level === "major")) ? "" : `<details class="card"><summary><b>If your power goes out</b></summary>${outBlock(null)}</details>`}
${historyBox(origin, r.county)}
<p class="src">${r.county.slug === "montgomery" || r.county.slug === "prince-georges" ? "" : "Water notices: LocalSig reads WSSC Water (Montgomery and Prince George's) only - check your own water utility. "}JSON: <a href="${origin}/api/signals?county=${r.county.slug}">/api/signals?county=${r.county.slug}</a></p>`, snap);
}
function zipPage(origin, z, snap) {
  return page(origin, `ZIP ${z.zip} - LocalSig`, `<h1>ZIP ${esc(z.zip)}${z.name ? " · " + esc(z.name) : ""}</h1><div class="card">${lvl(z.out >= 50 ? "notable" : "ok")}${esc(z.answer)}
${z.what_to_do ? `<p class="todo"><b>What to do:</b> ${esc(z.what_to_do)}</p>` : ""}${z.out > 0 ? outBlock() : ""}<div class="src">Source: <a href="${esc(z.link)}" rel="noopener">${esc(z.source)}</a></div></div>
${z.out > 0 ? "" : `<details class="card"><summary><b>If your power goes out</b></summary>${outBlock(null)}</details>`}
<p class="sub"><a href="${origin}/history/${esc(z.zip)}"><b>Outage history for ZIP ${esc(z.zip)}</b></a> - how often it loses power and for how long. For weather and water notices, open your county on the <a href="${origin}/">Maryland page</a>.</p>`, snap);
}
// (Dec 4) the outage history pages and the sign-up
const fmtN = n => Number(n || 0).toLocaleString("en-US");
const cust = n => fmtN(n) + (Number(n) === 1 ? " customer" : " customers");   // (Dec 4, owner's page: "1 customers")
const mdDate = ts => mdWhen(ts).replace(/, \d{1,2}:\d{2}\s?[AP]M$/, "");
function dailyChart(daily) {
  const d = daily.slice(-90), W = 720, H = 110, top = Math.max(1, ...d.map(x => x.max)), bw = W / Math.max(d.length, 1);
  const bars = d.map((x, i) => { const h = x.max ? Math.max(2, Math.round((H - 4) * x.max / top)) : 1;
    return `<rect x="${(i * bw + 0.5).toFixed(1)}" y="${H - h}" width="${Math.max(1, bw - 1).toFixed(1)}" height="${h}" fill="${x.max ? "#2457d6" : "#d9dbe0"}"><title>${esc(x.d)}: ${x.max ? cust(x.max) + " without power at the worst reading" : "no outage"}</title></rect>`; }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Worst reading each day, customers without power"><g>${bars}</g>
</svg><div class="src" style="display:flex;justify-content:space-between;margin:2px 0 0"><span>${esc(d.length ? d[0].d : "")}</span><span>tallest bar: ${cust(top)}</span><span>${esc(d.length ? d[d.length - 1].d : "")}</span></div>`;   // labels as page text, readable on a phone
}
const signupCard = (origin, zip) => `<div class="card" id="access"><b>Need more than this?</b> The full history for every Maryland ZIP code and county, as a download or an API, is being planned.
Tell us what you'd use it for and we'll let you know.
<form action="${origin}/access" method="post" style="margin-top:10px">
<input type="hidden" name="zip" value="${esc(zip)}"><input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
<label style="flex:1 1 220px">Email <input name="email" type="email" required style="width:100%"></label>
<label style="flex:2 1 300px">What would you use it for? <input name="use" maxlength="400" style="width:100%" placeholder="e.g. generator installs, insurance, research"></label>
<button>Request access</button></form>
<p class="src">Your email is used only to reply about access - never shared or published.</p></div>`;
function historyPage(origin, h) {
  if (!h) return page(origin, "Outage history - LocalSig", `<h1>Outage history</h1><p class="sub">The archive isn't available right now - try again later.</p>`, null);
  const z = esc(h.zip);
  if (!h.readings) return page(origin, `ZIP ${h.zip} outage history - LocalSig`, `<h1>Power outage history · ZIP ${z}</h1>
<p class="sub">No readings kept yet - the archive is just starting. It adds a reading every 15 minutes.</p>${signupCard(origin, h.zip)}`, null);
  const young = h.days < 60;
  const stat = (big, small) => `<div class="card" style="flex:1 1 150px;margin:0"><div style="font-size:24px;font-weight:700">${big}</div><div class="src" style="margin:0">${small}</div></div>`;
  return page(origin, `ZIP ${h.zip} power outage history - LocalSig`, `<h1>Power outage history · ZIP ${z}</h1>
<p class="sub">Since ${esc(mdDate(h.from))} - ${fmtN(h.days)} days of readings, every 15 minutes. The state's own feed keeps about 3 weeks; LocalSig keeps every reading.</p>
<div style="display:flex;flex-wrap:wrap;gap:10px;margin:12px 0">
${stat(fmtN(h.outages), h.outages === 1 ? "outage" : "outages")}
${stat(fmtN(h.hours_out) + " h", "without power in all")}
${stat(h.longest ? fmtN(h.longest.hours) + " h" : "-", h.longest ? "longest, " + esc(mdDate(h.longest.start)) : "longest")}
${stat(h.worst ? fmtN(h.worst.outages) : "0", h.worst ? (h.worst.outages === 1 ? "customer" : "customers") + " out at the worst reading, " + esc(mdDate(h.worst.ts)) : "customers out at the worst reading")}
</div>
<h2>Each day's worst reading</h2><div class="card">${dailyChart(h.daily)}</div>
${h.recent.length ? `<h2>Recent outages</h2><table><tr><th>Started</th><th>Lasted</th><th>Most customers out</th></tr>${h.recent.map(e => `<tr><td>${esc(mdWhen(e.start))}</td><td>${fmtN(e.hours)} h</td><td>${fmtN(e.peak)}</td></tr>`).join("")}</table>` : `<p class="sub">No outages reported in this ZIP since the archive began.</p>`}
${young ? `<p class="sub" style="margin-top:12px"><b>The history is new.</b> It grows every hour - storms and seasons show up as it fills in.</p>` : ""}
${signupCard(origin, h.zip)}
<p class="src">An outage here is a stretch of readings with any customers out in this ZIP, as the utilities reported them to the state. JSON: <a href="${origin}/api/history?zip=${z}">/api/history?zip=${z}</a> · <a href="${origin}/zip?zip=${z}">Right now in ${z}</a></p>`, null);
}
function countyHistoryPage(origin, h) {
  if (!h) return page(origin, "Outage history - LocalSig", `<h1>Outage history</h1><p class="sub">The archive isn't available right now - try again later.</p>`, null);
  const n = esc(h.name), stat = (big, small) => `<div class="card" style="flex:1 1 150px;margin:0"><div style="font-size:24px;font-weight:700">${big}</div><div class="src" style="margin:0">${small}</div></div>`;
  if (!h.readings) return page(origin, `${h.name} outage history - LocalSig`, `<h1>Power outage history · ${n}</h1><p class="sub">No readings kept yet - the archive adds one every 15 minutes.</p>${signupCard(origin, "")}`, null);
  return page(origin, `${h.name} power outage history - LocalSig`, `<h1>Power outage history · ${n}</h1>
<p class="sub">Since ${esc(mdDate(h.from))} - ${fmtN(h.days)} days of readings, every 15 minutes, for ${fmtN(h.customers)} customers. An outage here means 1% of the county's customers or 1,000 customers out, or more; a few out somewhere is normal.</p>
<div style="display:flex;flex-wrap:wrap;gap:10px;margin:12px 0">
${stat(fmtN(h.outages), h.outages === 1 ? "outage" : "outages")}
${stat(fmtN(h.hours_out) + " h", "at that level in all")}
${stat(h.worst ? fmtN(h.worst.outages) : "0", (h.worst && h.worst.outages === 1 ? "customer" : "customers") + " out at the worst reading" + (h.worst ? " (" + esc(h.worst.percent) + "%), " + esc(mdDate(h.worst.ts)) : ""))}
${stat(fmtN(h.typical_out), (h.typical_out === 1 ? "customer" : "customers") + " out on a typical reading")}
</div>
<h2>Each day's worst reading</h2><div class="card">${dailyChart(h.daily)}</div>
${h.recent.length ? `<h2>Recent outages</h2><table><tr><th>Started</th><th>Lasted</th><th>Most customers out</th></tr>${h.recent.map(e => `<tr><td>${esc(mdWhen(e.start))}</td><td>${fmtN(e.hours)} h</td><td>${fmtN(e.peak)} (${esc(e.peak_percent)}%)</td></tr>`).join("")}</table>` : `<p class="sub">No outage at that level since the archive began.</p>`}
${h.days < 60 ? `<p class="sub" style="margin-top:12px"><b>The history is new.</b> It grows every hour - storms and seasons show up as it fills in.</p>` : ""}
<div class="card"><form action="${origin}/history" method="get"><label>A ZIP code in ${n}: <input name="zip" inputmode="numeric" pattern="2[01][0-9]{3}" placeholder="ZIP" required></label><button>Show its history</button></form></div>
${signupCard(origin, "")}
<p class="src">JSON: <a href="${origin}/api/history?county=${esc(h.county)}">/api/history?county=${esc(h.county)}</a> · <a href="${origin}/county/${esc(h.county)}">Right now in ${n}</a></p>`, null);
}
const historyBox = (origin, c) => `<div class="card"><b>Outage history</b> - how often ${esc(c.name)} loses power, and for how long: <a href="${origin}/history/county/${c.slug}">county history</a>
<form action="${origin}/history" method="get" style="margin-top:8px"><label>Or a ZIP code: <input name="zip" inputmode="numeric" pattern="2[01][0-9]{3}" placeholder="ZIP" required></label><button>Show its history</button></form></div>`;
function historyAsk(origin, zip) {
  return page(origin, "Outage history - LocalSig", `<h1>Power outage history</h1><p class="sub">How often a Maryland ZIP code loses power, and for how long.</p>
${zip ? `<p class="sub">"${esc(zip)}" isn't a Maryland ZIP code - they start 206-219.</p>` : ""}
<div class="card"><form action="${origin}/history" method="get"><label>ZIP code: <input name="zip" inputmode="numeric" pattern="2[01][0-9]{3}" placeholder="21201" required></label><button>Show history</button></form></div>
<h2>By county</h2><p>${COUNTIES.map(c => `<a href="${origin}/history/county/${c.slug}">${esc(c.name)}</a>`).join(" · ")}</p>`, null);
}
function accessPage(origin, zip, error, code = 200, thanks = false) {
  const body = thanks ? `<h1>Thanks</h1><p class="sub">We'll let you know when the full history is available. Your email is used only for that.</p><p><a href="${origin}/">Back to Maryland</a></p>`
    : `<h1>Get access</h1><p class="sub">The full outage history for every Maryland ZIP code and county, as a download or an API.</p>${error ? `<p class="sub" style="color:var(--bad)">${esc(error)}</p>` : ""}${signupCard(origin, isZip(zip) ? zip : "")}`;
  const r = page(origin, "Get access - LocalSig", body, null);
  return new Response(r.body, { status: code, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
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
<p>Privacy: LocalSig counts what was asked - which county, which tool or page, which kind of agent - never who. No IP addresses, no accounts, and a ZIP code is kept only as its first 3 digits. The one exception is the optional <a href="${origin}/access">get access</a> form: it keeps the email you give it, only to reply to you.</p>`, snap);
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
      const st = await archiveStatus(env);
      try {   // (Dec 4) how many asked for access - the owner's demand test (the emails are at /access/list)
        const a = (await env.DB.prepare("SELECT count(*) n, max(ts) newest FROM access_requests").first()) || {};
        st.signups = { count: a.n || 0, newest: a.newest || null };
      } catch (e) { st.signups = null; }
      return json(st);
    }
    const ua = agentOf(request.headers.get("user-agent"));
    const log = row => logCall(env, ctx, { ua, ...row });
    if (path === "/access/list") {   // (Dec 4) the owner's view of the "get access" sign-ups - same key as /stats
      const key = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      if (!env.STATS_KEY || key !== env.STATS_KEY) return json({ error: "not allowed" }, 403);
      if (!env.DB) return json({ error: "no database bound" }, 500);
      return json({ signups: (await env.DB.prepare("SELECT ts, email, use, zip3 FROM access_requests ORDER BY ts DESC LIMIT 500").all()).results || [] });
    }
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
    // (Dec 4, owner: "Yes") a ZIP's outage history from the archive, and the "get access" sign-up
    const hc = /^\/history\/county\/([a-z-]+)$/.exec(path);
    if (hc) {   // (Dec 4, owner: "yes") a county's outage history
      const c = findCounty(hc[1]);
      log({ kind: "page", tool: "history", county: c ? c.slug : hc[1], status: c ? "ok" : "unknown" });
      if (!c) return historyAsk(origin, "");
      return cached(request, ctx, async () => countyHistoryPage(origin, await countyHistory(env, c)));
    }
    const hm = /^\/history(?:\/(\d{5}))?$/.exec(path);
    if (hm) {
      const zip = hm[1] || url.searchParams.get("zip") || "";
      log({ kind: "page", tool: "history", zip, status: isZip(zip) ? "ok" : "unknown" });
      if (!isZip(zip)) return historyAsk(origin, zip);
      return cached(request, ctx, async () => historyPage(origin, await zipHistory(env, zip)));
    }
    if (path === "/api/history" && url.searchParams.get("county")) {
      const c = findCounty(url.searchParams.get("county"));
      log({ kind: "api", tool: "history", county: c ? c.slug : url.searchParams.get("county"), status: c ? "ok" : "unknown" });
      if (!c) return json({ error: "Unknown Maryland county. See /api/counties for the names." }, 404);
      return cached(request, ctx, async () => { const h = await countyHistory(env, c);
        return h ? json({ ...h, unit: "customers without power", outage_means: "1% of the county's customers or 1,000 customers out, or more", every: "15 minutes", timezone: "UTC (ts) / America/New_York (d)", credit: SRC.outages.credit })
                 : json({ error: "The archive isn't available right now." }, 503); });
    }
    if (path === "/api/history") {
      const zip = url.searchParams.get("zip") || "";
      log({ kind: "api", tool: "history", zip, status: isZip(zip) ? "ok" : "unknown" });
      if (!isZip(zip)) return json({ error: "Not a Maryland ZIP code (they start 206-219)." }, 400);
      return cached(request, ctx, async () => { const h = await zipHistory(env, zip);
        return h ? json({ ...h, unit: "customers without power", every: "15 minutes", timezone: "UTC (ts) / America/New_York (d)", credit: SRC.outages.credit })
                 : json({ error: "The archive isn't available right now." }, 503); });
    }
    if (path === "/access") {
      if (request.method === "POST") {
        let f;
        try { f = await request.formData(); } catch (e) { return accessPage(origin, "", "Please fill in the form.", 400); }
        const s = readSignup(f);
        if (s.spam) return accessPage(origin, "", null, 200, true);   // a bot filled the hidden field: thank it, keep nothing
        if (s.error) return accessPage(origin, String(f.get("zip") || ""), s.error, 400);
        const r = await saveSignup(env, s);
        if (r.error) return accessPage(origin, String(f.get("zip") || ""), r.error, 429);
        log({ kind: "page", tool: "access", zip: String(f.get("zip") || ""), status: r.again ? "again" : "new" });
        return accessPage(origin, "", null, 200, true);
      }
      return accessPage(origin, url.searchParams.get("zip") || "", null);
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
