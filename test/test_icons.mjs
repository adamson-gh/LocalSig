// (Dec 6, owner: "localsig need an icon on its browser tab") the tab icon is served and every page points to it. node test/test_icons.mjs
import W from "../src/worker.js";
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log("  FAIL", name, got === undefined ? "" : JSON.stringify(got).slice(0, 200)); } };
const call = path => W.fetch(new Request("https://localsig.test" + path), {}, { waitUntil: () => {} }, async () => new Response("[]"));
const svg = await call("/favicon.svg"), ico = await call("/favicon.ico"), apple = await call("/apple-touch-icon.png");
const st = await svg.text();
check("/favicon.svg: an SVG with the navy and the pulse line", svg.status === 200 && svg.headers.get("content-type") === "image/svg+xml" && st.includes("#1a4480") && st.includes("<path"), st);
const ib = new Uint8Array(await ico.arrayBuffer());
check("/favicon.ico: a real .ico with 3 sizes", ico.status === 200 && ico.headers.get("content-type") === "image/x-icon" && ib[0] === 0 && ib[2] === 1 && ib[4] === 3, [ib[0], ib[2], ib[4]]);
const ab = new Uint8Array(await apple.arrayBuffer());
check("/apple-touch-icon.png: a PNG", apple.status === 200 && ab[1] === 0x50 && ab[2] === 0x4e && ab[3] === 0x47);
check("icons are cached a week", /max-age=604800/.test(ico.headers.get("cache-control") || ""));
for (const p of ["/", "/about", "/county/montgomery"]) {
  const t = await (await call(p)).text();
  check(p + " points to the icons", t.includes('rel="icon" href="/favicon.svg"') && t.includes('rel="apple-touch-icon"'), t.slice(0, 300));
}
console.log(`${pass}/${pass + fail} pass`);
if (fail) { console.log("ICON TESTS FAILED"); process.exit(1); }
