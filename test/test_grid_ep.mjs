// (Dec 29) PJM's official grid postings on the Be ready card: node test/test_grid_ep.mjs
import { parsePosting, forMaryland, gridAlerts, pollGrid, EP_START, nowLocal } from "../src/grid_ep.js";
import { forCounty } from "../src/signals.js";
let ok = 0, bad = 0;
const check = (name, cond, got) => { if (cond) ok++; else { bad++; console.log("FAIL", name, got === undefined ? "" : JSON.stringify(got)); } };

// a real posting page's middle (id 105100, May 18, 2026), as PJM serves it
const page = (id, type, start, end, regions, text = "Issued.") => `<button><span class="ui-button-text ui-c">Back to Dashboard</span></button>
<table>\n<tr>\n<td><label>Msg ID:</label></td>\n<td>${id}</td>\n</tr>\n<tr>\n<td><label>Message Type:</label></td>
<td><span id="frmPosting:j_idt73:txtMessageTypeName" style="line-height: 20px;">${type}</span>\t\n</td>\n</tr>\n<tr>
<td><label>Priority:</label></td>\n<td>\n<span class="priority-indicator priority_2"></span><span id="frmPosting:j_idt77:txtPriority">Alert</span></td>\n</tr>
<tr>\n<td><label>Effective Start Time:</label></td>\n<td>${start}\t\t\n</td>\n</tr>\n<tr>\n<td><label>Effective End Time:</label></td>\t\n<td>${end}\t\n</td>\n</tr>
<tr>\n<td><label>Regions</label></td>\n<td>\n${regions.map(r => `<span class="region-name" title="${r}">${r}</span>`).join(", \n")}</td>\n</tr>\n</table><div id="frmPosting:txtMessage" class="ui-outputpanel ui-widget posting priority_2"><span sanitized="true">${text}</span></div>`;
const MISSING = `<title>Emergency Procedures - Posting :</title><table></table>`;

const p = parsePosting(page(105100, "Maximum Generation Emergency/Load Management Alert-Capacity Emergency-NERC EEA 1", "05.18.2026 17:00", "05.19.2026 23:59", ["PJM-RTO"], "A Maximum Generation Emergency/Load Management Alert and an EEA1 have been issued. This &#39;Early Return Time&#39; should be updated."), 105100);
check("parse: type, times (Eastern), regions, text", p && p.type.startsWith("Maximum Generation") && p.start === "2026-05-18T17:00" && p.end === "2026-05-19T23:59" && p.regions.join() === "PJM-RTO" && /'Early Return Time'/.test(p.text), p);
check("parse: an id PJM hasn't used yet is null", parsePosting(MISSING, 999999) === null);

const mk = (id, type, regions, start = "2030-07-08T10:00", end = "2030-07-08T21:00") => ({ id, type, priority: "", start, end, regions, text: "" });
check("Maryland: wide regions and Maryland zones count", !!forMaryland(mk(1, "Hot Weather Alert", ["MIDATL", "SOUTHERN"])) && !!forMaryland(mk(2, "Pre-Emergency Load Mgmt Reduction Action", ["BGE", "DOM", "PEPCO"])) && !!forMaryland(mk(3, "Pre-Emergency Load Mgmt Reduction Action", ["FE-AP_EAST"])));
check("Maryland: other states' zones don't", !forMaryland(mk(4, "Pre-Emergency Load Mgmt Reduction Action", ["DOM"])) && !forMaryland(mk(5, "Hot Weather Alert", ["WESTERN"])));
check("kinds: transmission notices, special notices and local load relief are left out", !forMaryland(mk(6, "Post Contingency Local Load Relief Warning", ["BGE"])) && !forMaryland(mk(7, "Special Notice", ["PJM-RTO"])) && !forMaryland(mk(8, "TLR", ["PJM-RTO"])) && !forMaryland(mk(9, "HLV Warning", ["PJM-RTO"])));
check("kinds: a local load dump counts only with a Maryland zone", !!forMaryland(mk(10, "Transmission Security - Manual Load Dump Action", ["PEPCO"])) && !forMaryland(mk(11, "Transmission Security - Manual Load Dump Action", ["PJM-RTO"])));

const now = Date.parse("2030-07-08T16:00:00Z");   // noon in Maryland (EDT)
check("nowLocal is Maryland time", nowLocal(now) === "2030-07-08T12:00", nowLocal(now));
const a = gridAlerts([mk(20, "Hot Weather Alert", ["MIDATL"], "2030-07-08T00:00", "2030-07-08T23:59"),
  mk(21, "Pre-Emergency Load Mgmt Reduction Action", ["BGE", "DOM", "PEPCO"], "2030-07-08T14:00", "2030-07-08T21:00"),
  mk(22, "Pre-Emergency Load Mgmt Reduction Action", ["BGE", "PEPCO"], "2030-07-08T14:00", "2030-07-08T21:00"),
  mk(23, "Maximum Generation Emergency/Load Management Alert-Capacity Emergency-NERC EEA 1", ["PJM-RTO"], "2030-07-07T00:00", "2030-07-07T23:59")], now);
