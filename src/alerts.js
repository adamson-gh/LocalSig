// (Dec 4, 2026, owner: "Yes") outage alerts by push. The rule, as agreed: Local Signals may keep a push subscription and the ZIP codes
// (or counties) a person asked to watch, only to send them those alerts; nothing else about them, never shared or published, and
// "stop alerts" deletes it. Every 15 minutes the Worker reads the State's live feed and, for each watched place, sends at most:
// "power is out", "still out after an hour", "power is back". Table alert_subs (schema.sql); never in the public snapshots.
import { findCounty } from "./counties.js";
import { send } from "./push.js";
import { isZip } from "./history.js";
import { hm } from "./hours.js";
import { restoreFor } from "./reliability.js";

export const MAX_PLACES = 5, MAX_SUBS = 2000, HOUR_MS = 36e5;
// (Dec 6, owner: "make it 25+ out for alerts ... everyone's alerts") a ZIP counts as out at 25 or more customers - one house or a
// handful is usually a single home's problem, and ZIP outages that small happen most days
export const ZIP_MIN = 25;
const notable = o => o && o.customers > 0 && (100 * o.out / o.customers >= 1 || o.out >= 1000);   // the county pages' outage level
const fmt = n => Number(n || 0).toLocaleString("en-US");

export async function subId(endpoint) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint));
  return [...new Uint8Array(h)].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
}

/** {kind, key, label} for "21209" or "montgomery"; null if it isn't a Maryland ZIP or county. */
export function place(s) {
  const t = String(s || "").trim();
  if (isZip(t)) return { kind: "zip", key: t, label: "ZIP " + t };
  const c = findCounty(t);
  return c ? { kind: "county", key: c.slug, label: c.name } : null;
}

/** Validate a subscribe request body -> {sub, places} or {error}. */
export function readSubscribe(b) {
  const s = (b && b.subscription) || {}, k = s.keys || {};
  if (!/^https:\/\/[^\s/]+\/\S+$/.test(String(s.endpoint || "")) || String(s.endpoint).length > 800) return { error: "That browser subscription doesn't look right." };
  if (!/^[A-Za-z0-9_-]{80,100}$/.test(String(k.p256dh || "")) || !/^[A-Za-z0-9_-]{16,30}$/.test(String(k.auth || ""))) return { error: "That browser subscription doesn't look right." };
  const places = [], seen = new Set();
  for (const raw of (Array.isArray(b.places) ? b.places : String(b.places || "").split(/[,\s]+/)).slice(0, 20)) {
    const p = place(raw);
    if (p && !seen.has(p.kind + p.key)) { seen.add(p.kind + p.key); places.push(p); }
  }
  if (!places.length) return { error: "Add at least one Maryland ZIP code or county." };
  if (places.length > MAX_PLACES) return { error: `Up to ${MAX_PLACES} places per phone.` };
  return { sub: { endpoint: String(s.endpoint), p256dh: String(k.p256dh), auth: String(k.auth) }, places };
}

/** Where things stand for one place in a feed snapshot -> {out: bool, n, pct} or null if the feed couldn't be read. */
export function status(p, snap) {
  // (Dec 21) the District reads its own feed: when that isn't current, nothing is known - before this, a failed DC read with Maryland's
  // working looked like zero out and could send "Power back"
  if (p.key === "dc" || (p.kind === "zip" && /^20[05]\d\d$/.test(p.key))) {
    const d = snap && snap.dc;
    if (!d || !d.v || d.stale_at || d.frozen_at) return null;
    if (p.kind === "zip") { const z = d.v.zips[p.key]; return { out: !!(z && z.out >= ZIP_MIN), n: z ? z.out : 0, name: z && z.name }; }
    return { out: notable(d.v.total), n: d.v.total.out, pct: d.v.total.percent };
  }
  if (p.kind === "zip") {
    if (!snap || !snap.zips || snap.zips.error) return null;
    const z = (snap.zips.v || {})[p.key];
    return { out: !!(z && z.out >= ZIP_MIN), n: z ? z.out : 0, name: z && z.name };
  }
  if (!snap || !snap.outages || snap.outages.error) return null;
  const o = (snap.outages.v || {})[p.key];
  return o ? { out: notable(o), n: o.out, pct: o.percent } : null;
}

