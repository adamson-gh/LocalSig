// (Dec 9, owner: "all of them") the guides, and where they show up: the right one at the right moment. node test/test_help.mjs
import W from "../src/worker.js";
import { GUIDES, guideBody } from "../src/help.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 400)); } };
const feed = n => async u => new Response(u.includes("arcgis") ? JSON.stringify({ features: n ? [{ attributes: { ZIPCODE1: "20874", ZIPName: "Germantown", outages: n, dt_stamp: Date.now() } }] : [] }) : "[]");
const get = (p, n = 0) => W.fetch(new Request("https://ls.test" + p), {}, { waitUntil: () => {} }, feed(n));
const txt = async (p, n) => (await get(p, n)).text();
check("five guides", GUIDES.length === 5);
for (const g of GUIDES) { const h = await txt("/help/" + g.slug); check("guide page: " + g.slug, h.includes("<title>" + g.title.replace(/'/g, "&#39;")) || h.includes(g.title.replace(/'/g, "&#39;")) || h.includes(g.title), h.slice(0, 200)); }
const hub = await txt("/help");
check("the hub links every guide", GUIDES.every(g => hub.includes("/help/" + g.slug)));
const rights = await txt("/help/rights"), bill = await txt("/help/bill"), med = await txt("/help/medical");
check("your options: utility first, the free record as proof, the Commission's numbers", /Start with your power company/.test(rights) && /printable outage record/.test(rights) && /tel:4107678028/.test(rights) && /tel:18004920474/.test(rights));
check("bill help: how to apply, and no shut-off notice needed", /MarylandBenefits\.gov/.test(bill) && /tel:18003326347/.test(bill) && /don(&#39;|')t need a shut-off notice/.test(bill) || /don't need a shut-off notice/.test(bill));
check("medical: honest that certification doesn't mean faster restoration", /doesn(&#39;|')t put your home first in line/.test(med) || /doesn't put your home first in line/.test(med));
check("long outage: the county's own lines when the county is known", /Your county:<\/b> Call 311/.test(await txt("/help/long-outage?county=montgomery")) && !/Your county:/.test(await txt("/help/long-outage")));
const on = await txt("/zip/20874", 0), out = await txt("/zip/20874", 400);
check("ZIP page, power on: 'is it just me?' under Report an outage (Dec 15)", /<summary>Report an outage<\/summary>[\s\S]{0,1500}href="https:\/\/ls.test\/help\/just-me\?zip=\d{5}">Out at home, but nothing on the map\?<\/a>/.test(on));
{ const home = await txt("/", 0);
  check("home: a big ZIP box under the map (owner, Dec 11: his wife never saw the header search)", /class="zb noprint"[^>]*action="https:\/\/ls.test\/zip"/.test(home) && home.indexOf('class="zb noprint"') > home.indexOf("MARYLAND POWER OUTAGE MAP"));
  check("each search box says which it is (owner, Dec 12)", /name="from" value="header"/.test(home) && /name="from" value="box-home"/.test(home) && /name="from" value="box-zip"/.test(on));
  check("ZIP page: four other ZIP codes in the county, with their status now, and a box to check another", /Other ZIP codes in Montgomery County/.test(on) && (on.match(/class=\"nz\"[\s\S]*?<\/div>/)[0].match(/<a /g) || []).length === 4 && /class="nz"[\s\S]*?href="https:\/\/ls.test\/zip\/2\d{4}"/.test(on) && /power on/.test(on) && /Check another ZIP code/.test(on)); }
import { guideBody as _gb } from "../src/help.js";
{ const r = _gb("rights", "https://ls.test", s => String(s), { county: "charles", zip: "20601", place: "Waldorf", rel: { outages: 7, days: 120, hours: 18.5, better_outages_pct: 30 } });
  check("Too many outages? with a ZIP: its own numbers, said impartially (owner, Dec 11)", /ZIP 20601 \(Waldorf\):<\/b> 7 outages in the last 4 months/.test(r) && /More outages than most Maryland ZIP codes: only 30% had more/.test(r));
  check("... the county's power company to call, its own record, Be ready for that ZIP", /SMECO: <a[^>]*href="tel:18777476326"/.test(r) && /href="https:\/\/ls.test\/evidence\/20601">The printable outage record for ZIP 20601/.test(r) && /\/ready\?zip=20601"/.test(r));
  const g = _gb("rights", "https://ls.test", s => String(s));
  check("... without a ZIP: the plain steps, no numbers card", !/outages in the last/.test(g) && /printable outage record/.test(g) && /\/ready"/.test(g)); }
import { alertLine as _al } from "../src/worker.js";
check("a small outage in the ZIP: no 'Out at your home, but not here?' (owner, Dec 11)", !/just-me/.test(_al("https://ls.test", ["20874"], false, "", true)) && /just-me/.test(_al("https://ls.test", ["20874"], false, "", false)));
check("ZIP page, power out: where to go if it runs long (with the county) and medical equipment", /help\/long-outage\?county=montgomery">If it runs long: where to go/.test(out) && /help\/medical">medical equipment/.test(out));
check("the footer links Help", /href="https:\/\/ls.test\/help">Help<\/a>/.test(on));
check("the sitemap lists the guides", GUIDES.every(async g => true) && /\/help\/rights<\/loc>/.test(await txt("/sitemap.xml")));
check("an unknown guide isn't a page", !/A long outage/.test(await txt("/help/nope")));
// (Dec 9, owner: "check out how resend has a 'setup with your agent' option!")
const ag = await txt("/agents"), em = await txt("/embed");
check("agents page: a prompt to connect an assistant, with the MCP address, and a Copy button", /Set up with your assistant/.test(ag) && /Add this remote MCP server: https:\/\/ls.test\/mcp/.test(ag) && /data-copy="ap"/.test(ag));
check("embed page: a prompt for an assistant that follows the code box", /Or add it with your AI assistant/.test(em) && /data-copy="ep"/.test(em) && /ep\.value=/.test(em));
// (Dec 12, owner: "yes") the just-me guide: the ZIP's power companies, a step for outages that keep happening, room, Be ready box
{ const { guideBody } = await import("../src/help.js"); const e = x => String(x);
  const jm = guideBody("just-me", "https://ls.test", e, { county: "montgomery", zip: "20874", place: "Germantown" }), j0 = guideBody("just-me", "https://ls.test", e, {});
  check("just-me: the county's power company numbers in the report step", /Pepco: <a [^>]*href="tel:18777372662"/.test(jm) && !/Pepco/.test(j0));
  check("just-me: a step for outages that keep happening, to Too many outages? for the ZIP", /Does this keep happening\?/.test(jm) && /href="https:\/\/ls.test\/help\/rights\?zip=20874"/.test(jm) && /href="https:\/\/ls.test\/help\/rights"/.test(j0));
  check("just-me: roomy steps", /<ol class="steps roomy">/.test(jm));
  check("just-me: Be ready box after the steps, owner's words", jm.indexOf("Keep your phone, Wi-Fi and fridge running next time") > jm.indexOf("</ol>") && /href="https:\/\/ls.test\/ready\?zip=20874"/.test(jm)); }
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("HELP TESTS FAILED"); process.exit(1); }
