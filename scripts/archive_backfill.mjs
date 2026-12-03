// (Dec 3, plan #315) Backfill LocalSig's outage archive from Maryland's public feeds (they keep 3 weeks), run on the owner's PC.
//   node scripts/archive_backfill.mjs download   - fetch both feeds whole, keep them gzipped in archive_raw/ (not in git)
//   node scripts/archive_backfill.mjs load [max]  - write the newest download to D1 a day at a time, newest first, up to max rows
//                                                   per run (default 25000 - D1's free plan allows 100k row writes a day for the whole account, index
//                                                   writes count too, and the hourly pull and the logs need room);
//                                                   days already loaded are skipped (archive_raw/loaded.json), so run it again tomorrow
// Uses the same shape() as the Worker's hourly pull, so both write identical rows. Prints counts only.
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync } from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { shape, statements, feedUrl } from "../src/archive.js";

const RAW = new URL("../archive_raw/", import.meta.url);
mkdirSync(RAW, { recursive: true });
const [, , cmd = "", maxArg] = process.argv;

async function download() {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "_");
  for (const feed of ["county", "zip"]) {
    const rows = [];
    for (let off = 0; ; off += 50000) {
      const r = await fetch(feedUrl(feed, "", 50000, off), { headers: { "User-Agent": "LocalSig (public Maryland outage archive)" } });
      if (!r.ok) throw new Error(`${feed} HTTP ${r.status}`);
      const page = await r.json();
      rows.push(...page);
      if (page.length < 50000) break;
    }
    writeFileSync(new URL(`${feed}_${stamp}.json.gz`, RAW), gzipSync(JSON.stringify(rows)));
    console.log(`AT backfill download ${feed}: ${rows.length} rows, ${rows.length ? rows[0].dt_stamp.slice(0, 16) + " to " + rows[rows.length - 1].dt_stamp.slice(0, 16) : "none"}`);
  }
}
const sqlVal = v => v === null || v === undefined ? "NULL" : typeof v === "number" ? String(v) : "'" + String(v).replace(/'/g, "''") + "'";
function load(max) {
  const files = readdirSync(RAW).filter(f => f.endsWith(".json.gz")).sort();
  const newest = feed => files.filter(f => f.startsWith(feed + "_")).pop();
  if (!newest("county") || !newest("zip")) { console.log("AT backfill load: no download yet"); return; }
  const read = f => JSON.parse(gunzipSync(readFileSync(new URL(f, RAW))).toString("utf-8"));
  const s = shape(read(newest("county")), read(newest("zip")));
  const doneFile = new URL("loaded.json", RAW), done = new Set(existsSync(doneFile) ? JSON.parse(readFileSync(doneFile, "utf-8")) : []);
  const days = [...new Set(s.times.map(t => t.ts_utc.slice(0, 10)))].sort();
  // newest days first, so the Worker's hourly pull starts from the end of yesterday; today is left to that pull
  const todo = days.slice(0, -1).filter(d => !done.has(d)).reverse();
  let rows = 0, loaded = 0;
  for (const day of todo) {
    const inDay = r => r.ts_utc.startsWith(day);
    const part = { times: s.times.filter(inDay), county: s.county.filter(inDay), zip: s.zip.filter(inDay), sets: {} };
    for (const t of part.times) if (t.set_id) part.sets[t.set_id] = s.sets[t.set_id];
    const st = statements(part);
    if (rows && rows + st.length > max) break;
    const file = new URL(`load_${day}.sql`, RAW);
    writeFileSync(file, st.map(([q, a]) => { let i = 0; return q.replace(/\?/g, () => sqlVal(a[i++])) + ";"; }).join("\n"));
    execFileSync("npx", ["wrangler", "d1", "execute", "localsig", "--remote", "--file", fileURLToPath(file)],
                 { stdio: ["ignore", "ignore", "inherit"], shell: process.platform === "win32", cwd: new URL("..", import.meta.url) });
    done.add(day); writeFileSync(doneFile, JSON.stringify([...done].sort()));
    rows += st.length; loaded++;
  }
  const left = todo.length - loaded;
  console.log(`AT backfill load: ${loaded} days, ${rows} rows written; ${left} days left${left ? " - run load again tomorrow" : ""}; newest day ${days[days.length - 1] || "-"} left to the hourly pull`);
}
if (cmd === "download") await download();
else if (cmd === "load") load(+maxArg || 25000);
else console.log("usage: node scripts/archive_backfill.mjs download | load [max rows]");
