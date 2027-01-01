// Local Signals' doors on a fake network (made-up source copies): pages, JSON API, MCP. node test/test_worker.mjs
import W, { VERSION } from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(typeof got === "string" ? got : JSON.stringify(got)).slice(0, 300)); } };
const ROWS = [{ area: "Montgomery", outages: "9847", customers: "391084", percent_out: "2.518", dt_stamp: "2026-11-27T08:31:00.000" },
              { area: "Prince Georges", outages: "12", customers: "330000", percent_out: "0.004", dt_stamp: "2026-11-27T08:31:00.000" }];
const W1 = { features: [{ id: "https://api.weather.gov/alerts/x", properties: { event: "Wind Advisory", status: "Actual", ends: "2026-11-27T18:00:00-05:00", geocode: { SAME: ["024031"] } } }] };
const HTML = `<div class="alert-item alert-8252 color-red"><div><div><a href="/news/x"><div class="message-banner__title">Essential Water Use Only <div class="time">1</div></div></a></div></div></div>`;
let down = false;
const fake = async u => {
  if (down) throw new Error("network");
  if (u.includes("dcgis")) return new Response(JSON.stringify({ features: [{ attributes: { ZIP: "20020", CUST_AFFECT: 46, TOT_ZIP_CUSTS: 22233, KUBRA_TIMESTAMP: Date.UTC(2026, 11, 14, 10, 0) } },
    { attributes: { ZIP: "20001, 20002", CUST_AFFECT: 12, TOT_ZIP_CUSTS: 40000, KUBRA_TIMESTAMP: Date.UTC(2026, 11, 14, 10, 0) } }] }));   // (Dec 14) made-up DC rows
  if (u.includes("opendata")) return new Response(JSON.stringify(ROWS));
  if (u.includes("arcgis")) return new Response(JSON.stringify({ features: [{ attributes: { ZIPCODE1: "21201", ZIPName: "Baltimore", outages: 310, dt_stamp: Date.UTC(2026, 10, 27, 13, 31) } }] }));
  if (u.includes("weather.gov")) return new Response(JSON.stringify(W1));
  if (u.includes("wssc")) return new Response(HTML);
  return new Response("<rss></rss>");
};
const call = (path, init) => W.fetch(new Request("https://localsig.test" + path, init), {}, {}, fake);
const rpc = async (method, params, id = 1) => (await (await call("/mcp", { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id, method, params }) })).json());