/** Pure: one place's state + what the feed says now -> {state, message|null}. Exported for tests. */
export function step(p, prev, now, nowMs, origin) {
  const link = origin + (p.kind === "zip" ? "/zip?zip=" + p.key : "/county/" + p.key);
  const what = n => p.kind === "zip" ? `${fmt(n)} customer${n === 1 ? "" : "s"} without power in ${p.label}` : `${fmt(n)} customers without power in ${p.label}`;
  if (!now) return { state: prev, message: null };   // feed unreadable: say nothing, change nothing
  if (now.out && !prev) return { state: { since: nowMs, hour: false }, message: { title: "Power out - " + p.label, body: what(now.n) + ".", url: link } };
  if (now.out && prev && !prev.hour && nowMs - prev.since >= HOUR_MS)
    return { state: { ...prev, hour: true }, message: { title: "Still out after an hour - " + p.label, body: what(now.n) + ".", url: link } };
  if (!now.out && prev) {
    const h = (nowMs - prev.since) / HOUR_MS, lasted = hm(h);
    // (Dec 17, owner: "yes" to the rule said back - "when an outage lasted 4 hours or more, the Power back email and phone alert say how
    // long it lasted and to throw out fridge food; a full freezer is likely fine") - for the outage that ends while people sleep
    const t = ms => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }).format(new Date(ms));
    const long = h >= 4, when = long ? ` (${t(prev.since)} - ${t(nowMs)})` : "";
    const food = long ? " If your home was out, that's past 4 hours: throw out milk, meat, eggs and leftovers from the fridge. A full freezer is likely still fine." : "";
    const tag = long ? " - check your fridge" : "";
    if (p.kind === "zip" && now.n > 0)   // under 25 but not zero: say so - "back" would be wrong for the few still out
      return { state: null, message: { title: "Mostly back - " + p.label + tag, body: `${fmt(now.n)} still out, after about ${lasted}${when}.${food}`, url: link } };
    return { state: null, message: { title: "Power back - " + p.label + tag, body: `Out about ${lasted}${when}.${food}`, url: link } };
  }
  return { state: prev, message: null };
}

export async function subscribe(env, b, snap) {
  const r = readSubscribe(b);
  if (r.error) return r;
  const id = await subId(r.sub.endpoint);
  const n = (await env.DB.prepare("SELECT count(*) n FROM alert_subs").first()) || {};
  const had = await env.DB.prepare("SELECT 1 x FROM alert_subs WHERE id = ?").bind(id).first();
  if (!had && (n.n || 0) >= MAX_SUBS) return { error: "Alerts are full right now - please try again later." };
  // what's already out is the starting point, not news: no alert for it
  const state = {};
  for (const p of r.places) { const s = status(p, snap); if (s && s.out) state[p.kind + ":" + p.key] = { since: Date.now(), hour: false }; }
  await env.DB.prepare("INSERT INTO alert_subs (id, endpoint, p256dh, auth, places, state, created) VALUES (?, ?, ?, ?, ?, ?, ?) " +
    "ON CONFLICT(id) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, places = excluded.places, state = excluded.state")
    .bind(id, r.sub.endpoint, r.sub.p256dh, r.sub.auth, JSON.stringify(r.places), JSON.stringify(state), new Date().toISOString()).run();
  return { ok: true, places: r.places };
}

export async function unsubscribe(env, endpoint) {
  if (!endpoint) return { error: "Nothing to stop." };
  await env.DB.prepare("DELETE FROM alert_subs WHERE id = ?").bind(await subId(String(endpoint))).run();
  return { ok: true };
}

