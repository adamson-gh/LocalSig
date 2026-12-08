// (Dec 8, owner: "large = ... medium = ... small = ... powerbank = ...", then the Champion 4000 for gas) The Be ready page's
// "Ways to keep power on": one drawn tile per kind of backup, each with one pick. Rules (docs/SOP.md, Amazon Associates):
// - picked for fit, never commission; every link says "Paid link"; the Associates statement shows with the tiles
// - NO prices: Amazon allows a price only when it comes from Amazon itself, live; the specs below don't change
// - the link goes straight to Amazon (its own link.amazon short link) - never through a redirect of ours
// - no Amazon photos (that needs their API): the art is our own line drawing, the same style for every tile
// - specs from the maker's spec sheet (or a big retailer's copy of it), with the date checked; `why` is one plain reason
// kind: bank (no wall outlet), battery (power station), gas (inverter generator), home (installed; no product, no link)
export const PRODUCTS = [
  { id: "belkin-22k", kind: "bank", label: "Power bank", name: "Belkin UltraCharge 22K", wh: 79, w: 120, ac: 0, lbs: 1,
    why: "Charges phones and a laptop for a day or two; no wall outlet", url: "https://link.amazon/B0dXl005v", checked: "2026-12-08" },
  { id: "jackery-300", kind: "battery", label: "Small power station", name: "Jackery Explorer 300", wh: 293, w: 300, surge: 500, ac: 2, lbs: 7.1,
    why: "Two wall outlets for a router, lights or a CPAP; not a fridge", url: "https://link.amazon/A0eImOwNu", checked: "2026-12-08" },
  { id: "anker-c1000-g2", kind: "battery", label: "Medium power station", name: "Anker SOLIX C1000 Gen 2", wh: 1024, w: 2000, surge: 3000, ac: 5, lbs: 24.9,
    why: "Runs a fridge, recharges from the wall in under an hour", url: "https://link.amazon/B03RtMfZl", checked: "2026-12-08" },
  { id: "ecoflow-d3max", kind: "battery", label: "Large power station", name: "EcoFlow DELTA 3 Max", wh: 2048, w: 2400, surge: 4800, ac: 4, lbs: 44.8,
    why: "A fridge and more for a day or longer; add a solar panel for a second day", url: "https://link.amazon/B0aZPhMTy", checked: "2026-12-08" },
  { id: "champion-4000", kind: "gas", label: "Gas generator", name: "Champion 4000W Inverter", w: 3000, surge: 4000, ac: 3, lbs: 49, tankH: 10,
    why: "Shuts itself off if carbon monoxide builds up; about 10 hours a tank at light load", url: "https://link.amazon/B02cHqxux", checked: "2026-12-08" },
  { id: "whole-home", kind: "home", label: "Whole-home backup", name: "",
    short: "Runs heat and central air too. An electrician sizes and installs it.",
    why: "A standby generator or home battery wired to your panel runs heat and central air too. An electrician sizes and installs it." },
];
export const ASSOCIATE_NOTE = "As an Amazon Associate I earn from qualifying purchases.";
// line drawings, one per kind of backup, same stroke and size (Dec 8, owner: "not photos ... consistent with each other")
export const ART = {
  "belkin-22k": '<rect x="22" y="12" width="20" height="40" rx="4"/><path d="M33 24l-4 8h6l-4 8"/><rect x="46" y="30" width="12" height="22" rx="2"/><path d="M42 44h4"/>',
  "jackery-300": '<rect x="16" y="26" width="40" height="28" rx="4"/><path d="M28 26v-6h16v6"/><circle cx="28" cy="40" r="3"/><circle cx="44" cy="40" r="3"/>',
  "anker-c1000-g2": '<rect x="10" y="22" width="52" height="36" rx="4"/><path d="M24 22v-7h24v7"/><circle cx="22" cy="42" r="3"/><circle cx="36" cy="42" r="3"/><circle cx="50" cy="42" r="3"/><path d="M18 52h36"/>',
  "ecoflow-d3max": '<rect x="6" y="30" width="34" height="30" rx="4"/><path d="M14 30v-6h18v6"/><circle cx="17" cy="45" r="3"/><circle cx="29" cy="45" r="3"/><path d="M44 52l10-30h14l-10 30z"/><path d="M49 37h14M46 45h14"/><path d="M40 50h6"/>',
  "champion-4000": '<rect x="10" y="24" width="44" height="32" rx="8"/><path d="M20 24v-6h24v6"/><circle cx="24" cy="40" r="5"/><path d="M38 36h10M38 44h10"/><path d="M58 30c4 3 4 7 0 10M62 26c6 5 6 13 0 18"/><path d="M14 56v4M50 56v4"/>',
  "whole-home": '<path d="M8 34l20-16 20 16"/><path d="M13 30v26h30V30"/><rect x="23" y="42" width="10" height="14"/><rect x="52" y="38" width="14" height="18" rx="2"/><path d="M48 50h4"/><path d="M59 42l-2 5h4l-2 5"/>',
};
