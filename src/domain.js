// (Dec 7, owner bought localsignalmd.org and .com, then localsignals.org: "go local signals") one address for people: localsignals.org.
// The localsignalmd names and the www names forward to it. The old workers.dev address forwards its pages too, but keeps answering
// what apps, phones and Morty already use there - a forward would break an AI app's /mcp, the API, an installed alerts app
// and the owner's tools.
export const HOST = "localsignals.org";
export const SITE = "https://" + HOST;
export const OLD_HOST = "localsig.adamson-cf.workers.dev";
// (Dec 7, owner: "why can't we print from our home screen website") the iPhone Home Screen app keeps its own address inside the
// app with no Share button, but opens any other address in a browser sheet that has Share -> Print. So a record's Print button
// in the app goes to the same record here. Only records (and what a page loads) answer on it; everything else goes to SITE.
export const PRINT_HOST = "print." + HOST;
const PRINT_KEEP = /^\/(evidence|font|favicon|apple-touch-icon)/;
export const ALIASES = ["www.localsignals.org", "localsignalmd.org", "www.localsignalmd.org", "localsignalmd.com", "www.localsignalmd.com"];
const KEEP = /^\/(mcp|api|sw\.js|alerts|manifest\.webmanifest|icon\.svg|stats|archive|access|owner|weekly\/script|weekly\/publish|survey|health|reliability\/rebuild|font)(\/|$)/;
const OLD_APP = /^\/(alerts|sw\.js|manifest\.webmanifest)(\/|$)/;   // the alerts app installed from the old address stays on it

// A 301 to the same page on localsignals.org, or null to answer here. Only GET/HEAD move; other hosts (tests, previews) never do.
export function moved(request) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const u = new URL(request.url);
  const go = ALIASES.includes(u.hostname) || (u.hostname === OLD_HOST && !KEEP.test(u.pathname)) || (u.hostname === PRINT_HOST && !PRINT_KEEP.test(u.pathname));
  return go ? new Response(null, { status: 301, headers: { location: SITE + u.pathname + u.search, "cache-control": "public, max-age=86400" } }) : null;
}

// The address put in links, previews and scripts: the new one, except the old alerts app, which must keep its own origin.
export const originFor = u => ((u.hostname === OLD_HOST && !OLD_APP.test(u.pathname)) || u.hostname === PRINT_HOST ? SITE : u.origin);
