import { ccLine } from "./civic.js";
// (Dec 30, 2026, owner: "I'd like a place people feel comfortable sharing anonymously their grief. Say it!" -> grievances,
// "i want the zip and a summary of the issue available for the public to see" -> "only flagged ones" wait for him ->
// topics and neutral starters -> "feels good to do" -> "just go forward now"). The record: docs/SAYIT.md.
//
// What it keeps: the ZIP, a topic, the words (after names, numbers, emails, links and street addresses are taken out), the day.
// Never who said it - no account, no email, no IP, nothing from the browser. A post that sounds like someone is in danger is
// never kept: they get the 988 line right away. "Just let it go" keeps only the ZIP and topic (counted, words not kept).
// Posts go up at once unless the check flags them (threats, hate, a named person); flagged ones wait for the owner (/sayit/held).

export const TOPICS = [
  ["housing", "Housing and rent"], ["cost", "Cost of living"], ["jobs", "Jobs and pay"], ["childcare", "Childcare"],
  ["health", "Health care"], ["transport", "Getting around"], ["safety", "Safety"], ["schools", "Schools"],
  ["government", "Government and services"], ["alone", "Loneliness and isolation"], ["other", "Other"],
];
export const TOPIC = Object.fromEntries(TOPICS);
export const STARTERS = ["It's hard to", "I can't afford", "I keep running into", "Nobody helps with", "I wish someone would fix"];
export const MAX_LEN = 400;
const MAX_PER_HOUR = 300;

// ---------------- the checks (pure) ----------------

/** Take out what could point to a person: emails, links, phone numbers, @handles, street addresses, names after a title.
 *  -> { text, removed: ["a phone number", ...] } */
