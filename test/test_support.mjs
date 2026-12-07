// (Dec 7, owner: "yes") the support link: footer on every page, a section on About, never a pop-up. node test/test_support.mjs
import W, { SUPPORT_URL } from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : String(got).slice(0, 300)); } };
const fake = async () => new Response("{}");
const get = async p => (await W.fetch(new Request("https://localsig.test" + p), {}, { waitUntil: () => {} }, fake)).text();
const about = await get("/about"), home = await get("/county/montgomery");
check("the link is the localsignals page", SUPPORT_URL === "https://buymeacoffee.com/localsignals");
check("footer link on a county page", home.includes(`<a href="${SUPPORT_URL}">Support Local Signals</a>`));
check("About has a Support section that says it isn't tax-deductible", /<h2>Support<\/h2>/.test(about) && /tax-deductible/.test(about));
check("only one link on a county page (no pop-up or banner)", home.split(SUPPORT_URL).length - 1 === 1, home.split(SUPPORT_URL).length - 1);
console.log(fail ? `${fail} failed, ${pass} passed` : `all ${pass} passed`);
if (fail) process.exit(1);
