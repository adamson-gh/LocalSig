// (Dec 10, owner: "perhaps opportunity to offer subscription to frost alert for plant lovers?" -> rule said back -> "yes")
// Frost heads-up by email for a ZIP code or county: one email the afternoon before a night with frost possible or colder (tonight's
// forecast low 36°F or below), only after 7 or more frost-free nights in a row (each with a recorded low of 37°F or above) - the
// first frost of fall and any late spring frost, never every winter night. Confirmed sign-up, a stop link in every email that deletes
// the address; nothing kept but the address and the places. Sent at 3 PM Maryland time (the hourly run), once a day at most.
// Same sender and cap as the outage emails (email_alerts.js). Also: frostLine(low) for the county and ZIP pages.
import { place, MAX_PLACES } from "./alerts.js";
import { send as sendEmail, isOn, MAX_EMAIL_SUBS } from "./email_alerts.js";
import { COUNTIES } from "./counties.js";
import { ZIPS_BY_COUNTY } from "./zipcounty.js";
import { frostOf } from "./layers.js";

export const FROST_AT = 36, FREE_NIGHTS = 7, SEND_HOUR = 15;
const rand = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
const mdDay = t => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
const mdHour = t => Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false }).format(new Date(t))) % 24;
const countyOf = p => p.kind === "county" ? p.key : (Object.entries(ZIPS_BY_COUNTY).find(([, zs]) => zs.some(x => x[0] === p.key)) || [null])[0];

export const STEPS = {
  "frost possible": "Cover tender plants tonight (a sheet or frost cloth, not plastic touching the leaves) and bring in potted plants that can't take frost.",
  "freeze": "Bring potted plants inside, cover what stays out, water the soil in the afternoon (moist soil holds heat), and drain and store garden hoses.",
  "hard freeze": "Tender plants won't survive uncovered: bring them in. Drain hoses and shut off outdoor faucets so pipes don't burst."
};

/** A county or ZIP page line: tonight's frost level and low ('' without a low). */
export const frostLine = low => Number.isFinite(low) ? `${frostOf(low)[0].toUpperCase() + frostOf(low).slice(1)} (low ${low}°F)` : "";   // shown after "Tonight"

/** Counties where tonight is a frost night after 7+ frost-free nights: {slug: {low, level, free}}. rows: [{county, day, low_f}] newest per day. */
export function dueFromRows(rows, today, at = FROST_AT) {   // at: 36 for frost, 32 for the first freeze (nuggets.js)
  const by = {};
  for (const r of rows) (by[r.county] = by[r.county] || {})[r.day] = r.low_f;
  const out = {};
  for (const [slug, days] of Object.entries(by)) {
    const low = days[today];
    if (!Number.isFinite(low) || low > at) continue;
    let free = 0;
    for (let i = 1; i <= 30; i++) {
      const d = mdDay(Date.parse(today + "T12:00:00Z") - i * 864e5), v = days[d];
      if (!Number.isFinite(v) || v <= at) break;
      free++;
    }
    if (free >= FREE_NIGHTS) out[slug] = { low, level: frostOf(low), free };
  }
  return out;
}

export async function frostDue(env, now = Date.now(), at = FROST_AT) {
  const today = mdDay(now), since = mdDay(now - 31 * 864e5);
  const rows = (await env.DB.prepare("SELECT county, day, low_f FROM forecast_day f WHERE day >= ? AND day <= ? AND low_f IS NOT NULL AND issued = (SELECT MAX(issued) FROM forecast_day g WHERE g.county = f.county AND g.day = f.day AND g.low_f IS NOT NULL)")
    .bind(since, today).all()).results || [];
  return dueFromRows(rows, today, at);
}