export function scrub(t) {
  let s = String(t || "").replace(/\s+/g, " ").trim();
  const removed = new Set();
  const cut = (re, what, repl = "[removed]") => { s = s.replace(re, () => { removed.add(what); return repl; }); };
  cut(/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, "an email");
  cut(/\bhttps?:\/\/\S+|\bwww\.\S+/gi, "a link");
  cut(/(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, "a phone number");
  cut(/(^|\s)@\w{2,}/g, "a handle", "$1[removed]");
  cut(/\b\d{1,6}\s+(?:[NSEW]\.?\s+)?(?:[A-Z][a-z]+\s+){1,3}(?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Ln|Lane|Ct|Court|Blvd|Boulevard|Way|Pl|Place|Pike|Hwy|Highway|Cir|Circle|Ter|Terrace)\b\.?/g, "a street address");
  cut(/\b(Mr|Mrs|Ms|Miss|Dr|Officer|Judge|Councilman|Councilwoman|Pastor|Coach)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/g, "a name", "$1 [removed]");
  return { text: s, removed: [...removed] };
}

const CRISIS = /\b(kill(ing)?\s+my\s*self|suicid\w*|end(ing)?\s+(my|it)\s+(life|all)|want(ed)?\s+to\s+die|don'?t\s+want\s+to\s+(live|be\s+alive|be\s+here)|hurt(ing)?\s+my\s*self|self[\s-]?harm|no\s+reason\s+to\s+live|better\s+off\s+dead)\b/i;
const THREAT = /\b(i('| a)?m\s+going\s+to|i('| wi)?ll|gonna|want\s+to)\s+(kill|shoot|stab|hurt|beat|burn|bomb|attack)\b|\b(shoot|bomb|blow\s+up)\s+(up\s+)?(the|a|this|that|their|his|her)\b/i;
const HATE = /\b(n[i1]gg(er|a)s?|f[a@]gg?(ot)?s?|k[i1]kes?|sp[i1]cs?|ch[i1]nks?|wetbacks?|tr[a@]nn(y|ies)|retards?)\b/i;
// a person named: two capitalized words that aren't a place, a topic or a sentence start (only a hint - it holds, never deletes)
const NOT_NAMES = /^(Maryland|Montgomery|Prince|George'?s|Anne|Arundel|Howard|Baltimore|Frederick|Carroll|Harford|Charles|Calvert|Saint|St|Mary'?s|Washington|County|City|Silver|Spring|Takoma|Park|Gaithersburg|Germantown|Rockville|Bethesda|Columbia|Annapolis|Bowie|Laurel|Wheaton|Olney|Clarksburg|Damascus|Boyds|Poolesville|Social|Security|Medicaid|Medicare|God|Jesus|Christmas|Thanksgiving|New|Year|Black|Friday|United|States|Ride|On|Metro|Red|Line|Purple|Uber|Lyft|Walmart|Amazon|Giant|Safeway|Pepco|BGE|WSSC|MVA|DMV|SNAP|WIC|Section|Eight|English|Spanish|American|Covid|COVID|I|The|My|Our|We|They|It|This|That|And|But|So|If|When|Why|How|What|Nobody|Everyone|No|Yes)$/;
export function namesPerson(t) {
  const words = String(t || "").split(/(?<=[.!?])\s+/).flatMap(sent => {
    const w = sent.split(/\s+/); w.shift();   // the sentence's first word is capitalized anyway
    return w;
  });
  for (let i = 0; i < words.length - 1; i++) {
    const a = words[i].replace(/[^A-Za-z']/g, ""), b = words[i + 1].replace(/[^A-Za-z']/g, "");
    if (/^[A-Z][a-z']{1,}$/.test(a) && /^[A-Z][a-z']{1,}$/.test(b) && !NOT_NAMES.test(a) && !NOT_NAMES.test(b)) return true;
  }
  return false;
}

/** The check -> "crisis" | "held" | "ok", with why (for the owner's review, never shown publicly). */
export function check(t) {
  const s = String(t || "");
  if (CRISIS.test(s)) return { verdict: "crisis", why: "sounds like someone in danger" };
  if (THREAT.test(s)) return { verdict: "held", why: "sounds like a threat" };
  if (HATE.test(s)) return { verdict: "held", why: "hateful words" };
  if (namesPerson(s)) return { verdict: "held", why: "may name a person" };
  return { verdict: "ok", why: "" };
}

/** Validate a POSTed post -> { zip, topic, text, letgo } or { error }. Pure. Maryland ZIPs only (20600-21999). */
export function readPost(b) {
  const zip = String((b && b.zip) || "").trim(), topic = String((b && b.topic) || ""), letgo = !!(b && (b.letgo === true || b.letgo === "1" || b.letgo === "on"));
  const text = String((b && b.text) || "").replace(/\s+/g, " ").trim();
  if (!/^2(0[6-9]|1\d)\d{2}$/.test(zip)) return { error: "Enter a Maryland ZIP code." };
  if (!TOPIC[topic]) return { error: "Pick what it's about." };
  if (text.length < 3) return { error: "Say a little more." };
  if (text.length > MAX_LEN) return { error: `Keep it under ${MAX_LEN} letters.` };
  return { zip, topic, text, letgo };
}

/** What happens to a post, all decided here (pure): what's kept, its state and what to tell the person. */
export function decide(b) {
  const r = readPost(b);
  if (r.error) return r;
  const c = check(r.text);
  if (c.verdict === "crisis") return { crisis: true, keep: null };   // never kept, never counted
  const sc = scrub(r.text);
  if (r.letgo) return { keep: { zip: r.zip, topic: r.topic, text: null, state: "letgo", removed: "", why: "" } };
  return { keep: { zip: r.zip, topic: r.topic, text: sc.text, state: c.verdict === "held" ? "held" : "public", removed: sc.removed.join(", "), why: c.why } };
}

// ---------------- storage ----------------

const day = now => new Date(now).toISOString().slice(0, 10);
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), x => x.toString(16).padStart(2, "0")).join("");

/** Save a post -> { ok, id, state, similar } | { crisis: true } | { error } */
export async function savePost(env, b, now = Date.now()) {
  const d = decide(b);
  if (d.error) return d;
  if (d.crisis) return { crisis: true };
  if (!env || !env.DB) return { error: "Not saved - try again in a minute." };
  const hour = new Date(now - 36e5).toISOString().slice(0, 19) + "Z";
  const n = (await env.DB.prepare("SELECT count(*) n FROM sayit WHERE ts >= ?").bind(hour).first()) || {};
  if ((n.n || 0) >= MAX_PER_HOUR) return { error: "A lot of people are saying things right now - try again in a little while." };
  const k = d.keep, id = newId(), ts = new Date(now).toISOString().slice(0, 19) + "Z";
  await env.DB.prepare("INSERT INTO sayit (id, ts, day, zip, topic, text, state, removed, why, metoo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)")
    .bind(id, ts, day(now), k.zip, k.topic, k.text, k.state, k.removed, k.why).run();
  const sim = (await env.DB.prepare("SELECT count(*) n FROM sayit WHERE zip = ? AND topic = ? AND state IN ('public','letgo')").bind(k.zip, k.topic).first()) || {};
  return { ok: true, id, state: k.state, similar: Math.max(0, (sim.n || 0) - (k.state === "held" ? 0 : 1)) };
}

