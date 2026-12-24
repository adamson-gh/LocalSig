// (Dec 12, 2026, owner: "yes" to the mockup) the ZIP page's streak and report card - days since this ZIP's last significant
// outage, the longest quiet stretch since the archive began, the last 30 days as squares, and outage hours next door.
// Pure parts (streakOf, cardHtml) are tested in test/test_zipcard.mjs; zipCardData reads D1.
import { STALE, SIGNIFICANT, describe, rankText, EARLY_NOTE } from "./reliability.js";
import { hm } from "./hours.js";

const DAY = 864e5;
const mdDay = t => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
const mdShort = t => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric" }).format(new Date(t));

// evs: [{start, end}] significant events (UTC ISO), any order. began: the archive's first reading. outNow: 25+ out right now.
export function streakOf(evs, began, now, outNow = false) {
  const b = Date.parse(began); if (!Number.isFinite(b)) return null;
  const e = (evs || []).map(x => [Date.parse(x.start), Date.parse(x.end)]).filter(x => Number.isFinite(x[0]) && Number.isFinite(x[1])).sort((p, q) => p[0] - q[0]);
  let last = b, best = 0;
  for (const [s, f] of e) { best = Math.max(best, s - last); last = Math.max(last, f); }
  const cur = outNow ? 0 : Math.max(0, now - last);
  best = Math.max(best, cur);
  const days = [];   // the last 30 Maryland days, oldest first: true = a significant outage touched it
  const hit = new Set(); for (const [s, f] of e) for (let t = s; t <= f + 1; t += 36e5) hit.add(mdDay(Math.min(t, f)));
  for (let i = 29; i >= 0; i--) { const t = now - i * DAY; days.push({ out: hit.has(mdDay(t)) || (i === 0 && outNow), before: mdDay(t) < mdDay(b) }); }
  return { days: Math.floor(cur / DAY), record: Math.floor(best / DAY), began: b, outNow: !!outNow, squares: days, none: !e.length };
}

export async function zipCardData(env, zip, near) {
  const db = env.DB;
  const evs = (await db.prepare(`SELECT start, end FROM outage_event WHERE kind = 'zip' AND k = ? AND peak >= ${SIGNIFICANT} AND COALESCE(flat, 0) < ${STALE} ORDER BY start`).bind(zip).all()).results || [];
  const began = ((await db.prepare("SELECT MIN(ts_utc) m FROM outage_time").first()) || {}).m || null;
  const ks = [zip, ...(near || [])].map(String);
  const rel = ks.length ? (await db.prepare(`SELECT k, days, outages, hours, typical FROM reliability WHERE kind = 'zip' AND k IN (${ks.map(() => "?").join(",")})`).bind(...ks).all()).results || [] : [];
  return { evs, began, near: rel.map(r => ({ k: r.k, hours: (describe(r, "ZIP codes") || {}).hours || 0 })) };
}