export function readFrostSignup(b) {
  const email = String((b && b.email) || "").trim().toLowerCase();
  if (!/^[^\s@<>"]{1,64}@[a-z0-9.-]{1,180}\.[a-z]{2,}$/.test(email)) return { error: "That email address doesn't look right." };
  if (b && b.website) return { error: "Not saved." };
  const places = [], seen = new Set();
  for (const raw of String((b && b.places) || "").split(/[,;]+/).slice(0, 20)) {
    const p = place(raw);
    if (p && !seen.has(p.kind + p.key)) { seen.add(p.kind + p.key); places.push({ ...p, county: countyOf(p) }); }
  }
  if (!places.length) return { error: "Add at least one Maryland ZIP code or county." };
  if (places.length > MAX_PLACES) return { error: `Up to ${MAX_PLACES} places per address.` };
  return { email, places };
}

export async function frostSignup(env, b, origin, { sender = sendEmail } = {}) {
  if (!isOn(env)) return { error: "Email alerts aren't switched on yet." };
  const r = readFrostSignup(b);
  if (r.error) return r;
  const had = await env.DB.prepare("SELECT id, token, confirmed FROM frost_subs WHERE email = ?").bind(r.email).first();
  if (!had) {
    const a = (await env.DB.prepare("SELECT count(*) n FROM email_subs").first()) || {}, f = (await env.DB.prepare("SELECT count(*) n FROM frost_subs").first()) || {};
    if ((a.n || 0) + (f.n || 0) >= MAX_EMAIL_SUBS) return { error: "Email alerts are full right now - please try again later." };
  }
  // (Dec 12, owner: subscription best practices) an address already confirmed: the same page answer, and an email to confirm the change
  if (had && had.confirmed) {
    await sender(env, r.email, "Confirm a change to your Local Signals frost heads-up",
      `Someone (we hope you) asked to change your frost heads-up to: ${r.places.map(p => p.label).join(", ")}.\n\nYes, make the change: ${origin}/alerts/frost/change?t=${had.token}&p=${encodeURIComponent(r.places.map(p => p.key).join(","))}\n\nIf it wasn't you, ignore this email - nothing changes.\n\nStop frost emails: ${origin}/alerts/frost/stop?t=${had.token}\n\nLocal Signals - ${origin}`,
      `${origin}/alerts/frost/stop?t=${had.token}`).catch(() => 0);
    return { ok: true, confirm: true };
  }
  const token = had ? had.token : rand();
  if (had) await env.DB.prepare("UPDATE frost_subs SET places = ? WHERE id = ?").bind(JSON.stringify(r.places), had.id).run();
  else await env.DB.prepare("INSERT INTO frost_subs (id, email, places, token, confirmed, created) VALUES (?, ?, ?, ?, 0, ?)").bind(rand(), r.email, JSON.stringify(r.places), token, new Date().toISOString()).run();
  const code = await sender(env, r.email, "Confirm your Local Signals frost heads-up",
    `Someone (we hope you) asked for an email before the first frost of fall and any late spring frost in: ${r.places.map(p => p.label).join(", ")}.\n\nConfirm: ${origin}/alerts/frost/confirm?t=${token}\n\nIf it wasn't you, ignore this email and nothing more will be sent.\n\nLocal Signals - ${origin}`,
    `${origin}/alerts/frost/stop?t=${token}`);
  if (!(code >= 200 && code < 300)) {
    if (!had) await env.DB.prepare("DELETE FROM frost_subs WHERE token = ?").bind(token).run();
    return { error: "We couldn't send the confirmation email right now - please try again later." };
  }
  return { ok: true, confirm: true };
}

/** The change link from that email. */
export async function frostChange(env, token, p) {
  if (!env || !env.DB || !/^[0-9a-f]{32}$/.test(String(token || "")) || !/^[a-z0-9-]{1,40}(?:,[a-z0-9-]{1,40}){0,9}$/.test(String(p || ""))) return null;
  const r = readFrostSignup({ email: "x@example.com", places: String(p) });
  if (r.error) return null;
  const s = await env.DB.prepare("SELECT id FROM frost_subs WHERE token = ? AND confirmed = 1").bind(token).first();
  if (!s) return null;
  await env.DB.prepare("UPDATE frost_subs SET places = ? WHERE id = ?").bind(JSON.stringify(r.places), s.id).run();
  return r.places;
}

export async function frostConfirm(env, token) {
  const s = env && env.DB && /^[0-9a-f]{32}$/.test(String(token || "")) ? await env.DB.prepare("SELECT id, places FROM frost_subs WHERE token = ?").bind(token).first() : null;
  if (!s) return null;
  await env.DB.prepare("UPDATE frost_subs SET confirmed = 1, confirmed_at = ? WHERE id = ?").bind(new Date().toISOString(), s.id).run();
  return JSON.parse(s.places || "[]");
}
export async function frostStop(env, token) {
  if (!env || !env.DB || !/^[0-9a-f]{32}$/.test(String(token || ""))) return false;
  await env.DB.prepare("DELETE FROM frost_subs WHERE token = ?").bind(token).run();
  return true;
}

/** The hourly run: at 3 PM Maryland time, one email per confirmed sign-up whose places have a frost night due; once a day. */
export async function frostCheck(env, { origin = "https://localsignals.org", sender = sendEmail, nowMs = Date.now(), force = false } = {}) {
  const out = { due: 0, sent: 0, failed: 0 };
  if (!isOn(env) || (!force && mdHour(nowMs) !== SEND_HOUR)) return out;
  const due = await frostDue(env, nowMs), today = mdDay(nowMs);
  out.due = Object.keys(due).length;
  if (!out.due) return out;
  const subs = (await env.DB.prepare("SELECT id, email, places, token, last_sent FROM frost_subs WHERE confirmed = 1").all()).results || [];
  for (const s of subs) {
    if (s.last_sent === today) continue;
    let places;
    try { places = JSON.parse(s.places || "[]"); } catch (e) { continue; }
    const hits = places.filter(p => p.county && due[p.county]);
    if (!hits.length) continue;
    const worst = hits.map(p => due[p.county]).sort((a, b) => a.low - b.low)[0];
    const lines = hits.map(p => `- ${p.label}: ${due[p.county].level} tonight, low ${due[p.county].low}°F (after ${due[p.county].free} frost-free nights)`);
    const unsub = `${origin}/alerts/frost/stop?t=${s.token}`;
    try {
      const code = await sender(env, s.email, `Frost tonight: ${hits[0].label}${hits.length > 1 ? " and more" : ""} (low ${worst.low}°F)`,
        `${lines.join("\n")}\n\nWhat to do:\n- ${STEPS[worst.level] || STEPS["frost possible"]}\n\nForecast: National Weather Service. Map: ${origin}/\n\nStop these emails: ${unsub}\n\nLocal Signals`, unsub);
      if (code >= 200 && code < 300) { out.sent++; await env.DB.prepare("UPDATE frost_subs SET last_sent = ? WHERE id = ?").bind(today, s.id).run(); } else out.failed++;
    } catch (e) { out.failed++; }
  }
  return out;
}
