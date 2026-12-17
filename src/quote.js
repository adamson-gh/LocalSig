// (Dec 9, owner: "Yes" to the rule) whole-home backup quote requests. Rule, as agreed:
// - a required checkbox: share my request with ONE licensed installer serving my county, who may contact me the way I picked;
//   Local Signals tells them the installer's name first, the way they picked (the owner does that by hand when he shares a request)
// - each request is deleted after 90 days (purgeQuotes, hourly); anyone can remove theirs with the link shown after sending
// - only what's needed: name, one way to reach them, how (email / call / text), the ZIP. Nothing else, no reasons, no health.
// (Dec 13, owner: "go with your recommendations" for good leads) own or rent is required and renters aren't saved (installers and
//   Kohler only take homeowners - a renter gets the way that works for them instead); picking email offers an optional phone too.
const changed = r => (r && ((r.meta && r.meta.changes) ?? r.changes)) || 0;   // D1 gives meta.changes; node's SQLite, changes
const KEEP_DAYS = 90, METHODS = ["email", "call", "text"];
// (Dec 9, owner: "collect the data the contractor would want") optional, from short lists only - never free text, never health
export const DETAILS = [
  { k: "cover", label: "Back up", opts: [["essentials", "Essentials"], ["whole", "Whole house"], ["unsure", "Not sure"]] },
  { k: "home", label: "Home", opts: [["single", "Single-family"], ["town", "Townhouse"], ["condo", "Condo"]] },
  { k: "own", label: "Own or rent", need: true, opts: [["own", "Own"], ["rent", "Rent"]] },
  { k: "fuel", label: "Fuel at the house", opts: [["gas", "Natural gas"], ["propane", "Propane"], ["none", "Neither"], ["unsure", "Not sure"]] },
  { k: "when", label: "When", opts: [["month", "Within a month"], ["soon", "1-3 months"], ["looking", "Just looking"]] },
];
// (Dec 12, owner: "yeah let's put the solar spot in") solar quote requests use the same rule, form and 90-day keeping; the
// service is saved with the details ("solar"), and the questions are the ones a solar installer asks first
// (Dec 13, owner: "Include both facts") net metering closes to new customers mid-2027 (EnergySage MD guide, Sep 2026); MSAP $750/kW up to
// $7,500, FY27 applications until May 31, 2027 (MEA FOA, July 29, 2026) - check both each summer
export const SOLAR_DETAILS = [
  { k: "home", label: "Home", opts: [["single", "Single-family"], ["town", "Townhouse"], ["condo", "Condo"]] },
  { k: "own", label: "Own or rent", need: true, opts: [["own", "Own"], ["rent", "Rent"]] },
  { k: "roof", label: "Roof", opts: [["sun", "Mostly sunny"], ["some", "Some shade"], ["unsure", "Not sure"]] },
  { k: "bill", label: "Electric bill a month", opts: [["u100", "Under $100"], ["100", "$100-200"], ["200", "$200-300"], ["300", "Over $300"]] },
  { k: "when", label: "When", opts: [["month", "Within a month"], ["soon", "1-3 months"], ["looking", "Just looking"]] },
];
const hex = buf => Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
export const hashToken = async t => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(t))));
export function readQuote(b) {
  b = b || {};
  if (b.website) return { spam: true };   // a hidden field only bots fill
  const name = String(b.name || "").replace(/\s+/g, " ").trim().slice(0, 80);
  const contact = String(b.contact || "").trim().slice(0, 120), method = String(b.method || "");
  const zip = String(b.zip || "").trim();
  if (!name) return { error: "Please add your name." };
  if (!METHODS.includes(method)) return { error: "Please pick how you'd like to be reached." };
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact), digits = contact.replace(/[^\d]/g, "");
  if (method === "email" && !email) return { error: "Please add an email address." };
  if (method !== "email" && !(digits.length === 10 || (digits.length === 11 && digits[0] === "1"))) return { error: "Please add a phone number." };
  if (b.consent !== true) return { error: "Please check the box so the request can be shared with an installer." };
  if (!/^2[01]\d{3}$/.test(zip)) return { error: b.service === "solar" ? "Please add your Maryland ZIP code." : "Please open this page from your ZIP code first." };
  const own = String(b.own || "");
  if (own !== "own" && own !== "rent") return { error: "Please pick own or rent." };
  if (own === "rent") return { error: b.service === "solar" ? "Panels need the owner's OK, so installers quote owners. Community solar, above, works for renters." : "Installers put these in for the owner, so ask your landlord. The free ways above work today." };
  const p2 = String(b.phone2 || "").replace(/[^\d]/g, "");
  if (method === "email" && p2 && !(p2.length === 10 || (p2.length === 11 && p2[0] === "1"))) return { error: "That phone number looks incomplete - fix it or leave it blank." };
  const solar = b.service === "solar", details = solar ? { service: "solar" } : {};
  for (const d of solar ? SOLAR_DETAILS : DETAILS) { const v = String(b[d.k] || ""); if (d.opts.some(o => o[0] === v)) details[d.k] = v; }
  if (method === "email" && p2) details.phone = p2.slice(-10);   // (Dec 13) optional: installers reach people faster by phone
  return { name, contact: method === "email" ? contact.toLowerCase() : digits.slice(-10), method, zip, details };
}
export async function saveQuote(env, q, county, now = Date.now()) {
  if (!env || !env.DB) return { error: "Quote requests aren't open right now." };
  const hour = new Date(now - 36e5).toISOString();
  const n = (await env.DB.prepare("SELECT count(*) n FROM quote_requests WHERE ts >= ?").bind(hour).first()) || {};
  if ((n.n || 0) >= 20) return { error: "Too many requests this hour - please try again later." };
  const token = hex(crypto.getRandomValues(new Uint8Array(16)));
  await env.DB.prepare("INSERT INTO quote_requests (ts, county, zip, name, contact, method, token_hash, details) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(new Date(now).toISOString(), county || null, q.zip, q.name, q.contact, q.method, await hashToken(token), Object.keys(q.details || {}).length ? JSON.stringify(q.details) : null).run();
  return { ok: true, token };
}
export async function removeQuote(env, token) {
  if (!env || !env.DB || !/^[0-9a-f]{32}$/.test(token || "")) return false;
  const r = await env.DB.prepare("DELETE FROM quote_requests WHERE token_hash = ?").bind(await hashToken(token)).run();
  return !!changed(r);
}
export async function purgeQuotes(env, now = Date.now()) {
  if (!env || !env.DB) return 0;
  const r = await env.DB.prepare("DELETE FROM quote_requests WHERE ts < ?").bind(new Date(now - KEEP_DAYS * 864e5).toISOString()).run();
  return changed(r);
}
export function quoteHtml(esc, zip, county) {   // (Dec 13, owner: "change the wording") honest until an installer buys requests: we're lining them up
  return `<section id="quote" class="card"><h2>Want a whole-home backup quote?</h2>
<p class="src">A standby generator or home battery wired to your panel. We're lining up licensed installers county by county. Leave a way to reach you and we'll email you as soon as one serving your county is ready - with their name, before anyone contacts you.</p>
${zip ? `<form id="qf" novalidate><div class="qg"><label class="w2">Name <input name="name" maxlength="80" autocomplete="name" required></label>
<fieldset class="qm w2"><legend>Best way to reach you</legend><label><input type="radio" name="method" value="email" checked> Email</label><label><input type="radio" name="method" value="call"> Call</label><label><input type="radio" name="method" value="text"> Text</label></fieldset>
<label class="w2"><span id="ql">Email</span> <input name="contact" maxlength="120" autocomplete="email" inputmode="email" required></label>
<label class="w2" id="qp">Phone, optional <small>(installers reply faster by phone)</small> <input name="phone2" maxlength="20" autocomplete="tel" inputmode="tel"></label>
${DETAILS.map(d => `<label>${esc(d.label)}${d.need ? " *" : ""} <select name="${d.k}"${d.need ? " required" : ""}><option value="">Choose</option>${d.opts.map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join("")}</select></label>`).join("")}</div>
<input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">
<label class="qc"><input type="checkbox" name="consent"> Share my request with one licensed installer serving my county, who may contact me the way I picked. Local Signals will tell me the installer's name first.</label>
<button type="submit">Ask for a quote</button> <span id="qr" role="status" class="src"></span>
<p class="src qk">Kept 90 days, then deleted. Nothing else about you is kept.</p></form>
<script>(function(){var f=document.getElementById("qf"),l=document.getElementById("ql"),c=f.contact,r=document.getElementById("qr");
f.querySelectorAll('input[name=method]').forEach(function(x){x.onchange=function(){var e=f.method.value==="email";l.textContent=e?"Email":"Phone";c.inputMode=e?"email":"tel";c.autocomplete=e?"email":"tel";document.getElementById("qp").hidden=!e}});
f.onsubmit=function(ev){ev.preventDefault();r.textContent="Sending...";var b={name:f.name.value,contact:c.value,method:f.method.value,consent:f.consent.checked,website:f.website.value,phone2:f.method.value==="email"?f.phone2.value:"",zip:"${esc(zip)}"};${JSON.stringify(DETAILS.map(d => d.k))}.forEach(function(k){b[k]=f[k].value});
fetch("/quote",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)})
.then(function(x){return x.json()}).then(function(j){if(j.error){r.textContent=j.error;return}f.innerHTML='<p><b>Thanks - your request is in.</b> We\\'ll email you when a licensed installer serving your county is ready, with their name, before anyone contacts you.</p><p class="src">Changed your mind? <a href="/quote/remove/'+j.token+'">Remove my request</a></p>'}).catch(function(){r.textContent="That didn't go through - please try again."})}})()</script>`
    : `<p>Enter your ZIP code so the request reaches a professional serving your county.</p>
<form class="quote-zip" action="/quote" method="get"><label>ZIP code <input name="zip" inputmode="numeric" pattern="2[01][0-9]{3}" maxlength="5" placeholder="20852" required></label> <button>Continue</button></form>`}</section>`;
}
export const QUOTE_CSS = `#quote h2{margin:0 0 4px}#quote>.src{margin:0 0 10px}#quote .qg{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px}#quote .w2{grid-column:1/-1}
#quote label{display:block;margin:0;font-size:14px}#quote input[name=name],#quote input[name=contact],#quote input[name=phone2],#quote select{display:block;width:100%;max-width:none;font:inherit;padding:6px 8px;border:1px solid #888;border-radius:6px;min-height:44px;box-sizing:border-box;background:var(--bg);margin-top:2px}
#quote .qm{border:0;padding:0;margin:0}#quote .qm legend{padding:0;font-size:14px}#quote .qm label{display:inline-flex;align-items:center;gap:6px;margin:0 14px 0 0;min-height:40px}#quote .qm input{width:20px;height:20px;min-height:0;margin:0;flex:none}
#quote .qc{display:flex;gap:8px;align-items:flex-start;margin:12px 0 10px;font-size:14px}#quote .qc input{margin-top:3px;width:20px;height:20px;flex:none}#quote .qk{margin:8px 0 0}#quote #qp small{color:var(--mute,#666)}#quote [hidden]{display:none}
#quote button{font:inherit;font-weight:700;background:#1a4480;color:#fff;border:0;border-radius:6px;padding:10px 18px;min-height:44px;cursor:pointer}`;

/** (Dec 12) the solar spot on /prices: why it's worth a look now, the honest catch, and the same request form with a ZIP box. */
export function solarQuoteHtml(esc) {
  const sel = d => `<label>${esc(d.label)}${d.need ? " *" : ""} <select name="${d.k}"${d.need ? " required" : ""}><option value="">Choose</option>${d.opts.map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join("")}</select></label>`;
  return `<section id="quote" class="card"><h2>Getting a solar quote</h2>
<p class="src">Higher electricity prices shorten the time panels take to pay for themselves. Since 2026 there's no federal tax credit for panels you buy, so ask installers about leases and power-purchase agreements too. Renters and condo owners can use community solar instead.</p>
<ul class="src qf2"><li><b>A date to know:</b> Maryland's current net metering - full credit for the power your panels send back - closes to new customers in mid-2027.</li>
<li><b>Lower or moderate income?</b> The state's Solar Access Program pays $750 per kW, up to $7,500, through a participating installer. Applications close May 31, 2027. <a href="https://energy.maryland.gov/residential/Pages/incentives/Maryland-Solar-Access-Program.aspx" rel="noopener">Maryland Energy Administration</a></li></ul>
<form id="qf" novalidate><div class="qg"><label class="w2">Name <input name="name" maxlength="80" autocomplete="name" required></label>
<fieldset class="qm w2"><legend>Best way to reach you</legend><label><input type="radio" name="method" value="email" checked> Email</label><label><input type="radio" name="method" value="call"> Call</label><label><input type="radio" name="method" value="text"> Text</label></fieldset>
<label><span id="ql">Email</span> <input name="contact" maxlength="120" autocomplete="email" inputmode="email" required></label>
<label id="qp">Phone, optional <small>(installers reply faster by phone)</small> <input name="phone2" maxlength="20" autocomplete="tel" inputmode="tel"></label>
<label>ZIP code <input name="zip" maxlength="5" inputmode="numeric" autocomplete="postal-code" required></label>
${SOLAR_DETAILS.map(sel).join("")}</div>
<input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">
<label class="qc"><input type="checkbox" name="consent"> Share my request with one licensed solar installer serving my area, who may contact me the way I picked. Local Signals will tell me the installer&#39;s name first.</label>
<button type="submit">Ask for a solar quote</button> <span id="qr" role="status" class="src"></span>
<p class="src qk">Free, no obligation. Kept 90 days, then deleted. Nothing else about you is kept.</p></form>
<script>(function(){var f=document.getElementById("qf"),l=document.getElementById("ql"),c=f.contact,r=document.getElementById("qr");
f.querySelectorAll("input[name=method]").forEach(function(x){x.onchange=function(){var e=f.method.value==="email";l.textContent=e?"Email":"Phone";c.inputMode=e?"email":"tel";c.autocomplete=e?"email":"tel";document.getElementById("qp").hidden=!e}});
f.onsubmit=function(ev){ev.preventDefault();r.textContent="Sending...";var b={service:"solar",name:f.name.value,contact:c.value,method:f.method.value,consent:f.consent.checked,website:f.website.value,phone2:f.method.value==="email"?f.phone2.value:"",zip:f.zip.value.trim()};${JSON.stringify(SOLAR_DETAILS.map(d => d.k))}.forEach(function(k){b[k]=f[k].value});
fetch("/quote",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)})
.then(function(x){return x.json()}).then(function(j){if(j.error){r.textContent=j.error;return}f.innerHTML="<p><b>Thanks - your request is in.</b> You will hear the installer&#39;s name from Local Signals before anyone contacts you.</p><p class='src'>Changed your mind? <a href='/quote/remove/"+j.token+"'>Remove my request</a></p>"}).catch(function(){r.textContent="That did not go through - please try again."})}})();</script></section>`;
}
