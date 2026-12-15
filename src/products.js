// (Dec 8, owner: "large = ... medium = ... small = ... powerbank = ...", then the Champion 4000 for gas) The Be ready page's
// "Ways to keep power on": one drawn tile per kind of backup, each with one pick. Rules (docs/SOP.md, Amazon Associates):
// - picked for fit, never commission; every link says "Paid link"; the Associates statement shows with the tiles
// - NO prices: Amazon allows a price only when it comes from Amazon itself, live; the specs below don't change
// - the link goes straight to Amazon (its own link.amazon short link) - never through a redirect of ours
// - no Amazon photos (that needs their API): the art is our own line drawing, the same style for every tile
// - specs from the maker's spec sheet (or a big retailer's copy of it), with the date checked; `why` is one plain reason
// kind: bank (no wall outlet), battery (power station), gas (inverter generator), home (installed; no product, no link)
export const PRODUCTS = [
  // (Dec 14, owner: "yes" - Anker approved; "avoid amazon when possible") the power bank from Anker direct (impact.com, 8%), same fit as the
  // Belkin it replaces: Anker's page and support page, checked Dec 14 - 20,000 mAh (about 72 Wh), 87 W total (65 W to one device), built-in
  // USB-C cable plus a USB-C and a USB-A port, 431 g. The link is the catalog's own tracking link for this SKU (A1383011).
  { id: "anker-20k-87w", good: "Good for phones and a laptop", kind: "bank", label: "Power bank", name: "Anker Power Bank 20K 87W", wh: 72, w: 87, ac: 0, lbs: 1,
    why: "Charges phones and a laptop for a day or two, with its own USB-C cable built in; no wall outlet", store: "Anker",
    url: "https://anker.pxf.io/c/8436580/1940877/18023?prodsku=A1383011&u=https%3A%2F%2Fwww.anker.com%2Fproducts%2Fa1383%3Fvariant%3D44358650265750&intsrc=CATF_15674", checked: "2026-12-14" },
  // (Dec 12, owner: "replace or add it" - added) a mini tile before the small one: most answers without a fridge need 100-500 Wh.
  // Jackery's page, checked Dec 12: 292 Wh LiFePO4, 300 W rated (surge not stated), 2 AC outlets, 7.5 lb. Under 500 W, so the
  // calculator says "Can't start a fridge" there - fridge answers still land on the Explorer 1000 v2.
  { id: "jackery-300", good: "Good for Wi-Fi, a CPAP and lights", kind: "battery", label: "Mini power station", name: "Jackery Explorer 300", wh: 292, w: 300, ac: 2, lbs: 7.5,
    why: "Wi-Fi, a CPAP and lights through a night; too small to start a fridge", store: "Amazon", url: "https://link.amazon/B0g2SOHGz", checked: "2026-12-12" },
  // (Dec 10, owner: "also want a jackery in there") the small tile: Jackery's own spec sheet, checked Dec 10 - 1,070 Wh LiFePO4,
  // 1,500 W rated / 3,000 W surge, 3 AC outlets, about 23.8 lb (Amazon's title says 1024Wh; the maker says 1,070)
  { id: "jackery-1000-v2", good: "Good for a fridge, Wi-Fi and phones", kind: "battery", label: "Small power station", name: "Jackery Explorer 1000 v2", wh: 1070, w: 1500, surge: 3000, ac: 3, lbs: 23.8,
    why: "Runs a fridge, recharges from the wall in about an hour", store: "Amazon", url: "https://link.amazon/B08j00b7S", checked: "2026-12-10" },
  { id: "ecoflow-d3max", good: "Good for a fridge and more", kind: "battery", label: "Medium power station", name: "EcoFlow DELTA 3 Max", wh: 2048, w: 2400, surge: 4800, ac: 4, lbs: 44.8,
    why: "A fridge and more for a day or longer; add a solar panel for a second day", store: "EcoFlow",
    // (Dec 15, owner: EcoFlow approved Local Signals on CJ) EcoFlow's own store through the owner's CJ link; CJ's 1x1 tracking image is left off (no trackers on the site)
    url: "https://www.tkqlhce.com/click-101953763-15809174?url=https%3A%2F%2Fus.ecoflow.com%2Fproducts%2Fecoflow-delta-3-max-portable-power-station-2048wh%3Fvariant%3D55917252083785%26utm_source%3Dcj%26utm_medium%3Daffiliate%26utm_campaign%3Decoflow&cjsku=55917252083785", checked: "2026-12-15" },
  // (Dec 10, owner: "i don't need to keep the titan ... swap it with a better product") the large tile: 3 kWh that a household can
  // still move, for the long tail (a day-plus outage after a storm). Specs: EcoFlow / Adorama spec sheet (EFDELTA3U-US), checked Dec 10.
  // (Dec 15) EcoFlow approved: its CJ link, store "EcoFlow" (was Amazon).
  { id: "ecoflow-d3ultra", good: "Good for a fridge, freezer, Wi-Fi and CPAP", kind: "battery", label: "Large power station", name: "EcoFlow DELTA 3 Ultra", wh: 3072, w: 3600, surge: 7200, ac: 4, lbs: 72.1,
    why: "A fridge, a freezer, Wi-Fi and a CPAP for most of a day; recharge by solar for more. 120 V only: no central air or heat pump", store: "EcoFlow",
    url: "https://www.kqzyfj.com/click-101953763-15809174?url=https%3A%2F%2Fus.ecoflow.com%2Fproducts%2Fecoflow-delta-3-ultra-portable-power-station-3072wh%3Fvariant%3D55609357140041%26utm_source%3Dcj%26utm_medium%3Daffiliate%26utm_campaign%3Decoflow&cjsku=55609357140041", checked: "2026-12-15" },
  // (Dec 10, owner: dual fuel - propane keeps for years, gasoline goes stale) Champion's own comparison table on Amazon, checked Dec 10:
  // 4,500 W starting / 3,500 W running, electric start, 2.25 gal: 14 h on gas / 21 h on propane at 25% load, 99.2 lb, CO Shield
  { id: "champion-4500df", good: "Good for a fridge, freezer and lights", kind: "gas", label: "Gas generator", name: "Champion 4500W Dual Fuel", w: 3500, surge: 4500, ac: 3, lbs: 99.2, tankH: 14, fuel: "gasoline or propane",
    why: "Runs on propane too, which keeps for years. Shuts itself off if carbon monoxide builds up.", store: "Amazon", url: "https://link.amazon/B07gSHseS", checked: "2026-12-10" },
  { id: "whole-home", good: "Good for the whole house, heat and AC too", kind: "home", label: "Whole-home backup", name: "",
    short: "An electrician sizes and installs it.",
    why: "A standby generator or home battery wired to your panel runs heat and central air too. An electrician sizes and installs it." },
];
// (Dec 10, owner: "do an overview if we are selecting the right products for the visitors" -> rule said back -> "Yes go!") the
// things a Maryland outage actually calls for beyond a battery: staying warm without the heat pump, a basement sump pump in a storm,
// light, and news. Shown as small cards under the tiles; a card gets its button when its paid link is added (url), never before.
// (Dec 11, owner: "we should avoid amazon when possible") brand links (CJ) before Amazon, in every tile's order.
// (Dec 11, owner: "yes" to rotating by stock) each tile's backups, in order, for when its pick is out of stock. Not shown yet: the
// daily stock check (CJ product catalog, a CJ_TOKEN secret) comes next; full specs are checked against the maker's page when it's built.
// The link is the owner's CJ deep link to the AC180 alone (no solar kit or charger). Bluetti's page: "AC180 ships from 12.24" (Dec 11).
export const BACKUPS = {
  "jackery-1000-v2": [
    { id: "bluetti-ac180", brand: "Bluetti", name: "AC180", wh: 1152, w: 1800, surge: 2700, url: "https://www.jdoqocy.com/click-101953763-15736238?sid=AC180&url=https%3A%2F%2Fwww.bluettipower.com%2Fproducts%2Fac180", via: "cj" },
    { id: "anker-c1000-gen2", brand: "Anker", name: "SOLIX C1000 Gen 2", url: "", via: "amazon" },   // link to come
  ],
  // (Dec 11) Bluetti's AC200L is discontinued; the owner's Amazon link, its listing title: "2042Wh, 2200W AC Output"
  "ecoflow-d3max": [
    { id: "jackery-2000-v2", brand: "Jackery", name: "Explorer 2000 v2", wh: 2042, w: 2200, url: "https://link.amazon/B0hfmxmYI", via: "amazon" },
  ],
};

