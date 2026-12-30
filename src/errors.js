// (Dec 11, 2026, owner: "yes proceed" to the rule: page crashes, browser script errors and quiet fallbacks are each logged as a
// count, page and error message only - no IP, nothing about the visitor, browser reports capped per day - shown in /health/report
// and surfaced by Morty's nightly check and the morning readout only when they happen.)
// One row per day + kind + place + error, counted up. Messages are trimmed and have links, emails and ZIP codes masked.
export const BROWSER_DAY_CAP = 500;   // browser reports kept per day, all visitors together; more are dropped
export const KINDS = ["crash", "browser", "fallback"];
const buf = [];   // quiet fallbacks noted while answering, written when the answer is done

export function clean(s) {
  return String(s == null ? "" : s).replace(/https?:\/\/\S+/g, "<link>").replace(/\S+@\S+\.\S+/g, "<email>").replace(/\b\d{5}(-\d{4})?\b/g, "<zip>")
    .replace(/\s+/g, " ").trim().slice(0, 200);
}
export function pathOf(p) {
  return String(p || "/").split("?")[0].replace(/\b\d{5}\b/g, "<zip>").replace(/[^\w\/<>.-]/g, "").slice(0, 80) || "/";
}
/** A part of a page that failed and was left out. Never throws. */
export function quiet(where, e) {
  try { if (buf.length < 50) buf.push({ kind: "fallback", place: String(where).slice(0, 40), name: (e && e.name) || "Error", msg: clean(e && e.message) }); } catch (x) { /* never cost a page */ }
}
export async function record(env, r, now = new Date()) {
  if (!env || !env.DB || !KINDS.includes(r.kind)) return false;
  await env.DB.prepare("INSERT INTO site_errors (day, kind, place, name, msg, n, last) VALUES (?, ?, ?, ?, ?, 1, ?) " +
    "ON CONFLICT(day, kind, place, name, msg) DO UPDATE SET n = n + 1, last = excluded.last")
    .bind(now.toISOString().slice(0, 10), r.kind, pathOf(r.place), String(r.name || "Error").slice(0, 40), clean(r.msg), now.toISOString()).run();
  return true;
}
export async function flush(env) {
  const rows = buf.splice(0, buf.length);
  for (const r of rows) { try { await record(env, r); } catch (e) { return; } }
}
export const pending = () => buf.length;
export async function crash(env, path, e) {
  try { await record(env, { kind: "crash", place: path, name: (e && e.name) || "Error", msg: e && e.message }); } catch (x) { /* the visitor already has the error page */ }
}
// (Dec 29, owner's screenshot: "5 browser script errors - Object Not Found Matching Id:2, MethodName:update") that message comes from
// a mail program's link scanner opening the page to check a link, not from a visitor and not from this site's code - it isn't counted.
// (Dec 30, owner's screenshot: "Invalid call to runtime.sendMessage(). Tab not found.") that is a browser extension talking to
// itself (runtime.sendMessage, chrome-extension:// / moz-extension:// / safari-web-extension:// scripts), not this site's code.
export const NOT_OURS = [/Object Not Found Matching Id:\s*\d+,\s*MethodName:/i, /\bruntime\.(?:sendMessage|connect)\b/i,
  /\b(?:chrome|moz|safari-web)-extension:\/\//i, /\bExtension context invalidated\b/i];
export const notOurs = m => NOT_OURS.some(re => re.test(String(m || "")));
/** POST /e from the page script: {m, p, l}. Always 204; capped per day. */
export async function browser(request, env, now = new Date()) {
  const done = new Response(null, { status: 204 });
  if (!env || !env.DB) return done;
  try {
    const b = JSON.parse((await request.text()).slice(0, 2000));
    const day = now.toISOString().slice(0, 10);
    const used = (await env.DB.prepare("SELECT coalesce(sum(n), 0) n FROM site_errors WHERE day = ? AND kind = 'browser'").bind(day).first()) || {};
    if ((used.n || 0) >= BROWSER_DAY_CAP) return done;
    if (notOurs(b.m)) return done;
    const m = String(b.m || ""), name = (m.match(/^(?:Uncaught )?(\w*Error)\b/) || [])[1] || "Error";
    await record(env, { kind: "browser", place: b.p, name, msg: m + (b.l ? ` (line ${+b.l || 0})` : "") }, now);
  } catch (e) { /* a bad report is dropped */ }
  return done;
}
// In every page's <head>, before any other script, so a script that won't even parse is caught. At most 5 reports per page view.
// (Dec 18) only errors from this site's own scripts: one "Can't find variable: nd" (line 1, no file) came from code an app or
// extension put into the page, not from the site, and it made the health check look like the site was broken.
// (Dec 19) it kept coming: an app's in-page browser injects its script with the page's own address as its file, so a "missing
// variable" whose name appears in none of the page's scripts is not ours either, and isn't reported.
// (Dec 20) as a whole name: "nd" is inside "window" and "and" in every page, so the Dec 19 check let the same report through.
export const BROWSER_JS = `<script>(function(){var n=0;function s(m,l){if(n++>4||!navigator.sendBeacon)return;try{navigator.sendBeacon("/e",JSON.stringify({m:String(m||"").slice(0,300),p:location.pathname,l:l||0}))}catch(x){}}function ours(m){var k=String(m||""),i=k.indexOf("Can't find variable: "),v="";if(i>=0)v=k.slice(i+21).split(" ")[0];else{i=k.indexOf(" is not defined");if(i>0)v=k.slice(0,i).split(" ").pop()}v=v.replace(/[^\\w$]/g,"");if(!v)return true;var w=new RegExp("(^|[^\\\\w$])"+v.replace(/\\$/g,"\\\\$")+"($|[^\\\\w$])"),ss=document.scripts;for(var j=0;j<ss.length;j++){if(w.test(ss[j].textContent||""))return true}return false}window.addEventListener("error",function(e){if(e&&e.message&&String(e.filename||"").indexOf(location.origin)===0&&ours(e.message))s(e.message,e.lineno)});window.addEventListener("unhandledrejection",function(e){var r=e&&e.reason;s("promise: "+(r&&r.message||r))})})();</script>`;
export async function errorFacts(env, now = Date.now()) {
  const since = new Date(now - 864e5).toISOString().slice(0, 10), out = { crash: 0, browser: 0, fallback: 0, top: [] };
  try {
    const rs = await env.DB.prepare("SELECT kind, place, name, msg, sum(n) n FROM site_errors WHERE day >= ? GROUP BY kind, place, name, msg ORDER BY n DESC").bind(since).all();
    for (const r of rs.results || []) { out[r.kind] = (out[r.kind] || 0) + r.n; if (out.top.length < 5) out.top.push(`${r.kind} ${r.place}: ${r.name} ${r.msg} (x${r.n})`); }
  } catch (e) { out.unreadable = true; }
  return out;
}