const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
// card: zipCardData's result. names: zip -> place name. rel: this ZIP's reliability row. share: the page's share button html.
export function cardHtml({ origin, esc, zip, names = {}, card, rel, now = Date.now(), outNow = false, share = "", between = "" }) {   // (Dec 13, owner) between: shown between the streak and the report card (Be ready)
  if (!card || !card.began) return "";
  const s = streakOf(card.evs, card.began, now, outNow), d = describe(rel, "ZIP codes");
  if (!s) return "";
  const left = Math.max(0, s.record - s.days);
  const pct = s.record ? Math.max(2, Math.min(100, Math.round(s.days / s.record * 100))) : 100;
  const head = s.outNow ? `<p class="zc-k" style="color:var(--bad)">Streak</p><p class="zc-big">0 days</p><p class="zc-sub">Power's out here now - a new streak starts when it's back.</p>`
    : `<p class="zc-k">Streak</p><p class="zc-big">${esc(plural(s.days, "day"))}</p><p class="zc-sub">${s.none ? `without a big outage in ${esc(zip)} since records began ${esc(mdShort(s.began))}` : `without a big outage in ${esc(zip)}`}</p>`;
  const goal = s.outNow || s.none ? "" : left ? `${esc(plural(left, "more day"))} to tie the record` : "This is the longest quiet stretch on record here";
  const sq = s.squares.map(x => `<i style="background:${x.before ? "var(--line)" : x.out ? "#c05600" : "#70b77e"}"></i>`).join("");
  const nOut = s.squares.filter(x => x.out).length;
  const rows = (card.near || []).slice().sort((a, b) => (a.k === zip ? -1 : b.k === zip ? 1 : a.k.localeCompare(b.k)));
  const max = Math.max(1, ...rows.map(r => r.hours));
  const near = rows.length > 1 ? `<div class="zc-near"><p class="zc-h3">Outage hours next door</p>${rows.map(r => {
    const me = r.k === zip, w = r.hours ? Math.max(2, Math.round(r.hours / max * 100)) : 0, lab = `${r.k}${names[r.k] ? " " + names[r.k] : ""}`;
    const inner = `<span class="zc-l"${me ? ' style="font-weight:700"' : ""}>${esc(lab)}</span><span class="zc-t"><b style="width:${w}%;background:${me ? "#1a4480" : "#8d9297"}"></b></span><span class="zc-v">${esc(r.hours ? hm(r.hours) : "0 h")}</span>`;
    return me ? `<div class="zc-r">${inner}</div>` : `<a class="zc-r" href="${origin}/zip/${esc(r.k)}">${inner}</a>`; }).join("")}</div>` : "";
  // (Dec 12, owner: "keep it like you said") "Too many outages?" only where it fits: 3+ significant outages here, or the worse
  // third for outage hours. Elsewhere the guide stays one step away, from "Out at your home?" -> "Does this keep happening?"
  const often = !!rel && (Number(rel.outages) >= 3 || (Number(rel.hours) > 0 && Number(rel.better_hours_pct) <= 33));
  const report = d ? `<section class="zc-box zc-st"><h2 style="margin:0">How ${esc(zip)} stacks up</h2>
<p class="zc-sub" style="margin-top:2px">${d.early ? `<span class="early">EARLY</span> Recent weeks · ${esc(EARLY_NOTE.toLowerCase().replace(/\.$/, ""))}` : `Over the last ${esc(String(rel.days))} days, per year`}</p>
<p style="margin:0;font-size:18px;font-weight:600">${esc(rankText(rel.better_hours_pct, rel.hours, "ZIP codes"))}.</p>
<div class="zc-scale" role="img" aria-label="${esc(String(rel.better_hours_pct))}% of Maryland ZIP codes had more outage hours"><i style="left:${Math.max(1, Math.min(99, +rel.better_hours_pct || 0))}%"></i></div><div class="zc-ends"><span>Most outage hours</span><span>Fewest</span></div>
<div class="zc-tiles num"><div><b>${esc(String(d.outages))}</b><span>significant ${d.outages === 1 ? "outage" : "outages"}</span></div><div><b>${esc(hm(d.hours))}</b><span>with an outage</span></div><div><b>${rel.outages ? esc(hm(d.typical)) : "-"}</b><span>typical length</span></div></div>
${near}
<div class="zc-btns">${share}${often ? `<a class="zc-b2" href="${origin}/help/rights?zip=${esc(zip)}">Too many outages?</a>` : ""}<a class="zc-b2" href="${origin}/reliability">Compare with other places</a></div>
<p class="src" style="margin:0">Plain counts compared with other ZIP codes, not a score. Significant means a group of homes out, not just one or two.</p></section>` : "";
  return `<style>.zc-pair{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}@media (min-width:900px){.zc-pair{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}.zc-sk{grid-column:1;grid-row:1}.zc-rdy{grid-column:1;grid-row:2}.zc-st{grid-column:2;grid-row:1/span 2}.zc-rdy .rdy{flex-direction:column;align-items:stretch}.zc-pair{grid-template-rows:auto 1fr}.zc-rdy{align-self:stretch;display:flex}.zc-rdy .rdy{display:flex;flex:1}.zc-rdy .rdy-pic{flex:0 0 auto;padding:22px 18px}.zc-rdy .rdy-t{flex:1}.zc-rdy .rdy-more{display:flex;flex-direction:column;gap:12px;margin:8px 0 6px;padding-top:14px;border-top:1px solid var(--line)}.zc-rdy .rdy-mk{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}.zc-rdy .rdy-mi{display:flex;flex-direction:column;font-size:15px;line-height:1.4;color:var(--mute)}.zc-rdy .rdy-mi i{font-style:normal;font-weight:700;color:var(--ink)}.zc-rdy .rdy-go{margin-top:auto}}.zc .rdy{margin:0}.zc{display:flex;flex-direction:column;gap:16px;margin:18px 0}.zc-box{border:1px solid var(--line);border-radius:12px;padding:18px 20px;display:flex;flex-direction:column;gap:14px}
