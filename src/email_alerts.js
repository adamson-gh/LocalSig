// (Dec 9, 2026, owner: "yes both" to the rule: "Email alerts: a confirmed sign-up, one email when power goes out in a place they picked
// and one when it's back, a one-tap unsubscribe that deletes the address, and nothing kept but the address and the places.")
// The same on/off logic as the phone alerts (alerts.js step), so both always agree; the "still out after an hour" step is kept in the
// state but not emailed. Sent through Resend (env.RESEND_KEY, a Worker secret the owner sets); without it, email alerts are off.
import { place, status, step, MAX_PLACES } from "./alerts.js";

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

/** A sign-up: saved unconfirmed (or the places updated), and one email asking to confirm. */
export async function emailSignup(env, b, origin, { sender = send } = {}) {
  if (!isOn(env)) return { error: "Email alerts aren't switched on yet." };
  const r = readEmailSignup(b);
  if (r.error) return r;
  const had = await env.DB.prepare("SELECT id, token, confirmed, places FROM email_subs WHERE email = ?").bind(r.email).first();
  // (Dec 11) from a ZIP page's box (add: true) the ZIP joins the places already picked instead of replacing them
  if (had && b && b.add) { try { const old = JSON.parse(had.places || "[]"); r.places = [...old, ...r.places.filter(p => !old.some(o => o.key === p.key && o.kind === p.kind))]; } catch (e) { /* unreadable old list: keep the new one */ } }
  if (!had) {
    const n = (await env.DB.prepare("SELECT count(*) n FROM email_subs").first()) || {};
    if ((n.n || 0) >= MAX_EMAIL_SUBS) return { error: "Email alerts are full right now - phone alerts above still work." };
  }
  const token = had ? had.token : rand();
  if (had) await env.DB.prepare("UPDATE email_subs SET places = ? WHERE id = ?").bind(JSON.stringify(r.places), had.id).run();
  else await env.DB.prepare("INSERT INTO email_subs (id, email, places, state, token, confirmed, created) VALUES (?, ?, ?, '{}', ?, 0, ?)")
    .bind(rand(), r.email, JSON.stringify(r.places), token, new Date().toISOString()).run();
  if (had && had.confirmed) return { ok: true, confirmed: true, places: r.places };
  const link = `${origin}/alerts/email/confirm?t=${token}`;
  const code = await sender(env, r.email, "Confirm your Local Signals outage alerts",
    `Someone (we hope you) asked for an email when the power goes out - and when it's back - in: ${r.places.map(p => p.label).join(", ")}.\n\nConfirm: ${link}\n\nIf it wasn't you, ignore this email and nothing more will be sent.\n\nLocal Signals - ${origin}`, null).catch(() => 0);
  if (!(code >= 200 && code < 300)) {   // not sent: say so, don't keep a sign-up nobody can confirm, note why for the owner
    if (!had) await env.DB.prepare("DELETE FROM email_subs WHERE token = ?").bind(token).run();
    await env.DB.prepare("INSERT INTO collector_runs (ts, name, status, detail) VALUES (?, 'email', 'error', ?)").bind(new Date().toISOString().slice(0, 19) + "Z", "confirm email not sent: " + code).run().catch(() => null);
    return { error: "We couldn't send the confirmation email right now - please try again later." };
  }
  return { ok: true, confirm: true, places: r.places };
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
export function stepsFor(title, origin) {
  if (/^Power out/.test(title)) return ["What to do:",
    "- Report it to your power company, even if neighbors are out - don't assume someone else has. The page below names yours.",
    "- Keep the fridge and freezer closed: food stays cold about 4 hours in a closed fridge, about 48 in a full freezer.",
    "- A generator runs outside only, far from windows and doors (carbon monoxide)."].join("\n");
  if (/^(Power back|Mostly back)/.test(title)) return ["Now:",
    "- Throw out fridge food that sat above 40\u00b0F for more than 2 hours.",
    `- Still out at your home while the area is back? Report it again - it may be just your line: ${origin}/help/just-me`].join("\n");
  return "";
}
export async function emailCheck(env, snap, { origin = "https://localsignals.org", sender = send, nowMs = Date.now() } = {}) {
  const out = { subs: 0, sent: 0, failed: 0 };
  if (!isOn(env)) return { ...out, skipped: "off" };
  const subs = (await env.DB.prepare("SELECT id, email, places, state, token FROM email_subs WHERE confirmed = 1").all()).results || [];
  for (const s of subs) {
    out.subs++;
    let state, places;
    try { state = JSON.parse(s.state || "{}"); places = JSON.parse(s.places || "[]"); } catch (e) { continue; }
    let changed = false;
    for (const p of places) {
      const k = p.kind + ":" + p.key, r = step(p, state[k] || null, status(p, snap), nowMs, origin);
      if (JSON.stringify(r.state) !== JSON.stringify(state[k] || null)) { changed = true; if (r.state) state[k] = r.state; else delete state[k]; }
      if (r.message && !/^Still out/.test(r.message.title)) {
        const unsub = `${origin}/alerts/email/stop?t=${s.token}`;
        try {
          const code = await sender(env, s.email, r.message.title, `${r.message.body}${stepsFor(r.message.title, origin) ? "\n\n" + stepsFor(r.message.title, origin) : ""}\n\nDetails: ${r.message.url}\n\nStop these emails: ${unsub}\n\nLocal Signals`, unsub);
          if (code >= 200 && code < 300) out.sent++; else out.failed++;
        } catch (e) { out.failed++; }
      }
    }
    if (changed) await env.DB.prepare("UPDATE email_subs SET state = ? WHERE id = ?").bind(JSON.stringify(state), s.id).run();
  }
  return out;
}
