// (Dec 29) Ice in the forecast on the Be ready card: node test/test_ice.mjs
import { iceTop } from "../src/forecast.js";
import { iceAlert, ICE, side } from "../src/home_base.js";
let ok = 0, bad = 0;
const check = (name, cond, got) => { if (cond) ok++; else { bad++; console.log("FAIL", name, got === undefined ? "" : JSON.stringify(got)); } };
const today = "2030-01-07";   // a Monday
check("iceTop: the iciest day of the three, earliest on a tie", JSON.stringify(iceTop([{ day: "2030-01-07", ice_in: 0 }, { day: "2030-01-08", ice_in: 0.15 }, { day: "2030-01-09", ice_in: 0.15 }], today))
  === JSON.stringify({ day: "2030-01-08", ice_in: 0.15, today: false }));
check("iceTop: under 0.01 inch is nothing", iceTop([{ day: today, ice_in: 0.005 }], today) === null);
const g = iceAlert({ day: today, ice_in: 0.03, today: true });
check("a glaze today: plain words, slick steps and roads", g && g.t === "A glaze of ice in the forecast · a thin glaze today" && /slick/.test(g.fy), g);
const m = iceAlert({ day: "2030-01-08", ice_in: 0.15, today: false });
check("a tenth of an inch: scattered outages possible, about 0.2 inch Tuesday", m && m.t === "Ice in the forecast · about 0.2 inch Tuesday" && /scattered outages/.test(m.fy) && m.s.some(x => /Charge/.test(x)), m);
const h = iceAlert({ day: "2030-01-09", ice_in: 0.4, today: false });
check("a quarter inch and up: heavy ice, a day or more, the heat-pump step", h && /^Heavy ice/.test(h.t) && /day or more/.test(h.fy) && h.s.some(x => /heat pump/.test(x)), h);
check("every level gives something to do (SOP voice)", ICE.every(b => b.s.length >= 3));
check("no dash right before a number (SOP, tested rule)", [g, m, h].every(a => !/[-\u2013\u2014]\s*\d/.test(a.t + a.fy + a.s.join(" "))));
const html = side({ origin: "https://localsignals.org", kind: "snow", place: "Test County", sky: null, low: null, warn: "", out: 0, zip: "", howto: null, short: "", ice: { day: "2030-01-08", ice_in: 0.15, today: false } });
check("the Be ready card shows it", /Ice in the forecast/.test(html) && /Park away from trees/.test(html));
check("no ice, no alert", !/in the forecast ·/.test(side({ origin: "x", kind: "clear", place: "T", sky: null, low: null, warn: "", out: 0, zip: "", howto: null, short: "" })));
console.log(`${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