check("alerts: worst first, one per kind, ended ones dropped", a.length === 2 && a[0].kind === "steps" && a[1].kind === "weather", a);
check("alerts: plain words, the areas named, when it starts", a[0].t === "Grid emergency steps under way · BGE and Pepco areas · from today 2 PM" && a[0].level === "notable" && a[0].s.length === 3, a[0]);
check("alerts: a region-wide one names no area and says when it ends", a[1].t === "Hot weather alert for the grid · until the end of today" && a[1].level === "minor", a[1]);
const shed = gridAlerts([mk(30, "Manual Load Dump Action - Capacity Emergency - NERC EEA 3Potential PAI", ["PJM-RTO"], "2030-07-08T11:00", "")], now);
check("alerts: rolling outages are major, with fridge and phone steps", shed[0] && shed[0].level === "major" && shed[0].t.startsWith("Rolling outages under way") && /fridge/.test(shed[0].s.join(" ")), shed);
check("alerts: one starting more than 36 hours out waits", gridAlerts([mk(31, "Cold Weather Alert", ["PJM-RTO"], "2030-07-10T06:00", "2030-07-10T23:59")], now).length === 0);
check("alerts: tomorrow's reads 'from tomorrow'", /from tomorrow 6 AM/.test((gridAlerts([mk(32, "Cold Weather Alert", ["PJM-RTO"], "2030-07-09T06:00", "2030-07-09T23:59")], now)[0] || {}).t || ""));

// the county answer: official postings replace the blog; none in force says so
const base = { outages: { v: { counties: {}, total: { out: 0, served: 1 } } }, zips: { v: {} }, weather: { v: [] }, water: { v: [] }, grid: { v: [{ title: "Hot weather alert issued", url: "https://insidelines.pjm.com/x", at: "2030-07-08 09:00" }] }, dc: {}, fetched: "2030-07-08 12:00" };
const withEp = forCounty("montgomery", { ...base, ep: { v: { posts: [mk(40, "Pre-Emergency Load Mgmt Reduction Action", ["PEPCO"], "2020-01-01T00:00", "2099-01-01T00:00")] } } });
const g = withEp && withEp.signals.find(s => s.kind === "grid");
check("county: the official posting is the grid signal, with its steps and link", g && g.level === "notable" && /Grid emergency steps under way · Pepco area/.test(g.text) && g.steps.length === 3 && /viewposting\.jsf\?id=40/.test(g.link) && !withEp.signals.some(s => /insidelines/.test(s.link || "")), withEp && withEp.signals);
const none = forCounty("montgomery", { ...base, ep: { v: { posts: [] } } }).signals.find(s => s.kind === "grid");
check("county: no posting in force -> ok, with no blog headline", none && none.level === "ok" && /No grid alerts from PJM right now/.test(none.text), none);
const old = forCounty("montgomery", base).signals.find(s => s.kind === "grid");
check("county: without the record (MCP stdio, tests) the blog still works", old && /Hot weather alert issued/.test(old.text), old);

// polling: new ids until the first unused one, then the running ones again; every posting kept
const rows = new Map(); const runs = [];
const env = { DB: { prepare: sql => ({ bind: (...a) => ({ run: async () => { if (/INSERT OR REPLACE INTO grid_posts/.test(sql)) rows.set(a[0], { id: a[0], type: a[1], start_at: a[3], end_at: a[4], regions: a[5], md: a[7] }); return {}; },
  all: async () => ({ results: [...rows.values()].filter(r => r.md === 1 && (!r.end_at || r.end_at >= a[0])).sort((x, y) => y.id - x.id) }) }),
  first: async () => (/MAX\(id\)/.test(sql) ? { m: rows.size ? Math.max(...rows.keys()) : null } : null) }) } };
const pages = { [EP_START]: page(EP_START, "Post Contingency Local Load Relief Warning", "12.14.2026 10:05", "12.16.2026 11:31", ["AEP", "AMPT"]), [EP_START + 1]: page(EP_START + 1, "Hot Weather Alert", "07.08.2030 00:00", "07.08.2030 23:59", ["MIDATL"]), [EP_START + 2]: page(EP_START + 2, "Special Notice", "07.08.2030 08:00", "07.08.2030 09:00", ["PJM-RTO"]) };
const asked = [];
const fetcher = async u => { const id = +/id=(\d+)/.exec(u)[1]; asked.push(id); return { ok: true, text: async () => pages[id] || MISSING }; };
const r1 = await pollGrid(env, { fetcher, now });
check("poll: starts after the last posting on Dec 29, keeps both, stops at the first unused id", r1.added === 2 && rows.size === 2 && asked.slice(0, 4).join() === [EP_START, EP_START + 1, EP_START + 2, EP_START + 3].join() && rows.get(EP_START + 1).md === 1 && rows.get(EP_START + 2).md === 0, { r1, asked });
pages[EP_START + 1] = page(EP_START + 1, "Hot Weather Alert", "07.08.2030 00:00", "07.08.2030 10:00", ["MIDATL"]);   // PJM ended it early
asked.length = 0;
const r2 = await pollGrid(env, { fetcher, now });
check("poll: the next run carries on from the last id and re-reads the running one", r2.added === 0 && asked[0] === EP_START + 2 && asked[1] === EP_START + 3 && asked.includes(EP_START + 1) && rows.get(EP_START + 1).end_at === "2030-07-08T10:00", { r2, asked });

// a page PJM serves that isn't a posting (a block page, a redesign): the known posting doesn't parse -> the run fails loudly
const env2 = { DB: { prepare: sql => ({ bind: () => ({ run: async () => ({}), all: async () => ({ results: [] }) }), first: async () => ({ m: null }) }) } };
let threw = ""; try { await pollGrid(env2, { fetcher: async () => ({ ok: true, text: async () => "<html>Access denied</html>" }), now }); } catch (e) { threw = e.message; }
check("poll: an unreadable known posting is an error, not 'nothing new'", /unreadable/.test(threw), threw);
console.log(bad ? `${bad} FAILED, ${ok} passed` : `all ${ok} passed`); process.exit(bad ? 1 : 0);
