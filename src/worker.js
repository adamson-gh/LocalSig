// Local Signals - public Maryland signals: power outages, weather alerts, water notices and grid alerts by county, with what to do.
// Doors: MCP (POST /mcp, Streamable HTTP, stateless JSON responses), a plain JSON API (/api/...), and pages for people.
// Public data only; nothing about the person asking is stored.
import { ccLine } from "./civic.js";
import { updateRiver, riverStatus, riverCard } from "./river.js";
import { collectWater, waterHistory, WATER_COUNTIES, WSSC_MAP, countyOfZip as countyOfZipW } from "./water.js";
import { FAVICON_SVG, FAVICON_ICO, APPLE_TOUCH } from "./icons.js";
import { COUNTIES, AREAS, findCounty } from "./counties.js";
import { SRC, fetchAll, when, frozenSince } from "./sources.js";
import { collectDc, readDc, liveDc, dcOld, ageOf } from "./dc.js";
import { forCounty, forZip, statewide, ADVICE, UTILITIES, REPORT_SRC } from "./signals.js";
import { logCall, agentOf, stats, ownerToken, isOwner, OWNER_UA, SELF_UA, BURST_UA, burstCheck } from "./log.js";
import { collect, status as archiveStatus } from "./archive.js";
import { publicKey } from "./push.js";
import { ZIP_MIN as ZIP_FEW } from "./alerts.js";
import { subscribe as alertSubscribe, unsubscribe as alertStop, mine as alertMine, check as alertCheck, MANIFEST, ICON, SW, PAGE_JS, MAX_PLACES, place as alertPlace } from "./alerts.js";
import { zipHistory, countyHistory, countyZips, cached, isZip, mdWhen, mdDay, readSignup, saveSignup, isStale, mostlyTag } from "./history.js";
import { parseRange, zipRecord, countyRecord, MAX_DAYS } from "./evidence.js";
import { PUBLIC_SANS_WOFF2 } from "./font.js";
import { MD_PATHS, MAP_W, MAP_H, DC_PATH, DC_LABEL } from "./mdmap.js";
import { replayData, replayBar } from "./replay.js";
import { layersData, layersBar, layersScript, nightOf } from "./layers.js";
import { frostSignup, frostConfirm, frostStop, frostCheck, frostLine, frostChange } from "./frost.js";
import { collectPotholes } from "./potholes.js";
import { recordDay } from "./nuggets.js";
import { ZIPS_BY_COUNTY, DC_ZIPS } from "./zipcounty.js";
import { TOWNS, townBySlug, townOfZip, townsInCounty, AKA, akaZip } from "./towns.js";
import { newsData, newsHtml } from "./news.js";
import { collectPrices, priceRows, pricesBody, PRICES_COLLECT } from "./prices.js";
import { FILES as DATA_FILES, fileRows, toCsv, toJson, catalogBody, datasetBody, bySlug, slugOf, statsOf } from "./data.js";
import { isOn as emailOn, emailSignup, emailConfirm, emailStop, emailCheck, emailChange, emailMine, placesParam } from "./email_alerts.js";
import { GUIDES, guideBody, helpHub, COUNTY_LINES } from "./help.js";
import { health } from "./health.js";
import { quiet, flush, crash, browser as browserError, BROWSER_JS } from "./errors.js";   // (Dec 11, owner: "yes proceed") errors we can see
import { updateForecast, updateSky, iceAhead } from "./forecast.js";
import { updateFlood, floodAhead } from "./flood.js";   // (Dec 30, owner: "Yes - minor flood stage or higher forecast in the next 3 days")
import { pollGrid, readGrid } from "./grid_ep.js";
import { HB_CSS, banner as hbBanner, side as hbSide, badge as hbBadge, badgeText as hbBadgeText, around as hbAround, aroundSet as hbAroundSet, areaLine as hbAreaLine, groupLine as hbGroupLine, areaSvg as hbAreaSvg, wxKind, stateWx, homeSide, actions as hbActions } from "./home_base.js";
// (Dec 15, ship 2) the home-base pieces a town or county page shares with the ZIP page: weather feel, banner, "Around" card, side panel
// (Dec 16) a water notice or a grid alert becomes its own alert in the Be ready card, with what to do
const brBad = s0 => s0 && s0.level !== "ok" && s0.level !== "unknown";
function brExtra(sig) {
  const out = [], w = sig.find(s0 => s0.kind === "water"), g = sig.find(s0 => s0.kind === "grid");
  if (brBad(w)) out.push({ type: "Water supply", t: short(w.text.replace(/^WSSC Water: /, ""), 90), fy: "WSSC has a notice for customers in this area - it may ask you to cut back on water or boil it before drinking. Homes on a well aren't affected.", s: ["Read WSSC's notice for your street.", "Keep some drinking water on hand."], link: w.link });
  if (brBad(g)) out.push(g.fy ? { type: "Power grid", t: short(g.title, 90), fy: g.fy, s: g.steps, link: g.link }   // (Dec 29) PJM's official postings: words and steps by kind
    : { type: "Power", t: short(g.text.replace(/ - outages here are local.*$/, ""), 90), fy: "The regional grid is under strain. That can mean calls to save power and, rarely, short planned outages.", s: ["Hold off on big appliances until it passes.", "Charge phones now."] });
  return out;
}
function hbGroup(origin, { slug, kicker, name, zips, snap, x, out, badgeHtml, title, share = "", acts = "", rows = "", water = null, shareUrl = "" }) {
  const sig = slug ? ((() => { try { return forCounty(slug, snap); } catch (e) { return null; } })() || { signals: [] }).signals : [];
  const hour = +new Date().toLocaleString("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false }) % 24;
  const ws = sig.find(s0 => s0.kind === "weather"), warn = ws && ws.level !== "ok" && ws.level !== "unknown" ? short(ws.text, 60) : "";
  const sky = x.sky && Date.now() - Date.parse(x.sky.hour) < 3 * 36e5 ? x.sky : null, low = Number.isFinite(x.low) ? x.low : null;
  const kind = wxKind(sky, low, warn, hour);
  // (Dec 16, the "what if the feeds break" test) the ZIP feed unreadable: no map of green dots and no "power is on across all"
  const zipsDown = slug === "dc" ? !(snap.dc && snap.dc.v) || (!!dcOld(snap) && !snap.dc.v.total.out) : !!(snap.zips && snap.zips.error);
  const a = zipsDown ? null : hbAroundSet(zips, zz => { const r0 = forZip(zz, snap); return r0 ? r0.out : 0; });
  const top = h1 => hbBanner({ kind, kicker, h1, badgeHtml, sky, share, actions: acts, updated: updatedLine(snap, slug === "dc") });
  const around = a ? `<section class="hb-card hb-in" style="animation-delay:.04s"><div class="hb-h">${esc(title)}</div>${hbAreaSvg(a, slug, origin, ZIP_FEW)}<p style="margin:10px 0 0;font-size:15px">${esc(hbGroupLine(a, name))}</p><div class="hb-leg"><span><i style="background:#22A06B"></i>Power on</span><span><i style="background:#F59E0B"></i>Some homes out</span><span><i style="background:#CBD5E1"></i>Nearby, not in ${esc(name)}</span><span>Tap a dot for that ZIP</span></div></section>` : "";
  const side = hbSide({ origin, kind, place: name, sky, low, warn, out, zip: "", ice: x.ice || null, flood: x.flood || null, howto: out > 0 ? { url: `${origin}/help/long-outage`, title: "A long outage: where to go" } : { url: `${origin}/help/just-me`, title: "Power out, but the map shows nothing?" }, short: x.short ? shortHtml(x.short) : "", rows, water, extra: brExtra(sig), shareUrl });
  return { top, around, side, sideM: side.replace('class="hb-side hb-side-d"', 'class="hb-side hb-side-m"'), css: `<style>${HB_CSS}</style>` };
}
// (Dec 6, Glama build: "Cannot find package 'qrcode-generator'") loaded only when a printable record is made - the stdio
// server (bin/localsig-stdio.mjs, run straight from git without installing) never needs it
let QR = null;
export async function loadQr() { if (!QR) { try { QR = (await import("qrcode-generator")).default; } catch (e) { QR = false; } } return QR; }
import { surveyCard, houseAd, saveAnswer } from "./survey.js";
import { weeklyData, weeklyScript, stormWarnings } from "./weekly.js";
import { dailyData } from "./daily.js";
import { publish as publishEpisode, episodes, episodeHtml, EPISODE_CSS, EPISODE_JS, publishShort, latestShort, shortHtml, weeklyCardHtml, VIDEOS_ON } from "./episodes.js";
import { outageHelp, COLD_SOURCES, tonightLow, FRIDGE_H } from "./outage_help.js";
import { readQuote, saveQuote, removeQuote, purgeQuotes, quoteHtml, QUOTE_CSS } from "./quote.js";
import { addOutreach, approveOutreach, skipOutreach, stopOutreach, outreachCheck, isOn as outreachOn } from "./outreach.js";
import { zipFaq, townFaq, countyExtras, ZQ_CSS, CZ_CSS } from "./zipfaq.js";
import { readSponsor, saveSponsor, approvedSponsor, takenCounties, decideSponsor, markPaid, sponsorBody, thanksBody, SPONSOR_CSS } from "./sponsor.js";
import { moved, originFor, SITE, PRINT_HOST } from "./domain.js";
// (Dec 7, owner: "Should we have some sort of back button?") the Home Screen app has no browser bar, so a Back button shows there
// only - not in a browser, not on the home page, not on paper. It goes back a page, or home when there's nothing to go back to.
const BACK_BTN = `<p class="noprint" id="bk" hidden style="margin:0 0 8px"><a href="/" style="display:inline-block;padding:8px 0;font-weight:600;text-decoration:none" onclick="if(history.length>1){history.back();return false}">Back</a></p>
<script>(function(){var i=/iPad|iPhone|iPod/.test(navigator.userAgent),s=i?navigator.standalone===true:!!(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);if(s&&location.pathname!=='/'){document.getElementById('bk').hidden=false}
// (Dec 7, owner: "Can we refresh the page on a downward pull of the screen?") Safari has pull-to-refresh; the Home Screen app doesn't
if(s){var y0=null,pull=0,ind=document.createElement('div');ind.id='ptr';ind.setAttribute('aria-hidden','true');ind.style.cssText='position:fixed;left:0;right:0;top:0;text-align:center;font:600 14px/1 system-ui;color:var(--link);padding:10px;transform:translateY(-100%);transition:transform .15s;z-index:9';document.body.appendChild(ind);
addEventListener('touchstart',function(e){y0=scrollY<=0?e.touches[0].clientY:null;pull=0},{passive:true});
addEventListener('touchmove',function(e){if(y0===null)return;pull=e.touches[0].clientY-y0;if(pull>10){ind.style.transform='translateY('+Math.min(0,pull-150)+'px)';ind.textContent=pull>130?'Release to refresh':'Pull to refresh'}},{passive:true});
addEventListener('touchend',function(){if(y0!==null&&pull>130){ind.textContent='Refreshing…';ind.style.transform='translateY(0)';location.reload()}else{ind.style.transform='translateY(-100%)'}y0=null;pull=0},{passive:true})}})()</script>`;
// (Dec 7, owner: "Yes") the alerts app installed from the old address opens every link outside itself now - say how to move it
import { readyBody, READY_CSS, longestLine, quotePageBody } from "./ready.js";
import { ESSENTIALS, PRODUCTS, ASSOCIATE_NOTE, hasAmazon, sponsorIds, SPONSORS } from "./products.js";
import { hm } from "./hours.js";
import { daily as reliabilityDaily, hourly as eventsHourly, markEvents, storeEvents, buildReliability, reliabilityOf, allReliability, describe, hrsText, busyBin, restoreFor, rankText, rankShort, EARLY_NOTE, SIGNIFICANT } from "./reliability.js";
import { zipCardData, cardHtml, streakOf } from "./zipcard.js";
import { zipCardSvg } from "./zipsvg.js";
import { homePriceLine } from "./price_watch.js";   // (Dec 12) the electricity prices line on the home page
import { homeStepsHtml, shareTextOf, companiesOf, foodTimes2 } from "./home_steps.js";   // (Dec 12) "Here's what you can do" during an outage   // (Dec 12) the card as a link-preview picture   // (Dec 12, owner: "yes") streak + report card on ZIP pages
import { savePost, meToo, board as sayitBoard, held as sayitHeld, review as sayitReview, sayitBody, heldBody as sayitHeldBody } from "./sayit.js";   // (Dec 30, owner: "Say it!") anonymous grievances by ZIP

export const VERSION = "0.7.7";
const PROTOCOLS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const INSTRUCTIONS = "Local Signals answers what is going on right now in a Maryland county or ZIP code: power outages (State of Maryland data, " +
  "refreshed by the utilities every 15 minutes), National Weather Service alerts, WSSC Water notices (Montgomery and Prince George's) and " +
  "PJM grid alerts - each with general advice on what to do, its source and a link. Call get_signals with a county (e.g. 'Montgomery'), " +
  "or get_zip with a 5-digit Maryland ZIP code. Maryland only.";

const TOOLS = [
  { name: "get_signals", title: "Local outage guidance for a Maryland county",
    description: "Power outages, weather alerts, water notices and grid alerts for one Maryland county right now, each with what to do, its source and link. " +
      "status is 'all clear', 'heads up', 'act now' or 'can't tell' (a source could not be read). Use this for 'is the power out in X', 'anything I should know in X county', 'is it safe to ...'. " +
      "For one ZIP code's outage count use get_zip; for every county at once, list_counties; for general advice with no place, get_advice. An unknown county name returns an error that points to list_counties. In Montgomery and Prince George's (WSSC Water's area) it also gives the water main breaks and leaks WSSC has open right now, and a heads-up when the Potomac hits a new low for the season - WSSC says breaks rise a few days after.",
    inputSchema: { type: "object", properties: { county: { type: "string", description: "A Maryland county or Baltimore City, e.g. 'Montgomery', 'Prince George's', 'Baltimore City'" } }, required: ["county"] },
    annotations: { readOnlyHint: true, openWorldHint: true } },
  { name: "get_zip", title: "Power outages in a Maryland ZIP code",
    description: "How many customers are without power in one Maryland ZIP code right now (State of Maryland data): the count, the ZIP's place name when known, what to do when people are out, and the source link During an outage it also gives how long outages like it have lasted (from Local Signals' archive, when 20+ match), a food-safety clock for the fridge and freezer, and in cold weather tonight's low with carbon monoxide and staying-warm steps. For weather and water, call get_signals with the county. A ZIP outside Maryland (they start 206-219) or a malformed one returns an error saying Local Signals covers Maryland only. In Montgomery and Prince George's it also gives the water main breaks and leaks open in that ZIP right now (from WSSC Water's public map).",
    inputSchema: { type: "object", properties: { zip: { type: "string", description: "5-digit Maryland ZIP code, e.g. '21201'" } }, required: ["zip"] },
    annotations: { readOnlyHint: true, openWorldHint: true } },
  { name: "list_counties", title: "Maryland counties and their outage levels",
    description: "All 24 Maryland areas (23 counties and Baltimore City), always all 24, each with the percent of its customers without power right now, the count, and a level: ok, notable or major ('?' when the state's data couldn't be read). Use this for 'where in Maryland is the power out' or 'which county is worst'; then get_signals for one county's details and advice.",
    inputSchema: { type: "object", properties: {} }, annotations: { readOnlyHint: true, openWorldHint: true } },
  { name: "get_advice", title: "General advice for a kind of event",
    description: "Returns Local Signals' general advice for one kind of event as a short paragraph (a few sentences, from ready.gov and the utilities), not tied to any place. Use it when someone asks what to do in general; get_signals already includes advice for whatever is happening in a county now.",
    inputSchema: { type: "object", properties: { event: { type: "string", enum: Object.keys(ADVICE), description: "power: before the power goes out; power_out: once yours is out; tornado, flood, wind, winter, heat, cold: weather; weather: any other weather alert; water_boil: a boil-water notice; water_essential: essential use only; water_out: no water; water_lifted: a notice was lifted; grid: the regional grid is strained." } }, required: ["event"] },
    annotations: { readOnlyHint: true, openWorldHint: false } },
  // (Dec 4, owner: "Yes" - agents as a channel) the archive's history, so an assistant asked "how reliable is power in X?" answers with it
  { name: "get_zip_history", title: "Power outage history for a Maryland ZIP code",
    description: "How often one Maryland ZIP code has lost power and for how long, from Local Signals' own archive of the State's 15-minute outage readings (the State keeps only about 3 weeks): number of outages, total hours, the typical (median) and longest outage, the worst reading, recent outages, and a link to the page. Use this for 'how reliable is power in 21209', 'do outages last long in X'. For right now use get_zip; for a whole county, get_county_history. The archive is young - the answer says how many days it covers. In Montgomery and Prince George's it adds water main breaks and leaks from Local Signals' copy of WSSC Water's map (kept since Dec 6, 2026): how many, and the typical repair time.",
    inputSchema: { type: "object", properties: { zip: { type: "string", description: "5-digit Maryland ZIP code, e.g. '21201'" } }, required: ["zip"] },
    annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: "get_county_history", title: "Power outage history for a Maryland county",
    description: "How often one Maryland county has had a notable outage (1% of its customers or 1,000 customers out, or more) and for how long, from Local Signals' archive: outages, hours, typical (median) and longest outage, worst reading with its percent, and its hardest-hit ZIP codes. Use this for 'how reliable is power in Montgomery County', 'which parts of X lose power most'. For right now use get_signals. In Montgomery and Prince George's it adds the county's water main breaks and leaks (Local Signals' copy of WSSC Water's map, kept since Dec 6, 2026) and the typical repair time.",
    inputSchema: { type: "object", properties: { county: { type: "string", description: "A Maryland county or Baltimore City, e.g. 'Montgomery'" } }, required: ["county"] },
    annotations: { readOnlyHint: true, openWorldHint: false } },
  // (Dec 4, owner: "Go") a citable record - the same readings, with source, gaps, a fingerprint and a citation
  { name: "get_outage_record", title: "Citable power outage record for a Maryland ZIP code or county",
    description: "A citable record of what the State of Maryland's outage feed reported for one ZIP code or county over a date range (up to " + MAX_DAYS + " days): every outage with its start, length and most customers out, how many 15-minute readings Local Signals has and any gaps, a SHA-256 fingerprint of the exact readings (the CSV download), a ready-made citation and the record's limits (utility-reported, area-level, not an official certification). Use this when someone needs evidence an outage happened - an insurance claim, a complaint, a report. Give zip or county, and from/to as YYYY-MM-DD (Maryland dates; default the last 30 days). For a quick 'how reliable' answer use get_zip_history or get_county_history.",
    inputSchema: { type: "object", properties: { zip: { type: "string", description: "5-digit Maryland ZIP code (or give county)" }, county: { type: "string", description: "A Maryland county or Baltimore City (or give zip)" },
      from: { type: "string", description: "First day, YYYY-MM-DD (Maryland time)" }, to: { type: "string", description: "Last day, YYYY-MM-DD (included)" } } },
    annotations: { readOnlyHint: true, openWorldHint: false } },
];

// (Dec 7, owner: "yes") a quiet support link - footer and About page only, never a pop-up
export const SUPPORT_URL = "https://buymeacoffee.com/localsignals";
const HIST = SITE;   // (Dec 7) localsignals.org
const hrs = h => hm(h);   // (Dec 6, owner: "the outages of these two pages aren't consistent") outage lengths round to the nearest quarter hour everywhere - readings come every 15 minutes
export async function runHistory(name, args, env, fetcher) {
  if (!env || !env.DB) return { error: true, text: "History needs Local Signals' archive - use the hosted server (" + HIST + "/mcp).", data: {} };
  if (name === "get_zip_history") {
    if (!isZip(args.zip)) return { error: true, text: "That isn't a Maryland ZIP code (they start 206-219). Local Signals covers Maryland only.", data: {} };
    const h = await zipHistory(env, String(args.zip));
    const link = `${HIST}/history/${h.zip}`;
    const t = !h.readings ? `No readings kept yet for ZIP ${h.zip}.` :
      `ZIP ${h.zip}, last ${h.days} days of readings (since ${mdDate(h.from)}): ${h.outages} outage${h.outages === 1 ? "" : "s"}, ${hrs(h.hours_out)} without power in all` +
      (h.outages ? `; a typical outage lasted ${hrs(h.typical_hours)}, the longest ${hrs(h.longest.hours)}; worst reading ${h.worst.outages} customers out.` : ".") +
      ` Page: ${link}. ${SRC.outages.credit}.`;
    const rel = await reliabilityOf(env, "zip", h.zip), rd = describe(rel, "ZIP codes");
    return { text: t + (rd ? " Reliability: " + rd.text : ""), data: { ...h, link, credit: SRC.outages.credit, reliability: rel } };
  }
  if (name === "get_county_history") {
    const c = findCounty(args.county || "");
    if (!c) return { error: true, text: `Local Signals doesn't know the Maryland county "${String(args.county || "").slice(0, 40)}". Call list_counties for the names.`, data: {} };
    const h = await countyHistory(env, c), zips = await countyZips(env, c, 90, fetcher), link = `${HIST}/history/county/${c.slug}`;
    const top = zips.filter(z => z.hours_out > 0).slice(0, 5).map(z => `${z.zip} ${z.place} (${hrs(z.hours_out)})`).join(", ");
    const t = !h.readings ? `No readings kept yet for ${c.name}.` :
      `${c.name}, last ${h.days} days (since ${mdDate(h.from)}), ${h.customers} customers: ${h.outages} notable outage${h.outages === 1 ? "" : "s"} (1% or 1,000+ out), ${hrs(h.hours_out)} at that level` +
      (h.outages ? `; typical ${hrs(h.typical_hours)}, longest ${hrs(h.longest.hours)}; worst reading ${h.worst.outages} out (${h.worst.percent}%).` : ".") +
      (top ? ` Hardest-hit ZIPs: ${top}.` : "") + ` Page: ${link}. ${SRC.outages.credit}.`;
    const rel = await reliabilityOf(env, "county", c.slug), rd = describe(rel, "counties");
    return { text: t + (rd ? " Reliability: " + rd.text : ""), data: { ...h, zips, link, credit: SRC.outages.credit, reliability: rel } };
  }
  if (name === "get_outage_record") {
    const c = args.county ? findCounty(args.county) : null;
    if (args.county && !c) return { error: true, text: `Local Signals doesn't know the Maryland county "${String(args.county).slice(0, 40)}". Call list_counties for the names.`, data: {} };
    if (!c && !isZip(args.zip)) return { error: true, text: "Give a Maryland ZIP code (they start 206-219) or a county. Local Signals covers Maryland only.", data: {} };
    const r = parseRange(args.from || "", args.to || "");
    if (r.error) return { error: true, text: r.error, data: {} };
    const meta = { origin: HIST, version: VERSION };
    const rec = c ? await countyRecord(env, c, r, meta) : await zipRecord(env, String(args.zip), r, meta);
    const { csv, ...d } = rec, s = d.summary;
    const t = `Outage record for ${d.label}, ${r.from} to ${r.to} (Maryland dates): ${s.outages} outage${s.outages === 1 ? "" : "s"} (${d.outage_means}), ${hrs(s.hours_out)} in all` +
      (s.outages ? `; longest ${hrs(s.longest.hours)} from ${mdWhen(s.longest.start)}; most customers out at once ${s.worst.outages}.` : ".") +
      `${d.before_archive ? ` Local Signals' archive began ${mdWhen(d.before_archive.archive_began)}; no readings before then.` : ""} Readings: ${d.readings} of ${d.expected_readings} expected (${d.coverage_pct}%)${d.gaps.count ? `, ${d.gaps.count} gap${d.gaps.count === 1 ? "" : "s"} (${hrs(d.gaps.hours)}) with no reading` : ""}.` +
      ` Fingerprint (SHA-256 of the CSV): ${d.fingerprint.value}. Page: ${d.links.page}, CSV: ${d.links.csv}. Cite as: ${d.citation}` +
      ` Limits: utility-reported data for the whole area, not any one address; not an official certification.`;
    return { text: t, data: d };
  }
  return null;
}

export async function run(name, args, snap) {
  if (name === "get_advice" || name === "what_to_do") {
    const t = ADVICE[String(args.event || "").toLowerCase()];
    return t ? { text: t, data: { event: args.event, what_to_do: t } } : { error: true, text: "Unknown event. Use one of: " + Object.keys(ADVICE).join(", "), data: {} };
  }
  if (name === "get_signals") {
    const r = forCounty(args.county || "", snap);
    if (!r) return { error: true, text: `Local Signals doesn't know the Maryland county "${String(args.county || "").slice(0, 40)}". Call list_counties for the names.`, data: {} };
    const body = r.signals.map(s => `- [${s.level}] ${s.text}${s.what_to_do ? " What to do: " + s.what_to_do : ""} (${s.source}: ${s.link})`).join("\n");
    const p = r.signals.find(s => s.kind === "power");
    const outTip = p && (p.level === "notable" || p.level === "major") ? `\n${ADVICE.power_out} Report lines: ${UTILITIES.map(u => u.name + " " + u.phone).join("; ")} (${REPORT_SRC}).` : "";
    return { text: `${r.answer}\n${body}${outTip}\n${r.credit}. Times are Maryland time; checked ${when(r.checked)}.`, data: r };
  }
  if (name === "get_zip") {
    const r = forZip(args.zip, snap);
    if (!r) return { error: true, text: "That isn't a Maryland ZIP code (they start 206-219). Local Signals covers Maryland only.", data: {} };
    return { text: `${r.answer}${r.what_to_do ? " What to do: " + r.what_to_do + " " + ADVICE.power_out : ""} (${r.source}: ${r.link}). ${r.credit}. Times are Maryland time.`, data: r };
  }
  if (name === "list_counties") {
    const rows = statewide(snap);
    return { text: rows.map(r => `${r.name}: ${r.percent === null ? "?" : r.percent + "%"} without power (${r.level})`).join("\n"), data: { counties: rows, checked: snap.fetched } };
  }
  return null;
}

// (Dec 6, owner: "your pick") the water data for agents, on the hosted server (it needs the archive): open breaks now, the river
// heads-up, and break history - Montgomery and Prince George's only. run() stays database-free for the local stdio server.
// (Dec 6, owner: "yes") get_zip during an outage also gives agents how long ones like it lasted, the food clock and, in cold weather,
// tonight's low with the carbon monoxide and staying-warm steps - the same as the ZIP page (src/outage_help.js)
async function withHelp(out, env, snap) {
  const d = out && !out.error && out.data;
  if (!d || !(d.out > 0) || !env || !env.DB) return out;
  let h = null;
  try { h = await outageHelp(env, d, placeOf(d.zip).county, snap); } catch (e) { quiet("outage_help", e); return out; }
  if (!h) return out;
  let extra = "";
  if (h.restore) { const e = h.restore, p = e.over8;
    extra += `\n- How long it may last: outages like this ${e.scope === "zip" ? "in this ZIP" : "in Maryland"} were usually over within ${hrs(e.typical)} of starting; ${p === 0 ? "none" : p >= 0.5 ? "most" : "1 in " + Math.round(1 / p)} took over 8 h (based on ${e.n} past outages of similar size, already this long, begun while the county had a similar share out). A guide, not a promise; the power company's map has the restoration estimate for an address.`; }
  if (h.food) { const f = h.food;
    extra += `\n- Food clock (this ZIP out since ${mdWhen(f.since)}): fridge ${f.fridge_hours_left > 0 ? "about " + hrs(f.fridge_hours_left) + " left" : "past 4 hours - throw out meat, poultry, fish, eggs, milk and leftovers"}; freezer about ${hrs(f.freezer_full_hours_left)} left if full, ${hrs(f.freezer_half_hours_left)} if half full. Keep both shut. When in doubt, throw it out (CDC/USDA).`; }
  if (h.cold) extra += `\n- Staying warm${h.cold.tonight_low_f != null ? ` (tonight's low in ${h.cold.county}: ${h.cold.tonight_low_f}°F)` : ""}: ${h.cold.steps.join(" ")}`;
  return { ...out, text: out.text + extra, data: { ...d, outage_help: h } };
}
async function withWater(name, args, out, env) {
  if (!out || out.error || !env || !env.DB) return out;
  const d = out.data || {};
  const slug = name === "get_signals" ? d.county && d.county.slug : name === "get_county_history" ? (findCounty(args.county || "") || {}).slug
             : countyOfZipW(String(args.zip || d.zip || ""));
  if (!WATER_COUNTIES.includes(slug || "")) return out;
  const where = name === "get_signals" || name === "get_county_history" ? { county: slug } : { zip: String(args.zip || d.zip) };
  const place = where.zip ? "ZIP " + where.zip : (findCounty(slug) || {}).name;
  let extra = "";
  try {
    if (name === "get_signals" || name === "get_zip") {
      const col = where.zip ? "zip" : "county", v = where.zip || where.county;
      const o = (await env.DB.prepare(`SELECT sum(kind = 'break') b, sum(kind = 'leak') l FROM water_wo WHERE open = 1 AND ${col} = ?`).bind(v).first()) || {};
      d.water_open = { breaks: o.b || 0, leaks: o.l || 0, source: "WSSC Water's public map of reported breaks and leaks, read every 30 minutes", link: WSSC_MAP };
      extra += `\n- Water mains (WSSC): ${d.water_open.breaks} main break${d.water_open.breaks === 1 ? "" : "s"} and ${d.water_open.leaks} leak${d.water_open.leaks === 1 ? "" : "s"} open in ${place} right now (${WSSC_MAP}).`;
      const rs = await riverStatus(env);
      if (rs && rs.warning) {
        d.water_heads_up = { potomac_new_low_f: rs.warning.f, day: rs.warning.day, text: "WSSC says water main breaks rise a few days after the Potomac hits a new low for the season.",
                             what_to_do: "Know where your home's main water shut-off valve is, and keep some drinking water on hand.", source: "USGS 01646500 water temperature" };
        extra += `\n- [notable] Water main breaks likely to rise: the Potomac hit a new low for the season (${Math.round(rs.warning.f)}°F on ${mdDate(rs.warning.day + "T12:00:00Z")}); WSSC says breaks rise a few days after. What to do: ${d.water_heads_up.what_to_do}`;
      }
    } else {
      const w = await waterHistory(env, where);
      if (w) {
        d.water = w;
        extra += ` Water main breaks (WSSC, kept since ${w.since ? mdDate(w.since) : "the start"}): ${w.breaks} main break${w.breaks === 1 ? "" : "s"} and ${w.leaks} leak${w.leaks === 1 ? "" : "s"} in ${place}` +
                 (w.typical_break_repair_hours != null ? `; a typical main break took ${hrs(w.typical_break_repair_hours)} from report to repair.` : ".");
      }
    }
  } catch (e) { quiet("water_extra", e); return out; }
  return { ...out, text: out.text + extra, data: d };
}
async function mcp(request, snapFn, env, ctx) {
  const ua = agentOf(request.headers.get("user-agent"));
  if (request.method !== "POST") return new Response("Local Signals' MCP endpoint takes POST requests (Streamable HTTP).", { status: 405, headers: { Allow: "POST" } });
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
      return reply({ protocolVersion: v, capabilities: { tools: { listChanged: false } }, serverInfo: { name: "localsig", title: "Local Signals", version: VERSION }, instructions: INSTRUCTIONS });
    }
    case "ping": return reply({});
    case "tools/list": logCall(env, ctx, { kind: "mcp_list", ua }); return reply({ tools: TOOLS });
    case "tools/call": {
      if (!TOOLS.some(t => t.name === p.name)) return fail(-32602, "Unknown tool: " + p.name);
      let out;
      try { out = /_history$|^get_outage_record$/.test(p.name) ? await runHistory(p.name, p.arguments || {}, env, ctx && ctx.fetcher)
                                              : await run(p.name, p.arguments || {}, p.name === "get_advice" ? null : await snapFn());
            if (/^(get_signals|get_zip|get_zip_history|get_county_history)$/.test(p.name)) out = await withWater(p.name, p.arguments || {}, out, env);
            if (p.name === "get_zip") out = await withHelp(out, env, await snapFn()); }
      catch (e) { return fail(-32603, "Local Signals hit an internal error answering that. Try again in a minute."); }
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
// (Dec 4, owner: "Pick A") the Civic look: Public Sans (served from here), one navy accent, plain sections and rules, few cards
// (Dec 12, owner: "can we make the site also have a dark setting?") the colors are CSS variables (:root above); dark swaps them.
// Light / Dark / Auto in the footer, kept in this browser (localStorage "theme"); Auto follows the phone or computer's own setting.
// The link-preview picture, emails and the embeddable card keep their own looks.
const DARK_VARS = "--ink:#eef0f2;--mute:#a9aeb1;--soft:#c6cace;--line:#3d4551;--ok:#7fd396;--okbg:#1d3326;--warn:#f5c169;--warnbg:#3b3018;--bad:#ff9b8f;--badbg:#3d2522;--band:#22272d;--bg:#16191d;--link:#8cc3f2;--linkh:#b5d9f7;--tint:#1b2a3b;--tintline:#2f4a66;color-scheme:dark";
const DARK_FIX = "img.lt,svg.lt{filter:brightness(.9)}.status{background:var(--bg)}input,select,textarea{background:#0f1215;color:var(--ink);border-color:#5c636b}input::placeholder{color:#8a9096}button.share{background:transparent;color:var(--link);border-color:var(--link)}svg[stroke=\"#1a4480\"],svg [stroke=\"#1a4480\"]{stroke:var(--link)}svg[stroke=\"#00703c\"],svg [stroke=\"#00703c\"]{stroke:var(--ok)}svg [fill=\"#00703c\"]{fill:var(--ok)}svg.wx-ink{stroke:var(--wxd)}";
const darkScope = sel => DARK_FIX.replace(/(^|\})([^{}]+)\{/g, (m, a, b) => `${a}${b.split(",").map(x => `${sel} ${x.trim()}`).join(",")}{`);
const DARK_CSS = `html[data-theme=dark]{${DARK_VARS}}${darkScope("html[data-theme=dark]")}@media (prefers-color-scheme:dark){html:not([data-theme=light]){${DARK_VARS}}${darkScope("html:not([data-theme=light])")}}`;
const THEME_JS = `<script>try{var t=localStorage.getItem("theme");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch(e){}</script>`;
const CSS = `.fc{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}.fc div{border-radius:10px;padding:12px;background:var(--okbg);color:var(--ink)}.fc div *{color:inherit}.fc .warn{background:var(--warnbg)}.fc .bad{background:var(--badbg)}.fc span{display:block;font-size:14px;font-weight:600;color:var(--soft)}.fc b{display:block;font-size:24px;line-height:1.15;margin:4px 0}.fc small{display:block;font-size:14px;line-height:1.35}/* (Dec 7, owner: alignment) every form: label above a full-width box, full-width button */.recform{display:grid;gap:14px}.recform label{display:grid;gap:6px;font-weight:600}.recform .two{display:grid;grid-template-columns:1fr 1fr;gap:12px} .recform input,.recform select{font:inherit;font-weight:400;width:100%;box-sizing:border-box;min-height:48px;padding:10px 12px;border:1px solid #888;border-radius:8px;background:var(--bg);color:inherit;-webkit-appearance:none;appearance:none} .recform select{background-image:linear-gradient(45deg,transparent 50%,#555 50%),linear-gradient(135deg,#555 50%,transparent 50%);background-position:calc(100% - 18px) 50%,calc(100% - 12px) 50%;background-size:6px 6px;background-repeat:no-repeat} .recform .or{color:var(--mute);font-size:.9em;margin:-6px 0}.recform button{width:100%;min-height:50px}@font-face{font-family:"Public Sans";src:url(/font/public-sans-v1.woff2) format("woff2");font-weight:100 900;font-display:swap}
:root{--ink:#1b1b1b;--mute:#565c65;--soft:#3d4551;--line:#dfe1e2;--accent:#1a4480;--accentd:#162e51;--ok:#00703c;--okbg:#ecf3ec;--warn:#8a4b00;--warnbg:#fef0c8;--bad:#b50909;--badbg:#f8e1de;--band:#f0f0f0;--bg:#fff;--link:#1a4480;--linkh:#162e51;--tint:#eef4fa;--tintline:#c5d6e8}
${DARK_CSS}
*{box-sizing:border-box}body{margin:0;font:16px/1.45 "Public Sans",system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);background:var(--bg)}a{color:var(--link)}a:hover{color:var(--linkh)}
.in{max-width:760px;margin:0 auto;padding:0 18px}header{border-bottom:1px solid var(--line);background:var(--bg)}header .in{display:flex;flex-wrap:wrap;gap:6px 18px;align-items:center;justify-content:space-between;padding:12px 18px}.hs{flex-basis:100%;display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 2px}.hs input{flex:1 1 160px;min-width:0;font:inherit;font-size:17px;padding:8px 12px;border:2px solid #565c65;border-radius:6px;min-height:44px;box-sizing:border-box}.hs button{font:inherit;font-weight:700;padding:0 18px;min-height:44px;border:0;border-radius:6px;background:#1a4480;color:#fff;cursor:pointer}.hs-err{flex-basis:100%;margin:0;color:var(--bad);font-size:15px}
.mark{display:flex;align-items:center;gap:8px;color:var(--ink);text-decoration:none;font-weight:800;font-size:19px;letter-spacing:-.01em}nav{display:flex;flex-wrap:wrap;gap:4px 14px}nav a{color:var(--soft);font-size:14px;text-decoration:none}nav a:hover{text-decoration:underline}nav a[aria-current="page"]{color:var(--ink,#1b1b1b);font-weight:700;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:6px}
h1{font-size:28px;line-height:1.15;font-weight:800;margin:22px 0 6px}h2{font-size:20px;font-weight:800;margin:28px 0 8px}.sub{color:var(--mute);margin:0 0 16px}
.card{background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:12px 14px;margin:12px 0}
.lvl{display:inline-block;font-size:11px;font-weight:700;padding:1px 6px;border-radius:3px;margin-right:6px;text-transform:none;letter-spacing:0;vertical-align:1px}
.ok{background:var(--okbg);color:var(--ok)}.notable,.minor{background:var(--warnbg);color:var(--warn)}.major{background:var(--badbg);color:var(--bad)}.unknown{background:var(--band);color:var(--mute)}
.todo{margin:8px 0 0}.src{font-size:13px;color:var(--mute);margin-top:6px}.src a{color:var(--soft)}.num{font-variant-numeric:tabular-nums}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}td,th{padding:8px 10px 8px 0;border-bottom:1px solid var(--line);text-align:left;font-size:15px;vertical-align:top}th{font-size:13px;font-weight:600;color:var(--mute);border-bottom:2px solid var(--ink)}
td a{text-decoration:none}td a:hover{text-decoration:underline}form{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end}label{font-size:14px;color:var(--soft)}
input,select{font:inherit;font-size:17px;padding:9px 12px;border:1px solid var(--mute);border-radius:4px;min-height:44px;width:9em;color:var(--ink);background:var(--bg)}
button{font:inherit;font-weight:700;min-height:44px;padding:0 18px;border:0;border-radius:4px;background:var(--accent);color:#fff;cursor:pointer}button:hover{background:var(--accentd)}.sv-opts{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.rec{font-size:13px;margin-left:6px;white-space:nowrap}button.share{background:transparent;color:var(--link);border:2px solid var(--link)}button.share:hover{background:var(--accent);color:#fff}
code{overflow-wrap:anywhere;font-size:14px}summary{cursor:pointer;font-weight:700;color:var(--link);min-height:32px}.more-d{border-top:1px solid var(--line);margin:8px 0}.more-d>summary{list-style:none;display:flex;justify-content:space-between;align-items:center;min-height:48px}.more-d>summary::-webkit-details-marker{display:none}.more-d>summary::after{content:"+";font-size:22px}.more-d[open]>summary::after{content:"−"}details.card p{margin:8px 0 0}
ul.steps,ul.utl{margin:4px 0 8px;padding-left:22px}ol.roomy{margin:12px 0;padding-left:26px}ol.roomy>li{margin:0 0 16px;padding-left:4px;line-height:1.5}ol.roomy>li>b:first-child{display:block;font-size:17px;margin-bottom:2px}ul.steps li,ul.utl li{margin:3px 0}ul.utl{font-size:15px}
.zh-t{display:block;font-size:17px;font-weight:600;color:var(--mute);letter-spacing:0;margin-top:2px}.nowl{font-size:17px;margin:4px 0 8px}.status{border:2px solid;border-radius:6px;overflow:hidden;margin:14px 0}.status .bar{color:#fff;font-weight:700;padding:10px 14px;display:flex;gap:8px;align-items:center}.shi{margin-left:auto;background:none;border:0;padding:0;min-width:44px;min-height:32px;display:inline-flex;align-items:center;justify-content:flex-end;gap:4px;cursor:pointer;color:#fff;font:inherit;font-size:13px}.shi span{display:none}.shi[data-done] span{display:inline}.shi[data-done] svg{display:none}.status .body{padding:12px 14px}.status .body p{margin:6px 0 0}.zh{font-size:34px;letter-spacing:-.01em;line-height:1.1}.zs .bar{font-size:13px;font-weight:800;letter-spacing:0;text-transform:none}.zs .big{font-size:48px}.zs-h{font-size:32px;font-weight:800;line-height:1.1;margin:2px 0 0!important}.zs-a{font-size:15px;color:var(--soft)}
.big{font-size:36px;font-weight:800;line-height:1;margin:0!important}.rows div{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--line);padding:9px 0;font-size:15px}
.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-top:1px solid var(--line);border-bottom:1px solid var(--line)}.stats div{padding:10px 8px}.stats div+div{border-left:1px solid var(--line)}.stats b{display:block;font-size:24px;font-weight:800}.stats span{font-size:13px;color:var(--soft)}
.rank{height:10px;background:var(--line);border-radius:5px;margin-top:8px;overflow:hidden}.rank i{display:block;height:100%;background:var(--accent)}.ends{display:flex;justify-content:space-between;font-size:12px;color:var(--mute);margin-top:4px}
.act{display:flex;align-items:center;gap:12px;min-height:64px;padding:12px 14px;border:1px solid #a9aeb1;border-radius:6px;text-decoration:none;color:var(--ink);margin:10px 0}.act b{display:block;font-size:16px}.act small{font-size:14px;color:var(--soft)}.act:hover{border-color:var(--accent)}.rdy{display:block;margin:14px 0;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--bg);color:var(--ink);text-decoration:none}.rdy:hover{border-color:var(--accent)}.rdy-pic{display:flex;justify-content:space-around;align-items:center;background:#162e51;padding:16px 18px}.rdy-t{display:flex;flex-direction:column;gap:8px;padding:14px 18px 16px}.rdy-t b{font-size:20px;line-height:1.25}.rdy-t small{font-size:15px;color:var(--mute)}.rdy-more{display:none}.rdy-go{display:block;text-align:center;font-weight:700;font-size:16px;color:#fff;background:#00703c;border-radius:8px;padding:12px 14px;margin-top:2px}
.early{display:inline-block;background:#ffbe2e;color:#1b1b1b;font-weight:700;font-size:11px;padding:1px 6px;border-radius:3px;letter-spacing:.04em}
.thm{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 14px;font-size:14px}.thm button{min-height:36px;padding:0 12px;border:1px solid var(--mute);border-radius:18px;background:transparent;color:var(--ink);font-weight:600}.thm button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:#fff}footer{background:var(--band);color:var(--soft);font-size:13px;margin-top:32px;padding:20px 0 32px}footer a{color:var(--soft)}footer p{margin:0 0 6px}
.fcols{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:16px 24px;margin:0 0 18px}.fcols b{display:block;color:var(--ink);font-size:12px;font-weight:800;text-transform:none;letter-spacing:0;margin-bottom:4px}
.fcols a{display:block;color:var(--link);font-size:15px;font-weight:600;padding:6px 0;text-decoration:none}.fcols a:hover{text-decoration:underline}.fsrc{border-top:1px solid #c9ccd0;padding-top:12px;font-size:12.5px}.fsrc code{font-size:12px}`;
const GLYPH = `<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="#1a4480" stroke-width="2" stroke-linecap="round"><path d="M3 15h3l2-8 3 12 2-7 2 3h4"/></svg>`;
// (Dec 13, owner: "more of an action step with a badge or image resembling energy strength or preparedness") the Be ready step on the
// ZIP page: a battery gauge badge, the question, what you get, and a Start pill - the whole tile is the link
// (Dec 13, owner: "I like C") a picture banner - the things you'd keep on (fridge, phone, Wi-Fi, power) - over the promise and one button
const READY_ICONS = `<svg width="38" height="48" viewBox="0 0 44 56" aria-hidden="true"><rect x="6" y="2" width="32" height="52" rx="5" fill="none" stroke="#fff" stroke-width="3"/><path d="M6 22h32M13 10v6M13 30v8" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>` +
  `<svg width="26" height="44" viewBox="0 0 30 52" aria-hidden="true"><rect x="3" y="2" width="24" height="48" rx="5" fill="none" stroke="#fff" stroke-width="3"/><circle cx="15" cy="42" r="2.5" fill="#fff"/></svg>` +
  `<svg width="46" height="38" viewBox="0 0 52 44" aria-hidden="true"><path d="M4 16a32 32 0 0 1 44 0M11 24a22 22 0 0 1 30 0M18 32a12 12 0 0 1 16 0" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><circle cx="26" cy="39" r="3.5" fill="#fff"/></svg>` +
  `<svg width="32" height="46" viewBox="0 0 24 34" aria-hidden="true"><path d="M14 1 2 19h8l-2 14 13-19h-8z" fill="#ffbe2e"/></svg>`;
const RDY_MORE = [["Food", "How long the fridge and freezer keep it safe"], ["Phones", "Free ways to keep them charged"],
  ["Staying warm", "What to do when the heat pump stops"], ["Backup power", "Optional: sized to what you'd keep on"]];
function readyAct(origin, zip) {
  return `<a class="rdy" href="${origin}/ready${zip ? "?zip=" + zip : ""}"><span class="rdy-pic" role="img" aria-label="Fridge, phone, Wi-Fi and power">${READY_ICONS}</span>` +
    `<span class="rdy-t"><b>Ready for the next outage?</b><small>Pick what you'd keep running (fridge, phones, Wi-Fi) and see the free ways first.</small>` +
    // (Dec 16, owner: "big gaps ... do that professionally") on a computer, beside "stacks up", the card shows what the plan covers instead of a stretched banner
    `<span class="rdy-more" aria-hidden="true"><span class="rdy-mk">Your plan covers</span>${RDY_MORE.map(([k, v]) => `<span class="rdy-mi"><i>${k}</i>${v}</span>`).join("")}</span>` +
    `<span class="rdy-go">Make my outage plan, 2 min</span></span></a>`;
}
const SVGI = {
  bolt: `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>`,
  check: `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>`,
  doc: `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#1a4480" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h6"/></svg>`,
  bell: `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#1a4480" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 16V11a6 6 0 0 0-12 0v5l-2 2h16z"/><path d="M10 21h4"/></svg>`,
  chart: `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#1a4480" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>`,
};
// (Dec 8, owner's iPhone screenshots: "Two taps -no need", "home battery -ask") on the phone the spaced hyphen drew tight to the
// next word. Shown text gets an en dash instead (" – "); scripts, styles and tags are left as they are.
// (Dec 31, owner: "no AI tells" - a spaced dash between two thoughts is one) the en dash became a colon: "Power out: ZIP 21201",
// "Keep both doors shut: every opening costs cold". A sentence that already has a colon gets a comma instead, so none reads
// "where to go: warming: cooling". A sentence starts over at a full stop or a block tag (p, li, div, td, h1-h6, br).
const BLOCK_TAG = /^<\/?(?:p|li|div|td|th|h[1-6]|br|section|article|header|footer|main|ul|ol|table|tr)\b/i;
export function dashes(html) {
  let ctx = "";
  return String(html).split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]*>)/).map((part, i) => {
    if (i % 2) { if (BLOCK_TAG.test(part)) ctx = ""; return part; }
    const out = part.replace(/ [-\u2013\u2014] (?=\S)/g, (m, at, str) => {
      const before = (ctx + str.slice(0, at)).split(/[.!?]\s/).pop();
      return /:/.test(before) ? ", " : ": ";
    });
    ctx = (ctx + out).split(/[.!?]\s/).pop();
    return out;
  }).join("");
}
const noStore = r => { r.headers.set("cache-control", "no-store"); return r; };   // (Dec 9) personal pages are never cached
// (Dec 9, owner: "yes", twice) the same small search box under the menu on every page, home included (its hint shows a town works too), so another ZIP is one step away; it scrolls away normally
function searchBar(origin, hint) {
  return `<form class="hs noprint" role="search" action="${origin}/zip" method="get"><input type="hidden" name="from" value="header"><input name="zip" aria-label="ZIP code, town or county" placeholder="${hint || "ZIP, town or county"}" autocomplete="postal-code" required><button>Check</button><p class="hs-err" role="status" aria-live="polite" hidden></p></form>
<script>(function(){var f=document.querySelector("form.hs"),e=f&&f.querySelector(".hs-err");if(!f||!window.fetch)return;f.addEventListener("submit",function(ev){ev.preventDefault();e.hidden=true;fetch("/api/where?q="+encodeURIComponent(f.zip.value)).then(function(r){return r.json()}).then(function(j){if(j.url){location.href=j.url}else{e.textContent=j.error;e.hidden=false;f.zip.focus()}}).catch(function(){f.submit()})})})()</script>`;
}
const CRASH_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Something went wrong - Local Signals</title></head>
<body style="font:17px/1.5 system-ui,sans-serif;max-width:560px;margin:40px auto;padding:0 16px"><h1>Something went wrong</h1><p>This page hit an error. It has been noted. Try again in a minute, or go to the <a href="/">Maryland map</a>.</p></body></html>`;
// (Dec 16, Search Console "Soft 404") a "Not found" page answers 404, not 200, so Google drops it instead of flagging it
function notFound(origin, body, snap = null) {
  const r = page(origin, "Not found - Local Signals", body, snap);
  const h = new Headers(r.headers); h.set("x-robots-tag", "noindex");
  return new Response(r.body, { status: 404, headers: h });
}
// the banner's time: (Dec 21) a DC page names its last good reading when that is old, not the time the page was made
function updatedLine(snap, dc) {
  const old = dc ? dcOld(snap) : "";
  return old ? `Last good reading ${when(old)}` : snap.fetched ? `Updated ${when(snap.fetched).replace(/^\w{3} \w{3} \d{1,2}, /, "")}, every 15 min` : "";
}
// (Dec 21) DC's pages: when its feed isn't answering or has stopped moving, the last good numbers stay up with their age
function dcNotice(snap) {
  const at = dcOld(snap); if (!at) return "";
  return `<p class="stale" role="status" style="background:var(--warnbg);border-radius:8px;padding:10px 14px">${snap.dc.stale_at ? "DC's outage feed isn't answering right now." : "DC's outage numbers have stopped updating."} Outage numbers here are the last good ones, from ${esc(when(at))} (${esc(ageOf(at))} ago). If your power is out, report it to Pepco: <a href="tel:18777372662">1-877-737-2662</a>.</p>`;
}
function page(origin, title, body, snap, meta = {}) {
  // (Dec 6, owner: "yes") link previews in messages and posts: the page's own status, not one line for every page
  const desc = meta.desc || "Power outages, weather alerts, water notices, and grid alerts for any Maryland ZIP code or county – and what to do about each.", ogt = meta.title || title.replace(/ - Local Signals.*$/, "");
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="impact-site-verification" value="41c51b1c-8e54-49ec-8da0-a7804bf295c2"><!-- Impact-Site-Verification: 41c51b1c-8e54-49ec-8da0-a7804bf295c2 -->${BROWSER_JS}${THEME_JS}<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<title>${esc(title)}</title><link rel="manifest" href="${origin}/manifest.webmanifest"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="theme-color" content="#1a4480"><meta name="description" content="${esc(desc)}"><meta property="og:site_name" content="Local Signals"><meta property="og:type" content="website"><meta property="og:title" content="${esc(ogt)}"><meta property="og:description" content="${esc(desc)}">${meta.url ? `<meta property="og:url" content="${esc(meta.url)}">` : ""}${meta.image ? `<meta property="og:image" content="${esc(meta.image)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">` : `<meta property="og:image" content="${origin}/apple-touch-icon.png">`}<meta name="twitter:card" content="summary"><style>${CSS}</style></head><body>
<header><div class="in${meta.wide ? " wide" : ""}"><a class="mark" href="${origin}/">${GLYPH}<span>Local Signals</span></a><nav><a href="${origin}/">Map</a><a href="${origin}/alerts">Alerts</a><a href="${origin}/sayit">Say it</a><a href="${origin}/evidence">Records</a><a href="${origin}/about">About</a><a href="${origin}/agents">For agents</a></nav>${searchBar(origin, meta.hint)}</div></header>
<main class="in${meta.wide ? " wide" : ""}">${BACK_BTN}${meta.dc ? dcNotice(snap) : ""}${!meta.dc && snap && snap.outages && snap.outages.stale_at ? `<p class="stale" role="status" style="background:var(--warnbg);border-radius:8px;padding:10px 14px">The state's live outage feed isn't answering right now. Outage numbers here are from its last reading, ${esc(when(snap.outages.stale_at))}.</p>` : ""}${(() => { const fz = meta.dc ? "" : frozenSince(snap); return fz ? `<p class="stale" role="status" style="background:var(--warnbg);border-radius:8px;padding:10px 14px">The state's outage numbers haven't changed since ${esc(when(fz))}, so they may be out of date. If your power is out, report it to your power company.</p>` : ""; })()}${dashes(body)}</main><footer><div class="in${meta.wide ? " wide" : ""}">
<!-- (Dec 9, owner: "The bottom of this page just all blends together") the links in three groups people can scan, then the small print -->
<nav class="fcols" aria-label="More from Local Signals"><div><b>For you</b><a href="${origin}/alerts">Outage alerts</a><a href="${origin}/help">Help</a><a href="${origin}/ready">Outage plan</a><a href="${origin}/sayit">Say it</a></div>
<div><b>The data</b><a href="${origin}/reliability">Reliability by county</a><a href="${origin}/evidence">Outage records</a><a href="${origin}/prices">Electricity prices</a><a href="${origin}/data">Free data</a><a href="${origin}/news">The Local Signal</a></div>
<div><b>Share it</b><a href="${origin}/embed">Put it on your site</a><a href="${origin}/agents">For developers and AI agents</a><a href="${origin}/about">About the data</a><a href="${SUPPORT_URL}">Support Local Signals</a></div></nav>
<p class="thm noprint" role="group" aria-label="Appearance">Appearance: <button type="button" data-t="auto">Auto</button><button type="button" data-t="light">Light</button><button type="button" data-t="dark">Dark</button></p>
<script>(function(){var p=document.querySelector(".thm");if(!p)return;function cur(){try{return localStorage.getItem("theme")||"auto"}catch(e){return"auto"}}function show(){var c=cur();p.querySelectorAll("button").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.t===c?"true":"false")})}
p.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;var t=b.dataset.t;try{t==="auto"?localStorage.removeItem("theme"):localStorage.setItem("theme",t)}catch(x){}if(t==="auto")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t;show()});show()})()</script>
<div class="fsrc"><p>${snap ? "Checked " + esc(when(snap.fetched)) + " (Maryland time). " : ""}Outage counts come from the utilities through the State of Maryland, every 15 minutes; Local Signals keeps every reading. ${esc(SRC.outages.credit)}. Weather: National Weather Service.</p><p>Washington, DC outage counts: ${esc(SRC.dc.credit)}. To report an outage in DC, call Pepco: <a href="tel:18777372662">1-877-737-2662</a>.</p><p>Public data only. Nothing about you is kept, unless you sign up for access or alerts, or ask for a quote.</p><p>For programs: <a href="${origin}/api/signals?county=montgomery">/api/signals?county=montgomery</a>, <a href="${origin}/api/zip?zip=21201">/api/zip?zip=21201</a>, MCP <code>${origin}/mcp</code></p><p>Local Signals ${VERSION}, independent and free</p></div></div></footer></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=120" } });
}
// (Nov 27) what to do once your own power is out, and where to report it (the power company is on the bill)
// (Nov 28, owner: "looks like a wall of text") one step per line, one power company per line
const outSteps = () => ADVICE.power_out.replace(/^If your power is out: /, "").replace(/ \(numbers below\)/, " (below)").split(/(?<=\.)\s+(?=[A-Z])/).map(t => t[0].toUpperCase() + t.slice(1));
// (Dec 16, owner: show some, the rest on a tap) shown on a page: three steps, then "All N steps" and the power companies open
const outBlock = (title = "If your power is out") => { const st = outSteps(), li = a => a.map(t => `<li>${esc(t)}</li>`).join("");
  const cos = `<p class="todo"><b>Report an outage, and see its restoration estimate</b> on your power company's map - the company is on your bill:</p><ul class="utl">${UTILITIES.map(u => `<li><a href="${esc(u.link)}" rel="noopener">${esc(u.name)}</a> ${esc(u.phone)}</li>`).join("")}</ul>`;
  return `${title ? `<p class="todo"><b>${esc(title)}:</b></p>` : ""}${title ? `<ul class="steps">${li(st.slice(0, 3))}</ul>${st.length > 3 ? `<details class="more-d"><summary>All ${st.length} steps</summary><ul class="steps" start="4">${li(st.slice(3))}</ul></details>` : ""}