/** (Dec 28, owner: "go #1" - alerts worth coming back for) a "Power out" alert for a ZIP also says how long outages like this one
 *  have lasted there - only Local Signals can say it, from its own history. The same guide as the ZIP page; nothing when the
 *  history is too thin (fewer than RESTORE_MIN past outages of that size). memo: one lookup per place per run. */
export async function withHistory(env, p, now, message, nowMs, memo = new Map(), lookup = restoreFor) {
  if (!message || !/^Power out/.test(message.title) || p.kind !== "zip" || !now || !env || !env.DB) return message;
  const k = p.key + ":" + now.n;
  if (!memo.has(k)) memo.set(k, await lookup(env, p.key, nowMs, { out: now.n, elapsed: 0, busy: 0 }).catch(() => null));
  const e = memo.get(k);
  if (!e || !(Number(e.typical) > 0)) return message;
  const where = e.scope === "zip" ? "here" : "in Maryland";
  return { ...message, body: `${message.body} Outages like this ${where} were usually over within about ${hm(e.typical)}.` };
}

/** Every 15 minutes: compare each watched place with the live feed; send what changed. -> counts. */
export async function check(env, snap, { origin = "https://localsignals.org", sender = send, nowMs = Date.now() } = {}) {
  const out = { subs: 0, sent: 0, gone: 0, failed: 0 };
  if (!env || !env.DB || !env.VAPID_JWK) return { ...out, skipped: "no database or key" };
  const subs = (await env.DB.prepare("SELECT id, endpoint, p256dh, auth, places, state FROM alert_subs").all()).results || [], memo = new Map();
  for (const s of subs) {
    out.subs++;
    let state, places;
    try { state = JSON.parse(s.state || "{}"); places = JSON.parse(s.places || "[]"); } catch (e) { continue; }
    let changed = false, gone = false;
    for (const p of places) {
      const now = status(p, snap), k = p.kind + ":" + p.key, r = step(p, state[k] || null, now, nowMs, origin);
      if (JSON.stringify(r.state) !== JSON.stringify(state[k] || null)) { changed = true; if (r.state) state[k] = r.state; else delete state[k]; }
      if (r.message && !gone) {
        try {
          const code = await sender(s, await withHistory(env, p, now, r.message, nowMs, memo), env.VAPID_JWK);
          if (code === 404 || code === 410) gone = true; else if (code >= 200 && code < 300) out.sent++; else out.failed++;
        } catch (e) { out.failed++; }
      }
    }
    if (gone) { out.gone++; await env.DB.prepare("DELETE FROM alert_subs WHERE id = ?").bind(s.id).run(); }
    else if (changed) await env.DB.prepare("UPDATE alert_subs SET state = ? WHERE id = ?").bind(JSON.stringify(state), s.id).run();
  }
  return out;
}

// ---- what the browser needs: a manifest (so iPhone can add it to the Home Screen) and a service worker that shows the alerts
// (Dec 7, owner: "every time I open it it starts on that page") the app opens on the home page; alerts work from anywhere in it
export const MANIFEST = (origin, start = "/") => JSON.stringify({ name: "Local Signals", short_name: "Local Signals", start_url: origin + start, scope: origin + "/",
  display: "standalone", background_color: "#fafaf8", theme_color: "#2457d6", icons: [{ src: origin + "/icon.svg", sizes: "any", type: "image/svg+xml" }] });
export const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#2457d6"/><path d="M56 12 28 56h20l-6 32 30-46H52z" fill="#fff"/></svg>`;
export const SW = `self.addEventListener("push", e => { let m = {}; try { m = e.data.json(); } catch (x) { m = { title: "Local Signals", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(m.title || "Local Signals", { body: m.body || "", data: { url: m.url || "/alerts" }, tag: m.title || "localsig" })); });
self.addEventListener("notificationclick", e => { e.notification.close(); e.waitUntil(clients.openWindow((e.notification.data && e.notification.data.url) || "/alerts")); });`;

