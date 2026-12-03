#!/usr/bin/env node
// LocalSig over stdio, for MCP clients that start a local process (and for Glama's build checks). Each JSON-RPC message on stdin
// goes to the same handler the live site runs, in this process. Tools that need today's signals read the same public sources the
// site does (the state's outage feeds, the National Weather Service, WSSC, PJM); get_advice and tools/list need no network.
// Nothing is logged and no keys are used. The live service is Streamable HTTP: https://localsig.adamson-cf.workers.dev/mcp
// Run: node bin/localsig-stdio.mjs
import readline from "node:readline";
import W from "../src/worker.js";

const SITE = "https://localsig.adamson-cf.workers.dev";
const ctx = { waitUntil() {}, passThroughOnException() {} };
const out = obj => process.stdout.write(JSON.stringify(obj) + "\n");

const rl = readline.createInterface({ input: process.stdin, terminal: false });
let pending = Promise.resolve();
rl.on("line", line => {
  const body = line.trim();
  if (!body) return;
  pending = pending.then(async () => {   // one at a time, in order
    let id = null;
    try { id = JSON.parse(body).id ?? null; } catch { return out({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }); }
    try {
      const r = await W.fetch(new Request(SITE + "/mcp", { method: "POST", body, headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "user-agent": "localsig-stdio" } }), {}, ctx);
      if (r.status === 202) return;   // a notification - nothing to answer
      out(JSON.parse(await r.text()));
    } catch (e) {
      out({ jsonrpc: "2.0", id, error: { code: -32603, message: "Internal error: " + String(e && e.message || e).slice(0, 200) } });
    }
  });
});
rl.on("close", () => pending.then(() => process.exit(0)));