const home = await (await call("/")).text();
check("home: title, ZIP box, no checked-time line (Dec 10, owner), all 24 areas, Montgomery first (highest share out)", /<h1 class="map-banner">MARYLAND POWER OUTAGE MAP<\/h1>/.test(home) && /<title>Maryland Power Outage Map, Live by ZIP Code/.test(home) && !/Public data, checked/.test(home) && /name="zip"/.test(home) &&
      (home.match(/href="https:\/\/localsig\.test\/county\//g) || []).length >= 24 && home.split("<table class=\"hl-t\">")[1].indexOf("Montgomery County") < home.split("<table class=\"hl-t\">")[1].indexOf("Allegany County"));
// (Dec 5, owner: "Build county map") the map: all 24 shapes, each a link with its number, a legend, shaded by the share out
const mapSvg = (home.split("<svg viewBox=\"0 0 720")[1] || "").split("</svg>")[0];
check("home map: 24 linked counties and the District (Dec 14), with their share out, a legend", (mapSvg.match(/<a href="https:\/\/localsig\.test\/county\//g) || []).length === 25 && /<path class="dcp"/.test(mapSvg) && (mapSvg.match(/data-slug=/g) || []).length === 24 &&
      /aria-label="Montgomery County: 2.52% without power \(9,847\)"/.test(mapSvg) && home.includes("5% or more") && home.includes("can't read"), mapSvg.slice(0, 300));
check("home map: Montgomery (2.5%) is the notable shade; a county the feed lacks is gray", /aria-label="Montgomery County[^"]*"><path data-slug="montgomery" d="[^"]*" fill="#f59e0b"/.test(mapSvg) && /fill="#c9ccd0"/.test(mapSvg));
check("home: real example links for agents reading the page", /<a href="https:\/\/localsig\.test\/api\/signals\?county=montgomery">/.test(home));
const mc = await (await call("/county/montgomery")).text();
check("county page: the answer, what to do, sources linked", /Heads up in Montgomery County: 9,847 of 391,084/.test(mc) && /What to do:/.test(mc) && /href="https:\/\/www\.wsscwater\.com\/news\/x"/.test(mc) && /Wind Advisory/.test(mc), mc.slice(0, 400));
const fr = await (await call("/county/frederick")).text();
check("a county outside WSSC says to check its own water utility", /check your own water utility/.test(fr));
check("county page: what to do if your power is out, with every company's report number", /If your power is out:/.test(mc) && /Pepco<\/a> 1-877-737-2662/.test(mc) && /psc\.maryland\.gov/.test(mc));
check("a quiet county still has the power-out advice, folded away", /<details class="card"><summary><b>If your power goes out/.test(await (await call("/county/prince-georges")).text()));
check("pages write times one way, Maryland time, no UTC or raw stamps", /[Cc]hecked \w{3} \w{3} \d{1,2}, \d{1,2}:\d\d [AP]M \(Maryland time\)/.test(mc) && !/UTC|\d{4}-\d\d-\d\dT/.test(mc.replace(/href="[^"]*"/g, "")), mc.match(/checked[^·]*/));
// (Nov 28) agents that only read pages answer from the home page: Maryland only, each county's weather/water alerts, the grid line
// (Dec 11, owner) the heading says Maryland now; "Maryland only" stays in the page description
check("home: says Maryland, lists a county's weather alert in the table, no grid card (Dec 16, owner)", /class="map-banner">MARYLAND POWER OUTAGE MAP/.test(home) && /any Maryland ZIP code/.test(home) && /Montgomery[\s\S]{0,400}Wind Advisory/.test(home) && !/The grid, PJM, the whole region/.test(home), home.slice(0, 600));
check("canonical: the clean localsignals.org address, no query (Dec 10)", /<link rel="canonical" href="https:\/\/localsignals\.org\/">/.test(home) && /<link rel="canonical" href="https:\/\/localsignals\.org\/ready">/.test(await (await call("/ready?zip=20850&ref=x")).text()));
const ag = await call("/agents");
const agt = await ag.text();
check("For agents is a page (HTML), with the MCP address, every tool and the JSON links", /text\/html/.test(ag.headers.get("content-type")) && /\/mcp<\/code>/.test(agt) &&
      ["get_signals", "get_zip", "list_counties", "get_advice"].every(n => agt.includes(`<code>${n}</code>`)) && /\/api\/signals\?county=montgomery/.test(agt));
check("the menu's For agents goes to the page, llms.txt is still there", /href="https:\/\/localsig\.test\/agents">For agents/.test(home) && (await call("/llms.txt")).status === 200);
check("unknown county: 404 page", (await call("/county/narnia")).status === 404 && /Not found/.test(await (await call("/county/narnia")).text()));
const zp = await (await call("/zip?zip=21201")).text();
check("ZIP page: count and name", /310 customers without power in ZIP 21201 \(Baltimore\)/.test(zp));
// (Nov 28, owner: "a wall of text") steps one per line, a power company per line; folded away where nobody is out
check("ZIP page with people out: one 'Here's what you can do' card (Dec 12) - its steps and the county's power companies to tap", /<details class="wd"/.test(zp) && (zp.match(/class="wd-s"/g) || []).length >= 3 && (zp.match(/class="wd-call"/g) || []).length >= 1 && !/<ul class="utl">/.test(zp), zp.slice(0, 300));
const zq = await (await call("/zip?zip=21740")).text();
check("a ZIP with nobody out: no folded advice line (Dec 16, owner - the Be ready card covers it)", !/<summary><b>If your power goes out<\/b>/.test(zq) && !/<b>If your power is out:<\/b>/.test(zq), zq.slice(0, 500));
check("ZIP page: a non-Maryland ZIP says so", /isn(&#39;|')t a Maryland ZIP code, county or town/.test(await (await call("/zip?zip=90210")).text()));
const api = await (await call("/api/signals?county=Prince%20George's")).json();
check("API: a county by its name (Prince George's has the WSSC notice too)", api.county.slug === "prince-georges" && api.status === "heads up" && /WSSC/.test(api.answer) && api.credit, api);
check("API: unknown county is 404 with a pointer", (await call("/api/signals?county=narnia")).status === 404);
check("API: counties list", (await (await call("/api/counties")).json()).counties.length === 24);
check("API: zip", (await (await call("/api/zip?zip=21201")).json()).out === 310);
check("llms.txt lists the tools and every county", /get_signals\(county\)/.test(await (await call("/llms.txt")).text()));
const init = await rpc("initialize", { protocolVersion: "2025-06-18", clientInfo: { name: "t" } });
check("MCP initialize", init.result.serverInfo.name === "localsig" && init.result.protocolVersion === "2025-06-18" && init.result.serverInfo.version === VERSION);
const tl = await rpc("tools/list", {});
check("MCP tools/list: 7 tools, read-only", tl.result.tools.length === 7 && tl.result.tools.every(t => t.annotations.readOnlyHint));
// (Nov 29, the directory's review) each tool says when to use a sibling instead; get_advice's event values are all explained
const td = Object.fromEntries(tl.result.tools.map(t => [t.name, t]));
check("tool descriptions route to each other and explain get_advice's events", /get_zip/.test(td.get_signals.description) && /list_counties/.test(td.get_signals.description) &&
      /outside Maryland/.test(td.get_zip.description) && /always all 24/.test(td.list_counties.description) && /get_signals/.test(td.list_counties.description) &&
      ["weather", "water_lifted", "power_out"].every(e => td.get_advice.inputSchema.properties.event.description.includes(e)));
const gs = await rpc("tools/call", { name: "get_signals", arguments: { county: "montgomery" } });
check("MCP get_signals: text with sources, structured answer", /^Heads up in Montgomery County/.test(gs.result.content[0].text) && /wsscwater/.test(gs.result.content[0].text) && gs.result.structuredContent.status === "heads up" && !gs.result.isError);
const bad = await rpc("tools/call", { name: "get_signals", arguments: { county: "Fairfax" } });
check("MCP get_signals: a non-Maryland county is an error that says what to do", bad.result.isError && /list_counties/.test(bad.result.content[0].text));
check("MCP get_zip and what_to_do", /310 customers/.test((await rpc("tools/call", { name: "get_zip", arguments: { zip: "21201" } })).result.content[0].text) &&
      /fridge/.test((await rpc("tools/call", { name: "get_advice", arguments: { event: "power_out" } })).result.content[0].text));
check("MCP unknown tool / method", (await rpc("tools/call", { name: "nope", arguments: {} })).error.code === -32602 && (await rpc("nope", {})).error.code === -32601);
check("MCP notification gets 202", (await call("/mcp", { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) })).status === 202);
// the log: what was asked, never who (fake database)
const rows = [];
const DB = { prepare: sql => ({ bind: (...v) => ({ run: async () => { rows.push({ sql, v }); return {}; }, all: async () => ({ results: [{ n: 3 }] }) }) }) };
const env = { DB, STATS_KEY: "made-up-key" }, ctx = { waitUntil: () => {} };
const callE = (path, init) => W.fetch(new Request("https://localsig.test" + path, { ...init, headers: { "user-agent": "Mozilla/5.0 Claude-User", "cf-connecting-ip": "203.0.113.9", ...((init || {}).headers || {}) } }), env, ctx, fake);
await callE("/api/zip?zip=21201"); await callE("/county/montgomery");
await callE("/mcp", { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_signals", arguments: { county: "Montgomery" } } }) });
await new Promise(r => setTimeout(r, 20));
const flat = JSON.stringify(rows);
// (Dec 11) a part this made-up database can't answer is counted as a quiet fallback (errors.js) - not an ask
const asks = rows.filter(r => !/site_errors/.test(r.sql));
check("log: three asks recorded, the agent named", asks.length === 3 && asks.every(r => r.v[3] === "Claude-User"), asks.map(r => r.v));
check("log: never the IP; a ZIP only as its first 3 digits", !flat.includes("203.0.113.9") && !flat.includes("21201") && (rows.find(r => r.v[1] === "api") || { v: [] }).v[6] === "212", rows.map(r => r.v));   // (Dec 8) page/API rows are written after the burst check, so order varies
{ const m = (rows.find(r => r.v[1] === "mcp_call") || { v: [] }).v; check("log: the county and status of an answer", m[4] === "get_signals" && m[5] === "montgomery" && m[7] === "heads up", m); }
check("stats: not without the key", (await callE("/stats")).status === 403 && (await callE("/stats", { headers: { authorization: "Bearer wrong" } })).status === 403);
const st = await (await callE("/stats?days=7", { headers: { authorization: "Bearer made-up-key" } })).json();
check("stats: counts with the key", st.days === 7 && st.real_questions === 3 && Array.isArray(st.top_counties), st);
check("the About page says what's counted and what isn't", /never who. No IP addresses/.test(await (await call("/about")).text()));
down = true;
const dn = await (await call("/api/signals?county=montgomery")).json();
check("every source down: still answers, saying what couldn't be read (never 'all clear')", dn.status === "can't tell" && /couldn't read power and weather and water data/.test(dn.answer), dn);
// (Dec 11) agent A/B: ?ab=b adds the variant's "Maryland only" line under the map; the live page and any other value don't
{ const g = async q => await (await W.fetch(new Request("https://localsig.example.workers.dev/" + q), {}, { waitUntil() {} })).text();
  const rx = /Maryland only(?: .|:) other states/;
  check("A/B: variant B only with ?ab=b", !rx.test(await g("")) && rx.test(await g("?ab=b")) && !rx.test(await g("?ab=x"))); }

// (Dec 13, owner: "go" - town pages) community names on their ZIP's page, found by the search boxes
{ const { whereTo } = await import("../src/worker.js"); const { AKA, TOWNS } = await import("../src/towns.js");
  check("search: a community name goes to its ZIP page", whereTo("Pasadena") === "/zip/21122" && whereTo("montgomery village, md") === "/zip/20886" && whereTo("Gaithersburg") === "/town/gaithersburg");
  check("community names: one ZIP each, none a town page already", new Set(Object.values(AKA)).size === Object.keys(AKA).length && !Object.values(AKA).some(n => TOWNS.some(t => t.name === n)));
  const h = await (await call("/zip/21122")).text();
  check("ZIP page: a share arrow in the status bar, labeled for screen readers", /<div class="bar"[^]*?class="shi noprint" aria-label="Share"[^]*?<\/div><div class="body">/.test(h));
  check("ZIP page: the community in the title and heading, the postal name under it", /<title>Pasadena \(/.test(h) && /, Pasadena<\/h1>/.test(h) && /Postal name:/.test(h) && /Pasadena \\(21122\\)|Pasadena/.test(h), (h.match(/<title>[^<]*/) || [""])[0]); }

// (Dec 14, owner: "Go" - add DC) the District beside Maryland: its ZIPs live, a District page, search finds it, credit to Open Data DC
{ down = false; const { whereTo } = await import("../src/worker.js"); const { parseDc } = await import("../src/sources.js");
  const p = parseDc({ features: [{ attributes: { ZIP: "20001, 20002", CUST_AFFECT: 12, KUBRA_TIMESTAMP: 0 } }, { attributes: { ZIP: "20020", CUST_AFFECT: 46 } }, { attributes: { ZIP: "20011", CUST_AFFECT: 0 } }] });
  check("DC: a row naming two ZIPs counts for each, once in the total; zero rows left out", p.zips["20001"].out === 12 && p.zips["20002"].out === 12 && p.zips["20020"].out === 46 && !p.zips["20011"] && p.total.out === 58 && p.total.percent > 0, p);
  check("DC: the State being down doesn't hide it, and its page counts the total once", /58 homes out/.test(await (await call("/county/dc")).text()));
  check("DC: search finds the District", whereTo("DC") === "/county/dc" && whereTo("Washington, DC") === "/county/dc" && whereTo("District of Columbia") === "/county/dc" && whereTo("Washington") === "/county/washington" && whereTo("Washington County") === "/county/washington");
  const z = await (await call("/zip/20020")).text();
  check("DC ZIP page: live count from DC GIS, Pepco's number, credited to Open Data DC", /46/.test(z) && /District of Columbia/.test(z) && /1-877-737-2662/.test(z) && /Open Data DC/.test(z), (z.match(/<h1[^]*?<\/h1>/) || [""])[0]);
  const c = await (await call("/county/dc")).text();
  check("District page: the District's total, its ZIP codes", /<h1>District of Columbia<\/h1>/.test(c) && /58/.test(c) && /\/zip\/20020/.test(c), [/<h1>District of Columbia<\/h1>/.test(c), /58/.test(c), /\/zip\/20020/.test(c), (c.match(/<h1[^>]*>[^<]*/)||[""])[0]]);
  const mdz = await (await call("/zip/21201")).text();
  check("DC titles say DC, no Maryland history link or estimate", /<title>Washington, DC 20020 power outage today/.test(z) && /District's outage feed/.test(z) && /<title>Washington, DC power outage today/.test(c) && !/\/history\/county\/dc/.test(c) && !/How long it may last/.test(z));
  const hm = await (await call("/")).text();
  check("home: Washington, DC under the counties, linked", /<tr class="dc-row"><td><a href="https:\/\/localsig\.test\/county\/dc">Washington, DC<\/a>/.test(hm));
  check("every page's footer credits both sources", /State of Maryland/.test(mdz) && /Open Data DC/.test(mdz)); }

// (Dec 16, Search Console "Soft 404") a not-found page answers 404 with noindex; a real ZIP page still answers 200
{ const nz = await call("/zip/99999"), nc = await call("/county/nowhere-land"), ok = await call("/zip/21201");
  check("not-found ZIP page: 404 + noindex", nz.status === 404 && nz.headers.get("x-robots-tag") === "noindex", nz.status);
  check("not-found county page: 404", nc.status === 404, nc.status);
  check("a real ZIP page still 200", ok.status === 200, ok.status);
  const bare = await call("/zip"), blank = await call("/zip?zip=");   // (Dec 20) the search box's address with nothing typed goes home
  check("bare /zip and an empty search go home, not 404", bare.status === 302 && /\/$/.test(bare.headers.get("location") || "") && blank.status === 302, [bare.status, blank.status]); }
// (Dec 16, Search Console flagged /quote as Soft 404) the quote page without a ZIP has a ZIP box to fill in
{ const q = await (await call("/quote")).text();
  check("/quote with no ZIP: a ZIP box that goes to /quote?zip=", /<form class="quote-zip" action="\/quote" method="get">/.test(q) && /name="zip"/.test(q), q.slice(0, 200)); }
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
