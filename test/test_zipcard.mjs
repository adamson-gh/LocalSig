// (Dec 12, 2026, owner: "yes" to the mockup) the ZIP page's streak and report card.
// node test/test_zipcard.mjs
import { streakOf, cardHtml } from "../src/zipcard.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 300)); } };
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const D = 864e5, now = Date.parse("2026-12-12T19:00:00Z"), began = "2026-11-15T05:00:00Z", iso = t => new Date(t).toISOString();
// outages ended 25, 18 and 12 days ago; the longest gap is from the archive start to the first one
const evs = [[now - 26 * D, now - 25 * D], [now - 18.2 * D, now - 18 * D], [now - 12.3 * D, now - 12 * D]].map(([a, b]) => ({ start: iso(a), end: iso(b) }));
const s = streakOf(evs, began, now);
check("streak: whole days since the last one ended", s.days === 12, s.days);
check("record: the current streak when it's the longest", s.record === 12, s.record);
const s2 = streakOf([{ start: iso(now - 26 * D), end: iso(now - 25.5 * D) }, { start: iso(now - 3.2 * D), end: iso(now - 3 * D) }], "2026-10-01T04:00:00Z", now);
check("record: the longest gap between outages, archive start included", s2.days === 3 && s2.record === Math.floor((now - 26 * D - Date.parse("2026-10-01T04:00:00Z")) / D), [s2.days, s2.record]);
check("30 squares, oldest first, today last", s.squares.length === 30 && s.squares[29].out === false, s.squares.length);
check("outage days marked", s.squares.filter(x => x.out).length >= 3, s.squares.filter(x => x.out).length);
check("days before the archive are marked apart", s.squares.slice(0, 2).every(x => x.before) && !s.squares[29].before, s.squares.slice(0, 3));
check("power out now: streak 0", streakOf(evs, began, now, true).days === 0 && streakOf(evs, began, now, true).squares[29].out);
check("no outages yet: streak = since records began", streakOf([], began, now).days === 27 && streakOf([], began, now).none);
check("unordered events give the same answer", streakOf(evs.slice().reverse(), began, now).record === s.record);
check("no archive start: nothing", streakOf(evs, null, now) === null);
const rel = { days: 30, outages: 3, hours: 13, typical: 4.25, better_hours_pct: 57 };
const card = { evs, began, near: [{ k: "20860", hours: 9 }, { k: "20874", hours: 13 }, { k: "20872", hours: 31 }] };
const h = cardHtml({ origin: "https://x.test", esc, zip: "20874", names: { 20874: "Germantown", 20872: "Damascus" }, card, rel, now, share: "<button>Share 20874's card</button>" });
check("streak words", /12 days<\/p><p class="zc-sub">without a big outage in 20874/.test(h) && /A big outage \(25\+ homes\)/.test(h), h.slice(0, 2000));
check("record badge", /Record here<\/span><b>\d+ days<\/b>/.test(h));
check("goal line", /more days? to tie the record|longest quiet stretch on record/.test(h));
check("report card heading and rank sentence", /How 20874 stacks up/.test(h) && /57% had more/.test(h));
check("tiles", /<b>3<\/b><span>significant outages/.test(h) && /4 h 15 min/.test(h));
check("this ZIP first in next door, not a link; neighbors link", /Outage hours next door<\/p><div class="zc-r"><span class="zc-l" style="font-weight:700">20874 Germantown/.test(h) && /href="https:\/\/x.test\/zip\/20872"/.test(h) && !/href="https:\/\/x.test\/zip\/20874"/.test(h));
check("share and links", /Share 20874's card/.test(h) && /help\/rights\?zip=20874/.test(h) && /\/reliability"/.test(h));
check("no threshold number shown as an alert setting, only the plain definition", !/threshold/i.test(h));
{ const hb = cardHtml({ origin: "https://x.test", esc, zip: "20874", names: {}, card, rel, now, between: "<a class=\"rdy\">BE-READY</a>" });   // (Dec 13, owner)
  // (Dec 15, owner's printout) the streak and "stacks up" sit side by side on a computer; Be ready comes after both
  check("the streak and How 20874 stacks up side by side, Be ready after them", /class="zc-pair"/.test(hb) && hb.indexOf("Last 30 days") < hb.indexOf("How 20874 stacks up") && hb.indexOf("How 20874 stacks up") < hb.indexOf("BE-READY") && /@media \(min-width:900px\)\{\.zc-pair\{grid-template-columns:repeat\(2/.test(hb)); }
check("no threshold in the report card's words (owner: users never see it)", !/25 or more/.test(h) && /a group of homes out, not just one or two/.test(h));
check("no card without data", cardHtml({ origin: "", esc, zip: "1", card: null, rel }) === "" && cardHtml({ origin: "", esc, zip: "1", card: { evs: [], began: null }, rel }) === "");
const out = cardHtml({ origin: "", esc, zip: "20874", card, rel, now, outNow: true });
check("out now: says so, no record race", /Power's out here now/.test(out) && !/to tie the record/.test(out));
// (Dec 12, owner) "Too many outages?" only where it fits; the buttons don't break their words
const quiet = cardHtml({ origin: "https://x.test", esc, zip: "20874", card, rel: { ...rel, outages: 1, better_hours_pct: 70 }, now });
const worse = cardHtml({ origin: "https://x.test", esc, zip: "20874", card, rel: { ...rel, outages: 2, better_hours_pct: 20 }, now });
check("Too many outages?: shown at 3+ outages or the worse third, not for a quiet ZIP", /Too many outages\?/.test(h) && /Too many outages\?/.test(worse) && !/Too many outages\?/.test(quiet) && /Compare with other places/.test(quiet));
check("computer: the streak keeps its height, Be ready fills the rest of the column so both columns end together", /grid-template-rows:auto 1fr/.test(h) && /\.zc-rdy\{align-self:stretch;display:flex\}/.test(h) && /\.zc-rdy \.rdy-t\{flex:1\}/.test(h) && /\.zc-rdy \.rdy-more\{display:flex/.test(h) && /\.zc-rdy \.rdy-go\{margin-top:auto\}/.test(h) && !/\.zc-rdy \.rdy-pic\{flex:1/.test(h));   // (Dec 16, owner; later "big gaps": the text side grows with what the plan covers, the banner keeps its size)
check("buttons keep their words on one line", /\.zc-btns>\*\{flex:1 1 auto;white-space:nowrap\}/.test(h));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("ZIPCARD TESTS FAILED"); process.exit(1); }
