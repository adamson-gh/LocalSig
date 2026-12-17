import { HB_CSS, FORM_CSS, banner as hbBanner } from "./home_base.js";
// (Dec 13, owner: "yes that sounds right") the county sponsor sign-up, so no one has to call anyone. Rule, as agreed:
// sponsors sign up on /sponsor, pay through the owner's PayPal subscription link, and their spot goes live only after the owner
// approves it in Morty (declined = the owner refunds in PayPal). One sponsor per county, on the quote page (Be ready's whole-home tile until Dec 15), labeled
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
  if (!["approved", "declined", "ended", "deleted"].includes(status)) return { error: "status must be approved, declined, ended or deleted" };
  const row = await env.DB.prepare("SELECT county, status, paypal_sub FROM sponsor_requests WHERE id = ?").bind(id).first();
  if (!row) return { error: "no such request" };
  // (Dec 17, owner: "a test sponsor form i completed for testing purposes and i have no way of deleting it") the sign-up and its
  // details are removed for good; a live spot is ended first, so a paying sponsor's spot never just vanishes
  if (status === "deleted") {
    if (row.status === "approved") return { error: "that spot is live - end it first" };
    const d = await env.DB.prepare("DELETE FROM sponsor_requests WHERE id = ?").bind(id).run();
    return changed(d) ? { ok: true, county: row.county, deleted: true, paid: !!row.paypal_sub } : { error: "not changed" };
  }
  if (status === "approved" && await approvedSponsor(env, row.county)) return { error: "that county already has a live sponsor - end it first" };
  const r = await env.DB.prepare("UPDATE sponsor_requests SET status = ?, decided = ? WHERE id = ?").bind(status, new Date(now).toISOString(), id).run();
  return changed(r) ? { ok: true, county: row.county, paid: !!row.paypal_sub } : { error: "not changed" };
}

/** /sponsor. views: [{ county, n }] Be ready views by county, last 30 days. (Dec 13, owner: "polish it... make it an easy decision and
 * easy to follow") the facts up top, a live preview of their own spot, three steps, one price card, short answers, then the form. */
