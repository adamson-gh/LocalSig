// (Dec 9, owner: "Yes" to the rule) whole-home backup quote requests. Rule, as agreed:
// - a required checkbox: share my request with ONE licensed installer serving my county, who may contact me the way I picked;
//   Local Signals tells them the installer's name first, the way they picked (the owner does that by hand when he shares a request)
// - each request is deleted after 90 days (purgeQuotes, hourly); anyone can remove theirs with the link shown after sending
// - only what's needed: name, one way to reach them, how (email / call / text), the ZIP. Nothing else, no reasons, no health.
const changed = r => (r && ((r.meta && r.meta.changes) ?? r.changes)) || 0;   // D1 gives meta.changes; node's SQLite, changes
const KEEP_DAYS = 90, METHODS = ["email", "call", "text"];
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
  if (!/^2[01]\d{3}$/.test(zip)) return { error: "Please open this page from your ZIP code first." };
  return { name, contact: method === "email" ? contact.toLowerCase() : digits.slice(-10), method, zip };
}
export async function saveQuote(env, q, county, now = Date.now()) {
  if (!env || !env.DB) return { error: "Quote requests aren't open right now." };
  const hour = new Date(now - 36e5).toISOString();
  const n = (await env.DB.prepare("SELECT count(*) n FROM quote_requests WHERE ts >= ?").bind(hour).first()) || {};
  if ((n.n || 0) >= 20) return { error: "Too many requests this hour - please try again later." };
  const token = hex(crypto.getRandomValues(new Uint8Array(16)));
  await env.DB.prepare("INSERT INTO quote_requests (ts, county, zip, name, contact, method, token_hash) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(new Date(now).toISOString(), county || null, q.zip, q.name, q.contact, q.method, await hashToken(token)).run();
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
export function quoteHtml(esc, zip, county) {
  return `<section id="quote" class="card"><h2 style="margin-top:0">Want a whole-home backup quote?</h2>
<p class="src" style="margin-top:0">A standby generator or home battery wired to your panel. Leave a way to reach you and Local Signals will pass it to one licensed installer serving your county.</p>
${zip ? `<form id="qf" novalidate><label>Name <input name="name" maxlength="80" autocomplete="name" required></label>
<fieldset class="qm"><legend>Best way to reach you</legend><label><input type="radio" name="method" value="email" checked> Email</label><label><input type="radio" name="method" value="call"> Call</label><label><input type="radio" name="method" value="text"> Text</label></fieldset>
<label><span id="ql">Email</span> <input name="contact" maxlength="120" autocomplete="email" inputmode="email" required></label>
<input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">
<label class="qc"><input type="checkbox" name="consent"> Share my request with one licensed installer serving my county, who may contact me the way I picked. Local Signals will tell me the installer's name first.</label>
<button type="submit">Ask for a quote</button><p id="qr" role="status" class="src"></p>
<p class="src">Kept 90 days, then deleted. Nothing else about you is kept.</p></form>
<script>(function(){var f=document.getElementById("qf"),l=document.getElementById("ql"),c=f.contact,r=document.getElementById("qr");
f.querySelectorAll('input[name=method]').forEach(function(x){x.onchange=function(){var e=f.method.value==="email";l.textContent=e?"Email":"Phone";c.inputMode=e?"email":"tel";c.autocomplete=e?"email":"tel"}});
f.onsubmit=function(ev){ev.preventDefault();r.textContent="Sending...";fetch("/quote",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({name:f.name.value,contact:c.value,method:f.method.value,consent:f.consent.checked,website:f.website.value,zip:"${esc(zip)}"})})
.then(function(x){return x.json()}).then(function(j){if(j.error){r.textContent=j.error;return}f.innerHTML='<p><b>Thanks - your request is in.</b> You\\'ll hear the installer\\'s name from Local Signals before anyone contacts you.</p><p class="src">Changed your mind? <a href="/quote/remove/'+j.token+'">Remove my request</a> (keep this link).</p>'}).catch(function(){r.textContent="That didn't go through - please try again."})}})()</script>`
    : `<p><a href="/">Find your ZIP code first</a> so the request goes to an installer serving your county.</p>`}</section>`;
}
export const QUOTE_CSS = `#quote form label{display:block;margin:8px 0}#quote input[name=name],#quote input[name=contact]{display:block;width:100%;max-width:22em;font:inherit;padding:8px;border:1px solid #888;border-radius:6px;min-height:44px;box-sizing:border-box}
#quote .qm{border:0;padding:0;margin:8px 0}#quote .qm legend{padding:0}#quote .qm label{display:inline-flex;align-items:center;gap:6px;margin:4px 14px 4px 0;min-height:44px}#quote .qm input{width:20px;height:20px;min-height:0;margin:0;flex:none}#quote .qc{display:flex;gap:8px;align-items:flex-start}#quote .qc input{margin-top:4px;width:20px;height:20px;flex:none}
#quote button{font:inherit;font-weight:700;background:#1a4480;color:#fff;border:0;border-radius:6px;padding:10px 18px;min-height:44px;cursor:pointer}`;
