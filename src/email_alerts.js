// (Dec 9, 2026, owner: "yes both" to the rule: "Email alerts: a confirmed sign-up, one email when power goes out in a place they picked
// and one when it's back, a one-tap unsubscribe that deletes the address, and nothing kept but the address and the places.")
// The same on/off logic as the phone alerts (alerts.js step), so both always agree; the "still out after an hour" step is kept in the
// state but not emailed. Sent through Resend (env.RESEND_KEY, a Worker secret the owner sets); without it, email alerts are off.
import { place, status, step, MAX_PLACES, withHistory } from "./alerts.js";
import { companiesOf } from "./home_steps.js";
import { COUNTY_LINES } from "./help.js";
import { ZIPS_BY_COUNTY } from "./zipcounty.js";
const COUNTY_OF = {}; for (const [slug, zs] of Object.entries(ZIPS_BY_COUNTY)) for (const z of zs) COUNTY_OF[z[0]] = slug;
export const countyOfPlace = p => p ? (p.kind === "zip" ? COUNTY_OF[p.key] || "" : p.key) : "";

export const MAX_EMAIL_SUBS = 80;   // Resend's free plan: 100 emails a day
export const FROM = "Local Signals <alerts@mail.localsignals.org>";   // (Dec 9) the verified sending subdomain (Resend setup)
const rand = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
export const isOn = env => !!(env && env.DB && env.RESEND_KEY);

