// (Dec 12, 2026, owner: "yes ready") the ZIP card as a 1200x630 picture for link previews (og:image) - drawn as SVG here,
// turned into a PNG by src/ogpng.js. Pure: the streak comes in already worked out (zipcard.js streakOf). Text is placed by
// hand (the renderer doesn't wrap), so every line here is short and fixed.
const W = 1200, H = 630;
const x = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const F = `font-family="Public Sans"`;
export function zipCardSvg({ zip, place = "", stk, pct = null, hasRank = false, out = 0, when = "" }) {
  const title = `ZIP ${zip}${place ? " · " + place : ""}`;
  const mid = [];
  if (out > 0) {
    mid.push(`<text x="64" y="300" ${F} font-weight="800" font-size="104" fill="#b50909">Power's out</text>`,
      `<text x="64" y="370" ${F} font-weight="600" font-size="40" fill="#1b1b1b">${x(out.toLocaleString("en-US"))} ${out === 1 ? "customer" : "customers"} reported out</text>`);
  } else if (stk) {
    const big = `${stk.days} ${stk.days === 1 ? "day" : "days"}`;
    mid.push(`<text x="64" y="292" ${F} font-weight="800" font-size="150" fill="#00703c">${x(big)}</text>`,
      `<text x="68" y="352" ${F} font-weight="600" font-size="40" fill="#1b1b1b">without a power outage</text>`);
    if (stk.record && !stk.none) {
      const w = 600, f = Math.max(0.02, Math.min(1, stk.record ? stk.days / stk.record : 1));
      mid.push(`<rect x="64" y="392" width="${w}" height="18" rx="9" fill="#dfe1e2"/><rect x="64" y="392" width="${Math.round(w * f)}" height="18" rx="9" fill="#00703c"/>`,
        `<text x="64" y="446" ${F} font-weight="600" font-size="28" fill="#3d4551">Record here: ${x(stk.record)} ${stk.record === 1 ? "day" : "days"}</text>`);
    }
  }
  const sq = stk && stk.squares ? stk.squares.map((d, i) => `<rect x="${64 + i * 20}" y="486" width="16" height="34" rx="4" fill="${d.before ? "#dfe1e2" : d.out ? "#c05600" : "#70b77e"}"/>`).join("") : "";
  const sqLab = sq ? `<text x="64" y="556" ${F} font-size="22" fill="#565c65">Last 30 days</text>` : "";
  let right = "";
  if (hasRank && Number.isFinite(pct)) {
    const p = Math.round(pct), word = p >= 65 ? "Fewer outage hours" : p <= 35 ? "More outage hours" : "About the middle";
    const word2 = p >= 65 || p <= 35 ? "than most Maryland ZIPs" : "for outage hours in Maryland";
    const bx = 760, bw = 376, mx = bx + Math.round(bw * Math.max(0.01, Math.min(0.99, p / 100)));
    right = `<rect x="728" y="196" width="440" height="300" rx="20" fill="#f0f0f0"/>
<text x="${bx}" y="250" ${F} font-weight="800" font-size="34" fill="#1b1b1b">${x(word)}</text>
<text x="${bx}" y="292" ${F} font-size="26" fill="#3d4551">${x(word2)}</text>
<text x="${bx}" y="356" ${F} font-size="26" fill="#3d4551"><tspan font-weight="800" font-size="44" fill="#1a4480">${p}%</tspan> of ZIPs had more</text>
<rect x="${bx}" y="398" width="${bw}" height="16" rx="8" fill="#cfe5d3"/><rect x="${bx}" y="398" width="${Math.round(bw / 3)}" height="16" rx="8" fill="#f4c7c0"/><rect x="${bx + Math.round(bw / 3)}" y="398" width="${Math.round(bw / 3)}" height="16" fill="#fbe2a0"/>
<rect x="${mx - 4}" y="388" width="8" height="36" rx="4" fill="#1a4480" stroke="#fff" stroke-width="3"/>
<text x="${bx}" y="456" ${F} font-size="20" fill="#565c65">Most hours</text><text x="${bx + bw}" y="456" ${F} font-size="20" fill="#565c65" text-anchor="end">Fewest</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="#ffffff"/><rect width="${W}" height="14" fill="#1a4480"/>
<text x="64" y="86" ${F} font-weight="800" font-size="30" fill="#1a4480">Local Signals</text>
<text x="64" y="150" ${F} font-weight="800" font-size="52" fill="#1b1b1b">${x(title.length > 34 ? title.slice(0, 33) + "…" : title)}</text>
${mid.join("\n")}
${sq}${sqLab}
${right}
<rect y="${H - 64}" width="${W}" height="64" fill="#1a4480"/>
<text x="64" y="${H - 22}" ${F} font-weight="700" font-size="26" fill="#ffffff">localsignals.org/zip/${x(zip)}</text>
${when ? `<text x="${W - 64}" y="${H - 22}" ${F} font-size="24" fill="#ffffff" text-anchor="end">${x(when)}</text>` : ""}
</svg>`;
}
