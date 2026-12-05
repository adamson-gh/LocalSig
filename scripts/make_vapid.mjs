// (Dec 4, 2026) LocalSig's push key, made once. Writes a new P-256 private JWK to the given file if the file doesn't exist yet
// (the owner's secrets folder - never in this repo), prints nothing about the key. The queue then hands the file to
// `wrangler secret put VAPID_JWK`. Keep the file: a new key means every phone has to sign up for alerts again.
import { existsSync, writeFileSync } from "node:fs";
const f = process.argv[2];
if (!f) { console.log("usage: node scripts/make_vapid.mjs <file>"); process.exit(1); }
if (existsSync(f)) { console.log("AT push key: already made"); process.exit(0); }
const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
const j = await crypto.subtle.exportKey("jwk", k.privateKey);
writeFileSync(f, JSON.stringify({ kty: j.kty, crv: j.crv, x: j.x, y: j.y, d: j.d }), { flag: "wx" });
console.log("AT push key: made");
