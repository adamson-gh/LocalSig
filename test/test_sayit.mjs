// (Dec 30) Say it!: the checks, what's kept, crisis never kept, and the page - made-up posts only.
import assert from "node:assert/strict";
import { scrub, check, readPost, decide, namesPerson, savePost, board, meToo, review, sayitBody, TOPICS } from "../src/sayit.js";

assert.equal(TOPICS.length, 11, "ten topics plus Something else");
const AT = String.fromCharCode(64);   // an email is built here so the repo holds no address
const s = scrub("Call me at 410-555-0199 or pat" + AT + "example.org, I live at 123 Birch Hollow Ct and Mr. Jones never fixed it, see www.x.com");
for (const w of ["a phone number", "an email", "a street address", "a name", "a link"]) assert.ok(s.removed.includes(w), "removes " + w);
assert.ok(!/555|example|Birch Hollow|Jones|www/.test(s.text), "nothing identifying left: " + s.text);
assert.deepEqual(scrub("Rent went up 30% in two years").removed, [], "plain words untouched");

assert.equal(check("I want to die, nobody helps").verdict, "crisis");
assert.equal(check("i've been thinking about killing myself").verdict, "crisis");
assert.equal(check("I'm going to shoot the next person who cuts in").verdict, "held");
assert.equal(check("My boss Kevin Brown steals tips").verdict, "held", "a named person waits");
assert.equal(check("Rent in Annapolis went up again and Montgomery County does nothing").verdict, "ok", "places are not people");
assert.equal(check("It's hard to find childcare under $1,500 a month").verdict, "ok");
assert.equal(namesPerson("The Ride On bus never comes"), false);

assert.ok(readPost({ zip: "90210", topic: "housing", text: "too high" }).error, "Maryland ZIPs only");
assert.ok(readPost({ zip: "21201", topic: "nope", text: "too high" }).error, "a topic from the list");
assert.ok(readPost({ zip: "21201", topic: "housing", text: "x".repeat(401) }).error, "a length limit");
assert.equal(decide({ zip: "21201", topic: "housing", text: "I want to die" }).crisis, true);
assert.equal(decide({ zip: "21201", topic: "housing", text: "I want to die" }).keep, null, "crisis: nothing kept");
const lg = decide({ zip: "21201", topic: "cost", text: "Groceries cost too much", letgo: "1" }).keep;
assert.equal(lg.text, null, "let it go: words not kept"); assert.equal(lg.state, "letgo");
assert.equal(decide({ zip: "21201", topic: "jobs", text: "My boss Kevin Brown steals tips" }).keep.state, "held");

// a made-up database
const rows = [];
const env = { DB: { prepare(sql) { let a = []; return {
  bind(...x) { a = x; return this; },
  async run() { if (/^INSERT/.test(sql)) rows.push({ id: a[0], ts: a[1], day: a[2], zip: a[3], topic: a[4], text: a[5], state: a[6], removed: a[7], why: a[8], metoo: 0 });
    else if (/metoo = metoo \+ 1/.test(sql)) rows.filter(r => r.id === a[0] && r.state === "public").forEach(r => r.metoo++);
    else if (/SET state = 'public'/.test(sql)) rows.filter(r => r.id === a[0] && r.state === "held").forEach(r => { r.state = "public"; r.why = ""; });
    else if (/^DELETE/.test(sql)) { const i = rows.findIndex(r => r.id === a[0] && r.state === "held"); if (i >= 0) rows.splice(i, 1); } return {}; },
  async first() { if (/count\(\*\) n FROM sayit WHERE ts/.test(sql)) return { n: rows.length };
    if (/count\(\*\) n FROM sayit WHERE zip/.test(sql)) return { n: rows.filter(r => r.zip === a[0] && r.topic === a[1] && ["public", "letgo"].includes(r.state)).length };
    if (/SELECT metoo/.test(sql)) { const r = rows.find(r => r.id === a[0] && r.state === "public"); return r ? { metoo: r.metoo } : null; } return null; },
  async all() { if (/GROUP BY topic/.test(sql)) { const m = {}; rows.filter(r => ["public", "letgo"].includes(r.state) && (!a[0] || r.zip === a[0])).forEach(r => m[r.topic] = (m[r.topic] || 0) + 1); return { results: Object.entries(m).map(([topic, n]) => ({ topic, n })) }; }
    return { results: rows.filter(r => r.state === "public" && (!a[0] || r.zip === a[0])).slice().reverse() }; } }; } } };