<details class="more-d"><summary>Report it: power company numbers</summary>${cos}</details>` : `<ul class="steps">${li(st)}</ul>
${cos}`}
<p class="src">Not sure which? List: <a href="https://psc.maryland.gov/?p=219">Maryland PSC</a>. Advice: <a href="https://www.ready.gov/power-outages">ready.gov</a>. <a href="/help/just-me">Out at home but not on the map?</a>, <a href="/help/long-outage">A long outage: where to go</a></p>`; };
const lvl = l => `<span class="lvl ${esc(l)}">${esc({ ok: "normal", notable: "notable", major: "major", minor: "minor", unknown: "unknown" }[l] || l)}</span>`;

// (Dec 5, owner: "Build county map") the counties shaded by the share of customers out - one blue, light to dark; the site's
// notable (1%) and major (5%) levels are the two darkest steps; gray = the State's numbers couldn't be read. Each county links to its page.
// (Dec 12, owner: "Go with green to red") green is power on, then yellow, orange and red as more customers are out - darker as it
// gets worse, so the steps differ in lightness too, and the legend and county pages say the numbers (never color alone)
// (Dec 15, owner: "the map I thought I was getting" - the Weather Desk design) normal is a quiet light gray, so outages stand out in
// yellow, amber, orange and red, darker as it gets worse (the steps differ in lightness too; the legend says the numbers)
const SHADES = [[0.1, "#e9ecf0", "under 0.1%"], [0.5, "#fde68a", "0.1 to 0.5%"], [1, "#fbbf24", "0.5 to 1%"], [5, "#f59e0b", "1 to 5%"], [Infinity, "#c2410c", "5% or more"]];
const shadeOf = p => p === null || p === undefined ? "#c9ccd0" : SHADES.find(x => p < x[0])[1];
// (Dec 12, owner: "label the counties on the home page map") each county's name at the centre of its largest piece (worked out from
// MD_PATHS once), nudged where the centre falls on water or a neighbour; a white halo keeps it readable on any shade. Not clickable.
const COUNTY_LABELS = { garrett: ["Garrett", 46, 64], allegany: ["Allegany", 134, 25], washington: ["Washington", 268, 30], frederick: ["Frederick", 335, 62],
  carroll: ["Carroll", 397, 44], "baltimore-county": ["Baltimore Co.", 452, 58], "baltimore-city": ["Balt. City", 461, 96, 8], harford: ["Harford", 505, 40],
  cecil: ["Cecil", 567, 33], howard: ["Howard", 410, 107], montgomery: ["Montgomery", 365, 131], "prince-georges": ["Prince George's", 425, 196],
  "anne-arundel": ["Anne Arundel", 466, 150], charles: ["Charles", 398, 258], calvert: ["Calvert", 474, 245, 8.5], "st-marys": ["St. Mary's", 466, 300],
  kent: ["Kent", 552, 106], "queen-annes": ["Queen Anne's", 557, 142], talbot: ["Talbot", 540, 202], caroline: ["Caroline", 587, 180],
  dorchester: ["Dorchester", 560, 262], wicomico: ["Wicomico", 622, 282], somerset: ["Somerset", 603, 336], worcester: ["Worcester", 660, 318] };
// (Dec 15, the Weather Desk design) in place of 24 county names: a dark callout on the two counties with the most homes out (100+);
// hidden while the replay shows another hour. Every county still names itself on hover and to screen readers.
const callouts = rows => rows.filter(r => r.out >= 100 && COUNTY_LABELS[r.slug]).sort((a, b) => b.out - a.out).slice(0, 2).map(r => {
  const [, x, y] = COUNTY_LABELS[r.slug], name = r.name.replace(/ County$/, ""), t = `${name} ${Number(r.out).toLocaleString("en-US")}`, w = t.length * 6.4 + 14, left = x + w + 16 > 716;
  return `<g class="co" aria-hidden="true" pointer-events="none"><rect x="${left ? x - w - 10 : x + 10}" y="${y - 10}" width="${w}" height="20" rx="4" fill="#111827"/><text x="${left ? x - w - 3 : x + 17}" y="${y + 4}" font-size="11.5" font-weight="700" fill="#fff">${esc(t)}</text></g>`;
}).join("");
const countyLabels = () => `<g class="cl" aria-hidden="true" pointer-events="none" text-anchor="middle" font-weight="700" fill="#1b1b1b" stroke="#fff" stroke-width="2.6" stroke-linejoin="round" paint-order="stroke">${Object.values(COUNTY_LABELS).map(([n, x, y, z]) => `<text x="${x}" y="${y + 3}"${z ? ` style="font-size:${z}px"` : ""}>${esc(n)}</text>`).join("")}</g>`;
function mdMap(origin, rows, replay = false, banner = "", dc = null) {
  const by = Object.fromEntries(rows.map(r => [r.slug, r]));
  // (Dec 14, owner: "Do easy version") the District in its spot, shaded by its own share out; no data-slug, so the replay and the
  // reliability / frost layers (Maryland's only) leave it alone - their scripts gray it while they show something else
  const dcShape = dc ? (() => { const lab = `Washington, DC: ${dc.percent == null ? "can't read the numbers" : dc.percent + "% without power (" + Number(dc.out).toLocaleString("en-US") + ")"}`;
    return `<a href="${origin}/county/dc" aria-label="${esc(lab)}"><path class="dcp" d="${DC_PATH}" fill="${shadeOf(dc.percent)}" data-live="${shadeOf(dc.percent)}" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"><title>${esc(lab)}</title></path><text x="${DC_LABEL[0]}" y="${DC_LABEL[1] + 3}" text-anchor="middle" font-weight="700" fill="#1b1b1b" stroke="#fff" stroke-width="2.4" paint-order="stroke" style="font-size:8px" pointer-events="none">DC</text></a>`; })() : "";
  const shapes = Object.entries(MD_PATHS).map(([slug, d]) => { const r = by[slug] || { name: slug, percent: null, out: null };
    const label = `${r.name}: ${r.percent === null ? "can't read the numbers" : r.percent + "% without power (" + Number(r.out).toLocaleString("en-US") + ")"}`;
    return `<a href="${origin}/county/${slug}" aria-label="${esc(label)}"><path data-slug="${slug}" d="${d}" fill="${shadeOf(r.percent)}" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"><title>${esc(label)}</title></path></a>`; }).join("");
  const key = [...SHADES.map(x => [x[1], x[2]]), ["#c9ccd0", "can't read"]].map(([c, t]) => `<span class="mk"><i style="background:${c}"></i>${t}</span>`).join("");
  // (Dec 10) the REPLAY tag sits on the map while the slider is off live (replay.js)
  const tag = replay ? `<div class="rp-tag" hidden style="position:absolute;z-index:2;top:10px;left:10px;background:#1a4480;color:#fff;border-radius:4px;padding:4px 8px;font-size:13px;line-height:1.3"><b style="letter-spacing:.06em">REPLAY</b><br><span></span></div>` : "";
  // (Dec 10, owner: "use the open space where west va/va live to present summary because its blending in too much") the 24-hour
  // summary sits in the empty lower-left of the map (Virginia / West Virginia) on wide screens; on a phone it's a card under the slider
  const sumBox = replay ? `<div id="rp-sum-map" class="rp-summ" hidden></div>` : "";
  return `<style>.rp-summ{background:var(--bg);border-left:4px solid var(--link);border-radius:4px;padding:8px 10px;font-size:14px;line-height:1.35;color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.12)}
#rp-sum-map{position:absolute;left:0;top:40%;width:38%}.ly-note:empty{display:none}.mapc:has(.rp-tag:not([hidden])) .co{display:none}@media (max-width:640px){.co{transform-box:fill-box;transform-origin:center;transform:scale(1.6)}}.cl text{font-size:10px;font-family:inherit}@media (max-width:640px){.cl text{font-size:13px}.cl text[style]{font-size:10px!important}.rp-tag{top:auto!important;bottom:10px}}${"" /* (Dec 14, owner: "make the entire map slightly bigger to maximize the screen on the iPhone ... look modern") a soft card with a
   shadow, a light title with a live dot, thin borders, round legend dots; edge to edge on a phone */}.mapc{margin:10px 0 6px;padding:14px 14px 12px;position:relative;background:linear-gradient(180deg,var(--band),var(--bg));border:1px solid var(--line);border-radius:18px;box-shadow:0 10px 28px rgba(16,24,40,.08),0 2px 6px rgba(16,24,40,.05)}
.mapc svg{filter:drop-shadow(0 2px 3px rgba(16,24,40,.14))}.mapc svg a path{transition:filter .15s}.mapc svg a:hover path,.mapc svg a:focus path{filter:brightness(1.08) saturate(1.1)}
.map-banner{display:flex;align-items:center;gap:8px;margin:0 0 6px;padding:0;background:none;color:var(--ink);font-size:14px;line-height:1.2;font-weight:800;letter-spacing:.1em}.map-banner::before{content:"";width:9px;height:9px;border-radius:50%;background:#2e9e5b;box-shadow:0 0 0 4px rgba(46,158,91,.18);flex:none}
.mkey{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;font-size:12px;color:var(--soft)}.mk{display:inline-flex;align-items:center;gap:6px;padding:3px 9px 3px 6px;border-radius:999px;background:var(--bg);border:1px solid var(--line)}.mk i{width:10px;height:10px;border-radius:50%;flex:none}
@media (max-width:640px){.mapc{margin:8px -18px 6px;padding:12px 4px 10px;border-radius:0;border-left:0;border-right:0;box-shadow:none}.map-banner,.mkey{margin-left:12px;margin-right:12px}.map-banner{font-size:13px}}@media (max-width:640px){#rp-sum-map{display:none!important}}@media (min-width:641px){#rp-sum{display:none!important}}</style>
<figure class="mapc">${banner ? `<h1 class="map-banner">${esc(banner)}</h1>` : ""}<div style="position:relative">${tag}<svg viewBox="0 0 ${MAP_W} ${MAP_H}" width="100%" style="display:block;height:auto" role="group" aria-label="Map of Maryland counties shaded by the share of customers without power">${shapes}${dcShape}${callouts(rows)}</svg>${sumBox}</div>
<figcaption class="mkey">${key}</figcaption></figure>
${replay ? replayBar(SHADES, "#c9ccd0") : ""}
`;
}
const short = (t, n) => t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, "") + "…";   // cut at a word
// (Dec 11, owner, after watching his wife try the site on a laptop: she played with the map layers, never saw the ZIP search in the
// header, then had fun checking ZIP after ZIP once shown it - "go with 1 and 2") a big ZIP box under the map, and on each ZIP page the
// county's other ZIP codes with their status right now (4 - "a few is fine", so the search still matters), plus a box to check another
const zipBox = (origin, label, ph = "e.g. 21201", from = "box") => `<form class="zb noprint" role="search" action="${origin}/zip" method="get" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:12px 0;padding:14px 16px;background:var(--tint);border:1px solid var(--tintline);border-radius:8px"><input type="hidden" name="from" value="${from}"><label for="zb-in" style="flex:1 1 100%;font-weight:700;font-size:17px">${label}</label><input id="zb-in" name="zip" inputmode="numeric" autocomplete="postal-code" required placeholder="${ph}" aria-label="ZIP code, town or county" style="flex:1 1 180px;font:inherit;font-size:18px;padding:10px 12px;border:2px solid var(--link);border-radius:6px;min-height:48px;box-sizing:border-box"><button style="font:inherit;font-weight:700;font-size:17px;background:#1a4480;color:#fff;border:0;border-radius:6px;padding:10px 20px;min-height:48px;cursor:pointer">Check</button></form>`;
// the 4 ZIP codes nearest by number in the same county - the tiles and the report card's "next door" bars use the same ones
function nearPick(z, county) {
  if (!county) return [];
  const list = (ZIPS_BY_COUNTY[county.slug] || []).filter(x => x[0] !== z.zip);
  return list.map(x => [x, Math.abs(Number(x[0]) - Number(z.zip))]).sort((a, b) => a[1] - b[1]).slice(0, 4).map(a => a[0]).sort((a, b) => a[0].localeCompare(b[0]));
}
function nearbyZips(origin, z, snap, county, cardShown = false) {   // (Dec 12, owner: "yes") the card's next-door bars replace the tiles; the box stays
  if (!county) return "";
  const pick = nearPick(z, county);
  if (cardShown) return "";   // (Dec 15, owner: "move ZIP Code check search to the bottom of the page") the box is now at the bottom
  if (!pick.length) return "";
  const st = n => { const r = snap && !snap.zips.error ? forZip(n, snap) : null; const o = r ? r.out || 0 : null;
    return o === null ? "" : o === 0 ? `<small style="color:var(--ok)">power on</small>` : o < ZIP_FEW ? `<small style="color:var(--warn)">a few out</small>` : `<small style="color:var(--bad)">${fmtN(o)} out</small>`; };
  return `<h2>Other ZIP codes in ${esc(county.name)}</h2><div class="nz" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:8px 0">${pick.map(([n, t]) => `<a href="${origin}/zip/${n}" style="display:flex;flex-direction:column;gap:2px;padding:10px 12px;border:1px solid var(--line);border-radius:6px;background:var(--bg);text-decoration:none;color:inherit;min-height:44px"><b style="color:var(--link)">${n}</b><span style="font-size:14px">${esc(t || "")}</span>${st(n)}</a>`).join("")}</div>`;
}
// (Dec 11, owner: "yes add them") the newest weekly episode, linked from the home and county pages while it's this week's (8 days)
const epLine = (origin, ep, now = Date.now()) => VIDEOS_ON && ep && ep.day && (now - Date.parse(ep.day + "T12:00:00Z")) / 864e5 <= 8
  ? `<p class="src" style="font-size:15px"><a href="${origin}/weekly#w${ep.day}" style="font-weight:700">\u25B6 This week in Maryland outages: the one-minute episode</a></p>` : "";
