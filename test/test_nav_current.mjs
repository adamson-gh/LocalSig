// (Dec 14, a tester via the owner) the menu marks the page you're on
import { markNav, NAV_OF } from "../src/worker.js";
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) pass++; else { fail++; console.log("  FAIL " + n, d === undefined ? "" : d); } };
const nav = '<header><a class="mark" href="https://x.test/">L</a><nav><a href="https://x.test/">Map</a><a href="https://x.test/alerts">Alerts</a><a href="https://x.test/evidence">Records</a><a href="https://x.test/about">About</a><a href="https://x.test/agents">For agents</a></nav></header>';
const cur = h => (h.match(/<a [^>]*aria-current="page">([^<]*)/) || [])[1];
check("home marks Map", cur(markNav(nav, "/")) === "Map", markNav(nav, "/"));
check("alerts marks Alerts", cur(markNav(nav, "/alerts")) === "Alerts");
check("a records page marks Records", cur(markNav(nav, "/evidence/20707")) === "Records");
check("For agents", cur(markNav(nav, "/agents")) === "For agents");
check("the logo link is never marked", !/class="mark"[^>]*aria-current/.test(markNav(nav, "/")));
check("a ZIP page marks nothing", markNav(nav, "/zip/20874") === nav && NAV_OF("/zip/20874") === null);
check("only one link marked", (markNav(nav, "/about").match(/aria-current/g) || []).length === 1);
console.log(`${pass}/${pass + fail} pass`); if (fail) process.exit(1);