const p1 = await savePost(env, { zip: "21201", topic: "housing", text: "Rent went up 30% and my pay didn't" });
assert.equal(p1.state, "public"); assert.equal(p1.similar, 0, "the first one");
const p2 = await savePost(env, { zip: "21201", topic: "housing", text: "It's hard to find a place under $2,000" });
assert.equal(p2.similar, 1, "the second hears it isn't alone");
assert.equal((await savePost(env, { zip: "21201", topic: "housing", text: "nobody cares, I want to die" })).crisis, true);
assert.equal(rows.length, 2, "the crisis post was not stored");
const h = await savePost(env, { zip: "21217", topic: "jobs", text: "My boss Kevin Brown steals tips" });
assert.equal(h.state, "held");
const b = await board(env);
assert.ok(b.posts.every(p => p.state !== "held"), "held posts don't show");
assert.equal(b.total, 2);
assert.equal((await meToo(env, p1.id)).metoo, 1);
assert.ok((await meToo(env, h.id)).error, "no Me too on a held post");
assert.ok(await review(env, h.id, "publish")); assert.equal(rows.find(r => r.id === h.id).state, "public");
const h2 = await savePost(env, { zip: "21217", topic: "safety", text: "I'll kill the guy next door" });
assert.ok(await review(env, h2.id, "remove")); assert.ok(!rows.find(r => r.id === h2.id), "removed means gone");

const esc = x => String(x ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const page = sayitBody({ esc, origin: "https://x", data: await board(env) });
assert.ok(/name="zip"/.test(page) && /name="topic"/.test(page) && /data-s="It's hard to"/.test(page) && /Count it only/.test(page), "the form: ZIP, topics, starters, let it go");
assert.ok(/class="si-me"/.test(page) && !/·/.test(page), "Me too buttons; no dot separators");
assert.ok(/988/.test(sayitBody({ esc, origin: "https://x", data: await board(env), crisis: true })), "crisis: the 988 line");
const said = sayitBody({ esc, origin: "https://x", data: await board(env), said: { zip: "21201", topic: "housing", state: "public", similar: 4 } });
assert.ok(/Report received\./.test(said) && /4<\/b> other people/.test(said), "after: Report received, and how many others");

// (Dec 30 21:59, owner: "Open it up") in the menu, in the sitemap, indexed - but the held list and Me too stay out of search
{ const W = (await import("../src/worker.js")).default, NAV_OF = (await import("../src/worker.js")).NAV_OF, ctx = { waitUntil: () => {} };
  const get = async (u, m = "GET") => W.fetch(new Request("https://ls.test" + u, { method: m }), {}, ctx);
  const rb = await (await get("/robots.txt")).text(), sm = await (await get("/sitemap.xml")).text();
  assert.ok(/Disallow: \/sayit\/held/.test(rb) && /Disallow: \/sayit\/metoo/.test(rb) && !/Disallow: \/sayit\n/.test(rb), "robots: board open, held and metoo closed");
  assert.ok(/\/sayit<\/loc>/.test(sm) && !/sayit\/held/.test(sm), "sitemap lists the board only");
  const bd = await get("/sayit");
  assert.equal(bd.headers.get("x-robots-tag"), null, "the board can be indexed");
  assert.equal(bd.headers.get("cache-control"), "no-store", "still never cached");
  const html = await bd.text();
  assert.ok(/<nav><a [^>]*>Map<\/a><a [^>]*>Alerts<\/a><a href="[^"]*\/sayit"[^>]*>Say it<\/a>/.test(html), "Say it in the top menu");
  assert.ok(/<b>For you<\/b>[^]*?\/sayit">Say it<\/a><\/div>/.test(html), "and in the footer");
  assert.equal(NAV_OF("/sayit"), "/sayit", "the menu marks it when you're on it");
}
console.log("test_sayit ok");
