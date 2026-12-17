// (Dec 17, 2026, owner: "Yes") fills in r, nc, cr, pr (src/log.js FLAG_SET) on visit-log rows logged before they were kept with each row.
// Small id ranges with a pause between, so the live site's database is never overloaded. Run after the migration:
//   node scripts/backfill_calls_flags.mjs            (prints AT lines; safe to run again - only rows still missing their answers)
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FLAG_SET } from "../src/log.js";
const opts = { encoding: "utf-8", stdio: ["ignore", "pipe", "inherit"], shell: process.platform === "win32", cwd: new URL("..", import.meta.url) };
// a short SELECT on the command line; the UPDATE in a file - it holds % and quotes, which a Windows command line would mangle
const run = sql => JSON.parse(execFileSync("npx", ["wrangler", "d1", "execute", "localsig", "--remote", "--json", "--command", process.platform === "win32" ? JSON.stringify(sql) : sql], opts))[0].results;
const FILE = new URL("../.backfill_flags.sql", import.meta.url);
const write = sql => { writeFileSync(FILE, sql + ";\n"); execFileSync("npx", ["wrangler", "d1", "execute", "localsig", "--remote", "--file", fileURLToPath(FILE)], { ...opts, stdio: ["ignore", "ignore", "inherit"] }); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const [{ lo, hi, todo: left }] = run("SELECT min(id) lo, max(id) hi, count(*) todo FROM calls WHERE r IS NULL");
console.log(`AT backfill flags: ${left} rows to do (ids ${lo}-${hi})`);
const STEP = 4000;
let done = 0;
for (let a = lo; a != null && a <= hi; a += STEP) {
  write(`UPDATE calls SET ${FLAG_SET} WHERE id BETWEEN ${a} AND ${a + STEP - 1} AND r IS NULL`);
  done += STEP;
  await sleep(4000);
}
const [{ todo: still }] = run("SELECT count(*) todo FROM calls WHERE r IS NULL");
console.log(`AT backfill flags done: ${still} rows still without answers`);