export const ESSENTIALS = [
  { id: "heated-blanket", tip: "Stay warm without the heat pump", name: "Sunbeam Royal Luxe heated blanket", what: "Heated blanket (queen)", store: "Amazon", url: "https://link.amazon/B08LY1Vvl",
    why: "Warmth without the heat pump: about 50-150 W, so a small power station keeps a bed warm all night. Check its manual allows one.",
    extra: { id: "foil-blankets", label: "Foil emergency blankets (4)", store: "Amazon", url: "https://link.amazon/B0dBjv2HQ" } },
  { id: "sump-backup", tip: "Keeps the basement dry", name: "Basement Watchdog BWE", what: "Battery backup sump pump", store: "Amazon", url: "https://link.amazon/B0aWl805M",
    why: "Takes over when the power or the main pump fails: up to 2,500 gallons an hour (less the higher it pumps), from its own 12 V battery - sold separately.",
    extra: { id: "sump-battery", label: "Its battery: BW-27AGM", store: "Amazon", url: "https://link.amazon/B0eQzddXD" } },
  { id: "co-alarm", tip: "Warns you about carbon monoxide", name: "First Alert CO400", what: "Battery carbon monoxide alarm", store: "Amazon", url: "https://link.amazon/B007w7qAS",
    why: "Generators, grills and heaters make carbon monoxide you can't smell. A battery alarm keeps working when the power is out." },
  // (Dec 10, owner's Amazon pick) the X30: Bluetti spec sheet - 297 Wh, DC 12 V/5 A, 15 V/4 A, 24 V/4 A, USB-A; about 4 lb (1.8 kg)
  { id: "cpap-battery", tip: "Runs a CPAP all night, no outlet", name: "Bluetti X30", what: "CPAP battery", store: "Amazon", url: "https://link.amazon/B0auwVyZf",
    why: "297 Wh with direct CPAP plugs (12, 15 and 24 V), so no power station is needed: a few nights for most machines with the humidifier off. About 4 lb." },
  { id: "led-lantern", tip: "Light a room, safer than candles", name: "Lepro 1000LM LED lantern", what: "Battery LED lantern", store: "Amazon", url: "https://link.amazon/A0dYfeqB9",
    why: "The first thing everyone reaches for: bright enough for a room, four light modes, runs on batteries. Safer than candles." },
  // (Dec 10) the Midland ER310 sold out everywhere; the owner chose the Esky (listing: AM/FM/NOAA, hand crank, solar, 2,000 mAh battery, flashlight, SOS alarm)
  { id: "weather-radio", tip: "News with no power or internet", name: "Esky hand crank radio", what: "Crank weather radio", store: "Amazon", url: "https://link.amazon/B06yCr5Bc",
    why: "AM/FM and NOAA weather with no power or internet; charges by hand crank or sun, with a built-in flashlight and SOS alarm." },
];
export const ESS_ART = {
  "heated-blanket": '<rect x="10" y="20" width="52" height="34" rx="6" fill="#d9e8f6"/><path d="M10 31h52M10 42h52" stroke-width="2"/><path d="M48 54v6h8" /><path d="M30 10c-3 3 3 5 0 8M38 10c-3 3 3 5 0 8" stroke="#e5a000"/>',
  "sump-backup": '<path d="M14 18v40h44V18" /><path d="M14 46h44" stroke-width="2"/><path d="M14 52c6-3 10 3 16 0s10-3 16 0 8 3 12 0" stroke="#1a4480" stroke-width="2"/><rect x="28" y="30" width="16" height="16" rx="3" fill="#d9e8f6"/><path d="M36 30V12h14"/><rect x="50" y="6" width="14" height="10" rx="2" fill="#d9e8f6"/><path d="M57 8l-2 3h3l-2 3" stroke="#e5a000" stroke-width="2"/>',
  "led-lantern": '<path d="M28 14h16M36 8v6"/><rect x="24" y="14" width="24" height="8" rx="2" fill="#d9e8f6"/><rect x="26" y="22" width="20" height="28" rx="4" fill="#fff"/><path d="M31 30h10M31 36h10M31 42h10" stroke="#e5a000"/><rect x="22" y="50" width="28" height="10" rx="3" fill="#d9e8f6"/>',
  "co-alarm": '<circle cx="36" cy="36" r="24" fill="#d9e8f6"/><circle cx="36" cy="36" r="14" fill="#fff"/><path d="M30 33h12M30 39h12" stroke-width="2"/><circle cx="36" cy="16" r="2" fill="#e5a000" stroke="none"/>',
  "cpap-battery": '<rect x="10" y="22" width="40" height="34" rx="6" fill="#d9e8f6"/><rect x="16" y="28" width="16" height="9" rx="2" fill="#fff"/><path d="M28 48l-3 4h4l-3 4" stroke="#e5a000" stroke-width="2"/><path d="M50 40h6c6 0 8-4 8-10v-8"/><rect x="58" y="12" width="12" height="10" rx="3" fill="#fff"/>',
  "weather-radio": '<rect x="8" y="24" width="52" height="32" rx="6" fill="#d9e8f6"/><circle cx="24" cy="40" r="8" fill="#fff"/><path d="M38 34h16M38 40h16M38 46h10" stroke-width="2"/><path d="M14 24l20-14"/><path d="M60 34h6v12h-6" /><path d="M48 12c4 2 6 6 6 10" stroke="#e5a000"/>',
};
export const ASSOCIATE_NOTE = "As an Amazon Associate I earn from qualifying purchases.";
// (Dec 8, owner: vendor affiliate programs pay more - these Amazon links are placeholders) each product names its store; the
// button says "on Amazon" or "from <maker>", the general line always shows, and Amazon's own statement only while an Amazon link does
export const PAID_NOTE = "Links marked Paid link can earn Local Signals a commission, at no cost to you.";
export const storeWords = p => p.store === "Amazon" ? "on Amazon" : "from " + p.store;
export const hasAmazon = (ps = PRODUCTS) => ps.some(p => p.url && p.store === "Amazon");
// line drawings, one per kind of backup, same stroke and palette (Dec 8, owner: "not photos ... consistent"; then "a little cooler, a little larger"):
// navy outline, light-blue fill, white details, amber for power (bolts, sun, fuel)
export const ART = {
  "anker-20k-87w": '<rect x="16" y="10" width="26" height="48" rx="7" fill="#d9e8f6"/><rect x="22" y="44" width="14" height="4" rx="1" fill="#1a4480" stroke="none"/><rect x="22" y="50" width="14" height="4" rx="1" fill="#1a4480" stroke="none"/><path d="M31 18l-6 11h7l-5 10" stroke="#e5a000" stroke-width="3"/><path d="M42 50c5 0 5 5 9 5"/><rect x="51" y="32" width="15" height="27" rx="3" fill="#fff"/><path d="M56 54h5"/>',
  "jackery-300": '<path d="M26 26v-7h20v7"/><rect x="12" y="26" width="48" height="34" rx="7" fill="#d9e8f6"/><rect x="18" y="32" width="18" height="10" rx="2" fill="#fff"/><circle cx="25" cy="51" r="3.5" fill="#fff"/><circle cx="38" cy="51" r="3.5" fill="#fff"/><path d="M50 32l-4 6h5l-4 6" stroke="#e5a000" stroke-width="3"/>',
  "jackery-1000-v2": '<path d="M26 26v-7h20v7"/><rect x="12" y="26" width="48" height="34" rx="7" fill="#d9e8f6"/><rect x="18" y="32" width="18" height="10" rx="2" fill="#fff"/><circle cx="25" cy="51" r="3.5" fill="#fff"/><circle cx="38" cy="51" r="3.5" fill="#fff"/><path d="M50 32l-4 6h5l-4 6" stroke="#e5a000" stroke-width="3"/>',
  "ecoflow-d3max": '<path d="M22 20v-8h28v8"/><rect x="5" y="20" width="62" height="42" rx="7" fill="#d9e8f6"/><rect x="11" y="27" width="22" height="11" rx="2" fill="#fff"/><circle cx="17" cy="51" r="3.5" fill="#fff"/><circle cx="29" cy="51" r="3.5" fill="#fff"/><circle cx="41" cy="51" r="3.5" fill="#fff"/><path d="M56 27l-4 7h5l-4 7" stroke="#e5a000" stroke-width="3"/>',
  "ecoflow-d3ultra": '<path d="M22 20v-8h28v8"/><rect x="5" y="20" width="62" height="42" rx="7" fill="#d9e8f6"/><rect x="11" y="27" width="22" height="11" rx="2" fill="#fff"/><circle cx="17" cy="51" r="3.5" fill="#fff"/><circle cx="29" cy="51" r="3.5" fill="#fff"/><circle cx="41" cy="51" r="3.5" fill="#fff"/><path d="M56 27l-4 7h5l-4 7" stroke="#e5a000" stroke-width="3"/>',
  "champion-4500df": '<path d="M18 22v-8h28v8"/><rect x="6" y="22" width="50" height="34" rx="9" fill="#d9e8f6"/><circle cx="21" cy="39" r="7" fill="#fff"/><circle cx="21" cy="39" r="2" fill="#1a4480" stroke="none"/><path d="M35 33h13M35 39h13M35 45h13"/><path d="M12 56v6M50 56v6"/><path d="M60 31c4 3 4 7 0 10M65 26c6 5 6 15 0 20" stroke="#8a97a8"/><path d="M62 4c-3 4-5 7-5 9a5 5 0 0010 0c0-2-2-5-5-9z" fill="#ffd166" stroke="#e5a000"/>',
  "whole-home": '<path d="M6 34L28 15l22 19" /><path d="M11 30v30h34V30" fill="#d9e8f6"/><rect x="23" y="44" width="11" height="16" rx="1" fill="#fff"/><rect x="14" y="36" width="8" height="7" rx="1" fill="#fff"/><path d="M45 52h5"/><rect x="50" y="38" width="17" height="22" rx="3" fill="#d9e8f6"/><path d="M60 42l-4 7h5l-4 7" stroke="#e5a000" stroke-width="3"/>',
};

// (Dec 9, owner: "build the county spots") one sponsor per county on the whole-home tile, shown only to visitors whose ZIP is in that
// county, labeled Sponsored. Empty until an installer signs up. Each: { name, line (what they install, one line), phone, url }.
// Their tile's clicks count as "sponsor-<county slug>" (calls and visits apart: "-call", "-site").
export const SPONSORS = {
  // montgomery: { name: "Example Electric", line: "Installs standby generators in Montgomery County", phone: "301-555-0100", url: "https://example.com" },
};
export const sponsorIds = () => Object.keys(SPONSORS).flatMap(k => ["sponsor-" + k + "-call", "sponsor-" + k + "-site"]);