/** "Me too" on a public post -> its new count. One per browser is kept by the page; the server just adds. */
export async function meToo(env, id) {
  if (!/^[0-9a-f]{12}$/.test(String(id || "")) || !env || !env.DB) return { error: "unknown" };
  await env.DB.prepare("UPDATE sayit SET metoo = metoo + 1 WHERE id = ? AND state = 'public'").bind(id).run();
  const r = await env.DB.prepare("SELECT metoo FROM sayit WHERE id = ? AND state = 'public'").bind(id).first();
  return r ? { ok: true, metoo: r.metoo } : { error: "unknown" };
}

/** The public page's data: recent public posts (optionally one ZIP), and counts by topic. */
export async function board(env, zip = "") {
  if (!env || !env.DB) return { posts: [], counts: [], total: 0 };
  const z = /^2(0[6-9]|1\d)\d{2}$/.test(zip) ? zip : "";
  const posts = (await env.DB.prepare(`SELECT id, day, zip, topic, text, removed, metoo FROM sayit WHERE state = 'public'${z ? " AND zip = ?" : ""} ORDER BY ts DESC LIMIT 60`)
    .bind(...(z ? [z] : [])).all()).results || [];
  const counts = (await env.DB.prepare(`SELECT topic, count(*) n FROM sayit WHERE state IN ('public','letgo')${z ? " AND zip = ?" : ""} GROUP BY topic ORDER BY n DESC`)
    .bind(...(z ? [z] : [])).all()).results || [];
  return { posts, counts, total: counts.reduce((a, c) => a + c.n, 0), zip: z };
}

export async function held(env) {
  return (await env.DB.prepare("SELECT id, day, zip, topic, text, why FROM sayit WHERE state = 'held' ORDER BY ts LIMIT 100").all()).results || [];
}

/** The owner's call on a held post: "publish" or "remove" (removed posts are deleted - nothing kept). */
export async function review(env, id, act) {
  if (!/^[0-9a-f]{12}$/.test(String(id || ""))) return false;
  if (act === "publish") await env.DB.prepare("UPDATE sayit SET state = 'public', why = '' WHERE id = ? AND state = 'held'").bind(id).run();
  else if (act === "remove") await env.DB.prepare("DELETE FROM sayit WHERE id = ? AND state = 'held'").bind(id).run();
  else return false;
  return true;
}

// ---------------- the page ----------------

const CRISIS_HTML = `<div class="si-crisis" role="alert"><h2>It sounds like you're carrying something really heavy.</h2>
<p>You don't have to carry it alone. Call or text <a href="tel:988"><b>988</b></a> - the Suicide and Crisis Lifeline, free, any time. Or chat at <a href="https://988lifeline.org/chat/" rel="noopener">988lifeline.org</a>.</p>
<p>If you're in danger right now, call <a href="tel:911">911</a>.</p><p class="si-fine">What you wrote wasn't posted or kept.</p></div>`;

