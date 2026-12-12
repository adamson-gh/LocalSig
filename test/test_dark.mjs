// (Dec 12, 2026, owner: "can we make the site also have a dark setting?") node test/test_dark.mjs
import W from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 300)); } };
const fake = async u => {
  if (u.includes("opendata")) return new Response(JSON.stringify([{ area: "Montgomery", outages: "508", customers: "391132", percent_out: "0.13", dt_stamp: "2026-12-07T10:16:00.000" }]));
  if (u.includes("arcgis")) return new Response(JSON.stringify({ features: [{ attributes: { ZIPCODE1: "20850", ZIPName: "Rockville", outages: 310, dt_stamp: Date.UTC(2026, 11, 7, 15, 16) } }] }));
  return new Response("{}");
};
const get = async p => (await W.fetch(new Request("https://localsignals.org" + p), {}, { waitUntil: () => {} }, fake)).text();
const home = await get("/"), zip = await get("/zip/20850"), widget = await get("/widget/20850");
check("the saved choice is applied before the page paints, right after the error script", /<\/script><script>try\{var t=localStorage\.getItem\("theme"\)/.test(home));
check("dark colors: chosen, and following the device on Auto", /html\[data-theme=dark\]\{--ink:#eef0f2/.test(home) && /@media \(prefers-color-scheme:dark\)\{html:not\(\[data-theme=light\]\)\{--ink/.test(home) && /color-scheme:dark/.test(home));
check("light is still the default colors", /:root\{--ink:#1b1b1b;[^}]*--bg:#fff;--link:#1a4480/.test(home));
check("Light / Dark / Auto in the footer, on every page", [home, zip].every(h => /class="thm noprint"[^>]*>Appearance: <button type="button" data-t="auto">Auto<\/button><button type="button" data-t="light">Light<\/button><button type="button" data-t="dark">Dark<\/button>/.test(h)));
check("page colors come from the variables (body, cards, links)", /body\{[^}]*color:var\(--ink\);background:var\(--bg\)\}/.test(home) && /a\{color:var\(--link\)\}/.test(home));
check("the embeddable card keeps its own look", !/var\(--bg\)/.test(widget) && !/data-t="dark"/.test(widget));
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("DARK TESTS FAILED"); process.exit(1); }
