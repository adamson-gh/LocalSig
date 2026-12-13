// (Dec 13, owner: "yes that's right") Local Signals emails installers on a list the owner approves, so he's out of the outreach.
// Rule, as agreed: one pitch and one follow-up a week later (only if they haven't signed up), then never again; a one-click
// "no thanks" in every email removes them for good; a small daily limit; a postal address at the bottom (CAN-SPAM); replies go to
// the owner's address (env.OUTREACH_REPLY_TO). Nothing is sent until env.OUTREACH_POSTAL and env.OUTREACH_REPLY_TO are set, and
// only rows the owner approved in Morty. Business addresses only, taken from each company's own public website.
import { COUNTIES } from "./counties.js";

// From and the sign-off use the owner's first name from a secret (env.OUTREACH_NAME), never the code; the same sending domain as the alerts
export const fromOf = name => `${name ? name + " at " : ""}Local Signals <hello@mail.localsignals.org>`;
export const DAILY = 5, FOLLOW_DAYS = 7;
const DAY = 864e5;
const countyName = s => (COUNTIES.find(c => c.slug === s) || {}).name || s;
const clean = (v, n) => String(v || "").replace(/\s+/g, " ").trim().slice(0, n);
const hex = buf => Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
export const isOn = env => !!(env && env.DB && env.RESEND_KEY && env.OUTREACH_POSTAL && env.OUTREACH_REPLY_TO);

/** Morty's list -> rows added as "proposed"; an address already on file (sent, refused or a sponsor) is never added again. */
export async function addOutreach(env, rows, now = Date.now()) {
  let added = 0, skipped = 0;
  for (const r of (Array.isArray(rows) ? rows : []).slice(0, 100)) {
    const email = clean(r.email, 120).toLowerCase(), county = String(r.county || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !COUNTIES.some(c => c.slug === county) || !clean(r.business, 80)) { skipped++; continue; }
    const seen = await env.DB.prepare("SELECT 1 x FROM outreach WHERE email = ?").bind(email).first() || await env.DB.prepare("SELECT 1 x FROM sponsor_requests WHERE email = ?").bind(email).first().catch(() => null);
    if (seen) { skipped++; continue; }
    await env.DB.prepare("INSERT INTO outreach (ts, county, business, email, website, why, status, token) VALUES (?, ?, ?, ?, ?, ?, 'proposed', ?)")
      .bind(new Date(now).toISOString(), county, clean(r.business, 80), email, clean(r.website, 200), clean(r.why, 200) || null, hex(crypto.getRandomValues(new Uint8Array(16)))).run();
    added++;
  }
  return { ok: true, added, skipped };
}
export async function approveOutreach(env) {
  const r = await env.DB.prepare("UPDATE outreach SET status = 'approved' WHERE status = 'proposed'").run();
  return { ok: true, approved: (r && ((r.meta && r.meta.changes) ?? r.changes)) || 0 };
}
/** (Dec 13, owner: "we already sent aj long something") the owner takes one off the list before it's emailed. */
export async function skipOutreach(env, id) {
  const r = await env.DB.prepare("UPDATE outreach SET status = 'skipped' WHERE id = ? AND status IN ('proposed', 'approved')").bind(parseInt(id, 10) || 0).run();
  return ((r && ((r.meta && r.meta.changes) ?? r.changes)) || 0) ? { ok: true } : { error: "not on the waiting list" };
}
export async function stopOutreach(env, token) {
  if (!/^[a-f0-9]{32}$/.test(String(token || ""))) return false;
  const r = await env.DB.prepare("UPDATE outreach SET status = 'optout' WHERE token = ?").bind(token).run();
  return !!((r && ((r.meta && r.meta.changes) ?? r.changes)) || 0);
}

