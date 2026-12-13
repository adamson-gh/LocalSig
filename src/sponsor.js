// (Dec 13, owner: "yes that sounds right") the county sponsor sign-up, so no one has to call anyone. Rule, as agreed:
// sponsors sign up on /sponsor, pay through the owner's PayPal subscription link, and their spot goes live only after the owner
// approves it in Morty (declined = the owner refunds in PayPal). One sponsor per county, on Be ready's whole-home tile, labeled
// Sponsored. Business details only (name, one line, phone, website, an email to reach them) - nothing about site visitors.
import { COUNTIES } from "./counties.js";

// (Dec 13) the owner's PayPal subscription plan ($49/month "Founding sponsor - monthly") and his PayPal app's public client id -
// both are shown to every buyer by PayPal's own button, so they're not secrets. Empty plan = the page says a payment link comes by email.
export const PAYPAL_CLIENT_ID = "BAA-HFYfCUQDNS8ZbpikddjIJTOmZpRoT34E-Ol3J3Ak7fhKEspZ6RC1ZBlyJwk4-BpgpUzXOm9Ct49PQw";
export const PAYPAL_PLAN_ID = "P-7AF56086JS123143FNMPNLFA";
export const PRICE = 49;
const hex = buf => Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
const hashToken = async t => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(t))));
const changed = r => (r && ((r.meta && r.meta.changes) ?? r.changes)) || 0;
const clean = (v, n) => String(v || "").replace(/\s+/g, " ").trim().slice(0, n);