export function sponsorBody({ origin, esc, views = [], taken = [], pick = "" }) {
  const name = s => (COUNTIES.find(c => c.slug === s) || {}).name || s;
  const top = views.filter(v => v.county)[0];
  const total = views.reduce((s, v) => s + (v.n || 0), 0);
  const open = COUNTIES.length - taken.length;
  const opts = COUNTIES.map(c => `<option value="${c.slug}"${taken.includes(c.slug) ? " disabled" : ""}${c.slug === pick && !taken.includes(c.slug) ? " selected" : ""}>${esc(c.name)}${taken.includes(c.slug) ? " (taken)" : ""}</option>`).join("");
  const ok = `<svg class="sp-ok" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#00703c"/><path d="m5.5 10.2 3 3 6-6.4" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  // (Dec 15, owner: "update the sponsor sign up page" + the spot moved to the quote page) the calm layout: what homeowners see, how it
  // works, why they trust it, and the price beside it. The public view counts are gone; sponsors get a private monthly count instead.
  const hero = hbBanner({ kind: "clear", kicker: "For licensed installers", h1: "<h1>Sponsor your county</h1>", badgeHtml: "", sky: null, updated: "" })
    .replace(/<svg class="hb-bg"[\s\S]*?<\/svg>/, "").replace('<div class="hb-row">', '<p style="margin:8px 0 0;font-size:19px;font-weight:700;max-width:680px;line-height:1.35">Be the installer homeowners see when they ask for a quote.</p><p style="margin:6px 0 0;font-size:16px;color:#DCE3EF;max-width:640px;line-height:1.5">One sponsor per county, on the Local Signals quote page. Homeowners call or visit you directly.</p><div class="hb-row" style="display:none">');
  return `${hero}<style>${HB_CSS}${FORM_CSS}</style><div class="hb-grid"><div>
<section class="card"><h2>What homeowners see</h2>
<div class="sp-demo" aria-label="How the spot looks"><p class="kind">Installer in your county</p><p><span class="sp">Sponsored</span> <b>Your Business Name</b></p><p class="src">Installs standby generators and home batteries</p><p><span class="go">Call 301-555-0100</span> <span class="go2">Visit their site</span></p></div>
<p class="src">Beside the whole-home quote form, shown only to visitors whose ZIP is in your county. Always labeled Sponsored.</p></section>
<section class="card"><h2>How it works</h2><ol class="sp-steps">
<li><b>Tell us what your spot says</b><span>Business name, one line, phone and website. About 3 minutes.</span></li>
<li><b>Subscribe with PayPal</b><span>$${PRICE} a month, PayPal or any card.</span></li>
<li><b>We review it and it goes live</b><span>Within 2 business days. Not a fit? A full refund.</span></li></ol></section>
<section class="card"><h2>Why homeowners trust it</h2><ul class="sp-list">
<li>${ok}<span><b>Free help comes first.</b> Be ready sizes the small options first, so the people who ask for a quote want a whole-home system.</span></li>
<li>${ok}<span><b>Always labeled Sponsored,</b> and never on outage numbers, records or rankings.</span></li>
<li>${ok}<span><b>Nothing about visitors is kept or sold.</b> People call or visit you directly.</span></li></ul></section>
<section class="card"><h2>Questions</h2>
<details><summary>How soon does my spot go live?</summary><p>Within 2 business days of signing up. We email you when it's up.</p></details>
<details><summary>Can I change what my spot says?</summary><p>Yes. Reply to our email with the new wording and we'll update it.</p></details>
<details><summary>What if my county is taken?</summary><p>One sponsor per county keeps the spot yours alone. If it frees up, it opens here again.</p></details>
<details><summary>Do you share visitors' details with me?</summary><p>No. Local Signals keeps nothing about who visitors are. You get counts, and people contact you directly.</p></details></section>
<section class="card hb-form" id="join"><p class="pp-n">Step 1 of 2</p><h2>Your spot</h2>
<p class="src">As you type, the preview shows what homeowners will see.</p>
<div class="sp-demo sp-live" aria-live="polite"><p class="kind">Installer in your county</p><p><span class="sp">Sponsored</span> <b id="pvn">Your Business Name</b></p><p class="src" id="pvl">One line about what you install</p><p><span class="go" id="pvp">Call your number</span> <span class="go2">Visit their site</span></p></div>
<form id="spf" novalidate><div class="qg">
<label class="w2">County <select name="county" required><option value="">Choose</option>${opts}</select></label>
<label class="w2">Business name <input name="business" maxlength="80" required></label>
<label class="w2">One line about what you install <input name="line" maxlength="120" placeholder="Installs standby generators and home batteries" required></label>
<label>Phone for customers <input name="phone" inputmode="tel" autocomplete="tel" required></label>
<label>Website <input name="url" inputmode="url" placeholder="https://" required></label>
<label class="w2">Your email (to reach you about the spot; not shown) <input name="email" inputmode="email" autocomplete="email" required></label>
<label class="w2">Anything we should know? (optional) <input name="note" maxlength="300"></label></div>
<input name="website2" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">
<label class="qc"><input type="checkbox" name="agree"><span>I'm a licensed installer serving this county, and I agree to the rules above.</span></label>
<button type="submit">Continue to payment</button> <span id="spr" role="status" class="src"></span></form></section>
</div><aside class="hb-side"><section class="card sp-price" style="border:2px solid #14213D"><p class="pp-n">Founding sponsor</p><p class="sp-amt"><b>$${PRICE}</b> / month</p>
<ul class="sp-list"><li>${ok}<span>Price locked for 6 months</span></li><li>${ok}<span>Month to month - cancel anytime in PayPal; your spot comes down at the end of the paid month</span></li><li>${ok}<span>A private monthly count of views, calls and website taps</span></li><li>${ok}<span>Full refund if we don't approve it</span></li></ul>
<p><a class="sp-cta" href="#join">Claim your county</a></p><p class="src sp-open">${esc(String(open))} of ${COUNTIES.length} counties still open</p></section></aside></div>

<script>(function(){var f=document.getElementById("spf"),r=document.getElementById("spr"),plan=${JSON.stringify(PAYPAL_PLAN_ID)},cid=${JSON.stringify(PAYPAL_CLIENT_ID)};
function pv(id,v,d){document.getElementById(id).textContent=v.trim()||d}
f.business.oninput=function(){pv("pvn",f.business.value,"Your Business Name")};f.line.oninput=function(){pv("pvl",f.line.value,"One line about what you install")};f.phone.oninput=function(){pv("pvp",f.phone.value?"Call "+f.phone.value:"","Call your number")};
function pay(tok,b){var lv=document.querySelector(".sp-live");if(lv)lv.remove();var e=function(x){return String(x).replace(/[&<>"']/g,function(c){return "&#"+c.charCodeAt(0)+";"})},cn=f.county.options[f.county.selectedIndex].text;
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
<p>You can cancel anytime from your PayPal account; your spot comes down at the end of the paid month.</p><p><a href="${origin}/quote">See the quote page</a> · <a href="${origin}/">Local Signals home</a></p>`;
}
export const SPONSOR_CSS = `.sp-hero{margin:4px 0 18px}.sp-hero .sub{font-size:18px;max-width:640px}.sp-facts{list-style:none;padding:0;margin:14px 0;display:flex;flex-wrap:wrap;gap:8px}.sp-facts li{background:var(--okbg);color:var(--ink);border-radius:999px;padding:7px 14px;font-size:15px}.sp-facts b{color:var(--ok)}
a.sp-cta{display:inline-block;font-weight:700;font-size:17px;background:#00703c;color:#fff;border-radius:8px;padding:12px 22px;text-decoration:none;margin-right:10px}a.sp-cta:hover{background:#005c31}.sp-open{margin:-6px 0 0}
.sp-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:18px;align-items:start}@media (max-width:700px){.sp-two{grid-template-columns:1fr}}
.sp-list{list-style:none;padding:0;margin:8px 0;display:flex;flex-direction:column;gap:10px}.sp-list li{display:flex;gap:10px;align-items:flex-start}.sp-ok{flex:none;margin-top:2px}
.sp-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:8px 0}.sp-stats div{background:var(--band);border-radius:10px;padding:12px 14px}.sp-stats b{display:block;font-size:28px;line-height:1.1}.sp-stats span{font-size:14px;color:var(--mute)}
.sp-steps{list-style:none;counter-reset:s;padding:0;margin:8px 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}.sp-steps li{counter-increment:s;border:1px solid var(--line);border-radius:10px;padding:12px 14px}.sp-steps li::before{content:counter(s);display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;background:#1a4480;color:#fff;font-weight:700;margin-bottom:6px}.sp-steps b{display:block}.sp-steps span{font-size:14px;color:var(--mute)}
.sp-price{border:2px solid #00703c}.sp-amt{margin:2px 0 6px;font-size:18px}.sp-amt b{font-size:40px}
details{border-top:1px solid var(--line);padding:10px 0}details:first-of-type{border-top:0}summary{cursor:pointer;font-weight:700}details p{margin:8px 0 0}
.sp-live{margin:10px 0 16px}#join .qc{display:flex;gap:10px;align-items:flex-start;margin:14px 0 12px;font-size:15px;cursor:pointer}#join .qc input{flex:none;width:20px;height:20px;min-height:0;margin:2px 0 0;padding:0}
.pp-step h3{margin:2px 0 8px;font-size:20px}.pp-n{margin:0;font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--ok)}#ppb{background:#fff;border:1px solid #dfe1e2;border-radius:12px;padding:16px 16px 6px;max-width:380px;margin:14px 0 12px;color-scheme:light}#join .qg{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px;margin:10px 0}#join .w2{grid-column:1/-1}#join label{display:block;margin:0;font-size:14px}#join .qg input,#join .qg select{display:block;width:100%;max-width:none;font:inherit;padding:6px 8px;border:1px solid #888;border-radius:6px;min-height:44px;box-sizing:border-box;background:var(--bg);color:var(--ink);margin-top:2px}#join button{font:inherit;font-weight:700;background:#1a4480;color:#fff;border:0;border-radius:6px;padding:10px 18px;min-height:44px;cursor:pointer}@media (max-width:520px){#join .qg{grid-template-columns:1fr}}.sp-demo{border:1px solid var(--line);border-radius:8px;padding:12px 14px;margin:6px 0 12px;max-width:420px}.sp-demo p{margin:4px 0}.sp-demo .kind{font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--mute)}.sp{font-size:12px;font-weight:700;background:var(--band);color:var(--mute);border-radius:4px;padding:2px 6px}.sp-demo .go,.sp-demo .go2{display:inline-block;font-weight:700;border-radius:6px;padding:7px 12px;margin:4px 6px 0 0}.sp-demo .go{background:#00703c;color:#fff}.sp-demo .go2{border:2px solid var(--link);color:var(--link)}#join a.go{display:inline-block;font-weight:700;background:#00703c;color:#fff;border-radius:8px;padding:12px 18px;text-decoration:none}`;