.zc-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}.zc-k{margin:0;font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--ok)}
.zc-big{margin:4px 0 0;font-size:48px;font-weight:800;line-height:1}.zc-sub{margin:6px 0 0;font-size:15px;color:var(--soft)}.zc-rec{background:var(--okbg);border-radius:10px;padding:10px 14px;text-align:center}
.zc-rec span{display:block;font-size:13px;font-weight:600;color:var(--soft)}.zc-rec b{font-size:24px;color:var(--ok)}.zc-bar{height:12px;border-radius:6px;background:var(--line);overflow:hidden}.zc-bar i{display:block;height:100%;border-radius:6px;background:var(--ok)}
.zc-sq{display:flex;gap:3px}.zc-sq i{flex:1;height:22px;border-radius:4px}.zc-leg{display:flex;gap:16px;flex-wrap:wrap;font-size:13px;color:var(--mute)}.zc-leg span{display:flex;align-items:center;gap:6px}.zc-leg i{width:12px;height:12px;border-radius:3px}
.zc-scale{position:relative;height:14px;border-radius:7px;background:linear-gradient(90deg,#f8e1de,#fef0c8,#ecf3ec)}.zc-scale i{position:absolute;top:-5px;width:6px;height:24px;margin-left:-3px;border-radius:3px;background:var(--accent);box-shadow:0 0 0 2px #fff}
.zc-ends{display:flex;justify-content:space-between;font-size:13px;color:var(--mute);margin-top:-6px}.zc-tiles{display:flex;flex-wrap:wrap;gap:10px}.zc-tiles div{flex:1 1 140px;background:var(--band);border-radius:10px;padding:12px}
.zc-tiles b{display:block;font-size:26px;font-weight:800}.zc-tiles span{font-size:14px;color:var(--soft)}.zc-near{display:flex;flex-direction:column;gap:4px}.zc-h3{margin:0 0 4px;font-size:15px;font-weight:700}
.zc-r{display:flex;align-items:center;gap:10px;min-height:36px;color:var(--ink);text-decoration:none}a.zc-r:hover .zc-l{text-decoration:underline}.zc-l{width:150px;flex:none;font-size:14px}.zc-t{flex:1;height:12px;border-radius:6px;background:var(--band);overflow:hidden}
.zc-t b{display:block;height:100%;border-radius:6px}.zc-v{width:64px;flex:none;text-align:right;font-size:14px;color:var(--soft);white-space:nowrap}.zc-btns{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.zc-b2{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 14px;border:2px solid var(--link);border-radius:6px;font-weight:700;text-decoration:none;box-sizing:border-box}
.zc-btns>*{flex:1 1 auto;white-space:nowrap}.zc-btns .share{width:100%}@media(max-width:480px){.zc-l{width:116px;font-size:13px}.zc-v{width:56px;font-size:13px}.zc-r{gap:8px}}</style>
<div class="zc"><div class="zc-pair"><section class="zc-box zc-sk"><div class="zc-top"><div>${head}</div>${s.record && !s.outNow ? `<div class="zc-rec"><span>Record here</span><b>${esc(plural(s.record, "day"))}</b></div>` : ""}</div>
${goal ? `<div><div class="zc-bar"><i style="width:${pct}%"></i></div><p class="zc-sub" style="font-size:14px">${goal}</p></div>` : ""}
<div><div class="zc-leg" style="justify-content:space-between;margin-bottom:6px"><span>Last 30 days</span><span>today</span></div>
<div class="zc-sq" role="img" aria-label="Last 30 days: significant outages on ${nOut} ${nOut === 1 ? "day" : "days"}">${sq}</div>
<div class="zc-leg" style="margin-top:6px"><span><i style="background:#70b77e"></i>Power on</span><span><i style="background:#c05600"></i>A big outage (${SIGNIFICANT}+ homes)</span>${s.squares.some(x => x.before) ? `<span><i style="background:var(--line)"></i>Before records began</span>` : ""}</div></div></section>
${report}${between ? `<div class="zc-rdy">${between}</div>` : ""}</div></div>`;   // (Dec 15, owner's printout) the streak and "stacks up" side by side on a computer; Be ready after them. (Dec 16, owner: "not filled in properly") the streak keeps its own height and Be ready fills the rest of the column, so both columns end together
}
