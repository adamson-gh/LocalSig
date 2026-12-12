// (Dec 12, 2026, owner: "yes ready") SVG -> PNG for link-preview pictures, with resvg (Rust, as WebAssembly).
// Loaded only by the /og/ route (a dynamic import), so the tests and every other page never touch the WebAssembly.
// Fonts: Public Sans TTFs in fonts/ (SIL Open Font License, fonts/OFL.txt) - the renderer can't read the site's woff2.
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import wasm from "@resvg/resvg-wasm/index_bg.wasm";
import reg from "../fonts/PublicSans-Regular.ttf";
import bold from "../fonts/PublicSans-Bold.ttf";
import xbold from "../fonts/PublicSans-ExtraBold.ttf";
let ready = null;
export async function svgToPng(svg) {
  if (!ready) ready = initWasm(wasm).catch(e => { ready = null; throw e; });
  await ready;
  const r = new Resvg(svg, { font: { fontBuffers: [reg, bold, xbold].map(b => new Uint8Array(b)), loadSystemFonts: false, defaultFontFamily: "Public Sans" } });
  return r.render().asPng();
}