// (Dec 15) the home page's lower sections in the Weather Desk look: rounded quiet cards, navy buttons, level pills
const HL_CSS = `.hl .hb-card{margin:0 0 16px}.hl .hb-card p{margin:0;line-height:1.5;font-size:15px}
.hl-co{padding:16px 16px 12px}.hl-all{margin-top:6px}.hl-all>summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;min-height:48px;font-weight:700;color:var(--link)}.hl-all>summary::-webkit-details-marker{display:none}.hl-all>summary::after{content:"+";font-size:22px}.hl-all[open]>summary::after{content:"−"}.hl-t th{border-bottom:1px solid var(--line);font-size:12px;letter-spacing:0;text-transform:none;color:var(--soft)}.hl-t td{border-bottom:1px solid var(--line);padding:10px 10px 10px 0}.hl-t tr:last-child td{border-bottom:0}
.hl-t td:first-child a{font-weight:700;text-decoration:none}.hl-t td:first-child a:hover{text-decoration:underline}.hl-t .dc-row td{border-top:1px dashed var(--line)}
.hl .lvl{display:inline-block;border-radius:999px;padding:1px 9px;font-size:12px;font-weight:700;background:#ECFDF5;color:#065F46;border:0}.hl .lvl.minor,.hl .lvl.notable{background:#FEF3C7;color:#92400E}.hl .lvl.major{background:#FEE2E2;color:#991B1B}.hl .lvl.unknown{background:var(--band);color:var(--soft)}
.hl-pair{display:grid;grid-template-columns:1fr 1fr;gap:16px}.hl-pair .hb-card{background:var(--band);border:0}@media (max-width:640px){.hl-pair{grid-template-columns:1fr;gap:0}.hl-t td,.hl-t th{font-size:14px}}
.hl .sc,.hl .wk{background:var(--band);border:0;border-radius:14px;margin:0 0 16px}.hl .sc .t,.hl .wk .t{background:linear-gradient(#14213D,#2b3d66);border-radius:10px}
.hl .sc button,.hl .wk button{background:#14213D;border-radius:10px}
.hl .news{border:1px solid var(--line);border-radius:14px;padding:16px;margin:0 0 16px;background:var(--bg)}.hl .news h2{font-size:20px}
.hl-pair:has(>.hb-card:only-child){grid-template-columns:1fr}
.hb-grid form.zb{background:var(--band)!important;border:0!important;border-radius:14px!important}.hb-grid form.zb input{border-width:1.5px!important;border-radius:10px!important}.hb-grid form.zb button{background:#14213D!important;border-radius:10px!important}
.hb-grid #rp-sum{background:var(--band);box-shadow:none;border-left:4px solid #14213D;border-radius:12px;padding:10px 14px}`;
function homePage(origin, snap, news = null, ab = "", ep = null, dshort = null, prices = [], hw = null) {   // dshort: not "short" - that is the text shortener used below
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
  // (Nov 27, owner: title "Local Outage Guidance"; the subtitle ends with when it was checked) (Dec 13, owner: the tab/search title
  // is now "Maryland Power Outage Map, Live by ZIP Code" - what people search for)
  // (Dec 4, owner: "Pick A") the ZIP box first - most people come about one place - then the counties
  // (Dec 15, owner: "YES" - ship 3) the Weather Desk home: a banner with the statewide count, colored by the weather across Maryland,
  // and the side panel (weather, hardest hit, Be ready, a how-to) beside the map - src/home_base.js
  const hHour = +new Date().toLocaleString("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false }) % 24;
  const hWx = stateWx(COUNTIES.map(c => { const r0 = forCounty(c.slug, snap), ws = r0 && r0.signals.find(x => x.kind === "weather"), sk = hw && hw.skies && hw.skies[c.slug];
    return { slug: c.slug, name: c.name, sky: sk && Date.now() - Date.parse(sk.hour) < 3 * 36e5 ? sk : null, low: hw && hw.lows && Number.isFinite(hw.lows[c.slug]) ? hw.lows[c.slug] : null,
      warn: ws && ws.level !== "ok" && ws.level !== "unknown" ? short(ws.text.replace(/ until .*|\.$/g, ""), 50) : "" }; }), hHour);
  const known = rows.filter(r => r.out !== null && r.out !== undefined), tOut = known.reduce((a, r) => a + Number(r.out || 0), 0);
  const tPct = (() => { const o = snap.outages && snap.outages.v; const cust = o ? known.reduce((a, r) => a + (Number(o[r.slug] && o[r.slug].customers) || 0), 0) : 0; return cust ? tOut / cust * 100 : null; })();
  const hTop = known.filter(r => r.out > 0).sort((a, b) => b.out - a.out).slice(0, 3);
  const hBadge = !known.length ? hbBadgeText("unknown", "Can't read outage numbers right now") : tPct === null || tPct < 0.5 ? hbBadgeText("ok", tOut ? `Normal, ${tPct === null ? "" : tPct.toFixed(2) + "% of Maryland"}`.replace(/, $/, "") : "No outages reported")
    : hbBadgeText(tPct < 2 ? "warn" : "bad", `${tPct.toFixed(2)}% of Maryland`);
  const hTopHtml = hbBanner({ kind: hWx.kind, kicker: "Maryland power, right now", h1: `<div style="font-size:30px;font-weight:800;letter-spacing:-.01em;margin-top:4px;line-height:1.15">${known.length ? `${fmtN(tOut)} ${tOut === 1 ? "home" : "homes"} without power` : "Maryland power right now"}</div>`,
    badgeHtml: hBadge + (hWx.hero ? `<a class="hb-wx" href="${origin}/alerts">${esc(hWx.hero)}</a>` : ""), sky: null, updated: snap.fetched ? `Updated ${when(snap.fetched).replace(/^\w{3} \w{3} \d{1,2}, /, "")}, every 15 min` : "" });
  const hAsOf = snap.fetched ? when(snap.fetched).replace(/^\w{3} \w{3} \d{1,2}, /, "") : "";
  const hSide = homeSide({ origin, wx: hWx, top: hTop, asOf: hAsOf });
  // (Dec 15, owner: "swap locations with last 24 hour blurb and ZIP Code search box below it") the replay's "Last 24 hours" text
  // moves from under the slider to under the ZIP box
  const hMap = mdMap(origin, rows, true, "MARYLAND POWER OUTAGE MAP", (() => { const d = forCounty("dc", snap), pw = d && d.signals.find(x => x.kind === "power"); return pw ? { percent: pw.percent, out: pw.out } : null; })());
  const hSum = (hMap.match(/<p id="rp-sum"[^>]*><\/p>/) || [""])[0];
  const hPrice = homePriceLine(origin, prices, esc);
  return page(origin, "Maryland Power Outage Map, Live by ZIP Code - Local Signals", `${hTopHtml}<style>${HB_CSS}</style><div class="hb-grid"><div><!-- (Dec 11, owner: "adjust the size of heading and turn it into a banner along the top of the map") the heading is the map's banner -->
<!-- (Dec 9, owner: "yes") the map is the centre of the home page: right under the heading; the search is the menu box on every page -->
${hSum ? hMap.replace(hSum, "") : hMap}${ab === "b" ? `<p class="src">Maryland only - other states aren't covered.</p>` : ""}
${zipBox(origin, "Your ZIP code: power now, how reliable it's been, alerts", "e.g. 21201", "box-home")}${hSum.replace('style="margin:-7px 0 29px"', 'style="margin:4px 0 18px"')}${hSide.replace('class="hb-side hb-side-d"', 'class="hb-side hb-side-m"')}
<div class="hl"><style>${HL_CSS}</style><!-- (Dec 15, owner: "update the entire remaining lower sections of the map page") the Weather Desk look -->
${shortHtml(dshort)}${ep && ep.video_id ? "" : epLine(origin, ep)}
<section class="hb-card hl-co"><div class="hb-h">Counties, power right now</div>${(() => {
  // (Dec 15, owner: "we don't have to by default show all the data ... you can expand to see more") the five counties with the
  // most homes out (or an alert) show; all 24 and DC open with a tap
  const d = forCounty("dc", snap), pw = d && d.signals.find(x => x.kind === "power");
  const all = rows.map(r => ({ slug: r.slug, name: r.name, percent: r.percent, out: r.out, level: r.level })).concat(pw ? [{ slug: "dc", name: "Washington, DC", percent: pw.percent, out: pw.out, level: pw.level, dc: true }] : []);
  const tr = r => `<tr${r.dc ? ' class="dc-row"' : ""}><td><a href="${origin}/county/${r.slug}">${esc(r.name)}</a></td><td class="num">${r.dc && dcOld(snap) ? `<small>${esc(ageOf(dcOld(snap)))} old: </small>` : ""}${r.percent == null ? "?" : esc(r.percent) + "% (" + esc(Number(r.out).toLocaleString("en-US")) + ")"} ${lvl(r.level)}</td><td>${alerts(r.slug)}</td></tr>`;
  const head = `<tr><th>County</th><th>Without power</th><th>Weather &amp; water alerts</th></tr>`;
  // (Dec 30, owner: "Find why the DC feed stopped and fix it") DC's feed still answers every 15 minutes, but Pepco's own time stamp in
  // it stopped moving on Dec 23 - the numbers are a week old at the source. Old numbers stay out of the top five next to live ones;
  // DC is still in the full list with its age.
  const top5 = all.filter(r => !(r.dc && dcOld(snap))).sort((x, y) => (Number(y.out) || 0) - (Number(x.out) || 0) || (alerts(y.slug) !== "none") - (alerts(x.slug) !== "none")).slice(0, 5);
  return `<table class="hl-t">${head}${top5.map(tr).join("")}</table>
<details class="hl-all"><summary>Show all ${rows.length} counties${pw ? " and DC" : ""}</summary><table class="hl-t">${head}${all.map(tr).join("")}</table></details>`; })()}
<p class="src" style="margin:10px 0 0">Tap a county for its towns and ZIP codes${hAsOf ? `, as of ${esc(hAsOf)}` : ""}.</p></section>
${hPrice ? `<div class="hl-pair"><div class="hb-card"><div class="hb-h">Electricity prices</div><p>${hPrice.replace(/^<p[^>]*><b>Electricity prices:<\/b>\s*/, "").replace(/<\/p>\s*$/, "")}</p></div></div>` : ""}
${weeklyCardHtml(origin, ep)}<!-- (Dec 12, owner: the weekly episode below the county list, tap to play, past episodes linked) -->
${newsHtml(origin, news, esc)}
</div></div>${hSide}</div>
`, snap, { wide: true, hint: "21201 or Baltimore" });
}
// (Dec 9, owner: "start with #1" - organic traffic) titles and descriptions read like what people search during an outage
// ("Germantown, MD power outage"); the power companies are named only where the service areas are clear (CARD_UTILS)
const utilsOf = slugs => [...new Set(slugs.flatMap(s => CARD_UTILS[s] || []))];
const andList = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
const evergreen = (where, slugs) => { const u = utilsOf(slugs);
  return `Live power outage numbers for ${where}${u.length ? " from " + andList(u) : ""}, how long outages here usually last, and what to do.`; };
const townsLine = (origin, slug) => { const ts = townsInCounty(slug);
  return ts.length ? `<p class="src">Towns: ${ts.map(x => `<a href="${origin}/town/${x.slug}">${esc(x.name)}</a>`).join(", ")}</p>` : ""; };
/** Pure: the snapshot -> places with at least `min` customers out: a town (its ZIPs added up) or a ZIP outside the towns, biggest first. */
export function outagePlaces(snap, origin, counties = [], min = 100) {
  const v = (snap.zips && snap.zips.v) || {}, inC = slug => !counties.length || counties.includes(slug), out = [];
  for (const t of TOWNS) {
    if (!t.counties.some(c => inC(c.slug))) continue;
    const n = t.zips.reduce((a, z) => a + ((v[z] && v[z].out) || 0), 0);
    if (n >= min) out.push({ kind: "town", key: t.slug, name: t.name, county: t.counties[0].slug, out: n, url: `${origin}/town/${t.slug}` });
  }
  for (const [z, r] of Object.entries(v)) {
    if (!r || (r.out || 0) < min || townOfZip(z)) continue;
    const pl = placeOf(z);
    if (!pl.county || !inC(pl.county.slug)) continue;
    out.push({ kind: "zip", key: z, name: r.name || pl.place || "ZIP " + z, county: pl.county.slug, out: r.out, url: `${origin}/zip/${z}` });
  }
  return out.sort((a, b) => b.out - a.out);
}
// (Dec 9, owner: "wouldn't that be better handled on the same page?") what the home page's box was given -> where to go, or null:
// a Maryland ZIP code, a county, a town that spans several ZIPs, or a place with one ZIP code ("Clarksburg")
export function whereTo(q) {
  const s = String(q || "").trim();
  if (/^2[01]\d{3}$/.test(s)) return `/zip/${s}`;
  const c = findCounty(s);
  if (c) return `/county/${c.slug}`;
  const k = s.toLowerCase().replace(/,?\s*(md|maryland)\.?$/, "").replace(/[^a-z]+/g, " ").trim();
  if (!k) return null;
  const tw = TOWNS.find(x => x.name.toLowerCase() === k);
  if (tw) return `/town/${tw.slug}`;
  if (akaZip(k)) return `/zip/${akaZip(k)}`;   // (Dec 13) Pasadena, Largo, Montgomery Village ...
  const zs = Object.values(ZIPS_BY_COUNTY).flat().filter(z => String(z[1] || "").toLowerCase() === k);
  return zs.length === 1 ? `/zip/${zs[0][0]}` : null;
}
export // (Dec 9, owner: "yes both") in the status box: the alert sign-up, bolder when the power is out - the moment people want it most
// (Dec 11, owner: "not sure we want the 'Out at your home, but not here?' on an outage; even if it's a small one") only when nothing is out
const alertLine = (origin, zips, out, county = "", anyOut = false) => (out ? `<p style="font-size:15px;margin:10px 0 0"><a href="${origin}/help/long-outage${county ? "?county=" + county : ""}">If it runs long: where to go</a>, <a href="${origin}/help/medical">medical equipment</a></p>`
  : anyOut ? "" : `<p style="font-size:15px;margin:10px 0 0"><a href="${origin}/help/just-me${zips.length === 1 ? "?zip=" + zips[0] : ""}">Out at your home?</a></p>`) + `<p style="font-size:15px;margin:10px 0 0"><a href="${origin}/alerts?places=${zips.join(",")}" style="${out ? "font-weight:800" : "font-weight:600"}">${out ? "Get an alert when it's back, and the next time it goes out" : "Get an alert if your fridge, freezer or Wi-Fi loses power here"}</a></p>`;
export const NOT_FOUND_MSG = "That isn't a Maryland ZIP code, county or town we know. Maryland ZIP codes start 206 to 219; counties look like Montgomery or Baltimore City.";
// a town that spans several ZIP codes: every ZIP's count on one page, each linked to its own page
// (Dec 14, owner: "yes") the most-searched Montgomery towns (ranked on page 5 for "power outage <town> md today update") get a
// one-line "Right now" answer right under the heading
export const NOW_TOWNS = new Set(["gaithersburg", "silver-spring", "germantown", "rockville"]);
export const UPD = "updated every 15 minutes";
export function townPage(origin, town, snap, x = {}) {
  const rows = town.zips.map(z => forZip(z, snap) || { zip: z, out: 0 }), total = rows.reduce((a, r) => a + (r.out || 0), 0);
  const err = snap.zips && snap.zips.error, outZ = rows.filter(r => r.out > 0).length;
  const st = err ? ["#565c65", SVGI.bolt, "Outage numbers can't be read right now"] : total >= 1000 ? ["#b50909", SVGI.bolt, "Major outage"]
    : total >= ZIP_FEW ? ["#c05600", SVGI.bolt, "Power out for some customers"] : total > 0 ? ["#565c65", SVGI.bolt, "A few homes out"] : ["#00703c", SVGI.check, "No outages reported"];
  const where = `${town.name}, MD`, slugs = town.counties.map(c => c.slug);
  const line = err ? "Outage numbers by ZIP code couldn't be read right now." : total > 0
    ? `${cust(total)} without power across ${outZ} of ${town.name}'s ${rows.length} ZIP codes.`
    : `No customers reported without power in any of ${town.name}'s ${rows.length} ZIP codes right now.`;
  // (Dec 14, owner: "yes") titles and headings match how people search ("power outage gaithersburg md today update" - Search Console)
  const nowLine = NOW_TOWNS.has(town.slug) && !err ? `<p class="nowl"><b>Right now in ${esc(town.name)}:</b> ${total > 0 ? `${cust(total)} without power` : "no customers reported without power"}, as of ${esc(when(snap.fetched).replace(/^\w{3} \w{3} \d{1,2}, /, ""))}</p>` : "";
  const hb = hbGroup(origin, { slug: slugs[0] || "", kicker: `Your area, ${town.counties.map(c => c.name).join(", ")}`, name: town.name, zips: town.zips, snap, x, out: err || total < 1000 ? 0 : total,   // a town-wide page: "what to do while out" only in a major outage
    badgeHtml: err ? hbBadgeText("unknown", "Can't read outage numbers right now") : total === 0 ? hbBadgeText("ok", "Power is on") : hbBadgeText(total >= 1000 ? "bad" : "warn", `${total === 4 ? "1 to 4" : fmtN(total)} ${total === 1 ? "home" : "homes"} without power`),
    title: `Around ${town.name}`, share: shareIcon(`${where}: ${line}`, `${origin}/town/${town.slug}`),
    acts: hbActions({ origin, zip: "", cos: (() => { const seen = new Set(); return slugs.flatMap(s0 => companiesOf(s0)).filter(c0 => !seen.has(c0.name) && seen.add(c0.name)); })(), alerts: `<p style="font-size:15px;margin:0"><a href="${origin}/alerts?places=${town.zips.join(",")}" style="font-weight:600">Get an alert when the power goes out in ${esc(town.name)}</a></p>`, out: total >= 1000 }) });
  return page(origin, `${where} power outage today - ${UPD} - Local Signals`, `${hb.top(`<h1>${esc(town.name)}, MD power outage today</h1>`)}${hb.css}<div class="hb-grid"><div>${hb.around}${hb.sideM}${nowLine}
<p class="sub">${town.counties.map(c => `<a href="${origin}/county/${c.slug}">${esc(c.name)}</a>`).join(", ")}, checked ${esc(when(snap.fetched))}, ${UPD}</p>
<section class="status" style="border-color:${st[0]}"><div class="bar" style="background:${st[0]}">${st[1]}${st[2]}${shareIcon(`${where}: ${line}`, `${origin}/town/${town.slug}`)}</div><div class="body">
${total > 0 ? `<p class="big num">${num4(total)} <span style="font-size:16px;font-weight:600">${total === 1 ? "customer" : "customers"} out</span></p>` : ""}<p>${esc(line)}</p>${alertLine(origin, town.zips.slice(0, 5), total >= ZIP_FEW, slugs[0] || "", total > 0)}</div></section>
${shareButton(`${where}: ${line}`, `${origin}/town/${town.slug}`)}
<h2>By ZIP code</h2>
<table><tr><th>ZIP code</th><th>Without power</th><th></th></tr>${rows.map(r => `<tr><td><a href="${origin}/zip/${r.zip}">${esc(r.zip)}</a></td><td class="num">${err ? "?" : fmtN(r.out || 0)}</td><td><a href="${origin}/history/${r.zip}">history</a></td></tr>`).join("")}</table>
<p class="src">Tap a ZIP code for its full page: how long outages there usually last, the last 30 days, and alerts.</p>
${total >= ZIP_FEW ? `<h2>What to do</h2>${outBlock()}` : `<details class="card"><summary><b>If your power goes out</b></summary>${outBlock(null)}</details>`}
${(() => { const seen = new Set(), cos = slugs.flatMap(s0 => companiesOf(s0)).filter(x => !seen.has(x.name) && seen.add(x.name));   // (Dec 13) the questions people search
  const f = townFaq({ origin, esc, town, cos, now: err ? "" : total > 0 ? `Yes, ${cust(total)} without power across ${outZ} of its ${rows.length} ZIP codes.` : "No, no customers are reported without power right now." });
  return `<style>${ZQ_CSS}</style>${f.html}${f.ld}`; })()}</div>${hb.side}</div>`,
    snap, { wide: true, desc: `${where}: ${line} ${evergreen(where, slugs)}`, url: `${origin}/town/${town.slug}` });
}
function countyPage(origin, r, snap, river = null, low = null, ep = null, x = {}) {
  const co = r.county.dc ? (snap.dc && snap.dc.v && !(dcOld(snap) && !snap.dc.v.total.out) ? snap.dc.v.total : null)   /* (Dec 21) the total, not the ZIPs added up: one row can name nine ZIPs */ : snap.outages && snap.outages.v && snap.outages.v[r.county.slug];
  const cout = co ? co.out || 0 : 0, czips = r.county.dc ? DC_ZIPS : (ZIPS_BY_COUNTY[r.county.slug] || []).map(z => z[0]);
  // (Dec 15, owner: "is it supposed to be normal when that many are out?") no "Normal" label: the count and the county's share, amber
  // as soon as any ZIP has a real outage (25+), red at the county's "act now"
  const hot = czips.some(zp => ((forZip(zp, snap) || {}).out || 0) >= ZIP_FEW), cpct = co && Number.isFinite(+co.percent) ? +co.percent : null;
  const cline = `${fmtN(cout)} ${cout === 1 ? "home" : "homes"} out${cpct !== null ? `, ${cpct < 0.01 ? "under 0.01" : cpct}% of ${r.county.dc ? "customers" : "the county"}` : ""}`;
  // (Dec 15, owner: the ZIP page's principles on the county page) share in the corner, Report an outage and Get alerts in the banner,
  // the weather / frost / water / grid rows and the water main heads-up in the side panel's weather card
  const csig = r.signals, crow = (label, s0, okWord) => !s0 ? "" : `<div><span>${label}</span><span style="text-align:right">${s0.level === "ok" ? `<b style="color:var(--ok)">${okWord}</b>` : s0.level === "unknown" ? `<span style="color:var(--mute)">Can't tell</span>` : `<a href="${esc(s0.link)}" rel="noopener" style="color:var(--warn);font-weight:700">${esc(short(s0.text.replace(/^WSSC Water: /, ""), 70))}</a>`}</span></div>`;
  const crows = `${crow("Weather alerts", csig.find(s0 => s0.kind === "weather"), "None")}${frostLine(low) ? `<div><span>${nightOf(mdDay(Date.now()))}</span><span style="text-align:right">${esc(frostLine(low))}</span></div>` : ""}${crow("Water (WSSC)", csig.find(s0 => s0.kind === "water"), "None")}${crow("Grid (PJM)", csig.find(s0 => s0.kind === "grid"), "Normal")}`;
  const hb = hbGroup(origin, { slug: r.county.slug, kicker: r.county.dc ? "Your area, Washington, DC" : "Your area, Maryland", name: r.county.name, zips: czips, snap, x: { ...x, low }, out: r.status === "act now" ? cout : 0,
    badgeHtml: !co ? hbBadgeText("unknown", "Can't read outage numbers right now") : cout === 0 ? hbBadgeText("ok", "No outages reported") : hbBadgeText(r.status === "act now" ? "bad" : hot || r.status !== "all clear" ? "warn" : "ok", cline),
    title: `ZIP codes in ${r.county.name}`, share: shareIcon(`${r.county.name}: ${r.answer}`, `${origin}/county/${r.county.slug}`),
    acts: hbActions({ origin, zip: "", cos: companiesOf(r.county.slug), alerts: `<p style="font-size:15px;margin:0"><a href="${origin}/alerts" style="font-weight:600">Get an alert when the power goes out at your ZIP code</a></p>`, out: r.status === "act now" }),
    rows: crows, water: river, shareUrl: `${origin}/county/${r.county.slug}` });
  return page(origin, `${r.county.dc ? "Washington, DC" : r.county.name + ", MD"} power outage today - ${UPD} - Local Signals`, `${hb.top(`<h1>${esc(r.county.name)}</h1>`)}${hb.css}<div class="hb-grid"><div>${hb.around}${hb.sideM}<p class="sub" hidden>${lvl(r.status === "all clear" ? "ok" : r.status === "act now" ? "major" : r.status === "can't tell" ? "unknown" : "notable")} ${esc(r.answer)}</p>
${epLine(origin, ep)}
${r.signals.filter(s => s.kind === "power").map(s => `<div class="card">${lvl(s.level)}<b>${esc({ power: "Power", weather: "Weather", water: "Water", grid: "Grid" }[s.kind])}</b>: ${esc(s.text)}
${s.what_to_do ? `<p class="todo"><b>What to do:</b> ${esc(s.what_to_do)}</p>` : ""}${s.kind === "power" && (s.level === "notable" || s.level === "major") ? outBlock() : ""}<div class="src">Source: <a href="${esc(s.link)}" rel="noopener">${esc(s.source)}</a></div></div>`).join("")}
${r.signals.some(s => s.kind === "power" && (s.level === "notable" || s.level === "major")) ? "" : `<details class="card"><summary><b>If your power goes out</b></summary>${outBlock(null)}</details>`}
${(() => {   // (Dec 13, owner: "we haven't really utilized the county pages") Be ready, every ZIP code linked with its live count, the questions
  const err = r.county.dc ? !(snap.dc && snap.dc.v) || !!dcOld(snap) : !!(snap.zips && snap.zips.error);
  const zips = (ZIPS_BY_COUNTY[r.county.slug] || []).map(([zp, pl]) => { const f = forZip(zp, snap); return { zip: zp, place: (f && f.name) || pl || "", out: (f && f.out) || 0 }; })
    .sort((a, b) => (b.out - a.out) || a.zip.localeCompare(b.zip));
  const x = countyExtras({ origin, esc, county: r.county, zips, cos: companiesOf(r.county.slug), err });
  return `<style>${ZQ_CSS}${CZ_CSS}</style>${readyAct(origin, "")}${x.grid}`; })()}
${r.county.dc ? "" : historyBox(origin, r.county)}${"" /* (Dec 14) the District's history comes once its readings build up */}
${townsLine(origin, r.county.slug)}
${(() => { const zips = (ZIPS_BY_COUNTY[r.county.slug] || []).map(([zp]) => ({ zip: zp, out: ((forZip(zp, snap) || {}).out) || 0 }));
  const x = countyExtras({ origin, esc, county: r.county, zips, cos: companiesOf(r.county.slug), err: r.county.dc ? !(snap.dc && snap.dc.v) || !!dcOld(snap) : !!(snap.zips && snap.zips.error), total: r.county.dc && snap.dc && snap.dc.v ? snap.dc.v.total.out : null }); return x.faq + x.ld; })()}
<p class="src">${r.county.slug === "montgomery" || r.county.slug === "prince-georges" ? "" : "Water notices: Local Signals reads WSSC Water (Montgomery and Prince George's) only - check your own water utility. "}JSON: <a href="${origin}/api/signals?county=${r.county.slug}">/api/signals?county=${r.county.slug}</a></p></div>${hb.side}</div>`, snap, { wide: true, dc: !!r.county.dc, desc: `${r.county.name}: ${r.answer} ${evergreen(r.county.dc ? "Washington, DC" : r.county.name + ", MD", [r.county.slug])}`, url: `${origin}/county/${r.county.slug}` });
}
// (Dec 4, owner: "Pick A") the ZIP page is the hub: what's happening now, how reliable power has been, the last 30 days, proof, alerts
const placeOf = zip => { for (const [slug, zs] of Object.entries(ZIPS_BY_COUNTY)) { const f = zs.find(x => x[0] === zip); if (f) return { county: AREAS.find(c => c.slug === slug) || null, place: f[1] || "" }; } return { county: null, place: "" }; };
// (Dec 11, owner: "keep going" - the planned email sign-up on ZIP pages) the email alert right in the status box: one box, this ZIP
// already filled in, the same sign-up as the Alerts page (confirm first, a stop link in every email). Only when email is switched on.
function zipEmailBox(zip) {
  return `<form id="em-z" data-zip="${esc(zip)}" style="display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 0"><input id="em-z-addr" type="email" autocomplete="email" required aria-label="Your email" placeholder="Or by email: you@example.com" style="flex:1 1 200px;min-height:44px;font:inherit;padding:6px 10px"><input id="em-z-web" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true"><button style="font:inherit;font-weight:700;background:var(--bg);color:var(--link);border:2px solid var(--link);border-radius:6px;padding:8px 14px;min-height:44px;cursor:pointer">Email me</button></form>
<p id="em-z-msg" class="src" style="margin:6px 0 0" role="status">One email when the power goes out here, one when it's back. Your address is used only for that.</p>
<script>(function(){var f=document.getElementById("em-z"),m=document.getElementById("em-z-msg");if(!f||!window.fetch)return;f.addEventListener("submit",function(e){e.preventDefault();m.textContent="Saving...";
fetch("/alerts/email",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({add:true,email:document.getElementById("em-z-addr").value,places:f.dataset.zip,website:document.getElementById("em-z-web").value})})
.then(function(r){return r.json()}).then(function(j){m.textContent=j.error||"Check your email - we sent you a link to tap. Not there in a minute? Look in spam."}).catch(function(){m.textContent="Not saved - please try again."})})})()</script>`;
}
function zipPage(origin, z, snap, x = {}) {
  const inDc = /^20[05]\d\d$/.test(z.zip);   // (Dec 14) a District ZIP reads its own feed; (Dec 21) an old zero isn't "power on"
  const zErr = inDc ? !(snap.dc && snap.dc.v) || (!!dcOld(snap) && !z.out) : !!snap.zips.error;
  const zip = esc(z.zip), c = x.county, place = z.name || x.place || "", h = x.hist, rel = x.rel;
  const ongoing = h && h.recent && h.recent[0] && z.out > 0 && h.recent[0].end === h.to ? h.recent[0] : null;
  const st = zErr ? ["#565c65", SVGI.bolt, "Outage numbers can't be read right now"] : z.out >= 1000 ? ["#b50909", SVGI.bolt, "Major outage"]
    : z.out >= ZIP_FEW ? ["#c05600", SVGI.bolt, "Power out for some customers"] : z.out > 0 ? ["#565c65", SVGI.bolt, "A few homes out"] : ["#00703c", SVGI.check, "No outages reported"];
  const few = z.out > 0 && z.out < ZIP_FEW;   // (Dec 7, owner: "Both") a home or a street, not a neighborhood - said calmly; the help folds under "If it's your home"
  const sig = x.cr ? x.cr.signals : [];
  const row = (label, s0, okWord) => !s0 ? "" : `<div><span>${label}</span><span style="text-align:right">${s0.level === "ok" ? `<b style="color:var(--ok)">${okWord}</b>` : s0.level === "unknown" ? `<span style="color:var(--mute)">Can't tell</span>`
    : `<b style="color:var(--warn)">${esc(short(s0.text.replace(/^WSSC Water: /, ""), 70))}</b>`}</span></div>`;
  const water = c && (c.slug === "montgomery" || c.slug === "prince-georges") ? sig.find(s0 => s0.kind === "water") : null;
  const d = describe(rel, "ZIP codes");
  const where = `ZIP ${z.zip}${place ? " (" + place + ")" : ""}`;
  const shareText = zErr ? `Power, weather and water for ${where}` : z.out > 0
    ? `Power's out in ${where}: ${cust(z.out)}${z.as_of ? " as of " + mdWhen(z.as_of).replace(/^[A-Z][a-z]{2} \d+, \d{4}, /, "") : ""}.${x.restore ? ` Outages like this were usually over within ${dur(x.restore.typical)}.` : ""}`
    : `No reported power outages in ${where} right now.`;
  const recent = h && h.recent ? h.recent.slice(0, 3) : [];
  const worst = h && h.daily ? h.daily.reduce((a, b) => (b.max > (a ? a.max : 0) ? b : a), null) : null;
  const town = townOfZip(z.zip);
  // (Dec 12, owner: "yes" to the mockup) the streak + report card: right under the status when power's on, where the
  // reliability numbers were during an outage (what to do comes first then). It replaces the old "How reliable" block.
  const names = Object.fromEntries((c ? ZIPS_BY_COUNTY[c.slug] || [] : []).map(x => [x[0], x[1]]).concat(place ? [[z.zip, place]] : []));
  const outNow = z.out >= SIGNIFICANT;
  const stk = x.card && x.card.began ? streakOf(x.card.evs, x.card.began, Date.now(), outNow) : null;
  const cardShare = z.out > 0 || !stk ? shareText : `${where}: ${stk.days} ${stk.days === 1 ? "day" : "days"} without a power outage.${rel ? " " + rankText(rel.better_hours_pct, rel.hours, "ZIP codes") + "." : ""}`;
  const shareBtn = shareButton(cardShare, `${origin}/zip/${z.zip}`).replace(/^<p class="noprint" style="margin:10px 0">/, '<span class="noprint">').replace(/>Share<\/button><\/p>$/, `>Share ${zip}'s card</button></span>`);
  const card = cardHtml({ origin, esc, zip: z.zip, names, card: x.card, rel, outNow, share: shareBtn, between: readyAct(origin, zip) });   // (Dec 16, owner: "big gaps" on a computer during an outage) Be ready fills the left column under the streak then too
  // (Dec 12, owner: "yes" to the mockup) during an outage: one "Here's what you can do" card - closed under 25 out, open at 25+
  let homeCard = "";
  if (z.out > 0) {
    const since = (x.help && x.help.since) || (ongoing && ongoing.start) || null, low = Number.isFinite(x.low) ? x.low : x.help && x.help.cold ? x.help.cold.tonight_low_f : null;
    const bad = s0 => s0 && s0.level !== "ok" && s0.level !== "unknown";
    const near = [];
    { const w0 = sig.find(s0 => s0.kind === "weather"); if (bad(w0)) near.push({ title: short(w0.text, 110) }); }
    if (bad(water)) near.push({ title: short(water.text.replace(/^WSSC Water: /, "WSSC: "), 110) });
    if (x.river && x.river.warning) near.push({ title: "Water main breaks likely to rise", text: "this week (WSSC). Know where your home's main shut-off valve is." });
    { const g0 = sig.find(s0 => s0.kind === "grid"); if (bad(g0)) near.push({ title: short(g0.text, 110) }); }
    const cslug = c ? c.slug : "";
    const steps = shareTextOf({ zip: z.zip, cos: companiesOf(cslug), food: since ? foodTimes2(since) : null, low, lead: shareText });
    const shareSteps = shareButton(steps, `${origin}/zip/${z.zip}`).replace(/^<p class="noprint" style="margin:10px 0">/, "").replace(/>Share<\/button><\/p>$/, ">Share these steps</button>");
    homeCard = homeStepsHtml({ origin, esc, zip: z.zip, county: cslug, since, low, near: [] /* (Dec 16, owner) weather and water are in the side card */, open: z.out >= SIGNIFICANT, share: shareSteps, checked: when(snap.fetched).replace(/^\w{3} \w{3} \d{1,2}, /, "") });
  }
  const aka = AKA[z.zip] && AKA[z.zip] !== place ? AKA[z.zip] : "";   // (Dec 13) the community name people search, beside the postal one
  // (Dec 14, owner: "YES") home base: the Weather Desk banner (color and icon follow the area's weather), the power badge, "Around you"
  // (nearby ZIP codes on the map) and the side panel (weather, Be ready or what to do while out, a how-to, today's Short) - src/home_base.js
  const hbHour = +new Date().toLocaleString("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false }) % 24;
  const wsig = sig.find(s0 => s0.kind === "weather"), hbWarn = wsig && wsig.level !== "ok" && wsig.level !== "unknown" ? short(wsig.text, 60) : "";
  const hbSky = x.sky && Date.now() - Date.parse(x.sky.hour) < 3 * 36e5 ? x.sky : null;
  const hbK = wxKind(hbSky, Number.isFinite(x.low) ? x.low : null, hbWarn, hbHour);
  const hbA = zErr ? null : hbAround(z.zip, zz => { const r0 = forZip(zz, snap); return r0 ? r0.out : 0; });   // (Dec 16) feed down: no all-green map
  const hbPlace = aka || place;
  const hbAlerts = `${z.out > 0 ? alertLine(origin, [z.zip], z.out >= ZIP_FEW, c ? c.slug : "", true).replace(/<p[^>]*><a href="[^"]*\/help\/long-outage[^"]*">[^<]*<\/a>, <a[^>]*>medical equipment<\/a><\/p>/, "").replace(/<p style="font-size:15px;margin:10px 0 0">/, '<p style="font-size:15px;margin:0">')   /* (Dec 17, owner: "where to go shouldn't be under alerts") it's in "Here's what you can do" */ : `<p style="font-size:15px;margin:0"><a href="${origin}/alerts?places=${z.zip}" style="font-weight:600">Get an alert if your fridge, freezer or Wi-Fi loses power here</a></p>`}${x.email ? zipEmailBox(z.zip) : ""}`;
  // (Dec 17, owner: "make the out since time and unofficial estimated time of return be more prominent") two big tiles in the banner
  const etaHtml = (() => {
    const start = z.out > 0 ? Date.parse((x.help && x.help.since) || (ongoing && ongoing.start) || "") : NaN;
    if (!Number.isFinite(start)) return "";
    const nowMs = Date.now(), t = ms => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit", ...(mdDay(ms) === mdDay(nowMs) ? {} : { weekday: "short" }) }).format(new Date(ms));
    const ago = Math.max(0.25, Math.round((nowMs - start) / 9e5) / 4);
    let back = ["No estimate yet", "Your power company's outage map may have one"];
    if (x.restore && Number(x.restore.typical) > 0) {
      const end = Math.round((start + x.restore.typical * 36e5) / 9e5) * 9e5;
      back = end > nowMs + 3e5 ? ["Around " + t(end), "Unofficial, from past outages like this"] : ["Any time now", "Already longer than most outages like this"];
    }
    return `<style>.hb-eta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0 2px}.hb-eta>div{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);border-radius:12px;padding:10px 14px}.hb-eta span{display:block;font-size:12px;font-weight:700;letter-spacing:0;text-transform:none;color:#DCE3EF}.hb-eta b{display:block;font-size:26px;line-height:1.15;color:#fff;margin:2px 0}.hb-eta small{display:block;font-size:13px;line-height:1.35;color:#DCE3EF}@media (max-width:380px){.hb-eta b{font-size:22px}}</style>
<div class="hb-eta" role="group" aria-label="Out since and likely back"><div><span>Out since</span><b>${esc(t(start))}</b><small>${esc(dur(ago))} ago</small></div><div><span>Likely back</span><b>${esc(back[0])}</b><small>${esc(back[1])}</small></div></div>`;
  })();
  const hbTop = hbBanner({ kind: hbK, kicker: c ? `Your area, ${c.name}` : "Your area",
    kickerHtml: `Your area${c ? `, <a href="${origin}/county/${c.slug}" style="color:inherit">${esc(c.name)}</a>` : ""}${town ? `, <a href="${origin}/town/${town.slug}" style="color:inherit">All of ${esc(town.name)}</a>` : ""}`, h1: "%%H1%%", badgeHtml: hbBadge(z.out, zErr, ZIP_FEW), sky: hbSky,
    share: shareIcon(shareText, `${origin}/zip/${z.zip}`), actions: etaHtml + hbActions({ origin, zip: z.zip, cos: companiesOf(c ? c.slug : ""), alerts: hbAlerts, out: z.out >= ZIP_FEW, quiet: !(z.out > 0) }),
    updated: updatedLine(snap, inDc) });
  const hbAroundHtml = hbA && hbA.pts.length > 1 ? `<section class="hb-card hb-in" style="animation-delay:.04s"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"><div class="hb-h" style="margin:0">Around you</div><span class="src" style="margin:0">Is it just you, or the neighborhood?</span></div>
${hbAreaSvg(hbA, c ? c.slug : "", origin, ZIP_FEW)}<p style="margin:10px 0 0;font-size:15px">${esc(hbAreaLine(hbA))}</p><div class="hb-leg"><span><i style="background:#22A06B"></i>Power on</span><span><i style="background:#F59E0B"></i>Some homes out</span><span><i style="background:#14213D"></i>You</span><span>Tap a dot for that ZIP</span></div></section>` : "";
  const hbRowsHtml = `${row("Weather alerts", sig.find(s0 => s0.kind === "weather"), "None")}${frostLine(x.low) ? `<div><span>${nightOf(mdDay(Date.now()))}</span><span style="text-align:right">${esc(frostLine(x.low))}</span></div>` : ""}${row("Water (WSSC)", water, "None")}${row("Grid (PJM)", sig.find(s0 => s0.kind === "grid"), "Normal")}`;
  // (Dec 17, owner: "Yes" - no ads while the area is out; a "Who to call" card stays in view instead; on calm days, the county's sponsor)
  const colHtml = (() => {
    const slug = c ? c.slug : "", tel = t => `<a href="tel:${t.replace(/[^\d]/g, "")}" style="white-space:nowrap;font-weight:700">${esc(t)}</a>`;
    const box = (inner, extra = "") => `<div class="hb-card hb-in" style="${extra}">${inner}</div>`;
    if (z.out > 0) {
      const cos = companiesOf(slug), warm = COUNTY_LINES[slug];
      const row = (k, v) => `<div style="padding:9px 0;border-top:1px solid var(--line);font-size:15px;line-height:1.45"><b style="display:block">${k}</b>${v}</div>`;
      return box(`<div class="hb-h">Who to call</div>${cos.map(co => row(esc(co.name) + " outages", tel(co.phone) + (co.map ? `, <a href="${esc(co.map)}" rel="noopener">report online</a>` : ""))).join("")}
${warm ? row("Warming centers and shelters", esc(warm).replace(/\b(\d-)?\d{3}-\d{3}-\d{4}\b|\b311\b/g, m => tel(m))) : ""}${row("Local help, any time", tel("211"))}${row("Emergency or a downed line", tel("911") + " - stay well away from it")}`, "position:sticky;top:12px;z-index:1;background:var(--bg)");   // last in the column: it follows the reader down without covering the cards above
    }
    const sp = x.sponsor || (slug && SPONSORS[slug]);
    // (Dec 17, owner: "Yes" - market the website and job system on Local Signals) a county with no sponsor shows the owner's own
    // business-system ad in the empty spot, labeled Ad; a paying sponsor always takes the spot instead
    if (!sp) return box(`<div class="hb-h">For local businesses</div><p style="margin:2px 0 2px;font-size:17px"><span style="font-size:11px;font-weight:700;text-transform:none;color:var(--soft);border:1px solid var(--line);border-radius:4px;padding:1px 5px;margin-right:6px;vertical-align:2px">Ad</span><b>Run a one-person service business?</b></p>
<p class="src" style="margin:0 0 10px">Get a website that takes requests, sends quotes customers accept online and books jobs from your open hours - set up for you.</p><p style="margin:0;font-size:15px"><a href="https://transferstationb.com/?ref=localsignals" rel="noopener" data-id="house-tsb-${esc(slug || "md")}" style="font-weight:700">See how it works</a></p>`);
    return box(`<div class="hb-h">Installer in ${esc(c.name)}</div><p style="margin:2px 0 2px;font-size:17px"><span style="font-size:11px;font-weight:700;text-transform:none;color:var(--soft);border:1px solid var(--line);border-radius:4px;padding:1px 5px;margin-right:6px">Sponsored</span><b>${esc(sp.name)}</b></p>
<p class="src" style="margin:0 0 10px">${esc(sp.line)}</p><p style="margin:0;display:flex;gap:12px;flex-wrap:wrap;font-size:15px"><a href="tel:${esc(String(sp.phone).replace(/[^\d]/g, ""))}" rel="sponsored" data-id="sponsor-${esc(slug)}-call" style="font-weight:700">Call ${esc(sp.phone)}</a><a href="${esc(sp.url)}" target="_blank" rel="sponsored noopener" data-id="sponsor-${esc(slug)}-site">Visit their site</a></p>`);
  })();
  const hbSideHtml = hbSide({ origin, kind: hbK, place: hbPlace, sky: hbSky, low: Number.isFinite(x.low) ? x.low : null, warn: hbWarn, out: zErr ? 0 : z.out, zip: z.zip,
    rows: hbRowsHtml, water: x.river, extra: brExtra(sig), shareUrl: `${origin}/zip/${z.zip}`, power: false, ice: x.ice || null, flood: x.flood || null,   // (Dec 16, owner) the power steps are in "Here's what you can do"
    howto: null,   // (Dec 16, owner: "Remove how to ... from zip code page")
    short: x.short ? shortHtml(x.short) : "" });
  return page(origin, `${aka ? aka + (place ? " (" + place + ")" : "") + ", MD " : place ? place + (/^20[05]\d\d$/.test(z.zip) ? ", DC " : ", MD ") : "ZIP "}${z.zip} power outage today - ${UPD} - Local Signals`, `${hbTop.replace("%%H1%%", `<h1 class="zh">${zip}${aka ? ", " + esc(aka) : place ? ", " + esc(place) : ""}</h1>`)}<style>${HB_CSS}.hb-grid .status .bar{display:none}.hb-grid .status{border-width:1px!important;border-radius:14px}</style><div class="hb-grid"><div>${hbAroundHtml}${hbSideHtml.replace('class="hb-side hb-side-d"', 'class="hb-side hb-side-m"')}${aka && place ? `<p class="sub" style="margin:-4px 0 6px">Postal name: ${esc(place)}</p>` : ""}
${z.out === 0 && !zErr ? "" /* (Dec 15, owner: "yes") power on: the alert sign-ups live in the banner's Get alerts button */ : `<section class="status zs" style="border-color:${st[0]}"><div class="bar" style="background:${st[0]}">${st[1]}${st[2]}${shareIcon(shareText, `${origin}/zip/${z.zip}`)}</div><div class="body">
${"" /* (Dec 15, owner: "yes") during an outage the banner shows the count; this box keeps since when, the estimate and what to do */}
<p class="zs-a">${esc(z.out > 0 ? z.answer.replace(/ as of [^.]*\.$/, ".") : z.answer)}${ongoing && !etaHtml ? (x.help && x.help.since && x.help.since !== ongoing.start ? ` Most of it out since about ${esc(mdWhen(x.help.since).replace(/^\w{3} \d{1,2}, \d{4}, /, ""))}; a few since ${esc(mdWhen(ongoing.start).replace(/^\w{3} \d{1,2}, \d{4}, /, ""))}.` : ` Out since about ${esc(mdWhen(ongoing.start).replace(/^\w{3} \d{1,2}, \d{4}, /, ""))}.`) : ""}</p>
${few ? `<p style="font-size:15px">Probably one home or one street, not the whole area. If it's yours, report it to your power company.</p>` : ""}
${z.out > 0 && x.restore ? `<p style="font-size:15px">${etaHtml ? restoreShort(x.restore) : restoreLine(x.restore, x.county)}</p>` : ""}
${z.out >= ZIP_FEW && !etaHtml ? `<p style="font-size:15px;margin:10px 0 0"><a href="${origin}/help/long-outage${c ? "?county=" + c.slug : ""}">If it runs long: where to go</a>, <a href="${origin}/help/medical">medical equipment</a></p>` : ""}${"" /* (Dec 17, owner) the since time and estimate are in the banner, the links in "Here's what you can do" */}</div></section>`}
${"" /* (Dec 15, owner's printout) the weather / frost / water / grid rows and the water main heads-up moved into the side panel's weather card */}${z.out > 0 ? homeCard : (card || shareButton(shareText, `${origin}/zip/${z.zip}`) + readyAct(origin, zip)) /* (Dec 13, owner) Be ready between the streak card and "How NNNNN stacks up" (inside the card); without a card, after Share */}
${nearbyZips(origin, z, snap, c, !!card)}
${(() => { const recentOut = !!(h && h.recent && h.recent[0] && Date.now() - Date.parse(h.recent[0].end) < 864e5);
  return surveyCard(z.out > 0 || recentOut ? "helped" : "why", "" /* (Dec 16, owner) no "Need proof" or alerts ad on the ZIP page */, { zip: z.zip, esc }); })()}
${card && z.out > 0 ? card : ""}${d && !card ? `<h2>How reliable is power here?</h2>
<p class="src" style="margin:0 0 10px">${d.early ? `<span class="early">EARLY</span> Recent weeks` : `Over the last ${fmtN(rel.days)} days, per year`}</p>
<div class="stats num"><div><b>${fmtN(d.outages)}</b><span>significant ${d.outages === 1 ? "outage" : "outages"}</span></div><div><b>${esc(dur(d.hours))}</b><span>with an outage</span></div><div><b>${rel.outages ? esc(dur(d.typical)) : "-"}</b><span>typical length</span></div></div>
<p style="margin:10px 0"><a href="${origin}/help/rights?zip=${z.zip}" style="display:inline-block;font-weight:700;background:var(--bg);color:var(--link);border:2px solid var(--link);border-radius:6px;padding:8px 14px;min-height:44px;line-height:24px;text-decoration:none">Too many outages?</a></p>
${"" /* (Dec 11, owner) the small-outage count is left off the ZIP page - it said more than people need here */}
<p style="margin:12px 0 0">${esc(rankText(rel.better_hours_pct, rel.hours, "ZIP codes"))}.</p>
<div class="rank" role="img" aria-label="${esc(rel.better_hours_pct)}% of Maryland ZIP codes had more outage hours"><i style="width:${Math.max(1, Math.min(100, +rel.better_hours_pct || 0))}%"></i></div><div class="ends"><span>Most outage hours</span><span>Fewest</span></div>
<p class="src">${d.early ? `${EARLY_NOTE} ` : ""}These are plain counts compared with other ZIP codes, not a score. <a href="${origin}/reliability">Compare with other places</a></p>` : ""}
${z.out > 0 && !card ? readyAct(origin, zip) : ""}<!-- (Dec 11, owner: keep Be ready available during outages - people start their research then) -->
${(() => {   // (Dec 13) the questions people search, from this ZIP's own numbers (src/zipfaq.js)
  const e0 = h && h.recent && h.recent[0];
  const f = zipFaq({ origin, esc, zip: z.zip, place: AKA[z.zip] || place, countyName: c ? c.name : "", cos: companiesOf(c ? c.slug : ""),
    typical: d && d.typical ? `Significant outages in ${place || "ZIP " + z.zip} have usually lasted about ${dur(d.typical)}, with ${d.outages} of them ${/^(in |a year)/.test(d.span) ? d.span : "in " + d.span}.` : "",
    last: e0 ? `${ongoing && e0.start === ongoing.start ? "One is going on now; it started" : "The most recent started"} ${mdWhen(e0.start).replace(/, \d{4},/, ",")}${ongoing && e0.start === ongoing.start ? "" : `, lasted ${dur(e0.hours)}`} and reached ${cust(e0.peak)} out at once.` : "",
    now: zErr || (inDc && dcOld(snap)) ? "" : z.out > 0 ? `Yes, ${cust(z.out)} without power right now.` : "No, no customers are reported without power right now." });
  return `<style>${ZQ_CSS}</style>${f.html}${f.ld}`; })()}
${"" /* (Dec 15, owner's printout) the 30-day chart and recent outages below the questions */}${h && h.readings ? `<h2>Last 30 days</h2><div>${dailyChart(h.daily)}</div>
${worst && worst.max ? `<p class="src">Worst day: ${esc(mdDate(worst.d + "T12:00:00Z"))}, ${esc(cust(worst.max))} out at once.</p>` : ""}
${recent.length ? `<table><tr><th>Started</th><th>Lasted</th><th style="text-align:right">Most out</th></tr>${recent.map(e => `<tr><td>${esc(mdWhen(e.start).replace(/, \d{4},/, ","))}${ongoing && e.start === ongoing.start ? "" : recLink(`${origin}/evidence/${z.zip}`, e)}</td><td style="white-space:nowrap">${ongoing && e.start === ongoing.start ? "ongoing" : esc(dur(e.hours))}${staleTag(e)}</td><td style="text-align:right">${fmtN(e.peak)}${esc(mostlyTag(e))}</td></tr>`).join("")}</table>${staleNote(recent)}${h.outages > recent.length ? `<p class="src">The ${recent.length} most recent - all ${fmtN(h.outages)} are in the <a href="${origin}/history/${zip}">outage history</a>.</p>` : ""}`
  : `<p>No outages in this ZIP in the last 30 days.</p>`}
<p><a href="${origin}/history/${zip}">Outage history for ZIP ${zip}</a></p>` : `<p><a href="${origin}/history/${zip}">Outage history for ZIP ${zip}</a></p>`}
<h2 style="margin-bottom:0">More for ${zip}</h2>
<a class="act" rel="nofollow" href="${origin}/evidence?for=${zip}">${SVGI.doc}<span><b>Need proof of an outage?</b><small>A printable record for a claim or complaint</small></span></a>
<a class="act" href="${origin}/alerts">${SVGI.bell}<span><b>Know when your fridge and Wi-Fi lose power</b><small>An alert when it goes out, and when it's back</small></span></a>
${inDc ? "" : ccLine(esc) /* (Dec 31, owner) Maryland ZIPs only: the Citizens Count issue (src/civic.js) */}
${zipBox(origin, "Check another ZIP code", "ZIP, town or county", "box-zip")}
<p class="src">Source: <a href="${esc(z.link)}" rel="noopener">${esc(z.source)}</a>. Counts are by ZIP code, not any one address.</p>${colHtml ? `<div class="hb-side-m" style="margin-top:18px">${colHtml}</div>` /* (Dec 17, owner: "Not seeing new ad on phone") the right column is hidden on a phone, so its card goes at the foot of the page there */ : ""}</div>${colHtml ? hbSideHtml.replace(/<\/aside>\s*$/, colHtml + "</aside>").replace('<aside class="hb-side hb-side-d">', '<aside class="hb-side hb-side-d" style="align-self:stretch">') : hbSideHtml}</div>`, snap, { wide: true, dc: inDc, desc: `${shareText} ${evergreen(place ? `${place}, ${inDc ? "DC" : "MD"} ${z.zip}` : `ZIP ${z.zip}`, c ? [c.slug] : [])}`, url: `${origin}/zip/${z.zip}`, image: card ? `${origin}/og/zip/${z.zip}.png?v=${Math.floor(Date.now() / 18e5)}` : null });
}
// (Dec 15, owner: "make these look more like the newest design") a help guide in the new look: its heading and first line become the
// banner; numbered steps become cards with a navy number; the Be ready band and cards get the rounded, quieter style
const GUIDE_CSS = `.hb-guide ol.steps{list-style:none;counter-reset:hs;padding:0;margin:16px 0}.hb-guide ol.steps>li{counter-increment:hs;position:relative;padding:14px 16px 14px 54px;margin:0 0 10px;border:1px solid var(--line);border-radius:14px;background:var(--bg);line-height:1.5}
.hb-guide ol.steps>li::before{content:counter(hs);position:absolute;left:16px;top:15px;width:26px;height:26px;border-radius:50%;background:#14213D;color:#fff;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center}
.hb-guide ol.steps>li>b:first-child{display:block;margin-bottom:2px}.hb-guide .card{border-radius:14px}.hb-guide .rb{background:var(--band);border:0;border-radius:14px}.hb-guide .rb a{background:#14213D;border-radius:10px}`;
export function hbGuide(html) {
  const m = /^\s*<h1>([\s\S]*?)<\/h1>\s*(?:<p class="sub">([\s\S]*?)<\/p>)?/.exec(html);
  if (!m) return html;
  const top = hbBanner({ kind: "clear", kicker: "Help", h1: `<h1>${m[1]}</h1>`, badgeHtml: "", sky: null, updated: "" }).replace(/<svg class="hb-bg"[\s\S]*?<\/svg>/, "")
    .replace('<div class="hb-row">', `${m[2] ? `<p style="margin:8px 0 0;font-size:16px;color:#DCE3EF;line-height:1.5">${m[2]}</p>` : ""}<div class="hb-row" style="display:none">`);
  return `${top}<style>${HB_CSS}${GUIDE_CSS}</style><div class="hb-guide">${html.slice(m.index + m[0].length)}</div>`;
}
// (Dec 15, ship 3) every county's latest sky and tonight's low, for the home page's weather across Maryland
async function homeWx(env, ctx, origin) {
  if (!env || !env.DB) return null;
  return cachedJson(ctx, `${origin}/__wxall`, async () => { try {
    const sk = (await env.DB.prepare("SELECT county, temp_f, sky_pct, wx, hour FROM sky_hour WHERE hour = (SELECT max(hour) FROM sky_hour)").all()).results || [];
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const lo = (await env.DB.prepare("SELECT county, low_f FROM forecast_day WHERE day = ? AND low_f IS NOT NULL AND issued = (SELECT max(issued) FROM forecast_day)").bind(day).all()).results || [];
    return { skies: Object.fromEntries(sk.map(r => [r.county, r])), lows: Object.fromEntries(lo.map(r => [r.county, r.low_f])) };
  } catch (e) { return null; } }).catch(() => null);
}
// (Dec 15, ship 2) a town's or county's latest sky (sky_hour), tonight's low (towns) and today's Short, each kept 15 minutes at the edge
async function hbData(env, ctx, origin, slug, withLow) {
  if (!env || !env.DB) return {};
  const sky = slug ? await cachedJson(ctx, `${origin}/__sky/${slug}`, async () => { try { return await env.DB.prepare("SELECT temp_f, sky_pct, wx, hour FROM sky_hour WHERE county = ? ORDER BY hour DESC LIMIT 1").bind(slug).first(); } catch (e) { return null; } }).catch(() => null) : null;
  const short0 = await cachedJson(ctx, `${origin}/__short`, async () => await latestShort(env)).catch(() => null);
  const low = withLow && slug ? await cachedJson(ctx, `${origin}/__low/${slug}`, async () => ({ v: await tonightLow(env, slug) }), 900).then(v => v && Number.isFinite(v.v) ? v.v : null).catch(() => null) : null;
  const ice = slug ? await cachedJson(ctx, `${origin}/__ice/${slug}`, async () => ({ v: await iceAhead(env, slug) }), 900).then(v => v && v.v).catch(() => null) : null;   // (Dec 29)
  const flood = slug ? await cachedJson(ctx, `${origin}/__flood/${slug}`, async () => ({ v: await floodAhead(env, slug) }), 900).then(v => v && v.v).catch(() => null) : null;   // (Dec 30)
  return { sky, short: short0, low, ice, flood };
}
async function cachedJson(ctx, key, make, maxAge = 900) {   // (Dec 4) the slow parts of the ZIP page (history, reliability) are kept 15 minutes at the edge
  const c = typeof caches !== "undefined" && caches.default;
  if (c) { const hit = await c.match(key); if (hit) return hit.json(); }
  const v = await make(), age = typeof maxAge === "function" ? maxAge(v) : maxAge;
  if (c && ctx && ctx.waitUntil && age > 0) ctx.waitUntil(c.put(key, new Response(JSON.stringify(v), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + age } })));
  return v;
}
// (Dec 8, owner's screenshot: every county "?") when the live feed fails and the edge has no last good copy (each Cloudflare
// location keeps its own), the latest stored reading in D1 (the archive, read hourly) stands in, if under 6 hours old, marked with its time
export function archiveFallback(env, now = Date.now()) {
  const latest = async () => {
    const t = env && env.DB ? await env.DB.prepare("SELECT ts_utc, ts_src FROM outage_time WHERE status IN ('ok', 'county_only') ORDER BY ts_utc DESC LIMIT 1").first() : null;
    return t && now - Date.parse(t.ts_utc) < 6 * 3600e3 ? t : null;
  };
  return {
    outages: async () => {
      const t = await latest(); if (!t) return null;
      const rows = (await env.DB.prepare("SELECT area, outages, customers FROM outage_county WHERE ts_utc = ?").bind(t.ts_utc).all()).results || [];
      if (!rows.length) return null;
      return { at: t.ts_src.slice(0, 16), data: rows.map(r => ({ area: r.area, outages: r.outages, customers: r.customers,
        percent_out: r.customers ? Math.round(r.outages / r.customers * 10000) / 100 : 0, dt_stamp: t.ts_src })) };
    },
    zips: async () => {
      const t = await latest(); if (!t) return null;
      const rows = (await env.DB.prepare("SELECT zip, outages FROM outage_zip WHERE ts_utc = ?").bind(t.ts_utc).all()).results || [];
      return { at: t.ts_src.slice(0, 16), data: { features: rows.map(r => ({ attributes: { ZIPCODE1: r.zip, outages: r.outages, ZIPName: "", dt_stamp: t.ts_utc } })) } };
    },
  };
}
// (Dec 8) each source's last good copy at the edge (6 hours since the 2:07 PM blank) - used only when the live fetch is slow or fails
function lastGoodStore(origin, ctx) {
  const c = typeof caches !== "undefined" && caches.default;
  const key = k => `${origin}/__src/${k}`;
  return {
    get: async k => { if (!c) return null; const h = await c.match(key(k)); return h ? (await h.json()).d : null; },
    put: async (k, d) => { if (c) { const p = c.put(key(k), new Response(JSON.stringify({ d }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=21600" } })); if (ctx && ctx.waitUntil) ctx.waitUntil(p); else await p; } },
  };
}
// (Dec 4) the outage history pages and the sign-up
const fmtN = n => Number(n || 0).toLocaleString("en-US");
const dur = h => hm(h);   // (Dec 7, owner) "3 h 45 min", not "3.75 h"; 10 h and up whole; under an hour in minutes
const cust = n => Number(n) === 4 ? "1 to 4 customers" : fmtN(n) + (Number(n) === 1 ? " customer" : " customers");   // (Dec 4, owner's page: "1 customers") (Dec 15, owner: "yes") some utilities report any small outage as 4: "1 to 4"
const num4 = n => Number(n) === 4 ? "1–4" : fmtN(n);
const mdDate = ts => mdWhen(ts).replace(/, \d{1,2}:\d{2}\s?[AP]M$/, "");
export const shortDay = day => mdDate(day + "T12:00:00Z").replace(/, \d{4}$/, "");   // "Nov 12" - people read dates this way, not 2026-11-12
function dailyChart(daily) {
  const d = daily.slice(-90), W = 720, H = 110, top = Math.max(1, ...d.map(x => x.max)), bw = W / Math.max(d.length, 1);
  const bars = d.map((x, i) => { const h = x.max ? Math.max(2, Math.round((H - 4) * x.max / top)) : 1;
    return `<rect x="${(i * bw + 0.5).toFixed(1)}" y="${H - h}" width="${Math.max(1, bw - 1).toFixed(1)}" height="${h}" fill="${x.max ? "#1a4480" : "var(--line)"}"><title>${esc(mdDate(x.d + "T12:00:00Z"))}: ${x.max ? cust(x.max) + " without power at the worst reading" : "no outage"}</title></rect>`; }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Worst reading each day, customers without power"><g>${bars}</g>
</svg><div class="src" style="display:flex;justify-content:space-between;margin:2px 0 0"><span>${esc(d.length ? shortDay(d[0].d) : "")}</span><span>tallest bar: ${cust(top)}</span><span>${esc(d.length ? shortDay(d[d.length - 1].d) : "")}</span></div>`;   // labels as page text, readable on a phone
}
const signupCard = (origin, zip) => `<div class="card" id="access"><b>Need more than this?</b> The full history for every Maryland ZIP code and county, as a download or an API, is being planned.
Tell us what you'd use it for and we'll let you know.
<form class="recform" action="${origin}/access" method="post" style="margin-top:10px">
<input type="hidden" name="zip" value="${esc(zip)}"><input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
<label style="flex:1 1 220px">Email <input name="email" type="email" required style="width:100%"></label>
<label style="flex:2 1 300px">What would you use it for? <input name="use" maxlength="400" style="width:100%" placeholder="e.g. generator installs, insurance, research"></label>
<button>Request access</button></form>
<p class="src">Your email is used only to reply about access - never shared or published.</p></div>`;
// (Dec 6, owner: "yes") WSSC water main breaks and leaks next to power (src/water.js) - Montgomery and Prince George's only
const waterFor = async (env, where) => { try { return await waterHistory(env, where); } catch (e) { quiet("water_history", e); return null; } };
const wsscPlace = (zipCounty, slug) => WATER_COUNTIES.includes(slug || zipCounty || "");
// (Dec 6, owner: "yes" to: "when an outage is under way, the ZIP and county history pages show 'Right now: 387 customers out (3.4%)'
// from the live reading, so a current outage never looks missing") the page body stays cached an hour; this line is filled in fresh
// (Dec 6, owner: "4") a small card other sites embed (HOA pages, newsletters, local news): power right now + reliability, one ZIP
// (Dec 6, owner: "yes") a Share button: the phone's own share sheet (Messages, WhatsApp, email...), or copy the link on a computer.
// No social-network buttons - they'd load trackers, and nothing about visitors is kept.
// (Dec 13, owner: "put a little share arrow top right corner of outage status banner") the phone's share sheet, or copy the link
export function shareIcon(text, url) {
  return `<button type="button" class="shi noprint" aria-label="Share" title="Share" data-text="${esc(text)}" data-url="${esc(url)}" onclick="(async b=>{const d={title:'Local Signals',text:b.dataset.text,url:b.dataset.url};try{if(navigator.share){await navigator.share(d);return}await navigator.clipboard.writeText(d.text+' '+d.url);b.dataset.done='1';b.setAttribute('aria-label','Link copied');setTimeout(()=>{delete b.dataset.done;b.setAttribute('aria-label','Share')},2000)}catch(e){}})(this)"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg><span>Copied</span></button>`;
}
export function shareButton(text, url) {
  return `<p class="noprint" style="margin:10px 0"><button type="button" class="share" data-text="${esc(text)}" data-url="${esc(url)}" onclick="(async b=>{const d={title:'Local Signals',text:b.dataset.text,url:b.dataset.url};try{if(navigator.share){await navigator.share(d);return}await navigator.clipboard.writeText(d.text+' '+d.url);b.textContent='Link copied'}catch(e){if(e&&e.name!=='AbortError'){b.textContent='Copy failed - use the address bar'}}})(this)">Share</button></p>`;
}
// (Dec 6, owner: "yes") staying warm when the power's out in cold weather - carbon monoxide first: it's what kills in winter outages
export function coldCard(c) {
  return `<div class="card" style="border-left:4px solid var(--warn)"><b>Staying warm${c.tonight_low_f != null ? ` - tonight's low in ${esc(c.county)}: ${esc(String(c.tonight_low_f))}°F` : ""}</b>
<ul class="steps">${c.steps.map((t, i) => `<li>${i === 0 ? "<b>" + esc(t) + "</b>" : esc(t)}</li>`).join("")}</ul>
<p class="src">Sources: ${COLD_SOURCES.map(([n, u]) => `<a href="${esc(u)}" rel="noopener">${esc(n)}</a>`).join(", ")}${c.tonight_low_f != null ? "; low from the National Weather Service forecast" : ""}.</p></div>`;
}
// (Dec 6, owner: "yea all") the food clock during an outage: CDC/USDA - a closed fridge keeps food safe about 4 hours, a full freezer
// about 48 (24 half full). Counted from when this ZIP's outage began; the reader's own may have started later.
const left = h => h <= 0 ? "" : hm(h, { floor: true });
// (Dec 7, owner: "the food clock needed to be clearer to read at a glance") two tiles - Fridge and Freezer - each with one big status
// (green while safe, amber near the end, red past it) and one small line; it counts from when most of the ZIP went out.
export function foodClock(start, now = Date.now()) {
  const h = (now - Date.parse(start)) / 36e5;
  if (!(h >= 0)) return "";
  const fr = h < 4 ? [h < 3 ? "ok" : "warn", `${left(4 - h)} left`, "safe about 4 hours in all, keep the door shut"]
    : ["bad", "Past 4 hours", "throw out meat, poultry, fish, eggs, milk and leftovers"];
  const fz = h < 24 ? ["ok", `${left(48 - h)} left`, `if full, ${left(24 - h)} if half full, keep it shut`]
    : h < 48 ? ["warn", `${left(48 - h)} left`, "if full, a half-full one is past 24 hours"]
    : ["bad", "Past 48 hours", "refreeze or cook only what still has ice crystals or is 40°F or colder"];
  const tile = (name, [cls, big, small]) => `<div class="${cls}"><span>${name}</span><b>${big}</b><small>${small}</small></div>`;
  return `<div class="card"><b>Food clock</b> <span class="src">counting from ${esc(h < 12 ? mdWhen(start).replace(/^\w{3} \d{1,2}, \d{4}, /, "") : mdWhen(start).replace(/, \d{4},/, ","))}, when power went out for most of this ZIP</span>
<div class="fc">${tile("Fridge", fr)}${tile("Freezer", fz)}</div>
<p class="src">Your power went out at another time? Count from then. Food with ice crystals can be refrozen. Anything with an odd smell, color or texture goes. When in doubt, throw it out - never taste to check. Source: <a href="https://www.cdc.gov/food-safety/foods/keep-food-safe-after-emergency.html" rel="noopener">CDC</a>, <a href="https://www.foodsafety.gov/food-safety-charts/food-safety-during-power-outage" rel="noopener">FoodSafety.gov</a>.</p></div>`;
}
// (Dec 6) "usually over within 2 h of starting; 1 in 6 took over 8 h (based on 41 ...)" - the counts behind it always said
/** (Dec 17) the banner shows the estimate; this box keeps only how sure it is */
export function restoreShort(e) {
  const p = e.over8, tail = p === 0 ? "None took over 8 h. " : p > 0 && p <= 0.34 && Number(e.typical) < 8 ? `1 in ${Math.round(1 / p)} took over 8 h. ` : "";
  return `<b>About "likely back":</b> most outages like this were over within ${esc(dur(e.typical))} of starting. ${tail}<span class="src">A guide from past outages, not a promise.</span>`;
}
export function restoreLine(e, county) {
  // (Dec 7, owner's screenshot: "usually over within 8.5 h ... most took over 8 h") the long-outage share only when it adds something: when long ones are rare
  const p = e.over8, tail = p === 0 ? "; none took over 8 h" : p > 0 && p <= 0.34 && Number(e.typical) < 8 ? `; 1 in ${Math.round(1 / p)} took over 8 h` : "";
  // (Dec 11, owner: "this is too lengthy") one plain sentence; the counts behind it stay in the agents' text and the API
  return `<b>How long it may last:</b> based on previous outages of this kind${e.scope === "zip" ? " in this ZIP" : ""}, the data suggests it will be over within ${esc(dur(e.typical))} of starting${tail}. <span class="src">A guide from past outages, not a promise.</span>`;
}
// (Dec 7, owner: two HOA sites - "can we make something compatible looking") the card can take on the host site's look:
// ?title= its own heading, &accent= &border= (hex), &bw= border width, &radius=, &align=center, &font=condensed|serif|system, &icon=1
export function widgetLook(q) {
  const hex = k => /^[0-9a-f]{6}$/i.test(q.get(k) || "") ? "#" + q.get(k) : null, num = (k, lo, hi) => { const v = parseInt(q.get(k), 10); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null; };
  return { title: (q.get("title") || "").replace(/[^\w '&.,-]/g, "").slice(0, 40), accent: hex("accent"), border: hex("border"), bw: num("bw", 0, 4), radius: num("radius", 0, 30),
           align: q.get("align") === "center" ? "center" : "", font: ["condensed", "serif", "system"].includes(q.get("font")) ? q.get("font") : "", icon: q.get("icon") === "1",
           style: ["tile", "dark"].includes(q.get("style")) ? q.get("style") : "" };   // (Dec 9, owner: "they look light/flimsy") tile: the whole card in the status color; dark: navy
}
const FONTS = { condensed: '"Oswald","Avenir Next Condensed","Roboto Condensed","Arial Narrow",sans-serif', serif: 'Georgia,"Times New Roman",serif', system: 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif' };
// (Dec 9, owner: "something more robust looking ... POWER is ON. if OFF then it could provide # to report. it could also give
// timely tips"; "ZIP isn't necessary") the card leads with one big status - ON / a few out / OUT - names the place, not the ZIP, gives
// the utilities' outage numbers to tap (quietly on a calm day: the report that matters most is the one the map doesn't show yet), one tip
// picked for the moment, and when it was checked.
// Utilities by county, only where the public service areas are clear; elsewhere "Report it" opens the place's page, which lists them all.
const CARD_UTILS = { montgomery: ["Pepco", "Potomac Edison", "BGE"], frederick: ["Potomac Edison"], "prince-georges": ["Pepco", "BGE", "SMECO"] };
const telOf = name => { const u = UTILITIES.find(x => x.name === name); const d = u && (/[\d-]{12,}/.exec(u.phone) || [])[0]; return d ? "tel:" + d.replace(/[^\d]/g, "") : ""; };
export function cardTip(r, ctx = {}, zipPage = "") {
  const out = r.out >= ZIP_FEW, low = Number.isFinite(ctx.low) ? ctx.low : null;
  if (out && low != null && low <= 32) return `<b>Low of ${low}°F tonight.</b> Close off unused rooms to hold heat; never run a grill or generator indoors.`;
  if (out) return `<b>Tip:</b> keep the fridge shut – food stays cold about ${FRIDGE_H} hours.`;
  if (ctx.storm) return `<b>${esc(ctx.storm)}.</b> Charge phones and power banks now.`;
  if (low != null && low <= 32) return `<b>Low of ${low}°F tonight.</b> If the power goes out, close off unused rooms to hold heat.`;
  if (ctx.typical > 0) return `Outages here have lasted about ${esc(hm(ctx.typical, { long: true }))}. <a href="${zipPage}" target="_blank" rel="noopener">Plan for it</a>`;
  return `<a href="${zipPage}" target="_blank" rel="noopener">Be ready for the next outage</a>`;
}
export function widgetHtml(origin, r, pl, rel, look = {}, ctx = {}) {
  const d = rel ? describe(rel, "ZIP codes") : null;
  const town = pl && pl.place ? pl.place : "your area", slug = pl && pl.county ? pl.county.slug : "";
  const page = `${origin}/zip/${esc(r.zip)}?ref=card-${esc(r.zip)}`, ready = `${origin}/ready?zip=${esc(r.zip)}&ref=card-${esc(r.zip)}`;
  const state = r.out >= ZIP_FEW ? ["out", "Power is OUT nearby", `About ${fmtN(r.out)} customers right now`]
    : r.out > 0 ? ["few", "A few homes out nearby", `${fmtN(r.out)} ${r.out === 1 ? "customer" : "customers"} right now`]
    : ["on", "Power is ON", "No reported outages nearby"];
  const utils = (CARD_UTILS[slug] || []).filter(telOf);
  const calls = utils.length ? utils.map(n => `<a href="${telOf(n)}">${esc(n)}</a>`).join(", ") : `<a href="${page}" target="_blank" rel="noopener">your utility's number</a>`;
  const report = state[0] === "on" ? "" : `<div class="rep">${state[0] === "few" ? "Out at your home? " : ""}Report it: ${calls}${utils.length && state[0] === "out" ? ` <span class="m">(tap to call)</span>` : ""}</div>`;
  const quietReport = state[0] === "on" ? `<details class="qr"><summary>Out at your home? Report it</summary><div class="nums">${calls}${utils.length ? ` <span class="m">(tap to call)</span>` : ""}</div></details>` : "";
  const label = d && d.early ? (rel.days < 60 ? "Recent weeks" : `Last ${Math.floor(rel.days / 30)} months`) : "Past year", n = d ? Math.round(d.outages) : 0, pk = rel && Number(rel.peak) ? fmtN(rel.peak) : "";
  const past = !d ? "" : `${label}: ` + (n === 0 ? "no outages beyond a few homes" : `${fmtN(n)} outage${n === 1 ? "" : "s"}${pk ? `, up to ${pk} customers` : ""}`);
  const checked = ctx.checked ? (/T(\d\d):(\d\d)/.exec(ctx.checked) || []) : [];
  const at = checked.length ? `${(+checked[1]) % 12 || 12}:${checked[2]} ${+checked[1] < 12 ? "AM" : "PM"}` : "";
  const tip = cardTip(r, { ...ctx, typical: rel && rel.outages ? rel.typical : 0 }, state[0] === "on" ? ready : page);
  const title = look.title ? esc(look.title) : `Power in ${esc(town)}`;
  // (Dec 9, owner: "make the widgets more robust. they look light/flimsy") a solid status band (white icon and words on the status color),
  // a firm frame, a LIVE marker, the tip in its own strip, and a footer with the Local Signals mark
  const ICO = state[0] === "on" ? '<path d="M5 12.5l4.5 4.5L19 7.5"/>' : '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} - Local Signals</title><meta name="robots" content="noindex">
<style>*{box-sizing:border-box}html,body{height:100%}body{margin:0;font:14px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1b1b1b;background:transparent}
.w{--on:#00703c;--few:#a05a00;--out:#b50909;position:relative;background:#fff;border:2px solid #c6cace;border-radius:12px;height:100vh;max-height:210px;overflow:hidden;display:flex;flex-direction:column}
a{color:#1a4480;font-weight:700;text-decoration:none}
.t{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 14px 7px}.t a{color:inherit;font-size:16px;font-weight:800}
.t span{display:inline-flex;align-items:center;gap:5px;font-size:10.5px;font-weight:800;letter-spacing:.08em;color:#3d4551}.t span::before{content:"";width:7px;height:7px;border-radius:50%;background:#00a91c;box-shadow:0 0 0 3px rgba(0,169,28,.18)}
.s{display:flex;align-items:center;gap:11px;margin:0 10px;border-radius:8px;padding:9px 12px;color:#fff;font-size:21px;font-weight:900;letter-spacing:.01em;line-height:1.1}
.s small{display:block;font-size:13px;font-weight:600;letter-spacing:0;margin-top:3px;opacity:.95}.s.on{background:var(--on)}.s.few{background:var(--few)}.s.out{background:var(--out)}
.s svg{width:30px;height:30px;flex:none;padding:4px;border-radius:50%;background:rgba(255,255,255,.2)}.dot{display:none}
.rep,.tip{font-size:13px;margin:7px 10px 0;padding:7px 10px;border-radius:6px;background:#f0f0f0}.rep{background:#fdecea}.rep a{white-space:nowrap}.m{color:#565c65}.tip a{text-decoration:underline}.rep+.tip{display:none}
.f{margin-top:auto;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 12px 7px;border-top:1px solid #e3e5e7;font-size:11.5px;color:#565c65}.f .nw{white-space:nowrap}
.f>a{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;color:#1a4480}.f>a svg{width:14px;height:14px}
.qr summary{cursor:pointer;list-style:none;color:#565c65;text-decoration:underline}.qr summary::-webkit-details-marker{display:none}
.qr[open] summary{display:none}.qr .nums{font-size:12.5px;color:inherit}.qr[open]{display:block;margin-bottom:2px}
.ico{display:none}.top body{padding:16px;max-width:640px;margin:0 auto;background:#fff}.top .w{height:auto;max-height:none}
${look.font ? `body{font-family:${FONTS[look.font]}}` : ""}${look.font === "condensed" ? `.t a{letter-spacing:.04em}` : ""}
${look.border || look.bw != null || look.radius != null ? `.w{${look.border ? `border-color:${look.border};` : ""}${look.bw != null ? `border-width:${Math.max(2, look.bw)}px;` : ""}${look.radius != null ? `border-radius:${look.radius}px;` : ""}}` : ""}
${look.accent ? `.t a,.f>a{color:${look.accent}}` : ""}
${look.align ? `.w{text-align:center}.t,.f{justify-content:center}.s{justify-content:center;text-align:left}` : ""}${look.icon ? `.ico{display:inline-block;width:16px;height:16px;vertical-align:-2px;margin-right:4px}` : ""}
${look.style === "tile" ? `.w{border:0}.w.on{background:var(--on)}.w.few{background:var(--few)}.w.out{background:var(--out)}.w,.w a,.t span,.f,.m,.qr summary{color:#fff}.t span::before{background:#fff;box-shadow:0 0 0 3px rgba(255,255,255,.3)}
.s{background:transparent!important;margin:0 4px;font-size:24px}.rep,.tip{background:rgba(255,255,255,.16)}.f{border-top-color:rgba(255,255,255,.25)}` : ""}
${look.style === "dark" ? `.w{background:#162e51;border-color:#162e51;color:#fff}.w a,.t a{color:#fff}.f>a{color:#9fc3ef}.t span,.f,.m,.qr summary{color:#c9d6e8}.rep,.tip{background:rgba(255,255,255,.09)}.f{border-top-color:rgba(255,255,255,.15)}.tip a{color:#9fc3ef}` : ""}
${look.border || look.accent || look.font || look.style ? "" : `@media (prefers-color-scheme:dark){.top body{background:#1b1b1b}.w{background:#1f2328;border-color:#3d4551;color:#f0f0f0}.t span,.f,.m,.qr summary{color:#a9aeb1}a,.f>a{color:#73b3e7}.tip{background:#2a2f35}.rep{background:#3a2422}.f{border-top-color:#3d4551}}`}</style></head>
<body><script>if(self===top)document.documentElement.className="top"</script><div class="w ${state[0]}">
<div class="t"><a href="${page}" target="_blank" rel="noopener"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>${title}</a><span>LIVE</span></div>
<div class="s ${state[0]}" role="status"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO}</svg><div>${state[1]}<small>${state[2]}</small></div></div>
${report}<div class="tip">${tip}</div>
<div class="f"><span>${quietReport}${past}${past && at ? ", " : ""}${at ? `<span class="nw">${past ? at : "Checked " + at}</span>` : ""}</span><a href="${page}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M2 12h4l3-7 4 14 3-7h6"/></svg>Local Signals</a></div>
</div></body></html>`;
}
// (Dec 9, owner: "the put it on your site page would have several for people to choose from") a gallery of looks, each a live preview
// with "Use this look"; a title box for the host's own name; the copy box follows the pick. Previews carry preview=1 so they aren't
// counted as card views on other sites.
export const CARD_LOOKS = [
  { id: "solid", name: "Solid", q: "" },
  { id: "signal", name: "Signal (the whole card in the status color)", q: "style=tile" },
  { id: "night", name: "Night (for dark sites)", q: "style=dark" },
  { id: "classic", name: "Classic", q: "accent=2f5d3a&border=2f5d3a&bw=3&radius=4&font=serif" },
];
function embedPage(origin) {
  const ex = "20882";
  return page(origin, "Put Local Signals on your site", `<h1>Put Local Signals on your site</h1>
<p class="sub">A small card for an HOA page, community newsletter site or local news: whether the power is on or out nearby right now, who to call, and a tip for the moment. It updates on its own, and tapping it opens the full page.</p>
<div class="card"><label>ZIP code: <input id="z" value="${ex}" inputmode="numeric" pattern="2[01][0-9]{3}" maxlength="5" style="width:7em"></label>
<label style="display:block;margin-top:10px">Card title (optional): <input id="tt" maxlength="40" placeholder="Power in Arora Hills" style="width:16em"></label></div>
<h2>Pick a look</h2><div class="looks">${CARD_LOOKS.map((L, i) => `<div class="look" data-q="${esc(L.q)}"><p class="ln"><b>${esc(L.name)}</b></p>
<iframe src="${origin}/widget/${ex}?preview=1${L.q ? "&" + esc(L.q) : ""}" title="${esc(L.name)} - Local Signals power card" loading="lazy" style="width:100%;height:210px;border:0"></iframe>
<button type="button" aria-pressed="${i === 0}">${i === 0 ? "Using this look" : "Use this look"}</button></div>`).join("")}</div>
<h2>Copy this into your site</h2><textarea id="c" readonly rows="3" style="width:100%;font:13px ui-monospace,monospace" onclick="this.select()"></textarea>
<h2>Or add it with your AI assistant</h2><p style="margin:0 0 8px">If someone else runs your site, or you'd rather not touch code: paste this into Claude, ChatGPT or the assistant in your website builder, and say where the card should go.</p>
${promptBox("ep", embedPrompt(""), 7)}${COPY_JS}
<p class="src">Free, no sign-up, nothing about your visitors is kept. Outage counts from the utilities through the State of Maryland, every 15 minutes.</p>
<style>.looks{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}.look{border:1px solid var(--line);border-radius:8px;padding:10px;background:var(--bg)}.ln{margin:0 0 6px}
.look button{font:inherit;font-weight:700;width:100%;margin-top:6px;min-height:44px;border-radius:6px;border:2px solid var(--link);background:var(--bg);color:var(--link);cursor:pointer}.look button[aria-pressed=true]{background:#1a4480;color:#fff}</style>
<script>const z=document.getElementById("z"),tt=document.getElementById("tt"),c=document.getElementById("c"),looks=[...document.querySelectorAll(".look")];let pick=0;
function zip(){return /^2[01]\\d{3}$/.test(z.value.trim())?z.value.trim():"${ex}"}
function qs(i){const p=new URLSearchParams(looks[i].dataset.q);const t=tt.value.trim();if(t)p.set("title",t);const s=p.toString();return s?"?"+s:""}
function u(){looks.forEach(function(l,i){const f=l.querySelector("iframe"),s="${origin}/widget/"+zip()+"?preview=1"+(qs(i)?"&"+qs(i).slice(1):"");if(f.src!==s)f.src=s;
const b=l.querySelector("button");b.setAttribute("aria-pressed",i===pick?"true":"false");b.textContent=i===pick?"Using this look":"Use this look"});
c.value='<iframe src="${origin}/widget/'+zip()+qs(pick)+'" title="Power nearby - Local Signals" style="width:100%;max-width:420px;height:210px;border:0" loading="lazy"></iframe>';
var ep=document.getElementById("ep");if(ep)ep.value=${JSON.stringify(embedPrompt("")).replace(/</g, "\\u003c")}+c.value;}
looks.forEach(function(l,i){l.querySelector("button").onclick=function(){pick=i;u()}});
let tm;function later(){clearTimeout(tm);tm=setTimeout(u,400)}z.addEventListener("input",later);tt.addEventListener("input",later);u();</script>`, null);
}
async function withLive(resp, line) {
  const html = await resp.text(), h = new Headers(resp.headers);
  h.set("cache-control", "public, max-age=60");   // the browser re-asks within a minute; the edge copy of the body still lasts an hour
  return new Response(html.replace("<!--LIVE-->", line || ""), { status: resp.status, headers: h });
}
function liveCountyLine(c, snap) {
  const o = snap && snap.outages && snap.outages.v && snap.outages.v[c.slug];
  if (!o || !(o.out > 0)) return "";
  const counts = o.percent >= 1 || o.out >= 1000;
  return `<p class="card" style="border-left:4px solid var(--warn)"><b>Right now:</b> ${fmtN(o.out)} customers out (${o.percent}%)${o.as_of ? " as of " + esc(when(o.as_of).replace(/^[A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2}, /, "")) : ""}. ${counts
    ? "That's an outage at the level counted below - it joins this history when it ends." : "Below the 1% level counted below, so it won't show up in this history."} <a href="/county/${esc(c.slug)}">Live details</a></p>`;
}
function liveZipLine(zip, snap) {
  const r = snap && snap.zips && snap.zips.v && snap.zips.v[zip];
  if (!r || !(r.out > 0)) return "";
  return `<p class="card" style="border-left:4px solid var(--warn)"><b>Right now:</b> ${fmtN(r.out)} customer${r.out === 1 ? "" : "s"} out in this ZIP${r.as_of ? " as of " + esc(when(r.as_of).replace(/^[A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2}, /, "")) : ""} - it joins this history when it ends. <a href="/zip/${esc(zip)}">Live details</a></p>`;
}
function waterSection(origin, w) {
  if (!w) return "";
  const since = w.since ? mdWhen(w.since).replace(/,? \d{1,2}:\d\d [AP]M$/, "") : "";
  const any = w.breaks + w.leaks;
  const nowLine = w.open_breaks || w.open_leaks ? ` Open right now: ${w.open_breaks} main break${w.open_breaks === 1 ? "" : "s"}, ${w.open_leaks} leak${w.open_leaks === 1 ? "" : "s"}.` : "";
  const fix = w.typical_break_repair_hours != null ? ` A typical main break took about ${dur(w.typical_break_repair_hours)} from report to repair.` : "";
  return `<h2>Water main breaks (WSSC)</h2><p>${any ? `Since ${esc(since)}: <b>${w.breaks}</b> main break${w.breaks === 1 ? "" : "s"} and <b>${w.leaks}</b> leak${w.leaks === 1 ? "" : "s"} on water mains.${nowLine}${fix}`
    : `None recorded since ${esc(since || "Local Signals started keeping them")}.`}</p>
<p class="src">From WSSC Water's public map of reported breaks and leaks, read every 30 minutes since ${esc(since || "Dec 6, 2026")} - WSSC shows only what's open and about 4 weeks of finished repairs, so Local Signals keeps the history: each one's ZIP code, kind and times, never the address. <a href="${WSSC_MAP}">WSSC's live map</a></p>`;
}
function historyPage(origin, h, rel = null, w = null) {
  if (!h) return page(origin, "Outage history - Local Signals", `<h1>Outage history</h1><!--LIVE--><p class="sub">The archive isn't available right now - try again later.</p>`, null);
  const z = esc(h.zip);
  if (!h.readings) return page(origin, `ZIP ${h.zip} outage history - Local Signals`, `<h1>Power outage history, ZIP ${z}</h1><!--LIVE-->
<p class="sub">No readings kept yet - the archive is just starting. It adds a reading every 15 minutes.</p>${waterSection(origin, w)}${signupCard(origin, h.zip)}`, null);
  const young = h.days < 60;
  const stat = (big, small) => `<div class="card" style="flex:1 1 150px;margin:0"><div style="font-size:24px;font-weight:700">${big}</div><div class="src" style="margin:0">${small}</div></div>`;
  return page(origin, `ZIP ${h.zip} power outage history - Local Signals`, `<h1>Power outage history, ZIP ${z}</h1><!--LIVE-->
<p class="sub">Since ${esc(mdDate(h.from))} - ${fmtN(h.days)} days of readings, every 15 minutes. The state's own feed keeps about 3 weeks; Local Signals keeps every reading.</p>
${relCard(origin, rel, "ZIP codes")}
${proofCard(`${origin}/evidence?for=${h.zip}`)}
<div style="display:flex;flex-wrap:wrap;gap:10px;margin:12px 0">
${stat(fmtN(h.outages), h.outages === 1 ? "outage" : "outages")}
${stat(dur(h.hours_out), "without power in all")}
${h.outages ? stat(dur(h.typical_hours), "a typical outage lasts (median)") : ""}
${stat(h.longest ? dur(h.longest.hours) : "-", h.longest ? "longest, " + esc(mdDate(h.longest.start)) : "longest")}
${stat(h.worst ? fmtN(h.worst.outages) : "0", h.worst ? (h.worst.outages === 1 ? "customer" : "customers") + " out at the worst reading, " + esc(mdDate(h.worst.ts)) : "customers out at the worst reading")}
</div>
<h2>Each day's worst reading</h2><div class="card">${dailyChart(h.daily)}</div>
${h.recent.length ? `<h2>Recent outages</h2><table><tr><th>Started</th><th>Lasted</th><th>Most customers out</th></tr>${h.recent.map(e => `<tr><td>${esc(thisYear(e.start))}${recLink(`${origin}/evidence/${h.zip}`, e)}</td><td style="white-space:nowrap">${dur(e.hours)}${staleTag(e)}</td><td>${fmtN(e.peak)}${esc(mostlyTag(e))}</td></tr>`).join("")}</table>${staleNote(h.recent)}` : `<p class="sub">No outages reported in this ZIP since the archive began.</p>`}
${young ? `<p class="sub" style="margin-top:12px"><b>The history is new.</b> It grows every hour - storms and seasons show up as it fills in.</p>` : ""}
${waterSection(origin, w)}
${signupCard(origin, h.zip)}
<p class="src">An outage here is a stretch of readings with any customers out in this ZIP, as the utilities reported them to the state. <a rel="nofollow" href="${origin}/evidence/${z}">Printable outage record</a> (with source and fingerprint), JSON: <a href="${origin}/api/history?zip=${z}">/api/history?zip=${z}</a>, <a href="${origin}/zip?zip=${z}">Right now in ${z}</a></p>`, null);
}
function countyHistoryPage(origin, h, zips = [], rel = null, w = null) {
  if (!h) return page(origin, "Outage history - Local Signals", `<h1>Outage history</h1><!--LIVE--><p class="sub">The archive isn't available right now - try again later.</p>`, null);
  const n = esc(h.name), stat = (big, small) => `<div class="card" style="flex:1 1 150px;margin:0"><div style="font-size:24px;font-weight:700">${big}</div><div class="src" style="margin:0">${small}</div></div>`;
  if (!h.readings) return page(origin, `${h.name} outage history - Local Signals`, `<h1>Power outage history, ${n}</h1><!--LIVE--><p class="sub">No readings kept yet - the archive adds one every 15 minutes.</p>${waterSection(origin, w)}
${signupCard(origin, "")}`, null);
  return page(origin, `${h.name} power outage history - Local Signals`, `<h1>Power outage history, ${n}</h1><!--LIVE-->
<p class="sub">Since ${esc(mdDate(h.from))} - ${fmtN(h.days)} days of readings, every 15 minutes, for ${fmtN(h.customers)} customers. An outage here means 1% of the county's customers or 1,000 customers out, or more; a few out somewhere is normal.</p>
${relCard(origin, rel, "counties")}
${proofCard(`${origin}/evidence?for=county/${h.county}`)}
<div style="display:flex;flex-wrap:wrap;gap:10px;margin:12px 0">
${stat(fmtN(h.outages), h.outages === 1 ? "outage" : "outages")}
${stat(dur(h.hours_out), "at that level in all")}
${h.outages ? stat(dur(h.typical_hours), "a typical outage lasts (median)") : ""}
${stat(h.worst ? fmtN(h.worst.outages) : "0", (h.worst && h.worst.outages === 1 ? "customer" : "customers") + " out at the worst reading" + (h.worst ? " (" + esc(h.worst.percent) + "%), " + esc(mdDate(h.worst.ts)) : ""))}
${stat(fmtN(h.typical_out), (h.typical_out === 1 ? "customer" : "customers") + " out on a typical reading")}
</div>
<h2>Each day's worst reading</h2><div class="card">${dailyChart(h.daily)}</div>
${h.recent.length ? `<h2>Recent outages</h2><table><tr><th>Started</th><th>Lasted</th><th>Most customers out</th></tr>${h.recent.map(e => `<tr><td>${esc(thisYear(e.start))}${recLink(`${origin}/evidence/county/${h.county}`, e)}</td><td style="white-space:nowrap">${dur(e.hours)}${staleTag(e)}</td><td>${fmtN(e.peak)} (${esc(e.peak_percent)}%)</td></tr>`).join("")}</table>${staleNote(h.recent)}` : `<p class="sub">No outage at that level since the archive began.</p>`}
${h.days < 60 ? `<p class="sub" style="margin-top:12px"><b>The history is new.</b> It grows every hour - storms and seasons show up as it fills in.</p>` : ""}
${zipTable(origin, h, zips)}
<div class="card"><form class="recform" action="${origin}/history" method="get"><label>A ZIP code in ${n} <input name="zip" inputmode="numeric" pattern="2[01][0-9]{3}" placeholder="ZIP" required></label><button>Show its history</button></form></div>
${signupCard(origin, "")}
<p class="src"><a rel="nofollow" href="${origin}/evidence/county/${esc(h.county)}">Printable outage record</a> (with source and fingerprint), JSON: <a href="${origin}/api/history?county=${esc(h.county)}">/api/history?county=${esc(h.county)}</a>, <a href="${origin}/county/${esc(h.county)}">Right now in ${n}</a></p>`, null);
}
// (Dec 4, owner: "Yes") the county's ZIP codes, hardest-hit first - a town spans several ZIPs, so they sit side by side here
function zipTable(origin, h, zips) {
  if (!zips || !zips.length) return "";
  const hit = zips.filter(z => z.hours_out > 0), quiet = zips.length - hit.length;
  // (Dec 4, the phone test: 5 columns ran off a 390px screen) four columns; the most customers out is on each ZIP's own page
  const row = z => `<tr><td><a href="${origin}/history/${esc(z.zip)}">${esc(z.zip)}</a></td><td>${esc(z.place)}</td><td>${dur(z.hours_out)}</td><td>${fmtN(z.outages)}</td></tr>`;
  const head = `<tr><th>ZIP</th><th>Place</th><th>Hours out</th><th>Outages</th></tr>`;
  if (!hit.length) return `<h2>Hardest-hit ZIP codes</h2><p class="sub">No outages in any of ${esc(h.name)}'s ${fmtN(zips.length)} ZIP codes since the archive began.</p>`;
  return `<h2>Hardest-hit ZIP codes</h2><p class="sub">Each ZIP's total time with any customers out, most first. A town often spans several ZIPs.</p>
<div style="overflow-x:auto"><table>${head}${hit.slice(0, 15).map(row).join("")}</table></div>
${hit.length > 15 ? `<details class="card"><summary>All ${fmtN(hit.length)} ZIPs with outages</summary><div style="overflow-x:auto"><table>${head}${hit.slice(15).map(row).join("")}</table></div></details>` : ""}
${quiet ? `<p class="src">${fmtN(quiet)} more ZIP code${quiet === 1 ? "" : "s"} in ${esc(h.name)} had no outages. Place names: the State's outage map, or the Census where it has none.</p>` : ""}`;
}
// (Dec 5, owner: "Yes") an outage whose count stayed exactly the same for 24 hours or more: possibly a utility ticket left open
const staleTag = e => isStale(e) ? `<span class="src" style="display:block;margin:0">possibly a stale report</span>` : "";
const staleNote = list => (list || []).some(isStale) ? `<p class="src"><b>Possibly a stale report:</b> the count stayed exactly the same for 24 hours or more - often a utility's outage ticket left open. Shown as the State published it; left out of the reliability numbers.</p>` : "";
// (Dec 4, owner: "Yes") reliability - plain numbers and a rank, no grade, marked early until 6 months of data
function relCard(origin, r, what) {
  const d = describe(r, what);
  if (!d) return "";
  return `<div class="card"><b>Reliability</b>${d.early ? ` <span class="lvl notable">early</span>` : ""}
<p style="margin:6px 0 0">${fmtN(d.outages)} significant outage${d.outages === 1 ? "" : "s"}, ${esc(hrsText(d.hours))} with one${r.outages ? `, a typical one lasts ${esc(hrsText(d.typical))}` : ""} <span class="src">(${esc(d.span)})</span></p>${d.small ? `<p class="src" style="margin:6px 0 0">Plus ${fmtN(d.small)} small ${d.small === 1 ? "outage" : "outages"}, likely one home or one street each - in the table below, not in the rank.</p>` : ""}
<p style="margin:6px 0 0">${esc(rankText(r.better_hours_pct, r.hours, what))}; ${esc(rankShort(r.better_outages_pct, r.outages))}.</p>
<p class="src">${d.early ? `${EARLY_NOTE} ` : ""}These are plain counts compared with other places, not a score. Worked out once a day with likely stale reports left out, so it can differ a little from the live numbers below. <a href="${origin}/reliability">How places compare</a></p></div>`;
}
function reliabilityPage(origin, counties, zips) {
  if (!counties.length) return page(origin, "Reliability - Local Signals", `<h1>Power reliability in Maryland</h1><p class="sub">The numbers are worked out once a day - check back tomorrow.</p>`, null);
  const d0 = describe(counties[0], "counties"), span = d0.span;
  const row = (link, name, r, what) => { const d = describe(r, what); return `<tr><td><a href="${link}">${esc(name)}</a></td><td>${fmtN(d.outages)}</td><td>${esc(hrsText(d.hours))}</td><td>${r.outages ? esc(hrsText(d.typical)) : "-"}</td></tr>`; };
  const head = `<tr><th></th><th>Outages</th><th>With an outage</th><th>Typical</th></tr>`;
  const name = slug => (COUNTIES.find(c => c.slug === slug) || { name: slug }).name;
  return page(origin, "Power reliability in Maryland - Local Signals", `<h1>Power reliability in Maryland</h1>
<p class="sub">How often each county and ZIP code has outages, and for how long, ${esc(span)} - most hours first. From Local Signals' archive of the State's 15-minute readings.</p>
${d0.early ? `<p class="sub"><span class="lvl notable">early</span> ${EARLY_NOTE}</p>` : ""}
<h2>Counties</h2><p class="src">An outage here is 1% of the county's customers or 1,000 customers out, or more.</p><table>${head}${counties.map(r => row(`${origin}/history/county/${esc(r.k)}`, name(r.k), r, "counties")).join("")}</table>
<h2>ZIP codes with the most outage hours</h2><p class="src">Significant outages only - the ones a neighborhood notices, not one home or one street. ${fmtN(zips.length ? zips[0].peers : 0)} ZIP codes compared; your ZIP's page shows where it stands.</p>
<table>${head}${zips.slice(0, 25).map(r => row(`${origin}/history/${esc(r.k)}`, r.k, r, "ZIP codes")).join("")}</table>
<div class="card" style="margin-top:14px"><form class="recform" action="${origin}/history" method="get"><label>Your ZIP code <input name="zip" inputmode="numeric" pattern="2[01][0-9]{3}" placeholder="21201" required></label><button>Show</button></form></div>
<p class="src">No grades or blended scores: outages, hours with an outage and the typical (median) length, ranked. An outage whose count stayed exactly the same for 24 hours or more is left out as possibly a stale report (still shown in history and records). ${d0.early ? "Counts are for recent weeks; per-year figures start at 6 months." : "Figures are per year."} Utility-reported data, by area - not any one address. JSON: <a href="${origin}/api/reliability">/api/reliability</a></p>`, null);
}
// (Dec 4, owner: "Go") the evidence record - printable, with its source, gaps, fingerprint, citation and limits
const EV_CSS = `<style>.ev th{width:44%;font-weight:600}.fp{font-family:ui-monospace,Consolas,monospace;overflow-wrap:anywhere;font-size:13px}.cite{font-size:14px;overflow-wrap:anywhere}.ev td,.ev th{overflow-wrap:anywhere}.card a{overflow-wrap:anywhere}
.printonly{display:none}.qr{display:flex;gap:12px;align-items:center;font-size:12px}.qr svg{width:96px;height:96px}.fill td{height:30px;border-bottom:1px solid #565c65}.fill th{width:34%;font-weight:600;vertical-align:bottom}
@media print{header nav,.noprint{display:none!important}.printonly{display:block!important}.qr.printonly{display:flex!important}footer{display:none}body{background:var(--bg)}.card,tr{break-inside:avoid}a{color:inherit;text-decoration:none}h2{break-after:avoid}}</style>`;
// (Dec 6, owner: "yes" to the printing check) on paper: a QR code back to the live record, so anyone holding it can check it
export function qrSvg(url) {
  if (!QR) return "";   // the library isn't there (a run without installing): no QR code, the record still works
  try { const q = QR(0, "M"); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 2, margin: 2, scalable: true, title: "Link to this record online" }); } catch (e) { quiet("qr_code", e); return ""; }
}
// (Dec 6, owner's phone screenshot) "Dec 4, 2026, 11:31 AM" on every row squeezed the table - the year only when it isn't this year
const thisYear = ts => { const s = mdWhen(ts), y = String(new Date().getFullYear()); return s.includes(", " + y + ",") ? s.replace(", " + y + ",", ",") : s; };
// (Dec 6, owner: "The printable outage record was a little bit hard to find") a "record" link on each outage row
const recLink = (base, e) => ` <a class="rec noprint" rel="nofollow" href="${esc(base)}?from=${mdDay(Date.parse(e.start))}&amp;to=${mdDay(Date.parse(e.end))}">record</a>`;
const proofCard = base => `<a class="act noprint" rel="nofollow" href="${esc(base)}">${SVGI.doc}<span><b>Need proof of an outage?</b><small>A printable record with its source - for an insurer, landlord or employer</small></span></a>`;
const noYr = ts => mdWhen(ts).replace(/, \d{4},/, ",");   // in the tables - the year is in the heading
function evidencePage(origin, d) {
  const s = d.summary, L = esc(d.label), county = d.kind === "county";
  const row = (k, v) => `<tr><th>${k}</th><td>${v}</td></tr>`;
  const live = d.range.to === mdDay(Date.now());
  const outs = d.outages.slice(-300).reverse();
  const base = d.links.page.split("?")[0], yday = mdDay(Date.now() - 864e5);
  const oneLink = e => { const a = mdDay(Date.parse(e.start)), b = mdDay(Date.parse(e.end));
    return a === d.range.from && b === d.range.to ? "" : ` <a class="noprint src" href="${esc(base)}?from=${a}&amp;to=${b}">record for this outage</a>`; };
  const shareText = `Power outage record for ${d.label}, ${mdDate(d.range.from + "T12:00:00Z")} to ${mdDate(d.range.to + "T12:00:00Z")}: ${fmtN(s.outages)} outage${s.outages === 1 ? "" : "s"}, ${dur(s.hours_out)} with an outage.`;
  return page(origin, `Power outage record, ${d.label}, ${mdDate(d.range.from + "T12:00:00Z")} to ${mdDate(d.range.to + "T12:00:00Z")} - Local Signals`, `${EV_CSS}
<h1>Power outage record, ${L}</h1>
<p class="sub">${esc(mdDate(d.range.from + "T12:00:00Z"))} to ${esc(mdDate(d.range.to + "T12:00:00Z"))} (Maryland time, both days included), Record <b>${esc(d.id)}</b>, made ${esc(mdWhen(d.generated))}</p>
<div class="printonly qr">${qrSvg(d.links.page)}<span>Scan to open this record online and check it: the same record number (${esc(d.id)}) and fingerprint mean it hasn't been changed.</span></div>
<div class="printonly"><h2>Filled in by the person using this record</h2><table class="fill"><tr><th>Name</th><td></td></tr><tr><th>Address</th><td></td></tr><tr><th>Power company and account or outage report number</th><td></td></tr><tr><th>What happened (food lost, work missed...)</th><td></td></tr></table>
<p class="src">Local Signals shows outages for a whole ZIP code or county, not one address - the power company's outage report number ties it to yours.</p></div>
<p class="noprint"><button type="button" id="pb" onclick="(b=>{const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&amp;&amp;navigator.maxTouchPoints>1),app=navigator.standalone===true||(window.matchMedia&amp;&amp;matchMedia('(display-mode: standalone)').matches);if(ios&amp;&amp;app&amp;&amp;location.hostname!=='${PRINT_HOST}'){location.href='https://${PRINT_HOST}'+location.pathname+location.search}else print()})(this)">Print or save as PDF</button> <button type="button" class="share" data-text="${esc(shareText)}" data-url="${esc(d.links.page)}" onclick="(async b=>{const x={title:'Local Signals',text:b.dataset.text,url:b.dataset.url};try{if(navigator.share){await navigator.share(x);return}await navigator.clipboard.writeText(x.text+' '+x.url);b.textContent='Link copied'}catch(e){if(e&&e.name!=='AbortError'){b.textContent='Copy failed - use the address bar'}}})(this)">Share</button> &nbsp; <a rel="nofollow noopener" target="_blank" href="${esc(d.links.csv)}">Download the readings (CSV)</a>, <a rel="nofollow noopener" target="_blank" href="${esc(d.links.json)}">JSON</a>, <a href="${origin}/evidence">Another record</a></p>
<div id="pn" class="noprint card" style="display:none"><b>To print:</b> tap the <b>Share icon</b> in the bar at the bottom of your screen (the square with an arrow), then <b>Print</b> (or <b>Save to Files</b> for a PDF). Tap <b>X</b> at the top to go back to Local Signals.</div>
<script>if(location.hostname==='${PRINT_HOST}'&&(/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))){var n=document.getElementById('pn'),pb=document.getElementById('pb');n.style.display='block';n.style.borderLeft='4px solid #14213D';if(pb)pb.style.display='none'}</script>
${live ? `<p class="sub"><b>This range includes today</b>, so the record changes as new readings arrive. A record for past days stays the same${d.range.from <= yday ? ` - for an insurance claim or other proof, use <a href="${esc(base)}?from=${d.range.from}&amp;to=${yday}">this record through ${esc(mdDate(yday + "T12:00:00Z"))}</a>` : ""}.</p>` : ""}
<h2>Summary</h2><table class="ev">
${row("Outages", `${fmtN(s.outages)} <span class="src">(${esc(d.outage_means)})</span>`)}
${row("Time with an outage, in all", dur(s.hours_out))}
${s.longest ? row("Longest", `${dur(s.longest.hours)}, from ${esc(mdWhen(s.longest.start))}`) : ""}
${row("Most customers out at once", s.worst && s.worst.outages ? `${fmtN(s.worst.outages)}${county ? " (" + esc(s.worst.percent) + "% of " + fmtN(s.customers) + ")" : ""}, ${esc(mdWhen(s.worst.ts))}` : "0")}
${row("Readings", `${fmtN(d.readings)} of ${fmtN(d.expected_readings)} expected, one every 15 minutes (${esc(d.coverage_pct)}%)`)}
${d.before_archive ? row("Before the archive", `Local Signals' archive began ${esc(mdWhen(d.before_archive.archive_began))} - this record has no readings for the ${esc(dur(d.before_archive.hours))} before that`) : ""}
${row("Gaps with no reading", d.gaps.count ? `${fmtN(d.gaps.count)} gap${d.gaps.count === 1 ? "" : "s"}, ${dur(d.gaps.hours)} in all (listed below)` : "none")}
${row("First and last reading", d.first_reading ? `${esc(mdWhen(d.first_reading))}, ${esc(mdWhen(d.last_reading))}` : "none in this range")}
</table>
<h2>Outages</h2>${outs.length ? `<table><tr><th>Started (first reading out)</th><th>Last reading out</th><th>Lasted, about</th><th>Most out</th></tr>${outs.map(e => `<tr><td>${esc(noYr(e.start))}${oneLink(e)}</td><td>${esc(noYr(e.end))}</td><td style="white-space:nowrap">${dur(e.hours)}${staleTag(e)}</td><td>${fmtN(e.peak)}${county ? " (" + esc(e.peak_percent) + "%)" : ""}</td></tr>`).join("")}</table>${staleNote(outs)}${d.outages.length > outs.length ? `<p class="src">The latest ${outs.length} of ${fmtN(d.outages.length)} are shown; the CSV has every reading.</p>` : ""}` : `<p class="sub">No outages in the readings for this range.</p>`}
${d.gaps.count ? `<h2>Gaps</h2><p class="src">No reading was kept for these stretches, so this record says nothing about them either way.</p><table><tr><th>From</th><th>To</th><th>Length</th></tr>${d.gaps.list.map(g => `<tr><td>${esc(noYr(g.from))}</td><td>${esc(noYr(g.to))}</td><td>${dur(g.hours)}</td></tr>`).join("")}</table>` : ""}
<h2>Source</h2><div class="card"><p style="margin:0">${esc(d.source.name)}, published by the State of Maryland: <a href="${esc(d.source.page)}">${esc(d.source.page)}</a>. Data from ${esc(d.source.data_from)}; the utilities report their outage counts to the State.</p><p class="src">${esc(d.source.archive)} ${esc(d.source.credit)}.</p></div>
<h2>Fingerprint</h2><div class="card"><p style="margin:0">SHA-256 of the CSV download, byte for byte:</p><p class="fp">${esc(d.fingerprint.value)}</p>
<p class="src">To check a downloaded copy: Windows <code>certutil -hashfile file.csv SHA256</code>, Mac or Linux <code>shasum -a 256 file.csv</code>. The same value means the readings are unchanged.</p></div>
<h2>How to cite</h2><div class="card cite">${esc(d.citation)}</div>
<h2>What this record does and doesn't show</h2><ul class="steps">${d.limits.map(t => `<li>${esc(t)}</li>`).join("")}</ul>`, null, { desc: shareText, url: d.links.page });
}
function evidenceAsk(origin, msg, pre = "") {
  const today = mdDay(Date.now()), preZip = isZip(pre) ? pre : "", preCo = /^county\/([a-z-]+)$/.exec(pre) ? pre.slice(7) : "";
  return page(origin, "Power outage records - Local Signals", `<h1>Power outage records</h1>
<p class="sub">A printable record of what the State of Maryland's outage feed reported for a ZIP code or county over up to ${MAX_DAYS} days - with the source, any gaps, a fingerprint anyone can check, and a citation. For an insurance claim, a complaint or a report.</p>
${msg ? `<p class="sub" style="color:var(--bad)">${esc(msg)}</p>` : ""}

<div class="card"><form class="recform" action="${origin}/evidence" method="get">
<label>ZIP code <input name="zip" inputmode="numeric" pattern="2[01][0-9]{3}" placeholder="21201"${preZip ? ` value="${preZip}"` : ""}></label>
<p class="or">or</p>
<label>County <select name="county"><option value="">Choose a county</option>${COUNTIES.map(c => `<option value="${c.slug}"${c.slug === preCo ? " selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
<div class="two"><label>From <input type="date" name="from" max="${today}"></label><label>To <input type="date" name="to" max="${today}"></label></div>
<button>Make the record</button><p class="src" style="margin:0">Leave the dates empty for the last 30 days.</p></form></div>`, null);
}
const historyBox = (origin, c) => `<div class="card"><b>Outage history</b>: how often ${esc(c.name)} loses power, and for how long: <a href="${origin}/history/county/${c.slug}">county history</a>
<form class="recform" action="${origin}/history" method="get" style="margin-top:12px"><label>Or a ZIP code <input name="zip" inputmode="numeric" pattern="2[01][0-9]{3}" placeholder="ZIP" required></label><button>Show its history</button></form></div>`;
function alertsPage(origin, env) {
  // (Dec 12, owner: his wife found it "too simple" and "didn't really know what the page was for" -> "yes" to the redesign) the benefit
  // first, a sample of what arrives (the real wording, alerts.js), who it's for, then one place box and a choice of phone or email;
  // frost moves to the bottom for gardeners. A browser that can't do phone alerts says so plainly and switches to email.
  const on = !!(env && env.DB && env.VAPID_JWK), em = emailOn(env);
  const css = `<style>.al-demo{background:#1b1b1b;border-radius:18px;padding:12px;max-width:380px;margin:14px 0}.nt{display:flex;gap:10px;align-items:flex-start;background:var(--band);border-radius:12px;padding:10px 12px;margin:6px 0}
.nt .ic{width:30px;height:30px;border-radius:7px;background:#1a4480;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;flex:none}.nt div{flex:1;min-width:0}.nt b{display:block;font-size:15px}.nt small{color:var(--soft);font-size:14px}.nt i{font-style:normal;color:var(--mute);font-size:12px}
.al-who{list-style:none;padding:0;margin:8px 0 18px;display:grid;gap:8px}.al-who li{display:flex;gap:10px;align-items:flex-start}.al-who span{flex:none;width:28px;height:28px;border-radius:50%;background:var(--tint);color:var(--link);display:flex;align-items:center;justify-content:center;font-weight:800}
.al-box{background:var(--tint);border:1px solid var(--tintline);border-radius:8px;padding:16px}.al-box label{display:block;font-weight:700;margin:0 0 6px}.al-box input{width:100%;font:inherit;font-size:17px;padding:10px 12px;border:2px solid var(--link);border-radius:6px;min-height:48px;box-sizing:border-box;background:var(--bg)}
.al-how{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 10px}.al-how button{font:inherit;font-weight:700;background:var(--bg);color:var(--link);border:2px solid var(--link);border-radius:6px;padding:8px 14px;min-height:44px;cursor:pointer}.al-how button[aria-pressed=true]{background:#1a4480;color:#fff}
.al-go{font:inherit;font-weight:700;font-size:17px;background:#1a4480;color:#fff;border:0;border-radius:6px;padding:10px 20px;min-height:48px;cursor:pointer;margin-top:10px}</style>`;
  const body = `${css}<h1>Power outage alerts</h1>
<p class="sub">Know the moment your fridge, freezer or home office loses power, and when it's back. Even when you're not home.</p>
<div class="al-demo" aria-label="An example of the alerts"><div class="nt"><span class="ic" aria-hidden="true">!</span><div><b>Power out - ZIP 21201</b><small>340 customers without power in ZIP 21201.</small></div><i>6:12 PM</i></div>
<div class="nt"><span class="ic" aria-hidden="true">&#10003;</span><div><b>Power back - ZIP 21201</b><small>Out about 2 hours.</small></div><i>8:27 PM</i></div></div>
<p class="src" style="margin-top:-6px">An example. One when it goes out, one if it's still out after an hour, one when it's back.</p>
<h2>Who it's for</h2>
<ul class="al-who"><li><span aria-hidden="true">1</span><div>Food in a fridge or deep freezer: know when the clock starts, and keep the doors shut.</div></li>
<li><span aria-hidden="true">2</span><div>Someone works from home and needs the internet.</div></li>
<li><span aria-hidden="true">3</span><div>You're away, and something at home needs power - a sump pump, pets.</div></li>
<li><span aria-hidden="true">4</span><div>A parent or relative who lives alone, a rental or a second home.</div></li>
<li><span aria-hidden="true">5</span><div>Someone at home depends on medical equipment.</div></li></ul>
${on || em ? `<div class="al-box"><label for="al-places">Your ZIP code or county (up to ${MAX_PLACES})</label><input id="al-places" placeholder="e.g. 21201, Baltimore City" autocomplete="postal-code">
<div class="al-how" role="group" aria-label="How to tell you">${on ? `<button type="button" id="how-phone" aria-pressed="true">Phone notification</button>` : ""}${em ? `<button type="button" id="how-email" aria-pressed="${on ? "false" : "true"}">Email</button>` : ""}</div>
${on ? `<div id="al-phone"><div id="al-ios" style="display:none"><b>On iPhone, one step first:</b><ul class="steps"><li>Open this page in <b>Safari</b>, tap the Share button, then <b>Add to Home Screen</b>.</li><li>Open <b>Local Signals</b> from your Home Screen and come back to this page.</li></ul><p class="src">iPhones only let a site send notifications once it's on the Home Screen (iOS 16.4 or newer). Or choose Email.</p></div>
<div id="al-form"><button class="al-go" id="al-go">Alert me on this phone</button></div><p id="al-msg" class="src" style="margin-top:8px" role="status"></p>
<div id="al-now" style="display:none;margin-top:8px"><b>Watching:</b> <span id="al-list"></span>, <a href="#" id="al-stop">Stop alerts</a></div></div>` : ""}
${em ? `<div id="al-email"${on ? ' style="display:none"' : ""}><form id="em-form"><label for="em-addr" style="font-weight:700">Your email</label><input id="em-addr" type="email" autocomplete="email" required><input id="em-web" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true"><button class="al-go">Email me</button></form>
<p id="em-msg" class="src" style="margin-top:8px" role="status"></p></div>` : ""}
<p class="src" style="margin:12px 0 0">Stop anytime. Local Signals keeps only your phone's notification address or your email, and the places you picked - nothing else, never shared.</p></div>
<script>(function(){var P=document.getElementById("how-phone"),E=document.getElementById("how-email"),pp=document.getElementById("al-phone"),pe=document.getElementById("al-email");
function pick(w){if(P){P.setAttribute("aria-pressed",w==="phone");pp.style.display=w==="phone"?"":"none"}if(E){E.setAttribute("aria-pressed",w==="email");pe.style.display=w==="email"?"":"none"}}
window.alUseEmail=function(why){if(!E)return;pick("email");var m=document.getElementById("em-msg");if(m&&why)m.textContent=why};if(P)P.addEventListener("click",function(){pick("phone")});if(E)E.addEventListener("click",function(){pick("email")});
var f=document.getElementById("em-form");if(f){var m=document.getElementById("em-msg");f.addEventListener("submit",function(e){e.preventDefault();var pl=document.getElementById("al-places").value;if(!pl.trim()){m.textContent="Type a ZIP code or a county first.";return}m.textContent="Saving...";
fetch("/alerts/email",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:document.getElementById("em-addr").value,places:pl,website:document.getElementById("em-web").value})})
.then(function(r){return r.json()}).then(function(j){m.textContent=j.error||"Check your email - we sent you a link to tap. Not there in a minute? Look in spam."}).catch(function(){m.textContent="Not saved - please try again."})})}})()</script>
${on ? `<script>${PAGE_JS(origin, publicKey(env.VAPID_JWK))}</script>` : ""}` : `<div class="card">Alerts aren't switched on yet - check back soon.</div>`}
${em ? `<details class="card" id="frost" style="margin-top:22px"><summary><b>For gardeners: a frost heads-up</b></summary><p>One email the afternoon before the first frost of fall, and before any late spring frost (a night of 36°F or colder after a week or more without one) - not every cold winter night. Each says how cold and what to cover or bring in.</p>
<form id="fr-form"><label style="flex:1 1 220px">Your email <input id="fr-addr" type="email" autocomplete="email" required style="width:100%"></label>
<label style="flex:1 1 220px">ZIP codes or counties <input id="fr-places" required style="width:100%" placeholder="e.g. 21201, Baltimore City"></label><input id="fr-web" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true"><button>Email me before frost</button></form>
<p id="fr-msg" class="src" style="margin-top:8px" role="status"></p></details>
<script>(function(){if(location.hash==="#frost")document.getElementById("frost").open=true;var f=document.getElementById("fr-form"),m=document.getElementById("fr-msg");f.addEventListener("submit",function(e){e.preventDefault();m.textContent="Saving...";
fetch("/alerts/frost",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:document.getElementById("fr-addr").value,places:document.getElementById("fr-places").value,website:document.getElementById("fr-web").value})})
.then(function(r){return r.json()}).then(function(j){m.textContent=j.error||"Check your email - we sent you a link to tap. Not there in a minute? Look in spam."}).catch(function(){m.textContent="Not saved - please try again."})})})()</script>` : ""}
<script>(function(){var q=new URLSearchParams(location.search),z=(q.get("places")||q.get("zip")||"").split(",").filter(function(x){return /^2[01]\d{3}$/.test(x)}).slice(0,5).join(", ");if(!z)return;
["al-places","fr-places"].forEach(function(id){var i=document.getElementById(id);if(i&&!i.value)i.value=z})})()</script>`;
  const r = page(origin, "Outage alerts - Local Signals", body, null);
  return new Response(r.body, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
function historyAsk(origin, zip) {
  return page(origin, "Outage history - Local Signals", `<h1>Power outage history</h1><p class="sub">How often a Maryland ZIP code loses power, and for how long.</p>
${zip ? `<p class="sub">"${esc(zip)}" isn't a Maryland ZIP code - they start 206-219.</p>` : ""}
<div class="card"><form class="recform" action="${origin}/history" method="get"><label>ZIP code <input name="zip" inputmode="numeric" pattern="2[01][0-9]{3}" placeholder="21201" required></label><button>Show history</button></form></div>
<h2>By county</h2><p>${COUNTIES.map(c => `<a href="${origin}/history/county/${c.slug}">${esc(c.name)}</a>`).join(", ")}</p>`, null);
}
function accessPage(origin, zip, error, code = 200, thanks = false) {
  const body = thanks ? `<h1>Thanks</h1><p class="sub">We'll let you know when the full history is available. Your email is used only for that.</p><p><a href="${origin}/">Back to Maryland</a></p>`
    : `<h1>Get access</h1><p class="sub">The full outage history for every Maryland ZIP code and county, as a download or an API.</p>${error ? `<p class="sub" style="color:var(--bad)">${esc(error)}</p>` : ""}${signupCard(origin, isZip(zip) ? zip : "")}`;
  const r = page(origin, "Get access - Local Signals", body, null);
  return new Response(r.body, { status: code, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
// (Nov 27, owner: "the 'for agents' nav menu opens a txt file on screen") a page for people setting up an agent; llms.txt stays for agents
// (Dec 9, owner: "check out how resend has a 'setup with your agent' option!") a prompt to paste into an AI assistant, with a Copy button
const COPY_JS = `<script>document.querySelectorAll("[data-copy]").forEach(function(b){b.addEventListener("click",function(){var t=document.getElementById(b.dataset.copy);
(navigator.clipboard?navigator.clipboard.writeText(t.value):Promise.reject()).then(function(){b.textContent="Copied"},function(){t.select();document.execCommand("copy");b.textContent="Copied"});setTimeout(function(){b.textContent="Copy prompt"},2500)})})</script>`;
const promptBox = (id, text, rows = 6) => `<textarea id="${id}" readonly rows="${rows}" style="width:100%;font:13px/1.4 ui-monospace,monospace" onclick="this.select()">${esc(text)}</textarea>
<button type="button" data-copy="${id}" style="font:inherit;font-weight:700;min-height:44px;padding:0 18px;border-radius:6px;border:2px solid var(--link);background:#1a4480;color:#fff;cursor:pointer;margin-top:6px">Copy prompt</button>`;
export const agentPrompt = origin => `Connect to Local Signals, a free Maryland power outage service (public data, no key).
Add this remote MCP server: ${origin}/mcp (Streamable HTTP).
When I ask whether the power is out somewhere in Maryland, how long outages there usually last, or what to do, use its tools: get_signals for a county, get_zip for a ZIP code, get_advice for what to do.
The places I care about: [your ZIP codes or counties].`;
export const embedPrompt = code => `Add this Local Signals power card to my website: [where - e.g. the sidebar of the home page].
It's an iframe that shows live power outage status nearby and updates on its own. Keep the code exactly as it is (don't change the src), let it be up to 420px wide and 210px tall, and don't put it inside anything that hides overflow.
${code}`;
function agentsPage(origin, snap) {
  const tools = TOOLS.map(t => `<div class="card"><b><code>${esc(t.name)}</code></b>${Object.keys(t.inputSchema.properties || {}).length ? " (" + Object.keys(t.inputSchema.properties).map(esc).join(", ") + ")" : ""} - ${esc(t.description)}</div>`).join("");
  return page(origin, "For agents - Local Signals", `<h1>For agents</h1>
<p class="sub">Local Signals answers AI agents and apps the same way it answers people: public data, sources linked, nothing about the asker kept.</p>
<h2>Set up with your assistant</h2><div class="card"><p style="margin:0 0 8px">Paste this into Claude, ChatGPT or another assistant that can add connectors, and fill in your places:</p>${promptBox("ap", agentPrompt(origin), 6)}</div>
<h2>MCP</h2><div class="card">Endpoint (Streamable HTTP, no key): <code>${origin}/mcp</code><br>Add it as a remote MCP server in your agent or app.</div>
<h2>Tools</h2>${tools}
<h2>JSON</h2><div class="card"><a href="${origin}/api/signals?county=montgomery">/api/signals?county=montgomery</a> - one county's signals, status and what to do<br>
<a href="${origin}/api/zip?zip=21201">/api/zip?zip=21201</a> - customers without power in one ZIP code<br>
<a href="${origin}/api/counties">/api/counties</a> - every county's share without power<br>
<a href="${origin}/api/outages?county=montgomery&min=100">/api/outages?county=montgomery&amp;min=100</a> - places with at least that many out, towns added up<br>
<a href="${origin}/data">/data</a> - free CSV downloads<br>Times are Maryland time (America/New_York), written YYYY-MM-DDTHH:MM.</div>
<h2>Pages</h2><div class="card"><code>/county/&lt;name&gt;</code> (e.g. <a href="${origin}/county/prince-georges">/county/prince-georges</a>), <code>/zip?zip=&lt;zip&gt;</code>, a plain-text summary for agents: <a href="${origin}/llms.txt">llms.txt</a></div>${COPY_JS}`, snap);
}
function aboutPage(origin, snap) {
  return page(origin, "About Local Signals", `<h1>About &amp; sources</h1>
<p>Local Signals puts Maryland's public signals in one place, with plain advice. It reads these sources and links back to each:</p>
<div class="card"><b>Power outages</b>: ${esc(SRC.outages.name)}. The utilities send their numbers every 15 minutes; counties and ZIP codes. <a href="${SRC.outages.page}">State outage map</a>. Data: State of Maryland.</div>
<div class="card"><b>Washington, DC power outages</b>: Pepco's outages by ZIP code, published by DC GIS and read every 15 minutes. If DC's feed stops, the last good numbers stay up with their age. ${esc(SRC.dc.credit)}. To report an outage, call Pepco: <a href="tel:18777372662">1-877-737-2662</a>.</div>
<div class="card"><b>Weather alerts</b>: National Weather Service warnings, watches and advisories, by county. <a href="https://www.weather.gov/">weather.gov</a></div>
<div class="card"><b>Flood heads-up</b>: NOAA National Water Prediction Service river forecasts (public domain), read every 6 hours. When a Maryland river gauge is forecast to reach minor flood stage or higher within the next 3 days, its county's pages show which river, when and how high, with what to do; it goes away when the forecast drops. <a href="https://water.noaa.gov/">water.noaa.gov</a></div>
<div class="card"><b>Water notices</b>: WSSC Water's live notices (Montgomery and Prince George's). <a href="${SRC.water.page}">wsscwater.com/news</a></div>
<div class="card"><b>Water main break heads-up</b>: the Potomac's water temperature near Washington, DC (USGS gauge 01646500, public domain), read every 6 hours. WSSC Water says water main breaks rise a few days after the river hits a new low for the season (since Oct 1); when it does, Montgomery and Prince George's pages say so for 5 days. Local Signals' own break records check how often that holds. <a href="https://waterdata.usgs.gov/monitoring-location/USGS-01646500/">USGS gauge</a></div>
<div class="card"><b>Water main breaks</b>: WSSC Water's public map of reported water main breaks and leaks (Montgomery and Prince George's), read every 30 minutes since Dec 6, 2026. WSSC shows only what's open and about 4 weeks of finished repairs; Local Signals keeps the history - each work order's ZIP code, kind (main break or leak) and when it was reported and fixed. Never the address, and none of the names or account numbers in WSSC's data. WSSC states no license for the map; if WSSC objects, Local Signals will stop. <a href="${WSSC_MAP}">WSSC's map</a></div>
<div class="card"><b>Grid alerts</b>: PJM, the regional grid operator: its official emergency postings for Maryland's areas (hot and cold weather alerts, power running short, calls to cut use, rolling outages), read every 15 minutes since Dec 29, 2026, each kept. <a href="https://emergencyprocedures.pjm.com/">PJM Emergency Procedures</a></div>
<p><b>Be ready:</b> <a href="${origin}/ready">how much backup power would you need?</a></p>
<h2>Support</h2>
<p>Local Signals is independent and free. If it helped you, you can <a href="${SUPPORT_URL}">chip in on Buy Me a Coffee</a> toward hosting and new features. Buy Me a Coffee handles the payment; Local Signals never sees it. Local Signals isn't a charity, so gifts aren't tax-deductible.</p>
<p>The <a href="${origin}/ready">Be ready</a> page suggests a few power stations, each marked Paid link. ${hasAmazon() ? ASSOCIATE_NOTE + " " : ""}Picks are chosen for fit, never commission, and always come after the outage status and the free steps.</p>
<p><b>How Local Signals is paid for.</b> Local Signals is free. It's paid for by clearly labeled links to backup power gear, by labeled county sponsors on Be ready (<a href="${origin}/sponsor">sponsor your county</a>), and by readers who chip in. Those never affect the data: outage numbers, reliability ranks, the news and the summaries are the same whether anything earns or not, and the free steps always come before anything to buy.</p>
<p>The advice is general - follow your utility's and emergency officials' instructions first. In an emergency call 911.</p>
<p>Privacy: Local Signals counts what was asked - which county, which tool or page, which kind of agent - never who. No IP addresses, no accounts, and a ZIP code is kept only as its first 3 digits. A page view counts once your browser has shown the page for 2 seconds (it sends the page's kind and place, nothing else). To count how many different people visit, your browser remembers on your own device the last day it was counted, and the first view each day says only "new" or "back" - nothing that tells us who you are. Two exceptions, both optional: the <a href="${origin}/access">get access</a> form keeps the email you give it, only to reply to you; <a href="${origin}/alerts">outage alerts</a> keep your phone's notification address and the places you picked, only to send the alerts - "Stop alerts" deletes them.</p>`, snap);
}
const llms = origin => `# Local Signals - Local Outage Guidance\n> Local outage guidance for a Maryland county or ZIP code: power outages, weather alerts, water notices and grid alerts right now - each with what to do, its source and link. Public data, Maryland only.\n\n## For agents\n- MCP (Streamable HTTP, no key): ${origin}/mcp - tools: get_signals(county), get_zip(zip), list_counties(), get_advice(event), get_zip_history(zip), get_county_history(county), get_outage_record(zip or county, from, to)\n- JSON: ${origin}/api/signals?county=montgomery, ${origin}/api/zip?zip=21201, ${origin}/api/counties, ${origin}/api/history?zip=21201, ${origin}/api/history?county=montgomery\n- Pages: ${origin}/county/<slug> (e.g. ${origin}/county/prince-georges), ${origin}/zip?zip=21201, outage history: ${origin}/history/21201, ${origin}/history/county/montgomery, reliability compared: ${origin}/reliability (JSON ${origin}/api/reliability?zip=21201), citable outage records (page, CSV, JSON): ${origin}/evidence/21201?from=YYYY-MM-DD&to=YYYY-MM-DD&format=csv|json\n\n## Counties\n${COUNTIES.map(c => `- ${c.name}: ${origin}/county/${c.slug}`).join("\n")}\n`;

// (Dec 9, owner: "yes") every logged page gets a small script: once the page has been visible for 2 seconds, the browser sends
// /api/seen with the page's kind and place. That's the real page view; a fetch that never runs the page is something automatic.
export function seenScript(row) {
  const d = JSON.stringify({ t: row.tool || "", c: row.county || "", z: row.zip ? String(row.zip).slice(0, 5) : "" }).replace(/</g, "\\u003c");
  // (Dec 13, owner: "Yes") unique visitors without identifying anyone: the browser keeps, for itself only, the last day it was
  // counted (localStorage "ls_day", its own date). The first view of a new day says "new" (never counted before) or "back";
  // every other view says nothing. Nothing about the person leaves the browser - only that one word.
  return `<script>(function(){var d=${d},sent=0,t;function go(){if(sent||document.visibilityState!=="visible")return;clearTimeout(t);` +
    `t=setTimeout(function(){if(sent||document.visibilityState!=="visible")return;sent=1;try{var n=new Date(),k=n.getFullYear()+"-"+(n.getMonth()+1)+"-"+n.getDate(),l=localStorage.getItem("ls_day");if(l!==k){localStorage.setItem("ls_day",k);d.v=l?"back":"new"}}catch(e){}` +
    `try{navigator.sendBeacon("/api/seen",JSON.stringify(d))}catch(e){}},2000)}` +
    `document.addEventListener("visibilitychange",function(){clearTimeout(t);go()});go()})()</script>`;
}
// (Dec 10, Search Console: "Duplicate without user-selected canonical") every page names its one real address: localsignals.org +
// the path, no query (?ref=, ?zip= on /ready, the old workers.dev host and the print host all point at the same page)
// (Dec 14, a tester via the owner) the menu shows where you are: the link for the current section is bold and underlined,
// and carries aria-current="page" for screen readers
export const NAV_OF = path => path === "/" ? "/" : ["/alerts", "/sayit", "/evidence", "/about", "/agents"].find(p => path === p || path.startsWith(p + "/")) || null;
export function markNav(html, path) {
  const cur = NAV_OF(path); if (!cur) return html;
  return html.replace(/<nav>[\s\S]*?<\/nav>/, nav => nav.replace(new RegExp(`(<a href="[^"]*?${cur === "/" ? "/" : cur.replace(/\//g, "\\/")}")>`), '$1 aria-current="page">'));
}
export async function withCanonical(res, request) {
  if (!res || res.status !== 200 || !/text\/html/.test(res.headers.get("content-type") || "")) return res;
  const html = await res.text(), path = new URL(request.url).pathname.replace(/\/+$/, "") || "/";
  const tag = `<link rel="canonical" href="${SITE}${path === "/" ? "/" : path}">`, h = new Headers(res.headers); h.delete("content-length");
  return new Response(markNav(/rel="canonical"/.test(html) ? html : html.replace(/<head>/, "<head>" + tag), path), { status: res.status, headers: h });
}
export async function withSeen(res, row) {
  if (!res || res.status !== 200 || !/text\/html/.test(res.headers.get("content-type") || "")) return res;
  const html = await res.text(), s = seenScript(row);
  const h = new Headers(res.headers); h.delete("content-length");
  return new Response(html.includes("</body>") ? html.replace(/<\/body>(?![\s\S]*<\/body>)/, s + "</body>") : html + s, { status: res.status, headers: h });
}

const handler = {
  // (Dec 3) hourly: keep every reading of the state's outage feeds, which only hold 3 weeks (src/archive.js)
  async scheduled(event, env, ctx, fetcher) {
    // (Dec 4) every 15 minutes: outage alerts from the live feed; at :17 each hour: the archive pull (src/archive.js)
    if (event && event.cron === "*/15 * * * *") {
      ctx.waitUntil(fetchAll(fetcher || fetch, { appToken: env && env.SOCRATA_TOKEN || "", dc: () => collectDc(env, { fetcher: fetcher || fetch }) }).then(async snap => { await alertCheck(env, snap); await emailCheck(env, snap).catch(() => null); }));   // (Dec 9) and by email
      // (Dec 29, owner: "Add grid warnings") PJM's official emergency postings, every 15 minutes (src/grid_ep.js)
      if (env && env.DB) ctx.waitUntil(pollGrid(env, { fetcher: fetcher || fetch }).then(r => env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'grid', 'ok', ?)").bind(new Date().toISOString().slice(0, 19) + "Z", JSON.stringify(r)).run())
        .catch(e => env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'grid', 'error', ?)").bind(new Date().toISOString().slice(0, 19) + "Z", String(e && e.message || e).slice(0, 200)).run().catch(() => null)));
      // (Dec 6, owner: "yes") WSSC's break map, every 30 minutes
      if (new Date(event.scheduledTime || Date.now()).getUTCMinutes() % 30 < 15 && env && env.DB)
        ctx.waitUntil(collectWater(env, { fetcher: fetcher || fetch }).catch(e => env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'water', 'error', ?)")
          .bind(new Date().toISOString().slice(0, 19) + "Z", String(e && e.message || e).slice(0, 200)).run().catch(() => null)));
    }
    // (Dec 4, owner: "Yes") once a day after the 10 UTC pull: outage events and each place's reliability numbers (src/reliability.js)
    else {
      if (env && env.DB) ctx.waitUntil(purgeQuotes(env).catch(() => 0));
      // (Dec 13, owner: "yes that's right") sponsor outreach: approved installers, weekdays 9-4 Maryland time, a few a day (src/outreach.js)
      if (env && env.DB) ctx.waitUntil(outreachCheck(env, SITE, event && event.scheduledTime || Date.now(), fetcher || fetch).catch(e => env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'outreach', 'error', ?)")
        .bind(new Date().toISOString().slice(0, 19) + "Z", String(e && e.message || e).slice(0, 200)).run().catch(() => null)));
      // (Dec 10, owner: "start potholes layer") open pothole reports every 3 hours (src/potholes.js)
      if (env && env.DB)
        ctx.waitUntil((async () => (new Date(event && event.scheduledTime || Date.now()).getUTCHours() % 3 === 2 || !(await env.DB.prepare("SELECT 1 x FROM potholes LIMIT 1").first()))
          ? collectPotholes(env, { fetcher: fetcher || fetch, appToken: env.SOCRATA_TOKEN || "" }) : null)().catch(e => env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'potholes', 'error', ?)")
          .bind(new Date().toISOString().slice(0, 19) + "Z", String(e && e.message || e).slice(0, 200)).run().catch(() => null)));
      // (Dec 10, owner: "yes") today's numbers for The Local Signal's records and "usual" (src/nuggets.js)
      if (env && env.DB) ctx.waitUntil(recordDay(env).catch(() => null));
      // (Dec 10, owner: "yes on the subscription") frost heads-up emails, at 3 PM Maryland time (src/frost.js)
      if (env && env.DB) ctx.waitUntil(frostCheck(env).catch(e => env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'frost', 'error', ?)")
        .bind(new Date().toISOString().slice(0, 19) + "Z", String(e && e.message || e).slice(0, 200)).run().catch(() => null)));
      // (Dec 9, owner: "yes yes") Maryland's monthly electricity price from EIA, once a day at 11 UTC (src/prices.js)
      if (PRICES_COLLECT && env && env.DB && env.EIA_KEY)   // ...and the first hour after the key is set, while the table is still empty (Dec 28: retired)
        ctx.waitUntil((async () => (new Date(event && event.scheduledTime || Date.now()).getUTCHours() === 11 || !(await env.DB.prepare("SELECT 1 x FROM energy_price LIMIT 1").first()))
          ? collectPrices(env, { fetcher: fetcher || fetch }) : null)().catch(e => env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'prices', 'error', ?)")
          .bind(new Date().toISOString().slice(0, 19) + "Z", String(e && e.message || e).slice(0, 200)).run().catch(() => null)));   // (Dec 9) quote requests are kept 90 days, then deleted
      // (Dec 6, owner: "yes") the Potomac's temperature every 6 hours, for the water main break heads-up (src/river.js)
      if (env && env.DB)
        ctx.waitUntil((async () => (new Date(event && event.scheduledTime || Date.now()).getUTCHours() % 6 === 1 || !(await env.DB.prepare("SELECT 1 x FROM river_day LIMIT 1").first()))
          ? updateRiver(env, { fetcher: fetcher || fetch }) : null)().catch(e => env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'river', 'error', ?)")
          .bind(new Date().toISOString().slice(0, 19) + "Z", String(e && e.message || e).slice(0, 200)).run().catch(() => null)));
      // (Dec 30, owner: "Yes - minor flood stage or higher forecast in the next 3 days") NOAA's river forecasts every 6 hours (src/flood.js)
      if (env && env.DB)
        ctx.waitUntil((async () => (new Date(event && event.scheduledTime || Date.now()).getUTCHours() % 6 === 5 || !(await env.DB.prepare("SELECT 1 x FROM collector_runs WHERE name = 'flood' LIMIT 1").first()))
          ? updateFlood(env, { fetcher: fetcher || fetch }) : null)().catch(e => env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'flood', 'error', ?)")
          .bind(new Date().toISOString().slice(0, 19) + "Z", String(e && e.message || e).slice(0, 200)).run().catch(() => null)));
      // (Dec 6, owner: "start forecast recording") each county's forecast gusts, ice and snow every 6 hours, kept for later (src/forecast.js)
      if (env && env.DB)
        ctx.waitUntil((async () => (new Date(event && event.scheduledTime || Date.now()).getUTCHours() % 6 === 3 || !(await env.DB.prepare("SELECT 1 x FROM forecast_day LIMIT 1").first()))
          ? updateForecast(env, { fetcher: fetcher || fetch }) : null)().catch(e => env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'forecast', 'error', ?)")
          .bind(new Date().toISOString().slice(0, 19) + "Z", String(e && e.message || e).slice(0, 200)).run().catch(() => null)));
      // (Dec 14, owner: "start sky and temp archive") each county's sky and temperature every hour (src/forecast.js updateSky)
      if (env && env.DB)
        ctx.waitUntil(updateSky(env, { fetcher: fetcher || fetch }).catch(e => env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'sky', 'error', ?)")
          .bind(new Date().toISOString().slice(0, 19) + "Z", String(e && e.message || e).slice(0, 200)).run().catch(() => null)));
      ctx.waitUntil(collect(env, { fetcher: fetcher || fetch }).then(async r => { if (new Date().getUTCHours() === 10) await reliabilityDaily(env).catch(() => null); else await eventsHourly(env).catch(() => null); return r; }));
    }
  },
  async fetch(request, env, ctx, fetcher) {
    // (Dec 11, owner: "yes proceed") a page that crashes is counted (page and error only) and the visitor gets a plain page, not Cloudflare's
    try {
      const meta = {};
      const res = await withCanonical(await handler.route(request, env, ctx, fetcher, meta), request);
      return meta.page ? withSeen(res, meta.page) : res;
    } catch (e) {
      const p = (() => { try { return new URL(request.url).pathname; } catch (x) { return "/"; } })();
      if (env && env.DB && ctx && ctx.waitUntil) ctx.waitUntil(crash(env, p, e));
      return new Response(CRASH_PAGE, { status: 500, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    } finally {
      if (env && env.DB && ctx && ctx.waitUntil) ctx.waitUntil(flush(env));
    }
  },
  async route(request, env, ctx, fetcher, meta) {
    const go = moved(request); if (go) return go;   // (Dec 7) localsignals.org is the one address
    const url = new URL(request.url), path = url.pathname.replace(/\/+$/, "") || "/", origin = originFor(url);
    let snap = null;
    // (Dec 8) the snapshot is kept at the edge for a minute (most page views read it instantly), and each source's last good
    // copy for an hour - a slow feed falls back to it after SOURCE_TIMEOUT_MS instead of holding the page (sources.js)
    const snapFn = async () => (snap = snap || (fetcher ? await fetchAll(fetcher, { timeoutMs: 6000 }) :
      await cachedJson(ctx, `${origin}/__snap`, () => fetchAll(fetch, { lastGood: lastGoodStore(origin, ctx), fallback: archiveFallback(env), appToken: env && env.SOCRATA_TOKEN || "", dc: () => env && env.DB ? readDc(env) : liveDc(), ep: env && env.DB ? () => readGrid(env) : null }),
        v => v.outages && (v.outages.error || v.outages.stale_at) ? 10 : 60)));
    const latestEp = async () => env && env.DB ? cachedJson(ctx, `${origin}/__ep`, async () => ({ v: (await episodes(env, 1))[0] || null }), 900).then(x => x && x.v ? { day: x.v.day, video_id: x.v.video_id || null, title: x.v.title || "" } : null).catch(() => null) : null;   // (Dec 11) for epLine; (Dec 12) the home page's weekly card
    if (path === "/e" && request.method === "POST") return browserError(request, env);   // (Dec 11) browser script errors - errors.js
    if (path === "/mcp") return mcp(request, snapFn, env, ctx);
    if (path === "/stats") return stats(request, env, json);
    if (path === "/health/report") {   // (Dec 9, owner: "how do we keep it auto maintained?") the owner's health report - same key as /stats
      const key = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      if (!env.STATS_KEY || key !== env.STATS_KEY) return json({ error: "not allowed" }, 403);
      if (!env.DB) return json({ error: "no database bound" }, 500);
      return noStore(json(await health(env)));
    }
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
    let ua = agentOf(request.headers.get("user-agent"));
    if (/ls_owner=/.test(request.headers.get("cookie") || "") && await isOwner(request, env)) ua = OWNER_UA;   // (Dec 5) the owner's own browser
    // (Dec 8, owner: "Yes") page and API views from a visitor going faster than a person are logged as automatic (log.js burstCheck)
    let burst = null;
    const log = row => {
      if (row.kind === "page" && meta) meta.page = row;   // (Dec 9) the page's beacon says the same thing (withSeen)
      if ((row.kind !== "page" && row.kind !== "api") || ua === OWNER_UA || ua === SELF_UA) return logCall(env, ctx, { ua, ...row });
      burst = burst || burstCheck(request, origin, ctx);
      const p = burst.then(b => logCall(env, ctx, { ua: b ? BURST_UA : ua, ...row }));
      if (ctx && ctx.waitUntil) ctx.waitUntil(p);
    };
    // (Dec 6) visits from Local Signals Weekly's link (?ref=weekly) are counted on their own - the place's name only, nothing about the visitor
    { const ref = (url.searchParams.get("ref") || "").replace(/[^a-z0-9_-]/gi, "").slice(0, 20); if (ref && request.method === "GET") log({ kind: "ref", tool: ref }); }
    // (Dec 5, owner: "Yes all") mark this browser as the owner's - the link comes from Morty (made from the stats key); /owner/forget unmarks it
    const ow = /^\/owner\/([a-z0-9]{6,40})$/.exec(path);
    if (ow) {
      const plain = (t, extra = {}) => page(origin, "This browser - Local Signals", `<h1>This browser</h1><p class="sub">${t}</p><p><a href="${origin}/">Local Signals home</a></p>`, null);
      if (ow[1] === "forget") { const r = plain("This browser is no longer marked as yours. Its visits count as visitors again."); r.headers.append("set-cookie", "ls_owner=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax"); return r; }
      if (!env.STATS_KEY || ow[1] !== await ownerToken(env.STATS_KEY)) return notFound(origin, `<h1>Not found</h1><p><a href="${origin}/">Local Signals home</a></p>`);
      const r = plain(`This browser is marked as yours: your visits here are counted on their own, not as visitors. To undo it, open <a href="${origin}/owner/forget">${origin}/owner/forget</a>.`);
      r.headers.append("set-cookie", `ls_owner=${ow[1]}; Path=/; Max-Age=63072000; Secure; HttpOnly; SameSite=Lax`);
      r.headers.set("cache-control", "no-store");
      return r;
    }
    if (path === "/daily/publish" && request.method === "POST") {   // (Dec 12, owner) today's Short, from Morty - same key as /stats
      const key = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      if (!env.STATS_KEY || key !== env.STATS_KEY) return json({ error: "not allowed" }, 403);
      if (!env.DB) return json({ error: "no database bound" }, 500);
      let b = {}; try { b = JSON.parse((await request.text()).slice(0, 4000)); } catch (e) {}
      const r = await publishShort(env, b);
      if (!r.error && typeof caches !== "undefined" && caches.default) { try { await caches.default.delete(`${origin}/__short`); } catch (e) {} }
      return json(r, r.error ? 400 : 200);
    }
    if (path === "/weekly/publish" && request.method === "POST") {   // (Dec 6, owner: "Yes") an episode, from Morty - same key as /stats
      const key = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      if (!env.STATS_KEY || key !== env.STATS_KEY) return json({ error: "not allowed" }, 403);
      if (!env.DB) return json({ error: "no database bound" }, 500);
      let b = {}; try { b = JSON.parse((await request.text()).slice(0, 10000)); } catch (e) {}
      const r = await publishEpisode(env, b);
      return json(r, r.error ? 400 : 200);
    }
    if (path === "/weekly" && !VIDEOS_ON) return Response.redirect(origin + "/", 302);   // (Dec 27) videos are off
    if (path === "/weekly") { log({ kind: "page", tool: "weekly" });
      const eps = env && env.DB ? await episodes(env) : [];
      const md = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
      const sh = e => shareButton(`Local Signals Weekly, ${md(e.day)}: Maryland's power, water and weather in about a minute.`, `${origin}/weekly#w${e.day}`);
      return page(origin, "Local Signals Weekly - Maryland's power, water and weather in a minute", `${EPISODE_CSS}<h1>Local Signals Weekly</h1>
<p class="sub">Maryland's week in power outages, water main breaks and the weather ahead, in about a minute - from Local Signals' own archive of the State's readings. Every episode has its transcript.</p>
${eps.length ? eps.map(e => episodeHtml(e, { esc, share: sh })).join("") : `<div class="card"><b>The first episode is coming soon.</b> Meanwhile, check your ZIP code on the <a href="${origin}/">home page</a>.</div>`}
${EPISODE_JS}`, null, { desc: eps.length ? `Local Signals Weekly, ${md(eps[0].day)}: Maryland's power, water and weather in about a minute.` : "Local Signals Weekly: Maryland's power, water and weather in about a minute.", url: `${origin}/weekly` });
    }
    if (path === "/daily/data") {   // (Dec 12, owner: "add auto daily short") the numbers for the daily vertical video - same key as /stats
      const key = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      if (!env.STATS_KEY || key !== env.STATS_KEY) return json({ error: "not allowed" }, 403);
      if (!env.DB) return json({ error: "no database bound" }, 500);
      let snap = null; try { snap = await snapFn(); } catch (e) {}
      return json(await dailyData(env, Date.now(), { snapRows: snap ? statewide(snap) : [], weather: snap && snap.weather && snap.weather.v || [], fetcher: ctx && ctx.fetcher }));
    }
    if (path === "/weekly/script") {   // (Dec 6, owner: "Yes") "Local Signals Weekly": the 60-second script from the week's numbers - same key as /stats
      const key = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      if (!env.STATS_KEY || key !== env.STATS_KEY) return json({ error: "not allowed" }, 403);
      if (!env.DB) return json({ error: "no database bound" }, 500);
      const d = await weeklyData(env, Date.now(), ctx && ctx.fetcher);
      try {   // (Dec 7) a storm warning out now makes it the short storm version
        const snap = await snapFn();
        d.warnings = stormWarnings(snap.weather && snap.weather.v).map(w => ({ event: w.event, until: w.until, counties: COUNTIES.filter(c => w.same.includes(c.same)).map(c => c.name) }));
      } catch (e) { d.warnings = []; }
      return json({ ...weeklyScript(d, origin), data: d });
    }
    // (Dec 9, owner: "Yes") whole-home quote requests: shared only with the consent box checked, deleted after 90 days (src/quote.js)
    if (path === "/quote" && request.method === "POST") {
      let b = {};
      try { b = JSON.parse((await request.text()).slice(0, 2000)); } catch (e) {}
      const q = readQuote(b);
      if (q.spam) return json({ ok: true, token: "0".repeat(32) });
      if (q.error) return json({ error: q.error }, 400);
      const county = ((placeOf(q.zip) || {}).county || {}).slug || "";
      const r = await saveQuote(env, q, county).catch(() => ({ error: "That didn't go through - please try again." }));
      return json(r.error ? { error: r.error } : { ok: true, token: r.token }, r.error ? 429 : 200);
    }
    // (Dec 15, owner: "move it to quote page") the whole-home quote page: the form, the county's sponsor beside it, a "size smaller first" note
    if (path === "/quote" && request.method !== "POST") {
      const zq = (url.searchParams.get("zip") || "").trim(), zr = /^2[01]\d{3}$/.test(zq) ? zq : "";
      const pl0 = zr ? placeOf(zr) || {} : {}, qc = pl0.county ? pl0.county.slug : (url.searchParams.get("county") || "").replace(/[^a-z-]/g, "");
      log({ kind: "page", tool: "quote", zip: zr || undefined, county: qc || undefined });
      const rel = zr && env && env.DB ? await reliabilityOf(env, "zip", zr).catch(() => null) : null;
      const sp = qc && env && env.DB ? await cachedJson(ctx, `${origin}/__sponsor/${qc}`, async () => ({ v: await approvedSponsor(env, qc) }), 300).then(x => x && x.v).catch(() => null) : null;
      return page(origin, "Whole-home backup quote - Local Signals", `<style>${READY_CSS}${QUOTE_CSS}</style>` + quotePageBody({ origin, esc, zip: zr, place: pl0.place || "", county: qc,
        countyName: pl0.county ? pl0.county.name : "", sponsor: sp, kohler: env && /^https:\/\//.test(env.KOHLER_URL || "") ? env.KOHLER_URL : "", typical: rel && rel.outages ? rel.typical : 0 }), null,
        { wide: true, desc: "Ask for a whole-home backup quote: a standby generator or home battery, from a licensed installer serving your county.", url: `${origin}/quote` });
    }
    const qrm = /^\/quote\/remove\/([0-9a-f]{32})$/.exec(path);
    if (qrm) {
      if (request.method === "POST") {
        const gone = await removeQuote(env, qrm[1]).catch(() => false);
        return noStore(page(origin, "Quote request - Local Signals", gone ? `<h1>Your request is removed</h1><p>Nothing of it is kept.</p>` : `<h1>Nothing to remove</h1><p>That request was already removed, or is past 90 days and deleted.</p>`, null));
      }
      return noStore(page(origin, "Remove your quote request - Local Signals", `<h1>Remove your quote request?</h1><p>Your name and contact will be deleted and not shared.</p><form method="post"><button type="submit" style="font:inherit;font-weight:700;background:#1a4480;color:#fff;border:0;border-radius:6px;padding:10px 18px;min-height:44px">Remove my request</button></form>`, null));
    }
    // (Dec 13, owner: "yes that sounds right") county sponsors sign themselves up; the owner approves in Morty
    if (path === "/sponsor" && request.method === "POST") {
      let b = {};
      try { b = JSON.parse((await request.text()).slice(0, 3000)); } catch (e) {}
      const q = readSponsor(b);
      if (q.spam) return json({ ok: true });
      if (q.error) return json({ error: q.error }, 400);
      const r = await saveSponsor(env, q).catch(() => ({ error: "That didn't save - please try again." }));
      return json(r, r.error ? 400 : 200);
    }
    // (Dec 13, owner: "yes that's right") the outreach emails' no-thanks link: a page with one button (mail scanners open links), and
    // the one-click POST mail apps send from the List-Unsubscribe header
    const ost = /^\/outreach\/stop\/([a-f0-9]{32})$/.exec(path);
    if (ost) {
      if (request.method === "POST") { await stopOutreach(env, ost[1]).catch(() => false); return noStore(page(origin, "Unsubscribed - Local Signals", `<h1>You won't hear from us again</h1><p class="sub">Your address is off our list for good. Sorry for the bother.</p>`, null)); }
      return noStore(page(origin, "Unsubscribe - Local Signals", `<h1>No more emails from Local Signals?</h1><p class="sub">One tap and your address is off our list for good.</p><form method="post"><button type="submit" style="font:inherit;font-weight:700;background:#1a4480;color:#fff;border:0;border-radius:6px;padding:10px 18px;min-height:44px">Unsubscribe</button></form>`, null));
    }
    if (path === "/outreach/list" || (["/outreach/add", "/outreach/approve", "/outreach/skip"].includes(path) && request.method === "POST")) {   // the owner's (Morty) - same key as /stats
      const key = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      if (!env.STATS_KEY || key !== env.STATS_KEY) return json({ error: "not allowed" }, 403);
      if (!env.DB) return json({ error: "no database bound" }, 500);
      if (path === "/outreach/list") return json({ on: outreachOn(env), rows: (await env.DB.prepare("SELECT id, ts, county, business, email, website, why, status, sent1, sent2, kind, zip FROM outreach ORDER BY ts DESC LIMIT 300").all()).results || [] });
      if (path === "/outreach/approve") return json(await approveOutreach(env));
      if (path === "/outreach/skip") { let b = {}; try { b = JSON.parse((await request.text()).slice(0, 200)); } catch (e) {} const r = await skipOutreach(env, b.id); return json(r, r.error ? 400 : 200); }
      let b = {};
      try { b = JSON.parse((await request.text()).slice(0, 60000)); } catch (e) {}
      return json(await addOutreach(env, b.rows));
    }
    if (path === "/sponsor/paid" && request.method === "POST") {   // (Dec 13) PayPal's button approved the subscription
      let b = {};
      try { b = JSON.parse((await request.text()).slice(0, 300)); } catch (e) {}
      const r = await markPaid(env, b.token, b.sub).catch(() => ({ error: "not saved" }));
      return json(r, r.error ? 400 : 200);
    }
    if (path === "/sponsor/thanks") return noStore(page(origin, "Thank you - Local Signals", thanksBody(origin), null));
    if (path === "/sponsor") {
      log({ kind: "page", tool: "sponsor" });
      const since = new Date(Date.now() - 30 * 864e5).toISOString();
      const views = env && env.DB ? await cachedJson(ctx, `${origin}/__sponsor_views`, async () => ((await env.DB.prepare(`SELECT coalesce(county, '') county, count(*) n FROM calls WHERE kind = 'seen' AND tool = 'ready' AND ts >= ? AND coalesce(ua, '') NOT IN ('${OWNER_UA}', '${BURST_UA}', '${SELF_UA}') GROUP BY county ORDER BY n DESC`).bind(since).all()).results || []), 3600).catch(() => []) : [];
      const taken = await takenCounties(env).catch(() => []);
      const pick = (url.searchParams.get("county") || "").replace(/[^a-z-]/g, "");
      return page(origin, "Sponsor your county - Local Signals", `<style>${QUOTE_CSS}${SPONSOR_CSS}</style>` + sponsorBody({ origin, esc, views, taken, pick }), null, { wide: true, desc: "One labeled spot beside Local Signals' whole-home quote form, one installer per Maryland county.", url: `${origin}/sponsor` });
    }
    if (path === "/sponsor/list" || (path === "/sponsor/decide" && request.method === "POST")) {   // the owner's (Morty) - same key as /stats
      const key = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      if (!env.STATS_KEY || key !== env.STATS_KEY) return json({ error: "not allowed" }, 403);
      if (!env.DB) return json({ error: "no database bound" }, 500);
      if (path === "/sponsor/list") return json({ sponsors: (await env.DB.prepare("SELECT id, ts, county, business, line, phone, url, email, note, status, decided, paypal_sub FROM sponsor_requests ORDER BY ts DESC LIMIT 200").all()).results || [] });
      let b = {};
      try { b = JSON.parse((await request.text()).slice(0, 300)); } catch (e) {}
      const r = await decideSponsor(env, parseInt(b.id, 10), String(b.status || ""));
      if (r.ok && ctx && typeof caches !== "undefined" && caches.default) ctx.waitUntil(caches.default.delete(`${origin}/__sponsor/${r.county}`));   // live (or gone) right away
      return json(r, r.error ? 400 : 200);
    }
    if (path === "/quote/list" || (path === "/quote/delete" && request.method === "POST")) {   // the owner's view - same key as /stats
      const key = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      if (!env.STATS_KEY || key !== env.STATS_KEY) return json({ error: "not allowed" }, 403);
      if (!env.DB) return json({ error: "no database bound" }, 500);
      if (path === "/quote/delete") {   // (Dec 17, owner: a test request "and i have no way of deleting it") one request, gone for good
        let b = {}; try { b = JSON.parse((await request.text()).slice(0, 200)); } catch (e) {}
        const id = parseInt(b.id, 10);
        if (!(id > 0)) return json({ error: "which request?" }, 400);
        const r = await env.DB.prepare("DELETE FROM quote_requests WHERE rowid = ?").bind(id).run();
        return (r && ((r.meta && r.meta.changes) ?? r.changes)) ? json({ ok: true }) : json({ error: "no such request" }, 400);   // D1: meta.changes; node SQLite in tests: changes
      }
      return json({ quotes: (await env.DB.prepare("SELECT rowid AS id, ts, county, zip, name, contact, method, details, shared_with FROM quote_requests ORDER BY ts DESC LIMIT 500").all()).results || [] });
    }
    if (path === "/access/list") {   // (Dec 4) the owner's view of the "get access" sign-ups - same key as /stats
      const key = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      if (!env.STATS_KEY || key !== env.STATS_KEY) return json({ error: "not allowed" }, 403);
      if (!env.DB) return json({ error: "no database bound" }, 500);
      return json({ signups: (await env.DB.prepare("SELECT ts, email, use, zip3 FROM access_requests ORDER BY ts DESC LIMIT 500").all()).results || [] });
    }
    // (Dec 4, owner: "Yes") outage alerts by push - the page, its manifest/service worker/icon, and subscribe/stop
    if (path === "/manifest.webmanifest") return new Response(MANIFEST(origin, "/"), { headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=3600" } });
    if (path === "/sw.js") return new Response(SW, { headers: { "content-type": "application/javascript; charset=utf-8", "service-worker-allowed": "/", "cache-control": "no-cache" } });
    if (path === "/icon.svg") return new Response(ICON, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=86400" } });
    if (path === "/alerts") { log({ kind: "page", tool: "alerts" }); return alertsPage(origin, env); }
    // (Dec 9, owner: "yes both") email alerts: sign up (confirmed by email), confirm, and a one-tap unsubscribe that deletes the address
    if (path === "/alerts/email" && request.method === "POST") {
      let b = {};
      try { b = JSON.parse((await request.text()).slice(0, 2000)); } catch (e) {}
      const r = await emailSignup(env, b, origin).catch(() => ({ error: "Not saved - please try again." }));
      log({ kind: "page", tool: "alerts", status: r.error ? "email-refused" : "email-signup" });
      return noStore(json(r.error ? { error: r.error } : r, r.error ? 400 : 200));
    }
    if (path === "/alerts/frost" && request.method === "POST") {   // (Dec 10) frost heads-up sign-up
      let b = {};
      try { b = JSON.parse((await request.text()).slice(0, 2000)); } catch (e) {}
      const r = await frostSignup(env, b, origin).catch(() => ({ error: "Not saved - please try again." }));
      log({ kind: "page", tool: "alerts", status: r.error ? "frost-refused" : "frost-signup" });
      return noStore(json(r.error ? { error: r.error } : r, r.error ? 400 : 200));
    }
    if (path === "/alerts/frost/confirm") {
      const ps = await frostConfirm(env, url.searchParams.get("t")).catch(() => null);
      return noStore(page(origin, "Frost heads-up - Local Signals", ps ? `<h1>You're set</h1><p class="sub">You'll get an email the afternoon before the first frost of fall, and before any late spring frost, in ${esc(ps.map(p => p.label).join(", "))}. Every email has a link to stop them.</p><p><a href="${origin}/">Back to the map</a></p>`
        : `<h1>That link didn't work</h1><p class="sub">It may have been used already, or the sign-up was removed. <a href="${origin}/alerts#frost">Sign up again</a></p>`, null));
    }
    if (path === "/alerts/frost/change") {
      const ps = await frostChange(env, url.searchParams.get("t"), url.searchParams.get("p")).catch(() => null);
      return noStore(page(origin, "Frost heads-up - Local Signals", ps ? `<h1>Changed</h1><p class="sub">Your frost heads-up is now for <b>${esc(ps.map(p => p.label).join(", "))}</b>.</p>` : `<h1>That link didn't work</h1><p class="sub">It may be old, or the heads-up was stopped. <a href="${origin}/alerts#frost">Sign up again</a></p>`, null));
    }
    if (path === "/alerts/frost/stop") {
      await frostStop(env, url.searchParams.get("t")).catch(() => false);
      return noStore(page(origin, "Frost emails stopped - Local Signals", `<h1>Frost emails stopped</h1><p class="sub">Your address and the places you picked are deleted. <a href="${origin}/alerts#frost">Sign up again any time</a>.</p>`, null));
    }
    // (Dec 12, owner: best practices -> "yes") after confirming: the places and how to change or stop; a change asked on the form only
    // happens from the subscriber's own email; stopping: a page with a Stop button (mail scanners open links), and the one-click POST
    // that Gmail and Yahoo send (RFC 8058) acts at once
    const tok = url.searchParams.get("t") || "";
    const mineLinks = t => `<p><a href="${origin}/alerts/email/manage?t=${esc(t)}">Change your places</a>, <a href="${origin}/alerts/email/stop?t=${esc(t)}">Stop email alerts</a></p>`;
    if (path === "/alerts/email/confirm") {
      const ps = await emailConfirm(env, tok, await snapFn()).catch(() => null);
      return noStore(page(origin, "Email alerts - Local Signals", ps ? `<h1>You're set</h1><p class="sub">You'll get an email when the power goes out - and one when it's back - in:</p><ul class="steps">${ps.map(p => `<li><b>${esc(p.label)}</b></li>`).join("")}</ul><p>Each email says what to do and has these links too.</p>${mineLinks(tok)}<p><a href="${origin}/">Local Signals home</a></p>`
        : `<h1>That link didn't work</h1><p class="sub">It may have been used already, or the sign-up was removed. <a href="${origin}/alerts">Sign up again</a></p>`, null));
    }
    if (path === "/alerts/email/change") {
      const ps = await emailChange(env, tok, url.searchParams.get("p")).catch(() => null);
      return noStore(page(origin, "Email alerts - Local Signals", ps ? `<h1>Changed</h1><p class="sub">Your outage emails are now for:</p><ul class="steps">${ps.map(p => `<li><b>${esc(p.label)}</b></li>`).join("")}</ul>${mineLinks(tok)}`
        : `<h1>That link didn't work</h1><p class="sub">It may be old, or the alerts were stopped. <a href="${origin}/alerts">Sign up again</a></p>`, null));
    }
    if (path === "/alerts/email/manage") {
      if (request.method === "POST") {
        let pl = ""; try { pl = String((await request.formData()).get("places") || ""); } catch (e) {}
        const keys = pl.split(/[,;]+/).map(x => x.trim()).filter(Boolean).map(x => (alertPlace(x) || {}).key).filter(Boolean).join(",");
        const ps = keys ? await emailChange(env, tok, keys).catch(() => null) : null;
        return noStore(page(origin, "Email alerts - Local Signals", ps ? `<h1>Saved</h1><p class="sub">Your outage emails are now for: <b>${esc(ps.map(p => p.label).join(", "))}</b>.</p>${mineLinks(tok)}`
          : `<h1>Not saved</h1><p class="sub">Use Maryland ZIP codes or counties, up to 5. <a href="${origin}/alerts/email/manage?t=${esc(tok)}">Try again</a></p>`, null));
      }
      const ps = await emailMine(env, tok).catch(() => null);
      return noStore(page(origin, "Your email alerts - Local Signals", ps ? `<h1>Your email alerts</h1><p class="sub">You get an email when the power goes out, and when it's back, in: <b>${esc(ps.map(p => p.label).join(", "))}</b>.</p>
<div class="card"><form method="post" action="${origin}/alerts/email/manage?t=${esc(tok)}"><label style="flex:1 1 240px">ZIP codes or counties (up to 5) <input name="places" value="${esc(ps.map(p => p.key).join(", "))}" style="width:100%"></label><button>Save</button></form></div>
<p><a href="${origin}/alerts/email/stop?t=${esc(tok)}">Stop email alerts</a></p>` : `<h1>That link didn't work</h1><p class="sub">The alerts may have been stopped. <a href="${origin}/alerts">Sign up again</a></p>`, null));
    }
    if (path === "/alerts/email/stop") {
      if (request.method === "POST") {
        await emailStop(env, tok).catch(() => false);
        return noStore(page(origin, "Email alerts stopped - Local Signals", `<h1>Email alerts stopped</h1><p class="sub">Your address and the places you picked are deleted. <a href="${origin}/alerts">Sign up again any time</a>.</p>`, null));
      }
      return noStore(page(origin, "Stop email alerts - Local Signals", `<h1>Stop email alerts?</h1><p class="sub">Your address and the places you picked will be deleted.</p>
<form method="post" action="${origin}/alerts/email/stop?t=${esc(tok)}"><button style="font:inherit;font-weight:700;background:#b50909;color:#fff;border:0;border-radius:6px;padding:10px 20px;min-height:48px;cursor:pointer">Stop email alerts</button></form><p><a href="${origin}/">Keep them</a></p>`, null));
    }
    if (path === "/alerts/subscribe" || path === "/alerts/stop" || path === "/alerts/mine") {
      if (request.method !== "POST") return json({ error: "POST only" }, 405);
      if (!env.DB || !env.VAPID_JWK) return json({ error: "Alerts aren't switched on yet." }, 503);
      let b;
      try { b = JSON.parse((await request.text()).slice(0, 8000)); } catch (e) { return json({ error: "That request didn't make sense." }, 400); }
      const nocache = r => new Response(JSON.stringify(r), { status: r.error ? 400 : 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
      if (path === "/alerts/mine") return nocache(await alertMine(env, b.endpoint));
      if (path === "/alerts/stop") { log({ kind: "page", tool: "alerts", status: "stop" }); return nocache(await alertStop(env, b.endpoint)); }
      const r = await alertSubscribe(env, b, await snapFn());
      log({ kind: "page", tool: "alerts", status: r.error ? "refused" : "subscribed" });
      return nocache(r);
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
    // (Dec 9, owner: "yeah - good idea") every place with an outage of at least `min` customers, towns added up across their ZIPs -
    // what Morty reads to offer a post when an outage hits. ?county=montgomery,frederick&min=500
    if (path === "/api/outages") {
      const s = await snapFn(), min = Math.max(1, +url.searchParams.get("min") || 100);
      const want = (url.searchParams.get("county") || "").split(",").map(x => findCounty(x.trim())).filter(Boolean).map(c => c.slug);
      log({ kind: "api", tool: "outages", status: "ok" });
      if (s.zips.error) return json({ error: "Outage numbers by ZIP code couldn't be read right now.", checked: s.fetched }, 503);
      return json({ checked: s.fetched, min, places: outagePlaces(s, origin, want, min) });
    }
    if (path === "/api/layers") {   // (Dec 10) the home map's layers: reliability, tonight's low, weather alerts, water breaks - kept 10 minutes
      if (!env || !env.DB) return json({ error: "no archive" }, 503);
      const s = await snapFn();
      const d = await cachedJson(ctx, `${origin}/__layers/${new Date().toISOString().slice(0, 15)}`, async () => { try { return await layersData(env, s); } catch (e) { return null; } }, 600);
      if (!d) return json({ error: "The layers couldn't be read right now." }, 503);
      return new Response(JSON.stringify(d), { headers: { "content-type": "application/json", "cache-control": "public, max-age=600" } });
    }
    if (path === "/api/replay") {   // (Dec 10) the home map's 24-hour replay: county readings from the archive, kept 5 minutes
      if (!env || !env.DB) return json({ error: "no archive" }, 503);
      const d = await cachedJson(ctx, `${origin}/__replay/${new Date().toISOString().slice(0, 15)}`, async () => { try { return await replayData(env); } catch (e) { return null; } }, 300);
      if (!d) return json({ error: "The archive couldn't be read right now." }, 503);
      return new Response(JSON.stringify(d), { headers: { "content-type": "application/json", "cache-control": "public, max-age=300" } });
    }
    if (path === "/api/where") {   // (Dec 9) the home page's box, answered on the same page
      const u = whereTo(url.searchParams.get("q"));
      if (!u && String(url.searchParams.get("q") || "").trim()) log({ kind: "page", tool: "search", asked: url.searchParams.get("q"), status: "unknown" });   // (Dec 14) a blank box isn't a miss   // (Dec 10) the search boxes' misses: what was typed
      return json(u ? { url: origin + u } : { error: NOT_FOUND_MSG });
    }
    if (path === "/api/zip") {
      const s = await snapFn(), r = forZip(url.searchParams.get("zip"), s);
      log({ kind: "api", tool: "zip", zip: url.searchParams.get("zip"), status: r ? (r.out ? "outages" : "none") : "unknown" });
      if (!r) return json({ error: "Not a Maryland ZIP code (they start 206-219)." }, 400);
      const h = r.out > 0 && env && env.DB ? await outageHelp(env, r, placeOf(r.zip).county, s).catch(() => null) : null;
      return json(h ? { ...r, outage_help: h } : r);
    }
    // (Dec 4, owner: "Yes") reliability: the comparison page, JSON, and the owner's one-time rebuild from the whole archive
    if (path === "/reliability") { log({ kind: "page", tool: "reliability", status: "ok" });
      return cached(request, ctx, async () => reliabilityPage(origin, await allReliability(env, "county"), await allReliability(env, "zip"))); }
    if (path === "/api/reliability") {
      const zq = url.searchParams.get("zip"), cq = url.searchParams.get("county"), c = cq ? findCounty(cq) : null;
      log({ kind: "api", tool: "reliability", zip: zq || undefined, county: c ? c.slug : cq || undefined, status: "ok" });
      if (zq && !isZip(zq)) return json({ error: "Not a Maryland ZIP code (they start 206-219)." }, 400);
      if (cq && !c) return json({ error: "Unknown Maryland county. See /api/counties for the names." }, 404);
      const note = { early_under_days: 182, means: "outages and hours with an outage over the days counted (up to 365); better_*_pct = share of other places with more; no grades; outages whose count stayed the same for 24 hours or more are left out as possibly stale reports", credit: SRC.outages.credit };
      return cached(request, ctx, async () => zq || c ? json({ ...((await reliabilityOf(env, zq ? "zip" : "county", zq || c.slug)) || { error: "Not worked out yet - try tomorrow." }), ...note })
                                                     : json({ counties: await allReliability(env, "county"), ...note }));
    }
    if (path === "/reliability/rebuild" && request.method === "POST") {   // same key as /stats; ?days= how far back (most 400)
      const k = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      if (!env.STATS_KEY || k !== env.STATS_KEY) return json({ error: "not allowed" }, 403);
      const days = Math.min(400, Math.max(1, +url.searchParams.get("days") || 60)), skip = Math.max(0, +url.searchParams.get("skip") || 0), now = Date.now();
      const since = new Date(now - (skip + days) * 864e5).toISOString().slice(0, 19) + "Z", until = new Date(now - skip * 864e5 + (skip ? 0 : 6e4)).toISOString().slice(0, 19) + "Z";
      const events = await storeEvents(env, since, until, { rebuild: true });
      if (!skip) await markEvents(env, now);
      return json({ events, places: url.searchParams.get("score") === "0" ? null : await buildReliability(env, now) });
    }
    // (Dec 4, owner: "Go") evidence records: /evidence/<zip> or /evidence/county/<slug> ?from&to [&format=csv|json]
    const ev = /^\/evidence(?:\/(county\/[a-z-]+|\d{5}))?$/.exec(path);
    if (ev) {
      const sp = url.searchParams, fmt = ["csv", "json"].includes(sp.get("format")) ? sp.get("format") : "";
      const asked = ev[1] || ((sp.get("zip") || "").trim() ? sp.get("zip").trim() : sp.get("county") ? "county/" + sp.get("county") : "");
      // (Dec 15, owner: "the button that got me there should've taken me to this other record request page") ?for= opens the form filled in
      if (!asked) return evidenceAsk(origin, "", sp.get("for") || "");
      const c = asked.startsWith("county/") ? findCounty(asked.slice(7)) : null;
      if (asked.startsWith("county/") ? !c : !isZip(asked)) {
        log({ kind: fmt ? "api" : "page", tool: "evidence", status: "unknown" });
        return fmt ? json({ error: "Not a Maryland ZIP code or county." }, 404) : evidenceAsk(origin, "That isn't a Maryland ZIP code or county.");
      }
      const r = parseRange(sp.get("from") || "", sp.get("to") || "");
      if (r.error) return fmt ? json({ error: r.error }, 400) : evidenceAsk(origin, r.error);
      const where = c ? "county/" + c.slug : asked;
      // one link per record: explicit dates, nothing extra - so a saved or printed link always gives the same record
      if (!ev[1] || asked !== where || sp.get("from") !== r.from || sp.get("to") !== r.to || [...sp.keys()].some(k => !["from", "to", "format"].includes(k)))
        return Response.redirect(`${url.hostname === PRINT_HOST ? url.origin : origin}/evidence/${where}?from=${r.from}&to=${r.to}${fmt ? "&format=" + fmt : ""}`, 302);   // (Dec 7) a record opened on the print address stays there
      log({ kind: fmt ? "api" : "page", tool: "evidence", county: c ? c.slug : undefined, zip: c ? undefined : asked, status: "ok" });
      return cached(request, ctx, async () => {
        const meta = { origin, version: VERSION };
        const rec = c ? await countyRecord(env, c, r, meta) : await zipRecord(env, asked, r, meta);
        if (!rec) return fmt ? json({ error: "The archive isn't available right now." }, 503) : evidenceAsk(origin, "The archive isn't available right now - try again later.");
        if (fmt === "csv") return new Response(rec.csv, { headers: { "content-type": "text/csv; charset=utf-8", "access-control-allow-origin": "*",
          "content-disposition": `attachment; filename="localsig_${rec.subject}_${r.from}_${r.to}.csv"` } });
        const { csv, ...d } = rec;
        if (fmt !== "json") await loadQr();
        return fmt === "json" ? json(d) : evidencePage(origin, d);
      });
    }
    // (Dec 4, owner: "Yes") a ZIP's outage history from the archive, and the "get access" sign-up
    const hc = /^\/history\/county\/([a-z-]+)$/.exec(path);
    if (hc) {   // (Dec 4, owner: "yes") a county's outage history
      const c = findCounty(hc[1]);
      log({ kind: "page", tool: "history", county: c ? c.slug : hc[1], status: c ? "ok" : "unknown" });
      if (!c) return historyAsk(origin, "");
      const pg = await cached(request, ctx, async () => countyHistoryPage(origin, await countyHistory(env, c), await countyZips(env, c, 90, fetcher), await reliabilityOf(env, "county", c.slug),
        wsscPlace(null, c.slug) ? await waterFor(env, { county: c.slug }) : null));
      let live = ""; try { live = liveCountyLine(c, await snapFn()); } catch (e) {}
      return withLive(pg, live);
    }
    const hm = /^\/history(?:\/(\d{5}))?$/.exec(path);
    if (hm) {
      const zip = hm[1] || url.searchParams.get("zip") || "";
      log({ kind: "page", tool: "history", zip, status: isZip(zip) ? "ok" : "unknown" });
      if (!isZip(zip)) return historyAsk(origin, zip);
      const pg = await cached(request, ctx, async () => historyPage(origin, await zipHistory(env, zip), await reliabilityOf(env, "zip", zip),
        wsscPlace(countyOfZipW(zip)) ? await waterFor(env, { zip }) : null));
      let live = ""; try { live = liveZipLine(zip, await snapFn()); } catch (e) {}
      return withLive(pg, live);
    }
    if (path === "/api/history" && url.searchParams.get("county")) {
      const c = findCounty(url.searchParams.get("county"));
      log({ kind: "api", tool: "history", county: c ? c.slug : url.searchParams.get("county"), status: c ? "ok" : "unknown" });
      if (!c) return json({ error: "Unknown Maryland county. See /api/counties for the names." }, 404);
      return cached(request, ctx, async () => { const h = await countyHistory(env, c);
        if (h) { h.zips = await countyZips(env, c, 90, fetcher); h.reliability = await reliabilityOf(env, "county", c.slug); if (wsscPlace(null, c.slug)) h.water = await waterFor(env, { county: c.slug }); }
        return h ? json({ ...h, unit: "customers without power", outage_means: "1% of the county's customers or 1,000 customers out, or more", every: "15 minutes", timezone: "UTC (ts) / America/New_York (d)", credit: SRC.outages.credit })
                 : json({ error: "The archive isn't available right now." }, 503); });
    }
    if (path === "/api/history") {
      const zip = url.searchParams.get("zip") || "";
      log({ kind: "api", tool: "history", zip, status: isZip(zip) ? "ok" : "unknown" });
      if (!isZip(zip)) return json({ error: "Not a Maryland ZIP code (they start 206-219)." }, 400);
      return cached(request, ctx, async () => { const h = await zipHistory(env, zip);
        if (h) { h.reliability = await reliabilityOf(env, "zip", zip); if (wsscPlace(countyOfZipW(zip))) h.water = await waterFor(env, { zip }); }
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
    // (Dec 9, owner: "a 10 or 20 second micro article") The Local Signal, from the outage archive - kept at the edge for an hour
    const newsFn = async () => env && env.DB ? await cachedJson(ctx, `${origin}/__news`, async () => { try { return await newsData(env); } catch (e) { return null; } }, 3600) : null;
    if (path === "/") { log({ kind: "page", tool: "home" }); return homePage(origin, await snapFn(), await newsFn(), url.searchParams.get("ab") === "b" ? "b" : "", await latestEp(), env && env.DB ? await cachedJson(ctx, `${origin}/__short`, async () => ({ v: await latestShort(env) }), 600).then(x => x && x.v).catch(() => null) : null,
      env && env.DB ? await cachedJson(ctx, `${origin}/__prices`, async () => ({ v: await priceRows(env) }), 3600).then(x => (x && x.v) || []).catch(() => []) : [], await homeWx(env, ctx, origin)); }   // (Dec 11) ?ab=b: the agent test's variant; (Dec 12) prices for the home line
    // (Dec 9, owner: "Yes") free data: the page, and each CSV built once a day and kept at the edge (src/data.js)
    // (Dec 10, owner: "yes") the free data as a catalog and a page per dataset; one cached copy of each file's rows a day feeds
    // the page, its preview and both downloads (the database's daily read limit)
    const dataRows = name => env && env.DB ? cachedJson(ctx, `${origin}/__datarows/${name}/${new Date().toISOString().slice(0, 10)}`, async () => { try { return await fileRows(env, name); } catch (e) { return null; } }, 86400) : Promise.resolve(null);
    if (path === "/data") { log({ kind: "page", tool: "data" });
      const st = Object.fromEntries(await Promise.all(DATA_FILES.map(async f => [f.name, statsOf(f, await dataRows(f.name))])));
      return page(origin, "Free Maryland power outage data (CSV, JSON) - Local Signals", catalogBody(origin, esc, st), null, { desc: "Free downloads: Maryland power outage reliability by ZIP code and county, recent outage events, daily ZIP figures and electricity prices. CC BY 4.0." }); }
    const dp = /^\/data\/([a-z0-9-]+)$/.exec(path), ds = dp && bySlug(dp[1]);
    if (ds) { log({ kind: "page", tool: "data", status: ds.name });
      return page(origin, `${ds.title} - free Maryland data - Local Signals`, datasetBody(origin, esc, ds, await dataRows(ds.name)), null, { desc: ds.about }); }
    const dm = /^\/data\/files\/([a-z0-9_]+)\.(csv|json)$/.exec(path), df = dm && DATA_FILES.find(f => f.name === dm[1]);
    if (df) {
      logCall(env, ctx, { ua, kind: "download", tool: dm[1] });
      const rows = await dataRows(df.name);
      if (!rows) return new Response("Not available right now - try again later.\n", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
      const common = { "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" };
      if (dm[2] === "json") return new Response(JSON.stringify(toJson(df.cols, rows)), { headers: { "content-type": "application/json; charset=utf-8", ...common } });
      return new Response(toCsv(df.cols, rows), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="localsignals_${df.name}.csv"`, ...common } });
    }
    // (Dec 9, owner: "how can we use the data to make life better for the individual person?" -> "all of them") the guides
    if (path === "/help") { log({ kind: "page", tool: "help" }); return page(origin, "Help - Local Signals", helpHub(origin, esc), null, { desc: "Short guides: is it just me, your options when outages keep happening, help with the bill, medical equipment, and where to go in a long outage." }); }
    const hm2 = /^\/help\/([a-z-]+)$/.exec(path), gd = hm2 && GUIDES.find(g => g.slug === hm2[1]);
    if (gd) { log({ kind: "page", tool: "help", status: gd.slug });
      // (Dec 11, owner: "apply the same standard to the outages keep happening options") ?zip= from the ZIP page: its own record and numbers
      const gz = /^\d{5}$/.test(url.searchParams.get("zip") || "") ? url.searchParams.get("zip") : "", gp = gz ? placeOf(gz) : null;
      const cty = gp && gp.county ? gp.county : findCounty(url.searchParams.get("county") || "");
      const grel = gp && gp.county && gd.slug === "rights" ? await cachedJson(ctx, `${origin}/__rel/${gz}`, async () => ({ v: await reliabilityOf(env, "zip", gz) }), 900).then(x => x && x.v).catch(() => null) : null;
      return page(origin, `${gd.title} - Local Signals`, hbGuide(guideBody(gd.slug, origin, esc, { county: cty ? cty.slug : "", zip: gp && gp.county ? gz : "", place: gp ? gp.place : "", rel: grel })), null, { desc: gd.title + " - a short guide from Local Signals, Maryland." }); }
    if (path === "/prices") { log({ kind: "page", tool: "prices" });
      return page(origin, "Maryland electricity prices by month - Local Signals", pricesBody(origin, await priceRows(env), esc), null, { desc: "Maryland's average residential electricity price by month, against the U.S. average, from the U.S. Energy Information Administration." }); }
    if (path === "/news") { log({ kind: "page", tool: "news" }); const n = await newsFn();
      return page(origin, "The Local Signal: Maryland power outage news - Local Signals", n ? newsHtml(origin, n, esc, { full: true }) : `<h1>The Local Signal</h1><p>No outage numbers to report yet. <a href="${origin}/">Back</a></p>`, null,
        { desc: n ? n.lines[0] : "Maryland power outage news from the State's outage readings." }); }
    if (path === "/about") return aboutPage(origin, await snapFn());
    if (path === "/agents") { log({ kind: "page", tool: "agents" }); return agentsPage(origin, null); }
    // (Dec 9, owner: "yes") a page view counts as a person only when the browser itself says the page was shown for 2 seconds
    // (the script withSeen adds). Something that only fetches pages never sends it. Nothing about the visitor: the page's kind and place.
    if (path === "/api/seen" && request.method === "POST") {
      const from = request.headers.get("origin");
      if (!from || new URL(from).host === url.host) {
        let b = {};
        try { b = JSON.parse((await request.text()).slice(0, 300)); } catch (e) {}
        const tool = String(b.t || ""), county = String(b.c || ""), zip = String(b.z || "");
        // signals faster than a person (its own count, apart from page fetches) are automatic too
        const fast = /^[a-z]{2,12}(:\d{5})?$/.test(tool) && ua !== OWNER_UA && ua !== SELF_UA && await burstCheck(request, origin + "/seen", ctx);
        if (/^[a-z]{2,12}(:\d{5})?$/.test(tool))
          logCall(env, ctx, { ua: fast ? BURST_UA : ua, kind: "seen", tool, county: /^[a-z][a-z-]{1,39}$/.test(county) ? county : undefined, status: b.v === "new" || b.v === "back" ? b.v : undefined, zip: /^\d{3,5}$/.test(zip) ? zip : undefined });
      }
      return new Response(null, { status: 204 });
    }
    if (path === "/api/click" && request.method === "POST") {   // (Dec 8, owner) which product picks people open - an id, nothing about them
      const id = (await request.text()).slice(0, 40);
      if (PRODUCTS.some(p => p.id === id) || ESSENTIALS.some(p => p.id === id || (p.extra && p.extra.id === id)) || sponsorIds().includes(id) || /^sponsor-[a-z-]{2,30}-(call|site)$/.test(id) || id === "kohler-quote") log({ kind: "click", tool: id });   // (Dec 13) the Kohler dealer quote   // (Dec 13) any county's sponsor
      return new Response(null, { status: 204 });
    }
    // (Dec 30, owner: "Say it!" -> "just go forward now") anonymous grievances by ZIP (src/sayit.js, docs/SAYIT.md).
    // (Dec 30 21:59, owner tapped "Open it up") in the menu and indexed: only the plain board (GET /sayit) - the held list, Me too and
    // post results stay noindex. Never cached. Nothing about who posted is read or logged.
    if (path === "/sayit" || path === "/sayit/metoo" || path === "/sayit/held") {
      const fresh = r => { const h = new Headers(r.headers); h.set("cache-control", "no-store"); if (!(path === "/sayit" && request.method === "GET")) h.set("x-robots-tag", "noindex"); return new Response(r.body, { status: r.status, headers: h }); };
      const sp = (body) => fresh(page(origin, "Say it - Local Signals", body, null, { desc: "Report a local problem anonymously. Reports are counted by ZIP code so local officials can see where help is needed." }));
      if (path === "/sayit/metoo" && request.method === "POST") {
        const r = await meToo(env, (await request.text()).slice(0, 20).trim()).catch(() => ({ error: "unknown" }));
        return json(r, r.error ? 400 : 200);
      }
      if (path === "/sayit/held") {
        if (!(await isOwner(request, env))) return notFound(origin, `<h1>Not found</h1><p><a href="${origin}/">Local Signals home</a></p>`);
        if (request.method === "POST") { const f = await request.formData(); await sayitReview(env, String(f.get("id") || ""), String(f.get("act") || "")); return Response.redirect(origin + "/sayit/held", 303); }
        return sp(sayitHeldBody({ esc, origin, rows: await sayitHeld(env) }));
      }
      if (request.method === "POST") {
        const f = await request.formData().catch(() => null), b = f ? { zip: f.get("zip"), topic: f.get("topic"), text: f.get("text"), letgo: f.get("letgo") } : {};
        const r = await savePost(env, b).catch(() => ({ error: "Not saved - try again in a minute." }));
        const data = await sayitBoard(env, r.ok ? String(b.zip) : "").catch(() => ({ posts: [], counts: [], total: 0 }));
        if (r.crisis) return sp(sayitBody({ esc, origin, data, crisis: true }));
        if (r.error) return sp(sayitBody({ esc, origin, data, msg: r.error, zip: String(b.zip || "") }));
        return sp(sayitBody({ esc, origin, data, said: { zip: String(b.zip), topic: String(b.topic), state: r.state, similar: r.similar } }));
      }
      const zq = (url.searchParams.get("zip") || "").trim();
      return sp(sayitBody({ esc, origin, data: await sayitBoard(env, zq).catch(() => ({ posts: [], counts: [], total: 0 })), zip: /^2[01]\d{3}$/.test(zq) ? zq : "" }));
    }
    if (path === "/survey" && request.method === "POST") {   // (Dec 6, owner: "yes") the one-tap question - anonymous
      let b = {};
      try { b = JSON.parse((await request.text()).slice(0, 1000)); } catch (e) {}
      const r = await saveAnswer(env, b).catch(() => ({ error: "not saved" }));
      return json(r.error ? { error: r.error } : { ok: true }, r.error ? 400 : 200);
    }
    if (path === "/ready") {   // (Dec 7, owner: "Yes") the backup power calculator; ?zip= fills in that ZIP's typical outage length
      const zq = (url.searchParams.get("zip") || "").trim(), zr = /^2[01]\d{3}$/.test(zq) ? zq : "";
      const rel = zr && env && env.DB ? await reliabilityOf(env, "zip", zr) : null;
      const lg = zr && env && env.DB ? await env.DB.prepare("SELECT start, hours, big_hours FROM outage_event WHERE kind = 'zip' AND k = ? AND peak >= ? AND COALESCE(flat, 0) < 96 ORDER BY hours DESC LIMIT 1").bind(zr, ZIP_FEW).first().catch(() => null) : null;
      const rc = zr ? ((placeOf(zr) || {}).county || {}).slug || "" : "";
      log({ kind: "page", tool: "ready", zip: zr || undefined, county: rc || undefined });   // (Dec 9) by county, for the sponsor pitch
      const outNow = zr ? ((forZip(zr, await snapFn()) || {}).out || 0) >= ZIP_FEW : false;
      const rlow = rc && env && env.DB ? await cachedJson(ctx, `${origin}/__low/${rc}`, async () => ({ v: await tonightLow(env, rc) }), 900).then(x => x && Number.isFinite(x.v) ? x.v : null).catch(() => null) : null;   // (Dec 11) for the free ways   // (Dec 8) no product picks while this ZIP is out
      const rhd = await hbData(env, ctx, origin, rc, false), rsk = rhd.sky && Date.now() - Date.parse(rhd.sky.hour) < 3 * 36e5 ? rhd.sky : null;
      const rsnap = rc ? await snapFn() : null;
      const rkind = wxKind(rsk, rlow, (() => { try { const ws = rc ? forCounty(rc, rsnap).signals.find(x => x.kind === "weather") : null; return ws && ws.level !== "ok" && ws.level !== "unknown" ? ws.text : ""; } catch (e) { return ""; } })(), +new Date().toLocaleString("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false }) % 24);
      return page(origin, "Plan for the next power outage - Local Signals", `<style>${READY_CSS}${QUOTE_CSS}</style>` + readyBody({ origin, kind: rkind, sky: rsk, kohler: env && /^https:\/\//.test(env.KOHLER_URL || "") ? env.KOHLER_URL : "", county: rc, countyName: zr ? (((placeOf(zr) || {}).county || {}).name || "") : "", low: rlow, sponsor: rc && env && env.DB ? await cachedJson(ctx, `${origin}/__sponsor/${rc}`, async () => ({ v: await approvedSponsor(env, rc) }), 300).then(x => x && x.v).catch(() => null) : null, zip: zr, place: zr ? placeOf(zr).place : "", typical: rel && rel.outages ? rel.typical : 0, esc, outNow, longest: longestLine(lg, t => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" })) }), null,
        { wide: true, desc: "Make a free outage plan: pick what you'd keep running, see the free ways first, then what battery or generator size would cover the rest.", url: `${origin}/ready${zr ? "?zip=" + zr : ""}` });
    }
    if (path === "/sitemap.xml") {   // (Dec 7) for search engines on the new address: the pages people search for - every county and ZIP code
      const urls = ["/", "/news", "/prices", "/data", ...DATA_FILES.map(f => "/data/" + slugOf(f.name)), "/help", ...GUIDES.map(g => "/help/" + g.slug), "/about", "/alerts", "/reliability", "/ready", "/sayit", "/agents", ...COUNTIES.flatMap(c => [`/county/${c.slug}`, `/history/county/${c.slug}`]), ...TOWNS.map(x => `/town/${x.slug}`),
        ...[...new Set(Object.values(ZIPS_BY_COUNTY).flat().map(z => z[0]))].sort().flatMap(z => /^20[05]\d\d$/.test(z) ? [`/zip/${z}`] : [`/zip/${z}`, `/history/${z}`]), "/county/dc"];   // (Dec 14) the District: no history pages until its readings build up
      return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u}</loc></url>`).join("\n")}\n</urlset>\n`,
        { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=86400" } });
    }
    if (path === "/embed") { log({ kind: "page", tool: "embed" }); return embedPage(origin); }
    if (/^\/widget\/\d{5}$/.test(path)) {   // (Dec 6) the embeddable card - framed on other sites, so no frame block; kept 5 minutes
      const s = await snapFn(), r = forZip(path.slice(8), s);
      if (!url.searchParams.has("preview")) log({ kind: "page", tool: "widget:" + path.slice(8), zip: path.slice(8), status: r ? "ok" : "unknown" });   // (Dec 9) the embed page's previews aren't card views   // (Dec 8, owner: "#2") per card - a ZIP is a public area
      if (!r) return new Response("Not a Maryland ZIP code", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
      const rel = env && env.DB ? await cachedJson(ctx, `${origin}/__zip_rel/${r.zip}`, async () => { try { return await reliabilityOf(env, "zip", r.zip); } catch (e) { return null; } }) : null;
      const big = rel && rel.outages && env.DB ? await cachedJson(ctx, `${origin}/__zip_big/${r.zip}`, async () => { try {   // the biggest outage the card counts
        return await env.DB.prepare("SELECT MAX(peak) p FROM outage_event WHERE kind = 'zip' AND k = ? AND start >= ? AND peak >= ?").bind(r.zip, new Date(Date.now() - (rel.days || 365) * 864e5).toISOString(), ZIP_FEW).first(); } catch (e) { return null; } }) : null;
      const pl = placeOf(r.zip), cs = pl && pl.county ? forCounty(pl.county.slug, s) : null;
      const warn = cs ? cs.signals.find(x => x.kind === "weather" && x.level === "major") : null;
      const low = pl && pl.county && env && env.DB ? await cachedJson(ctx, `${origin}/__low/${pl.county.slug}`, async () => ({ v: await tonightLow(env, pl.county.slug) }), 900).then(x => x && x.v) : null;
      return new Response(widgetHtml(origin, r, pl, rel && big && big.p ? { ...rel, peak: big.p } : rel, widgetLook(url.searchParams),
        { checked: s.fetched, low: Number.isFinite(low) ? low : null, storm: warn ? warn.text.replace(/ until .*|\.$/g, "") : "" }), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
    }
    if (path === "/zip" || /^\/zip\/\d{5}$/.test(path)) {   // (Dec 4) /zip/21201 too; a county typed in the box goes to its page
      const q = (path.length > 4 ? path.slice(5) : url.searchParams.get("zip") || "").trim();
      // (Dec 20, Search Console "Not found (404)") a bare /zip - the search boxes' address, which crawlers visit with nothing typed - goes home
      if (!q && path === "/zip") return Response.redirect(origin + "/", 302);
      // (Dec 12, owner: "yes") which box a search came from - the header, the big box under the map, or a ZIP page's - to see if the
      // home-page box fixed the drop-off from the map to a ZIP page
      { const fr = (url.searchParams.get("from") || "").replace(/[^a-z-]/g, "").slice(0, 12); if (fr && path === "/zip") log({ kind: "search", tool: fr }); }
      if (!/^\d{5}$/.test(q) && whereTo(q)) return Response.redirect(origin + whereTo(q), 302);   // a county, town or place
      const s = await snapFn(), r = forZip(q, s);
      log({ kind: "page", tool: "zip", zip: q, status: r ? (r.out ? "outages" : "none") : "unknown" });
      if (!r) return notFound(origin, `<h1>Not found</h1><p>${esc(NOT_FOUND_MSG)} <a href="${origin}/">Back</a></p>`, s);
      const pl = placeOf(r.zip);
      const more = env && env.DB ? await cachedJson(ctx, `${origin}/__zip_more/${r.zip}`, async () => ({ hist: await zipHistory(env, r.zip, 30), rel: await reliabilityOf(env, "zip", r.zip),
        card: await zipCardData(env, r.zip, nearPick(r, pl.county).map(x => x[0])).catch(() => null) })) : {};
      // (Dec 6) during an outage: how long ones like it lasted, the food clock, the cold-weather card (src/outage_help.js)
      const help = r.out > 0 && env && env.DB && !(pl.county && pl.county.dc) ? await cachedJson(ctx, `${origin}/__help/${r.zip}/${r.out}/${Math.floor(Date.now() / 9e5)}`, async () => {
        try { return await outageHelp(env, r, pl.county, s, Date.now(), more.hist); } catch (e) { return null; } }) : null;
      const restore = help ? help.restore : null;
      const river = pl.county && pl.county.wssc && env && env.DB ? await cachedJson(ctx, `${origin}/__river`, async () => { try { return await riverStatus(env); } catch (e) { return null; } }) : null;
      const low = pl.county && env && env.DB ? await cachedJson(ctx, `${origin}/__low/${pl.county.slug}`, async () => ({ v: await tonightLow(env, pl.county.slug) }), 900).then(x => x && Number.isFinite(x.v) ? x.v : null).catch(() => null) : null;   // (Dec 10) tonight's frost level
      // (Dec 14) home base: the county's latest sky and temperature (sky_hour) and today's Short, each kept 15 minutes at the edge
      const sky = pl.county && env && env.DB ? await cachedJson(ctx, `${origin}/__sky/${pl.county.slug}`, async () => { try { return await env.DB.prepare("SELECT temp_f, sky_pct, wx, hour FROM sky_hour WHERE county = ? ORDER BY hour DESC LIMIT 1").bind(pl.county.slug).first(); } catch (e) { return null; } }).catch(() => null) : null;
      const shortV = env && env.DB ? await cachedJson(ctx, `${origin}/__short`, async () => await latestShort(env)).catch(() => null) : null;
      // (Dec 17, owner: "sell space along the right side") the county's approved sponsor - shown only while the ZIP has power
      const sponsor = r.out === 0 && pl.county && env && env.DB ? await cachedJson(ctx, `${origin}/__sponsor/${pl.county.slug}`, async () => ({ v: await approvedSponsor(env, pl.county.slug) }), 300).then(x => x && x.v).catch(() => null) : null;
      const ice = pl.county && env && env.DB ? await cachedJson(ctx, `${origin}/__ice/${pl.county.slug}`, async () => ({ v: await iceAhead(env, pl.county.slug) }), 900).then(x => x && x.v).catch(() => null) : null;   // (Dec 29)
      const flood = pl.county && env && env.DB ? await cachedJson(ctx, `${origin}/__flood/${pl.county.slug}`, async () => ({ v: await floodAhead(env, pl.county.slug) }), 900).then(x => x && x.v).catch(() => null) : null;   // (Dec 30)
      return zipPage(origin, r, s, { county: pl.county, place: pl.place, cr: pl.county ? forCounty(pl.county.slug, s) : null, ...more, river, restore, help, low, sky, short: shortV, email: emailOn(env), sponsor, ice, flood });
    }
    // (Dec 5, the D1 read limit) crawlers stay off the pages that read the most: records, the API, MCP
    if (path === "/robots.txt") return new Response("User-agent: *\nDisallow: /evidence\nDisallow: /data/files/\nDisallow: /widget/\nDisallow: /weekly/\nDisallow: /api/\nDisallow: /mcp\nDisallow: /reliability/rebuild\nDisallow: /access/list\nDisallow: /owner/\nDisallow: /health/report\nDisallow: /sayit/held\nDisallow: /sayit/metoo\nSitemap: " + SITE + "/sitemap.xml\n",
      { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400" } });
    // (Dec 6, owner: "localsig need an icon on its browser tab")
    if (path === "/favicon.svg") return new Response(FAVICON_SVG, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=604800" } });
    if (path === "/favicon.ico") return new Response(FAVICON_ICO, { headers: { "content-type": "image/x-icon", "cache-control": "public, max-age=604800" } });
    // (Dec 12, owner: "yes ready") the ZIP card as a picture for link previews - drawn from the same numbers as the page,
    // kept 30 minutes at the edge. The page links it with ?v= that changes every 30 minutes, so previews don't go stale.
    { const om = /^\/og\/zip\/(\d{5})\.png$/.exec(path);
      if (om) {
        const c0 = typeof caches !== "undefined" && caches.default, key = `${origin}/og/zip/${om[1]}.png?v=${url.searchParams.get("v") || ""}`;
        if (c0) { const hit = await c0.match(key); if (hit) return hit; }
        const s = await snapFn(), r = forZip(om[1], s);
        if (!r || !env || !env.DB) return new Response("Not found", { status: 404 });
        const pl = placeOf(r.zip);
        const more = await cachedJson(ctx, `${origin}/__zip_more/${r.zip}`, async () => ({ hist: await zipHistory(env, r.zip, 30), rel: await reliabilityOf(env, "zip", r.zip),
          card: await zipCardData(env, r.zip, nearPick(r, pl.county).map(x => x[0])).catch(() => null) }));
        const stk = more.card && more.card.began ? streakOf(more.card.evs, more.card.began, Date.now(), r.out >= SIGNIFICANT) : null;
        const svg = zipCardSvg({ zip: r.zip, place: r.name || pl.place || "", stk, pct: more.rel ? Number(more.rel.better_hours_pct) : null,
          hasRank: !!(more.rel && Number(more.rel.hours) > 0), out: r.out || 0, when: `Checked ${when(s.fetched)}` });
        try {
          const { svgToPng } = await import("./ogpng.js");
          const res = new Response(await svgToPng(svg), { headers: { "content-type": "image/png", "cache-control": "public, max-age=1800" } });
          if (c0) ctx.waitUntil(c0.put(key, res.clone()));
          return res;
        } catch (e) { return Response.redirect(`${origin}/apple-touch-icon.png`, 302); }   // the plain icon if the picture can't be made
      } }
    if (path === "/apple-touch-icon.png" || path === "/apple-touch-icon-precomposed.png") return new Response(APPLE_TOUCH, { headers: { "content-type": "image/png", "cache-control": "public, max-age=604800" } });
    if (path === "/font/public-sans-v1.woff2") return new Response(Uint8Array.from(atob(PUBLIC_SANS_WOFF2), ch => ch.charCodeAt(0)),
      { headers: { "content-type": "font/woff2", "cache-control": "public, max-age=31536000, immutable", "access-control-allow-origin": "*" } });
    const tm = /^\/town\/([a-z-]+)$/.exec(path);   // (Dec 9) a town that spans several ZIP codes
    if (tm && townBySlug(tm[1])) {
      const s = await snapFn(), tw = townBySlug(tm[1]);
      log({ kind: "page", tool: "town", county: tw.counties[0] ? tw.counties[0].slug : undefined, status: "ok" });
      const c0 = tw.counties[0] ? tw.counties[0].slug : null;
      return townPage(origin, tw, s, await hbData(env, ctx, origin, c0, true));
    }
    const m = /^\/county\/([a-z-]+)$/.exec(path);
    if (m) {
      const s = await snapFn(), r = forCounty(findCounty(m[1]) || m[1], s);
      log({ kind: "page", tool: "county", county: r ? r.county.slug : m[1], status: r ? r.status : "unknown" });
      if (r) return countyPage(origin, r, s, WATER_COUNTIES.includes(r.county.slug) && env && env.DB ? await cachedJson(ctx, `${origin}/__river`, async () => { try { return await riverStatus(env); } catch (e) { return null; } }) : null,
        env && env.DB ? await cachedJson(ctx, `${origin}/__low/${r.county.slug}`, async () => ({ v: await tonightLow(env, r.county.slug) }), 900).then(x => x && Number.isFinite(x.v) ? x.v : null).catch(() => null) : null, await latestEp(),
        await hbData(env, ctx, origin, r.county.slug, false));
    }
    return notFound(origin, `<h1>Not found</h1><p><a href="${origin}/">Maryland counties</a></p>`);
  },
};
export default handler;