/** The form's body -> the request, or { error }. */
export function readSponsor(b) {
  b = b || {};
  if (b.website2) return { spam: true };   // a hidden field only bots fill
  const county = String(b.county || ""), business = clean(b.business, 80), line = clean(b.line, 120);
  const phone = String(b.phone || "").replace(/[^\d]/g, ""), url = clean(b.url, 200), email = clean(b.email, 120).toLowerCase(), note = clean(b.note, 300);
  if (!COUNTIES.some(c => c.slug === county)) return { error: "Please pick a county." };
  if (!business) return { error: "Please add your business name." };
  if (!line) return { error: "Please add one line about what you install." };
  if (!(phone.length === 10 || (phone.length === 11 && phone[0] === "1"))) return { error: "Please add the phone number customers should call." };
  if (!/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(url)) return { error: "Please add your website (starting with https://)." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Please add an email address so we can reach you." };
  if (b.agree !== true) return { error: "Please check the box to agree to the rules." };
  const p = phone.slice(-10);
  return { county, business, line, phone: `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}`, url, email, note };
}

export async function saveSponsor(env, q, now = Date.now()) {
  if (!env || !env.DB) return { error: "Sign-ups aren't open right now." };
  const day = new Date(now - 864e5).toISOString();
  const n = (await env.DB.prepare("SELECT count(*) n FROM sponsor_requests WHERE ts >= ?").bind(day).first()) || {};
  if ((n.n || 0) >= 20) return { error: "Too many sign-ups today - please try again tomorrow." };
  if (await approvedSponsor(env, q.county)) return { error: "That county already has a sponsor. Pick another county." };
  const token = hex(crypto.getRandomValues(new Uint8Array(16)));   // ties the PayPal payment to this sign-up; only its hash is kept
  await env.DB.prepare("INSERT INTO sponsor_requests (ts, county, business, line, phone, url, email, note, status, token_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)")
    .bind(new Date(now).toISOString(), q.county, q.business, q.line, q.phone, q.url, q.email, q.note || null, await hashToken(token)).run();
  return { ok: true, token };
}
/** (Dec 13) PayPal's button said the subscription was approved: note its id on the sign-up (I-... ), so the owner can match it in PayPal. */
export async function markPaid(env, token, sub) {
  if (!env || !env.DB || !/^[a-f0-9]{32}$/.test(String(token || "")) || !/^I-[A-Z0-9]{6,20}$/.test(String(sub || ""))) return { error: "bad request" };
  const r = await env.DB.prepare("UPDATE sponsor_requests SET paypal_sub = ? WHERE token_hash = ? AND paypal_sub IS NULL").bind(sub, await hashToken(token)).run();
  return changed(r) ? { ok: true } : { error: "not found" };
}

/** The county's live sponsor ({ name, line, phone, url }) or null. */
export async function approvedSponsor(env, county) {
  if (!env || !env.DB || !county) return null;
  const r = await env.DB.prepare("SELECT business, line, phone, url FROM sponsor_requests WHERE county = ? AND status = 'approved' ORDER BY decided DESC LIMIT 1").bind(county).first().catch(() => null);
  return r ? { name: r.business, line: r.line, phone: r.phone, url: r.url } : null;
}
export async function takenCounties(env) {
  if (!env || !env.DB) return [];
  const r = await env.DB.prepare("SELECT DISTINCT county FROM sponsor_requests WHERE status = 'approved'").all().catch(() => null);
  return ((r && r.results) || []).map(x => x.county);
}
/** The owner's decision (Morty): approved | declined | ended. */
export async function decideSponsor(env, id, status, now = Date.now()) {
  if (!["approved", "declined", "ended"].includes(status)) return { error: "status must be approved, declined or ended" };
  const row = await env.DB.prepare("SELECT county, status, paypal_sub FROM sponsor_requests WHERE id = ?").bind(id).first();
  if (!row) return { error: "no such request" };
  if (status === "approved" && await approvedSponsor(env, row.county)) return { error: "that county already has a live sponsor - end it first" };
  const r = await env.DB.prepare("UPDATE sponsor_requests SET status = ?, decided = ? WHERE id = ?").bind(status, new Date(now).toISOString(), id).run();
  return changed(r) ? { ok: true, county: row.county, paid: !!row.paypal_sub } : { error: "not changed" };
}

/** /sponsor. views: [{ county, n }] Be ready views by county, last 30 days. */
export function sponsorBody({ origin, esc, views = [], taken = [], pick = "" }) {
  const name = s => (COUNTIES.find(c => c.slug === s) || {}).name || s;
  const top = views.filter(v => v.county).slice(0, 5);
  const total = views.reduce((s, v) => s + (v.n || 0), 0);
  const opts = COUNTIES.map(c => `<option value="${c.slug}"${taken.includes(c.slug) ? " disabled" : ""}${c.slug === pick && !taken.includes(c.slug) ? " selected" : ""}>${esc(c.name)}${taken.includes(c.slug) ? " (taken)" : ""}</option>`).join("");
  return `<h1>Sponsor your county</h1>
<p class="sub">Reach Maryland homeowners at the moment they're working out how to keep their power on - with one labeled spot, one installer per county.</p>
<section class="card sp-how"><h2>What you get</h2>
<div class="sp-demo" aria-label="How the spot looks"><p class="kind">Whole-home backup</p><p><span class="sp">Sponsored</span> <b>Your Business Name</b></p><p class="src">Installs standby generators and home batteries in your county</p><p><span class="go">Call 301-555-0100</span> <span class="go2">Visit their site</span></p></div>
<ul><li><b>Where:</b> on Be ready, Local Signals' backup power calculator, in the whole-home backup tile - shown only to visitors whose ZIP is in your county.</li>
<li><b>When:</b> right after they pick what they'd keep running and for how long, and the answer is a whole-home system.</li>
<li><b>Only you:</b> one sponsor per county.</li>
<li><b>A monthly report:</b> views of your spot, calls and website taps.</li></ul></section>
<section class="card"><h2>Who sees it</h2>
<p>Be ready was viewed <b>${esc(String(total))}</b> times in the last 30 days${top.length ? `, most in ${top.map(v => `${esc(name(v.county))} (${esc(String(v.n))})`).join(", ")}` : ""}. Local Signals is new and growing; founding sponsors keep their price as it grows.</p></section>
<section class="card"><h2>The rules</h2><ol class="steps">
<li><b>The free answer comes first.</b> If a visitor only needs a power bank, Be ready says so before your spot appears - the people who reach you need a whole-home system.</li>
<li><b>Always labeled Sponsored.</b></li>
<li><b>Nothing about visitors is kept or sold.</b> You get counts; people call or visit you directly.</li>
<li><b>Kept apart from the facts.</b> Sponsors never appear on outage numbers, records or rankings, and can't change what the site says.</li></ol></section>
<section class="card"><h2>Price</h2><p><b>Founding sponsor: $${PRICE} a month</b>, locked for 6 months. Month to month - cancel anytime in your PayPal account; your spot comes down at the end of the paid month.</p></section>
<section class="card" id="join"><h2>Sign up</h2>
<p class="src">1. Tell us what your spot should say. 2. Start your monthly payment with PayPal. 3. We review it within 2 business days and it goes live - or, if it isn't a fit, you get a full refund.</p>
<form id="spf" novalidate><div class="qg">
<label class="w2">County <select name="county" required><option value="">Choose</option>${opts}</select></label>
<label class="w2">Business name <input name="business" maxlength="80" required></label>
<label class="w2">One line about what you install <input name="line" maxlength="120" placeholder="Installs standby generators and home batteries in Montgomery County" required></label>
<label>Phone for customers <input name="phone" inputmode="tel" autocomplete="tel" required></label>
<label>Website <input name="url" inputmode="url" placeholder="https://" required></label>
<label class="w2">Your email (to reach you about the spot; not shown) <input name="email" inputmode="email" autocomplete="email" required></label>
<label class="w2">Anything we should know? (optional) <input name="note" maxlength="300"></label></div>
<input name="website2" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">
<label class="qc"><input type="checkbox" name="agree"> I'm a licensed installer serving this county, and I agree to the rules above.</label>
<button type="submit">Send and continue</button> <span id="spr" role="status" class="src"></span></form></section>
<script>(function(){var f=document.getElementById("spf"),r=document.getElementById("spr"),plan=${JSON.stringify(PAYPAL_PLAN_ID)},cid=${JSON.stringify(PAYPAL_CLIENT_ID)};
function pay(tok,b){var e=function(x){return String(x).replace(/[&<>"']/g,function(c){return "&#"+c.charCodeAt(0)+";"})},cn=f.county.options[f.county.selectedIndex].text;
f.innerHTML="<div class='pp-step'><p class='pp-n'>Step 2 of 2</p><h3>Subscribe to finish signing up</h3><p>Your details for <b>"+e(b.business)+"</b> in <b>"+e(cn)+"</b> are in. Subscribe below for $${PRICE} a month to complete your sign-up.</p><div id='ppb'></div><p class='src'>Nothing goes live until we review it, within 2 business days. Not a fit? You get a full refund. Cancel anytime in your PayPal account.</p></div>";
var s=document.createElement("script");s.src="https://www.paypal.com/sdk/js?client-id="+encodeURIComponent(cid)+"&vault=true&intent=subscription&disable-funding=credit,paylater";s.setAttribute("data-sdk-integration-source","button-factory");
s.onload=function(){paypal.Buttons({style:{shape:"rect",color:"gold",layout:"vertical",label:"subscribe",height:48},createSubscription:function(d,a){return a.subscription.create({plan_id:plan})},
onApprove:function(d){fetch("/sponsor/paid",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token:tok,sub:d.subscriptionID})}).catch(function(){}).then(function(){location.href="/sponsor/thanks"})}}).render("#ppb")};
s.onerror=function(){document.getElementById("ppb").innerHTML="<p>PayPal didn't load. We'll email you a payment link.</p>"};document.body.appendChild(s)}
f.onsubmit=function(ev){ev.preventDefault();r.textContent="Sending...";var b={agree:f.agree.checked,website2:f.website2.value};["county","business","line","phone","url","email","note"].forEach(function(k){b[k]=f[k].value});
fetch("/sponsor",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}).then(function(x){return x.json()}).then(function(j){if(j.error){r.textContent=j.error;return}
if(plan&&j.token)pay(j.token,b);else f.innerHTML="<p><b>Thanks - we have your details.</b> We'll email you a payment link to finish signing up, and review it within 2 business days.</p>"}).catch(function(){r.textContent="That didn't go through - please try again."})}})();</script>`;
}
/** /sponsor/thanks - where PayPal sends a new sponsor back. */
export function thanksBody(origin) {
  return `<h1>Thank you - you're subscribed</h1><p class="sub">Your $${PRICE}/month PayPal subscription is set up. We'll review your spot within 2 business days and email you when it's live. Not a fit? You get a full refund.</p>
<p>You can cancel anytime from your PayPal account; your spot comes down at the end of the paid month.</p><p><a href="${origin}/ready">See Be ready</a> · <a href="${origin}/">Local Signals home</a></p>`;
}
export const SPONSOR_CSS = `.pp-step h3{margin:2px 0 8px;font-size:20px}.pp-n{margin:0;font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--ok)}#ppb{background:#fff;border:1px solid #dfe1e2;border-radius:12px;padding:16px 16px 6px;max-width:380px;margin:14px 0 12px;color-scheme:light}#join .qg{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px;margin:10px 0}#join .w2{grid-column:1/-1}#join label{display:block;margin:0;font-size:14px}#join .qg input,#join .qg select{display:block;width:100%;max-width:none;font:inherit;padding:6px 8px;border:1px solid #888;border-radius:6px;min-height:44px;box-sizing:border-box;background:var(--bg);color:var(--ink);margin-top:2px}#join .qc{display:flex;gap:8px;align-items:flex-start;margin:12px 0 10px;font-size:14px}#join .qc input{margin-top:3px;width:20px;height:20px;flex:none}#join button{font:inherit;font-weight:700;background:#1a4480;color:#fff;border:0;border-radius:6px;padding:10px 18px;min-height:44px;cursor:pointer}@media (max-width:520px){#join .qg{grid-template-columns:1fr}}.sp-demo{border:1px solid var(--line);border-radius:8px;padding:12px 14px;margin:6px 0 12px;max-width:420px}.sp-demo p{margin:4px 0}.sp-demo .kind{font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--mute)}.sp{font-size:12px;font-weight:700;background:var(--band);color:var(--mute);border-radius:4px;padding:2px 6px}.sp-demo .go,.sp-demo .go2{display:inline-block;font-weight:700;border-radius:6px;padding:7px 12px;margin:4px 6px 0 0}.sp-demo .go{background:#00703c;color:#fff}.sp-demo .go2{border:2px solid var(--link);color:var(--link)}#join a.go{display:inline-block;font-weight:700;background:#00703c;color:#fff;border-radius:8px;padding:12px 18px;text-decoration:none}`;
