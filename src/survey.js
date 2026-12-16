// (Dec 6, 2026, owner: "yes both" - "make the survey a one answer touch responds with thank you") One card on the ZIP page, chosen
// by the situation: a one-tap question or a house ad for Local Signals' own features, never both, never anyone else's ads.
// The rule, as agreed: a phone sees each question once; Local Signals keeps only the answer, the question, the page, the
// first 3 digits of the ZIP and the time - never who answered. Answers show on the owner's /stats.
export const QUESTIONS = {
  helped: { text: "Did this page help?", options: ["Yes", "Somewhat", "No"] },
  why: { text: "What brought you here today?", options: ["Checking an outage", "Planning ahead", "Just curious", "Other"] },
};
const MAX_PER_HOUR = 600;

/** Validate a POSTed answer -> {q, a, page, zip3} or {error}. Pure. */
export function readAnswer(b) {
  const q = String((b && b.q) || ""), a = String((b && b.a) || "");
  if (!QUESTIONS[q] || !QUESTIONS[q].options.includes(a)) return { error: "unknown answer" };
  const page = String((b && b.page) || "").slice(0, 20).replace(/[^a-z_]/g, "") || "zip";
  const zip = String((b && b.zip) || "");
  return { q, a, page, zip3: /^2[01]\d{3}$/.test(zip) ? zip.slice(0, 3) : null };
}

export async function saveAnswer(env, b, now = Date.now()) {
  const r = readAnswer(b);
  if (r.error) return r;
  if (!env || !env.DB) return { error: "no database" };
  const ts = new Date(now).toISOString().slice(0, 19) + "Z", hour = new Date(now - 36e5).toISOString().slice(0, 19) + "Z";
  const n = (await env.DB.prepare("SELECT count(*) n FROM survey WHERE ts >= ?").bind(hour).first()) || {};
  if ((n.n || 0) >= MAX_PER_HOUR) return { ok: true };   // a flood: thank them, keep nothing more
  await env.DB.prepare("INSERT INTO survey (ts, q, a, page, zip3) VALUES (?, ?, ?, ?, ?)").bind(ts, r.q, r.a, r.page, r.zip3).run();
  return { ok: true };
}

/** For /stats (owner only): each question's answers over the last `days`. */
export async function surveyCounts(env, since) {
  try { return (await env.DB.prepare("SELECT q, a, count(*) n FROM survey WHERE ts >= ? GROUP BY q, a ORDER BY q, n DESC").bind(since).all()).results || []; }
  catch (e) { return []; }
}

/** The card's HTML: the question (shown by the script while unanswered on this phone) and the house ad (shown otherwise). */
export function surveyCard(q, ad, { zip, esc }) {
  const Q = QUESTIONS[q];
  return `<div class="card noprint" id="sv" data-q="${esc(q)}" data-zip="${esc(zip)}" style="display:none"><b>${esc(Q.text)}</b>
<div class="sv-opts">${Q.options.map(o => `<button type="button" class="share" data-a="${esc(o)}">${esc(o)}</button>`).join(" ")}</div>
<p class="src" style="margin:6px 0 0">One tap, anonymous - nothing about you is kept.</p></div>
${ad ? `<div class="card noprint" id="hd">${ad}</div>` : `<div id="hd" hidden></div>`}
<script>(function(){var c=document.getElementById("sv"),h=document.getElementById("hd");if(!c)return;var q=c.dataset.q,k="ls_sv_"+q,done=false,
seen=0;try{done=localStorage.getItem(k)==="1";seen=+localStorage.getItem(k+"_n")||0;localStorage.setItem(k+"_n",seen+1)}catch(e){return}
if(done||seen>=1)return;c.style.display="block";h.style.display="none";
c.addEventListener("click",function(e){var b=e.target.closest("button[data-a]");if(!b)return;
try{localStorage.setItem(k,"1")}catch(x){}
try{fetch("/survey",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({q:q,a:b.dataset.a,page:"zip",zip:c.dataset.zip}),keepalive:true})}catch(x){}
c.innerHTML="<b>Thank you!</b> <span class=\\"src\\">That helps make Local Signals better.</span>"});})();</script>`;
}

/** The house ad for the situation - Local Signals' own next useful thing. */
export function houseAd(origin, zip, { out, recentOutage, esc }) {
  if (out || recentOutage) return `<b>Need proof of this outage?</b> A printable record with its source and fingerprint, for an insurer, landlord or employer. <a href="${origin}/evidence/${esc(zip)}">Make a record</a>`;
  return `<b>Know when the power goes out here.</b> A notification on your phone when the power goes out in ${esc(zip)}, and when it's back. <a href="${origin}/alerts">Get alerts</a>`;
}