export async function mine(env, endpoint) {
  if (!endpoint) return { places: [] };
  const r = await env.DB.prepare("SELECT places FROM alert_subs WHERE id = ?").bind(await subId(String(endpoint))).first();
  try { return { places: r ? JSON.parse(r.places) : [] }; } catch (e) { return { places: [] }; }
}

// the page's script: plain ES2017 (no ?. or ??) - older iPhones run it too
export const PAGE_JS = (origin, key) => `(function () {
  var $ = function (id) { return document.getElementById(id); };
  var KEY = ${JSON.stringify(key)};
  var ios = /iPad|iPhone|iPod/.test(navigator.userAgent), standalone = ios ? window.navigator.standalone === true : !!(window.matchMedia && matchMedia("(display-mode: standalone)").matches);   // (Dec 7) on iPhone only navigator.standalone: a page opened from another Home Screen app's browser sheet also matches display-mode standalone, but can't get notifications
  var ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  function say(t, bad) { var m = $("al-msg"); m.textContent = t; m.style.color = bad ? "var(--bad)" : "var(--ok)"; }
  function key8(s) { var p = "=".repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function post(path, body) { return fetch("${origin}" + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }); }
  function show(places) {
    $("al-now").style.display = places.length ? "block" : "none";
    $("al-list").textContent = places.map(function (p) { return p.label; }).join(", ");
  }
  // (Dec 12, owner's redesign) a browser that can't do phone alerts says so plainly and the page switches to email
  var toEmail = function (why) { if (window.alUseEmail) window.alUseEmail(why); };
  if (ios && !standalone) { $("al-ios").style.display = "block"; $("al-form").style.display = "none"; return; }
  if (!ok) { $("al-form").style.display = "none"; say("This browser can't do phone alerts. Email works everywhere.", true); toEmail("This browser can't do phone alerts - email works everywhere."); return; }
  navigator.serviceWorker.register("${origin}/sw.js", { scope: "${origin}/" }).then(function (reg) {
    return reg.pushManager.getSubscription().then(function (s) {
      if (s) return post("/alerts/mine", { endpoint: s.endpoint }).then(function (r) { show(r.places || []); $("al-places").value = (r.places || []).map(function (p) { return p.key; }).join(", "); });
    });
  }).catch(function () { $("al-form").style.display = "none"; say("This browser can't do phone alerts. Email works everywhere.", true); toEmail("This browser can't do phone alerts - email works everywhere."); });
  $("al-go").addEventListener("click", function (ev) {
    ev.preventDefault();
    var places = $("al-places").value;
    if (!places.trim()) { say("Type a ZIP code or a county first.", true); return; }
    say("Asking for permission...");
    Notification.requestPermission().then(function (perm) {
      if (perm !== "granted") { say(ios ? "Notifications are off for Local Signals. To turn them on: Settings, Notifications, Local Signals, Allow Notifications. Then tap Alert me again." : "Notifications are off for Local Signals. Allow them for this site in your browser's settings, then tap Alert me again.", true); return; }
      return navigator.serviceWorker.ready.then(function (reg) {
        return reg.pushManager.getSubscription().then(function (s) { return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key8(KEY) }); });
      }).then(function (s) {
        return post("/alerts/subscribe", { subscription: s.toJSON(), places: places }).then(function (r) {
          if (r.error) { say(r.error, true); return; }
          show(r.places); say("Done. You'll get a notification when power goes out there, if it's still out after an hour, and when it's back.");
        });
      });
    }).catch(function (e) { say("That didn't work: " + (e && e.message ? e.message : e), true); });
  });
  $("al-stop").addEventListener("click", function (ev) {
    ev.preventDefault();
    navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (s) {
      if (!s) { show([]); say("No alerts were on."); return; }
      return post("/alerts/stop", { endpoint: s.endpoint }).then(function () { return s.unsubscribe(); }).then(function () { show([]); say("Alerts stopped - Local Signals deleted your subscription."); });
    });
  });
})();`;