export const SAYIT_CSS = `.si{max-width:640px;margin:0 auto}.si h1{font-size:clamp(34px,6vw,52px);letter-spacing:-.02em;margin:8px 0 6px}.si-lede{font-size:18px;color:var(--soft,#3d4551);margin:0 0 22px}
.si-form{display:grid;gap:14px;background:var(--bg,#fff);border:1px solid var(--line,#dfe1e2);border-radius:20px;padding:18px}
.si-form label{display:grid;gap:6px;font-weight:600;color:var(--ink,#1b1b1b)}.si-form legend{color:var(--ink,#1b1b1b)}.si-form input,.si-form textarea{font:inherit;padding:12px 14px;border:1px solid var(--line,#dfe1e2);border-radius:12px;background:var(--bg,#fff);color:inherit}
.si-form textarea{min-height:120px;resize:vertical;font-size:17px;line-height:1.45}.si-topics,.si-starts{display:flex;flex-wrap:wrap;gap:8px}
.si-topics label{font-weight:500;display:inline-flex;gap:0}.si-topics input{position:absolute;opacity:0;pointer-events:none}.si-topics span,.si-starts button{color:var(--ink,#1b1b1b)!important;display:inline-block;padding:8px 14px;border:1px solid var(--line,#dfe1e2);border-radius:999px;cursor:pointer;font:inherit;background:transparent;color:inherit}
.si-topics input:checked+span{background:var(--accent,#1a4480);color:#fff!important;border-color:var(--accent,#1a4480)}.si-topics input:focus-visible+span{outline:2px solid currentColor;outline-offset:2px}
.si-starts button{font-size:14px}.si-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.si-go{font:inherit;font-weight:700;font-size:18px;padding:12px 28px;border-radius:999px;border:0;background:var(--accent,#1a4480);color:#fff;cursor:pointer}
.si-letgo{font-weight:500!important;display:flex!important;grid-template-columns:none;align-items:center;gap:8px!important}.si-letgo input{width:20px;height:20px;margin:0;accent-color:var(--accent,#1a4480)}
.si-fine{font-size:14px;color:var(--mute,#565c65)}.si-err{color:var(--bad,#b50909);font-weight:600;margin:0}
.si-said{text-align:center;padding:40px 18px}.si-said h2{font-size:32px;margin:0 0 8px}.si-said p{font-size:18px;margin:6px 0}
.si-fly{position:fixed;z-index:50;pointer-events:none;font-size:17px;line-height:1.45;color:inherit;transition:transform 1.6s cubic-bezier(.2,.7,.2,1),opacity 1.6s ease;will-change:transform,opacity}
.si-crisis{border:1px solid var(--line,#dfe1e2);border-radius:20px;padding:18px;background:var(--bg,#fff)}.si-crisis h2{margin-top:0}
.si-counts{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 18px}.si-counts span{padding:6px 12px;border-radius:999px;background:var(--band,#f0f0f0);font-size:14px}
.si-post{border-top:1px solid var(--line,#dfe1e2);padding:14px 0}.si-post p{margin:0 0 8px;font-size:17px;line-height:1.45}.si-meta{display:flex;gap:12px;align-items:center;flex-wrap:wrap;font-size:14px;color:var(--mute,#565c65)}
.si-me{font:inherit;font-size:14px;padding:4px 12px;border-radius:999px;border:1px solid var(--line,#dfe1e2);background:transparent;color:inherit;cursor:pointer;transition:background .4s}
.si-me[aria-pressed="true"]{background:#fde68a;border-color:#f59e0b;color:#111}
@media (prefers-reduced-motion:reduce){.si-fly{transition:none}}`;