/** The two emails. Plain text, short, the owner's tone; the postal address and the no-thanks link at the bottom. */
export function pitchText(row, origin, postal, follow = false, name = "") {
  const sign = name ? `${name}\nLocal Signals` : "Local Signals";
  const cn = countyName(row.county), stop = `${origin}/outreach/stop/${row.token}`;
  const foot = `\n\n--\nNo thanks? One click and you won't hear from us again: ${stop}\nLocal Signals, ${postal}`;
  if (follow) return {
    subject: `Re: A sponsor spot for ${cn} homeowners`,
    text: `Hi,\n\nA quick follow-up in case my note last week got buried. The ${cn} sponsor spot on Local Signals is still open: one installer per county, $49 a month, cancel anytime, and homeowners call you directly.\n\nEverything is at ${origin}/sponsor?county=${row.county} - signing up takes about 3 minutes.\n\nThis is my last email about it.\n\nThanks,\n${sign}${foot}` };
  return {
    subject: `A sponsor spot for ${cn} homeowners shopping for backup power`,
    text: `Hi,\n\nI run Local Signals (localsignals.org), a free site that shows Marylanders whether their power is out, ZIP by ZIP, and helps them work out how much backup power their home needs.\n\nWhen someone's answer turns out to be a whole-home system, we show one local installer, labeled Sponsored, with a Call button and a link to their site. Only one installer per county.${row.why ? `\n\n${row.why}` : ""}\n\nI'm offering the ${cn} spot as a founding sponsor: $49 a month, month to month, price locked for 6 months, with a monthly count of views, calls and website taps. We never collect or sell visitor details; homeowners call you directly.\n\nEverything is at ${origin}/sponsor?county=${row.county} - what the spot looks like, the rules, and a sign-up that takes about 3 minutes. Happy to answer questions by email.\n\nThanks,\n${sign}${foot}` };
}

async function sendOne(env, to, mail, stop, fetcher) {
  const r = await fetcher("https://api.resend.com/emails", { method: "POST", headers: { authorization: "Bearer " + env.RESEND_KEY, "content-type": "application/json" },
    body: JSON.stringify({ from: fromOf(env.OUTREACH_NAME), to: [to], reply_to: env.OUTREACH_REPLY_TO, subject: mail.subject, text: mail.text,
      headers: { "List-Unsubscribe": `<${stop}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }) });
  return r.status;
}

/** Hourly: Tuesday-Thursday, 9 AM-noon Maryland time (owner, Dec 13: "what's the best time" - B2B studies agree on midweek
 * mornings), up to DAILY a day, follow-ups due first. -> { sent, followed }. */
export async function outreachCheck(env, origin, now = Date.now(), fetcher = fetch) {
  if (!isOn(env)) return { sent: 0, followed: 0, off: true };
  const md = new Date(now - 5 * 36e5), h = md.getUTCHours(), wd = md.getUTCDay();
  if (wd < 2 || wd > 4 || h < 9 || h >= 12) return { sent: 0, followed: 0 };
  const today = new Date(Date.UTC(md.getUTCFullYear(), md.getUTCMonth(), md.getUTCDate()) + 5 * 36e5).toISOString();
  const done = (await env.DB.prepare("SELECT count(*) n FROM outreach WHERE sent1 >= ? OR sent2 >= ?").bind(today, today).first() || {}).n || 0;
  let room = Math.max(0, DAILY - done), sent = 0, followed = 0;
  const signed = async r => !!(await env.DB.prepare("SELECT 1 x FROM sponsor_requests WHERE email = ? OR lower(business) = lower(?)").bind(r.email, r.business).first().catch(() => null));
  const due = (await env.DB.prepare("SELECT * FROM outreach WHERE status = 'sent1' AND sent1 < ? ORDER BY sent1 LIMIT 20").bind(new Date(now - FOLLOW_DAYS * DAY).toISOString()).all()).results || [];
  for (const r of due) {
    if (!room) break;
    if (await signed(r)) { await env.DB.prepare("UPDATE outreach SET status = 'signed' WHERE id = ?").bind(r.id).run(); continue; }
    if ((await sendOne(env, r.email, pitchText(r, origin, env.OUTREACH_POSTAL, true, env.OUTREACH_NAME), `${origin}/outreach/stop/${r.token}`, fetcher)) < 300) {
      await env.DB.prepare("UPDATE outreach SET status = 'sent2', sent2 = ? WHERE id = ?").bind(new Date(now).toISOString(), r.id).run(); followed++; room--;
    }
  }
  const fresh = (await env.DB.prepare("SELECT * FROM outreach WHERE status = 'approved' ORDER BY ts LIMIT ?").bind(room).all()).results || [];
  for (const r of fresh) {
    if (await signed(r)) { await env.DB.prepare("UPDATE outreach SET status = 'signed' WHERE id = ?").bind(r.id).run(); continue; }
    if ((await sendOne(env, r.email, pitchText(r, origin, env.OUTREACH_POSTAL, false, env.OUTREACH_NAME), `${origin}/outreach/stop/${r.token}`, fetcher)) < 300) {
      await env.DB.prepare("UPDATE outreach SET status = 'sent1', sent1 = ? WHERE id = ?").bind(new Date(now).toISOString(), r.id).run(); sent++;
    }
  }
  return { sent, followed };
}
