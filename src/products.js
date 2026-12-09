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
    why: "Charges phones and a laptop for a day or two; no wall outlet", store: "Amazon", url: "https://link.amazon/B0dXl005v", checked: "2026-12-08" },
  { id: "anker-c1000-g2", kind: "battery", label: "Small power station", name: "Anker SOLIX C1000 Gen 2", wh: 1024, w: 2000, surge: 3000, ac: 5, lbs: 24.9,
    why: "Runs a fridge, recharges from the wall in under an hour", store: "Amazon", url: "https://link.amazon/B03RtMfZl", checked: "2026-12-08" },
  { id: "ecoflow-d3max", kind: "battery", label: "Medium power station", name: "EcoFlow DELTA 3 Max", wh: 2048, w: 2400, surge: 4800, ac: 4, lbs: 44.8,
    why: "A fridge and more for a day or longer; add a solar panel for a second day", store: "Amazon", url: "https://link.amazon/B0aZPhMTy", checked: "2026-12-08" },
  { id: "ecoflow-titan5000c", kind: "battery", label: "Large power station", name: "EcoFlow TITAN 5000 Classic", wh: 5018, w: 4000, ac: 4, lbs: 102.5,
    why: "Days of a fridge and more, and it adds batteries up to 30 kWh. About 100 lb, 120 V only: no central air or heat pump",
    store: "Amazon", url: "https://link.amazon/B0ewNi3qe", checked: "2026-12-08" },
  { id: "champion-4000", kind: "gas", label: "Gas generator", name: "Champion 4000W", w: 3000, surge: 4000, ac: 3, lbs: 49, tankH: 10,
    why: "Shuts itself off if carbon monoxide builds up.", store: "Amazon", url: "https://link.amazon/B02cHqxux", checked: "2026-12-08" },
  { id: "whole-home", kind: "home", label: "Whole-home backup", name: "",
    short: "Runs heat and central air too. An electrician sizes and installs it.",
    why: "A standby generator or home battery wired to your panel runs heat and central air too. An electrician sizes and installs it." },
];
export const ASSOCIATE_NOTE = "As an Amazon Associate I earn from qualifying purchases.";
// (Dec 8, owner: vendor affiliate programs pay more - these Amazon links are placeholders) each product names its store; the
// button says "on Amazon" or "from <maker>", the general line always shows, and Amazon's own statement only while an Amazon link does
export const PAID_NOTE = "Links marked Paid link can earn Local Signals a commission, at no cost to you.";
export const storeWords = p => p.store === "Amazon" ? "on Amazon" : "from " + p.store;
export const hasAmazon = (ps = PRODUCTS) => ps.some(p => p.url && p.store === "Amazon");
// line drawings, one per kind of backup, same stroke and palette (Dec 8, owner: "not photos ... consistent"; then "a little cooler, a little larger"):
// navy outline, light-blue fill, white details, amber for power (bolts, sun, fuel)
export const ART = {
  "belkin-22k": '<rect x="16" y="10" width="26" height="48" rx="7" fill="#d9e8f6"/><rect x="22" y="44" width="14" height="4" rx="1" fill="#1a4480" stroke="none"/><rect x="22" y="50" width="14" height="4" rx="1" fill="#1a4480" stroke="none"/><path d="M31 18l-6 11h7l-5 10" stroke="#e5a000" stroke-width="3"/><path d="M42 50c5 0 5 5 9 5"/><rect x="51" y="32" width="15" height="27" rx="3" fill="#fff"/><path d="M56 54h5"/>',
  "anker-c1000-g2": '<path d="M26 26v-7h20v7"/><rect x="12" y="26" width="48" height="34" rx="7" fill="#d9e8f6"/><rect x="18" y="32" width="18" height="10" rx="2" fill="#fff"/><circle cx="25" cy="51" r="3.5" fill="#fff"/><circle cx="38" cy="51" r="3.5" fill="#fff"/><path d="M50 32l-4 6h5l-4 6" stroke="#e5a000" stroke-width="3"/>',
  "ecoflow-d3max": '<path d="M22 20v-8h28v8"/><rect x="5" y="20" width="62" height="42" rx="7" fill="#d9e8f6"/><rect x="11" y="27" width="22" height="11" rx="2" fill="#fff"/><circle cx="17" cy="51" r="3.5" fill="#fff"/><circle cx="29" cy="51" r="3.5" fill="#fff"/><circle cx="41" cy="51" r="3.5" fill="#fff"/><path d="M56 27l-4 7h5l-4 7" stroke="#e5a000" stroke-width="3"/>',
  "ecoflow-titan5000c": '<circle cx="60" cy="11" r="5" fill="#ffd166" stroke="#e5a000"/><path d="M60 2v2M69 11h-2M66 5l-1.5 1.5M54 5l1.5 1.5" stroke="#e5a000"/><path d="M40 52l9-30h18l-9 30z" fill="#d9e8f6"/><path d="M45 37h18M42 45h18M54 22l-6 30" stroke-width="2"/><path d="M12 34v-6h18v6"/><rect x="3" y="34" width="36" height="28" rx="6" fill="#d9e8f6"/><rect x="8" y="40" width="14" height="8" rx="2" fill="#fff"/><circle cx="12" cy="55" r="3" fill="#fff"/><circle cx="23" cy="55" r="3" fill="#fff"/><path d="M39 52h4"/>',
  "champion-4000": '<path d="M18 22v-8h28v8"/><rect x="6" y="22" width="50" height="34" rx="9" fill="#d9e8f6"/><circle cx="21" cy="39" r="7" fill="#fff"/><circle cx="21" cy="39" r="2" fill="#1a4480" stroke="none"/><path d="M35 33h13M35 39h13M35 45h13"/><path d="M12 56v6M50 56v6"/><path d="M60 31c4 3 4 7 0 10M65 26c6 5 6 15 0 20" stroke="#8a97a8"/><path d="M62 4c-3 4-5 7-5 9a5 5 0 0010 0c0-2-2-5-5-9z" fill="#ffd166" stroke="#e5a000"/>',
  "whole-home": '<path d="M6 34L28 15l22 19" /><path d="M11 30v30h34V30" fill="#d9e8f6"/><rect x="23" y="44" width="11" height="16" rx="1" fill="#fff"/><rect x="14" y="36" width="8" height="7" rx="1" fill="#fff"/><path d="M45 52h5"/><rect x="50" y="38" width="17" height="22" rx="3" fill="#d9e8f6"/><path d="M60 42l-4 7h5l-4 7" stroke="#e5a000" stroke-width="3"/>',
};

// (Dec 9, owner: "build the county spots") one sponsor per county on the whole-home tile, shown only to visitors whose ZIP is in that
// county, labeled Sponsored. Empty until an installer signs up. Each: { name, line (what they install, one line), phone, url }.
// Their tile's clicks count as "sponsor-<county slug>" (calls and visits apart: "-call", "-site").
export const SPONSORS = {
  // montgomery: { name: "Example Electric", line: "Installs standby generators in Montgomery County", phone: "301-555-0100", url: "https://example.com" },
};
export const sponsorIds = () => Object.keys(SPONSORS).flatMap(k => ["sponsor-" + k + "-call", "sponsor-" + k + "-site"]);