export function sayitBody({ esc, origin, data, msg = "", crisis = false, said = null, zip = "" }) {
  const t = TOPIC;
  const counts = data.counts.length ? `<div class="si-counts" aria-label="What people said, by topic">${data.counts.map(c => `<span>${esc(t[c.topic] || c.topic)}: ${c.n}</span>`).join("")}</div>` : "";
  const posts = data.posts.map(p => `<div class="si-post"><p>${esc(p.text)}</p><div class="si-meta"><span>${esc(p.zip)}</span><span>${esc(t[p.topic] || "")}</span><span>${esc(p.day)}</span>${p.removed ? `<span>(${esc(p.removed)} removed)</span>` : ""}<button type="button" class="si-me" data-id="${esc(p.id)}" aria-pressed="false">Me too${p.metoo ? " (" + p.metoo + ")" : ""}</button></div></div>`).join("");
  const top = crisis ? CRISIS_HTML
    : said ? `<div class="si-said" role="status"><h2>Report received.</h2><p>Thank you. It has been counted.</p>${said.state === "held" ? `<p class="si-fine">It goes up once it's looked over.</p>` : ""}${said.similar > 0 ? `<p>In ${esc(said.zip)}, <b>${said.similar}</b> other ${said.similar === 1 ? "person" : "people"} said something about ${esc((t[said.topic] || "this").toLowerCase())} too.</p>` : `<p>You're the first in ${esc(said.zip)} to say this. You won't be the last.</p>`}<p><a href="${origin}/sayit?zip=${esc(said.zip)}">See what ${esc(said.zip)} is saying</a></p></div>`
    : `<form class="si-form" method="post" action="${origin}/sayit" id="si-form">
${msg ? `<p class="si-err" role="alert">${esc(msg)}</p>` : ""}
<label>Your ZIP code<input name="zip" inputmode="numeric" autocomplete="postal-code" maxlength="5" pattern="2[01][0-9]{3}" required value="${esc(zip)}"></label>
<fieldset style="border:0;padding:0;margin:0"><legend style="font-weight:600;margin-bottom:8px">Topic</legend><div class="si-topics">${TOPICS.map(([k, l]) => `<label><input type="radio" name="topic" value="${k}" required><span>${esc(l)}</span></label>`).join("")}</div></fieldset>
<label for="si-text">Describe the problem</label>
<div class="si-starts" aria-label="Ways to start">${STARTERS.map(s => `<button type="button" data-s="${esc(s)}">${esc(s)}...</button>`).join("")}</div>
<textarea id="si-text" name="text" maxlength="${MAX_LEN}" required placeholder="What's wrong, in your own words. Keep names out of it."></textarea>
<div class="si-row"><label class="si-letgo"><input type="checkbox" name="letgo" value="1"> Count it only - don't publish my words</label><button class="si-go">Send report</button></div>
<p class="si-fine">No account, no email, nothing that says who you are. Names, phone numbers and addresses are taken out before anything shows.</p></form>`;
  return `<style>${SAYIT_CSS}</style><div class="si"><h1>Report a local problem</h1><p class="si-lede">Tell us what's hard where you live. Reports are anonymous and counted by ZIP code, so local officials and organizations can see where help is needed.</p>
${top}
<h2 style="margin-top:34px">${data.zip ? `What ${esc(data.zip)} is reporting` : "What people are reporting"}</h2>
${counts}${posts || `<p class="si-fine">No reports yet.</p>`}
${data.zip ? `<p><a href="${origin}/sayit">Everywhere in Maryland</a></p>` : ""}
${ccLine(esc)}
</div>
<script>(function(){var f=document.getElementById("si-form"),ta=document.getElementById("si-text");
document.querySelectorAll(".si-starts button").forEach(function(b){b.addEventListener("click",function(){if(!ta)return;var s=b.getAttribute("data-s")+" ";if(!ta.value.trim())ta.value=s;else if(ta.value.indexOf(s.trim())!==0)ta.value=s+ta.value;ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length)})});
if(f&&ta)f.addEventListener("submit",function(){var r=ta.getBoundingClientRect(),reduce=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;if(reduce||!ta.value.trim())return;var d=document.createElement("div");d.className="si-fly";d.textContent=ta.value;d.style.left=r.left+"px";d.style.top=r.top+"px";d.style.width=r.width+"px";document.body.appendChild(d);ta.style.color="transparent";requestAnimationFrame(function(){d.style.transform="translateY(-60vh) scale(.6)";d.style.opacity="0"})});
var done={};try{done=JSON.parse(localStorage.getItem("si_me")||"{}")}catch(e){}
document.querySelectorAll(".si-me").forEach(function(b){var id=b.getAttribute("data-id");if(done[id])b.setAttribute("aria-pressed","true");b.addEventListener("click",function(){if(done[id])return;done[id]=1;try{localStorage.setItem("si_me",JSON.stringify(done))}catch(e){}b.setAttribute("aria-pressed","true");fetch("${origin}/sayit/metoo",{method:"POST",body:id}).then(function(r){return r.json()}).then(function(j){if(j&&j.metoo)b.textContent="Me too ("+j.metoo+")"}).catch(function(){})})})})();</script>`;
}

export function heldBody({ esc, origin, rows }) {
  return `<h1>Say it - waiting for you</h1><p>${rows.length} held. Publish puts it up as written; Remove deletes it for good.</p>` + rows.map(r => `<div style="border-top:1px solid #ddd;padding:12px 0"><p style="margin:0 0 6px">${esc(r.text)}</p><p style="margin:0 0 8px;color:#666;font-size:14px">${esc(r.zip)}, ${esc(TOPIC[r.topic] || "")}, ${esc(r.day)}, held: ${esc(r.why)}</p>
<form method="post" action="${origin}/sayit/held" style="display:inline"><input type="hidden" name="id" value="${esc(r.id)}"><button name="act" value="publish">Publish</button> <button name="act" value="remove">Remove</button></form></div>`).join("") + `<p><a href="${origin}/sayit">Say it</a></p>`;
}