/** Validate a sign-up -> {email, places} or {error}. Pure. */
export function readEmailSignup(b) {
  const email = String((b && b.email) || "").trim().toLowerCase();
  if (!/^[^\s@<>"]{1,64}@[a-z0-9.-]{1,180}\.[a-z]{2,}$/.test(email)) return { error: "That email address doesn't look right." };
  if (b && b.website) return { error: "Not saved." };   // the hidden field only robots fill in
  const places = [], seen = new Set();
  for (const raw of String((b && b.places) || "").split(/[,;]+/).slice(0, 20)) {
    const p = place(raw);
    if (p && !seen.has(p.kind + p.key)) { seen.add(p.kind + p.key); places.push(p); }
  }
  if (!places.length) return { error: "Add at least one Maryland ZIP code or county." };
  if (places.length > MAX_PLACES) return { error: `Up to ${MAX_PLACES} places per address.` };
  return { email, places };
}

export async function send(env, to, subject, text, unsub) {
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: "Bearer " + env.RESEND_KEY, "content-type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [to], subject, text, headers: unsub ? { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined }) });
  return r.status;
}

/** A sign-up -> always the same answer, {ok, confirm} or a form error, so the page never shows whether an address is signed up.
 * (Dec 12, owner: "look up best practices for subscription emails" -> "yes") a new address gets the confirm email; an address already
 * confirmed gets an email asking to confirm the change - nothing changes until they tap it (anyone could type their address). */
export const CHANGE_RX = /^[a-z0-9-]{1,40}(?:,[a-z0-9-]{1,40}){0,9}$/;
export const placesParam = places => places.map(p => p.key).join(",");
export async function emailSignup(env, b, origin, { sender = send } = {}) {
  if (!isOn(env)) return { error: "Email alerts aren't switched on yet." };
  const r = readEmailSignup(b);
  if (r.error) return r;
  const same = { ok: true, confirm: true };
  const had = await env.DB.prepare("SELECT id, token, confirmed, places FROM email_subs WHERE email = ?").bind(r.email).first();
  const labels = ps => ps.map(p => p.label).join(", ");
  if (had && had.confirmed) {
    let old = []; try { old = JSON.parse(had.places || "[]"); } catch (e) {}
    const add = !!(b && b.add), next = add ? [...old, ...r.places.filter(p => !old.some(o => o.key === p.key && o.kind === p.kind))] : r.places;
    if (next.length > MAX_PLACES) return same;   // too many to add: nothing to confirm, and the page still says the same
    const link = `${origin}/alerts/email/change?t=${had.token}&p=${encodeURIComponent(placesParam(next))}`;
    await sender(env, r.email, "Confirm a change to your Local Signals alerts",
      `Someone (we hope you) asked to ${add ? "add " + labels(r.places.filter(p => !old.some(o => o.key === p.key && o.kind === p.kind))) + " to" : "change"} your outage alerts.\n\n` +
      `Now: ${labels(old) || "none"}\nAfter the change: ${labels(next)}\n\nYes, make the change: ${link}\n\nIf it wasn't you, ignore this email - nothing changes.\n\n` +
      `See or change your places: ${origin}/alerts/email/manage?t=${had.token}\nStop these emails: ${origin}/alerts/email/stop?t=${had.token}\n\nLocal Signals - ${origin}`, null).catch(() => 0);
    return same;
  }
  if (!had) {
    const n = (await env.DB.prepare("SELECT count(*) n FROM email_subs").first()) || {};
    if ((n.n || 0) >= MAX_EMAIL_SUBS) return { error: "Email alerts are full right now - phone alerts still work." };
  }
  const token = had ? had.token : rand();
  if (had) await env.DB.prepare("UPDATE email_subs SET places = ? WHERE id = ?").bind(JSON.stringify(r.places), had.id).run();
  else await env.DB.prepare("INSERT INTO email_subs (id, email, places, state, token, confirmed, created) VALUES (?, ?, ?, '{}', ?, 0, ?)")
    .bind(rand(), r.email, JSON.stringify(r.places), token, new Date().toISOString()).run();
  const link = `${origin}/alerts/email/confirm?t=${token}`;
  const code = await sender(env, r.email, "Confirm your Local Signals outage alerts",
    `Someone (we hope you) asked for an email when the power goes out - and when it's back - in: ${labels(r.places)}.\n\nConfirm: ${link}\n\nIf it wasn't you, ignore this email and nothing more will be sent.\n\nLocal Signals - ${origin}`, null).catch(() => 0);
  if (!(code >= 200 && code < 300)) {   // not sent: say so, don't keep a sign-up nobody can confirm, note why for the owner
    if (!had) await env.DB.prepare("DELETE FROM email_subs WHERE token = ?").bind(token).run();
    await env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'email', 'error', ?)").bind(new Date().toISOString().slice(0, 19) + "Z", "confirm email not sent: " + code).run().catch(() => null);
    return { error: "We couldn't send the email right now - please try again later." };
  }
  return same;
}

/** The change link from that email: the places in the link become the subscriber's places. */
export async function emailChange(env, token, p) {
  if (!env || !env.DB || !/^[0-9a-f]{32}$/.test(String(token || "")) || !CHANGE_RX.test(String(p || ""))) return null;
  const s = await env.DB.prepare("SELECT id FROM email_subs WHERE token = ? AND confirmed = 1").bind(token).first();
  if (!s) return null;
  const places = [], seen = new Set();
  for (const k of String(p).split(",")) { const x = place(k); if (x && !seen.has(x.kind + x.key)) { seen.add(x.kind + x.key); places.push(x); } }
  if (!places.length || places.length > MAX_PLACES) return null;
  await env.DB.prepare("UPDATE email_subs SET places = ? WHERE id = ?").bind(JSON.stringify(places), s.id).run();
  return places;
}
/** The manage page's places (the token is the key - it only arrives in the subscriber's own emails). */
export async function emailMine(env, token) {
  if (!env || !env.DB || !/^[0-9a-f]{32}$/.test(String(token || ""))) return null;
  const s = await env.DB.prepare("SELECT places FROM email_subs WHERE token = ? AND confirmed = 1").bind(token).first();
  try { return s ? JSON.parse(s.places || "[]") : null; } catch (e) { return null; }
}

/** The confirm link: what's already out is the starting point, not news. */
export async function emailConfirm(env, token, snap) {
  const s = env && env.DB && /^[0-9a-f]{32}$/.test(String(token || "")) ? await env.DB.prepare("SELECT id, places FROM email_subs WHERE token = ?").bind(token).first() : null;
  if (!s) return null;
  const state = {};
  for (const p of JSON.parse(s.places || "[]")) { const st = status(p, snap); if (st && st.out) state[p.kind + ":" + p.key] = { since: Date.now(), hour: false }; }
  await env.DB.prepare("UPDATE email_subs SET confirmed = 1, confirmed_at = ?, state = ? WHERE id = ?").bind(new Date().toISOString(), JSON.stringify(state), s.id).run();
  return JSON.parse(s.places || "[]");
}
/** The unsubscribe link: the address and its places are deleted. */
export async function emailStop(env, token) {
  if (!env || !env.DB || !/^[0-9a-f]{32}$/.test(String(token || ""))) return false;
  await env.DB.prepare("DELETE FROM email_subs WHERE token = ?").bind(token).run();
  return true;
}

/** Every 15 minutes, after the phone alerts: out and back by email; "still out after an hour" kept in the state, not sent. */
// (Dec 10, owner: "does it provide action steps also?" -> rule said back -> "yes") a few steps under the first line, so the email
// is useful without a click. Food times: USDA/FDA (closed fridge about 4 hours, full freezer about 48; toss perishables above 40 F for 2+ hours).
// (Dec 17, owner: "the outage email can also provide a link to report the outage and also other important numbers like for heating centers")
export function stepsFor(title, origin, county = "") {
  if (/^Power out/.test(title)) {
    const cos = companiesOf(county), warm = COUNTY_LINES[county];
    return ["Report it - even if neighbors are out, don't assume someone else has:",
      ...(cos.length ? cos.map(c => `- ${c.name}: call ${c.phone}${c.map ? ` or report online: ${c.map}` : ""}`) : ["- Call the power company on your bill."]),
      ...(cos.length > 1 ? ["  (Yours is the one on your bill.)"] : []), "",
      "What to do:",
      "- Keep the fridge and freezer closed: food stays cold about 4 hours in a closed fridge, about 48 in a full freezer.",
      "- A generator runs outside only, far from windows and doors (carbon monoxide). Never a grill or camp stove inside.",
      "- Unplug the TV and computer - power can come back with a surge.", "",
      "Important numbers:",
      warm ? `- Warming centers and shelters: ${warm}` : "- Warming or cooling centers: dial 211.",
      "- 211: local help, any time.",
      "- 911: emergencies, or a downed power line - stay well away from it.",
      `- If it runs long, where to go: ${origin}/help/long-outage${county ? "?county=" + county : ""}`].join("\n");
  }
  if (/^(Power back|Mostly back)/.test(title)) return ["Now:",
    "- Throw out fridge food that sat above 40\u00b0F for more than 2 hours.",
    `- Still out at your home while the area is back? Report it again - it may be just your line: ${origin}/help/just-me`].join("\n");
  return "";
}
export async function emailCheck(env, snap, { origin = "https://localsignals.org", sender = send, nowMs = Date.now() } = {}) {
  const out = { subs: 0, sent: 0, failed: 0 };
  if (!isOn(env)) return { ...out, skipped: "off" };
  const subs = (await env.DB.prepare("SELECT id, email, places, state, token FROM email_subs WHERE confirmed = 1").all()).results || [], memo = new Map();
  for (const s of subs) {
    out.subs++;
    let state, places;
    try { state = JSON.parse(s.state || "{}"); places = JSON.parse(s.places || "[]"); } catch (e) { continue; }
    let changed = false;
    for (const p of places) {
      const now = status(p, snap), k = p.kind + ":" + p.key, r0 = step(p, state[k] || null, now, nowMs, origin);
      const r = r0.message ? { ...r0, message: await withHistory(env, p, now, r0.message, nowMs, memo) } : r0;   // (Dec 28) how long these usually last
      if (JSON.stringify(r.state) !== JSON.stringify(state[k] || null)) { changed = true; if (r.state) state[k] = r.state; else delete state[k]; }
      if (r.message && !/^Still out/.test(r.message.title)) {
        const unsub = `${origin}/alerts/email/stop?t=${s.token}`;
        try {
          // (Dec 12) why they got it, their places, change and stop - and never a product pick in an alert
          const code = await sender(env, s.email, r.message.title, `${r.message.body}${stepsFor(r.message.title, origin, countyOfPlace(p)) ? "\n\n" + stepsFor(r.message.title, origin, countyOfPlace(p)) : ""}\n\nDetails: ${r.message.url}\n\n` +
            `You get this because you asked Local Signals for outage emails for: ${places.map(x => x.label).join(", ")}.\nChange your places: ${origin}/alerts/email/manage?t=${s.token}\nStop these emails: ${unsub}\n\nLocal Signals`, unsub);
          if (code >= 200 && code < 300) out.sent++; else out.failed++;
        } catch (e) { out.failed++; }
      }
    }
    if (changed) await env.DB.prepare("UPDATE email_subs SET state = ? WHERE id = ?").bind(JSON.stringify(state), s.id).run();
  }
  return out;
}
