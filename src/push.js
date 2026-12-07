// (Dec 4, 2026, owner: "Yes" to outage alerts by push - free, no domain, no texts) Web Push from the Worker, standard only:
// VAPID (RFC 8292) proves the message is Local Signal's; the payload is encrypted for the one browser (RFC 8291, aes128gcm).
// The key is one secret, VAPID_JWK (a P-256 private JWK; its public half is in it). Nothing here keeps anything.

const enc = new TextEncoder();
export const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const unb64u = s => { const b = atob(String(s).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(s).length + 3) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const cat = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };

/** The VAPID public key (uncompressed point, base64url) - what a browser subscribes with. */
export function publicKey(jwk) {
  const k = typeof jwk === "string" ? JSON.parse(jwk) : jwk;
  return b64u(cat(new Uint8Array([4]), unb64u(k.x), unb64u(k.y)));
}

async function hkdf(salt, ikm, info, bytes) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bytes * 8));
}

/** RFC 8291: encrypt `payload` (string) for a subscription's keys -> the request body (one aes128gcm record). */
export async function encrypt(payload, p256dh, auth, test = {}) {
  const uaPub = unb64u(p256dh), authSecret = unb64u(auth);
  const as = test.keys || await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, cat(enc.encode("WebPush: info\0"), uaPub, asPub), 32);
  const salt = test.salt || crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(enc.encode(payload), new Uint8Array([2]))));
  const rs = new Uint8Array(4); new DataView(rs.buffer).setUint32(0, 4096);
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}

/** RFC 8292: the Authorization header for one push service. */
export async function vapid(endpoint, jwk, subject = "https://localsig.adamson-cf.workers.dev") {
  const k = typeof jwk === "string" ? JSON.parse(jwk) : jwk;
  const aud = new URL(endpoint).origin;
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const priv = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: k.x, y: k.y, d: k.d, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, priv, enc.encode(head + "." + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${publicKey(k)}`;
}

/** Send one notification. -> the push service's HTTP status (201 = queued; 404/410 = the subscription is gone). */
export async function send(sub, message, jwk, fetcher = fetch) {
  const body = await encrypt(JSON.stringify(message), sub.p256dh, sub.auth);
  const r = await fetcher(sub.endpoint, { method: "POST", body, headers: { authorization: await vapid(sub.endpoint, jwk), ttl: "3600", urgency: "high",
    "content-encoding": "aes128gcm", "content-type": "application/octet-stream" } });
  return r.status;
}
