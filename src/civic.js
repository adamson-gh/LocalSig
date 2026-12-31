// (Dec 31, 2026, owner's taps "Yes, one line on Maryland pages and Say it!" and "I opened it - build the Local Signals line")
// One plain line pointing Maryland readers to the open Citizens Count issue on electric bills. One place to change or remove it:
// set CC_ISSUE to null and the line goes from every page. It is not an ad and never shows on DC pages (the issue is Maryland's).
// ?from=ls lets Citizens Count count visits that came from here (counts only).
export const CC_ISSUE = {
  url: "https://citizenscount.pages.dev/i/electric-bills?from=ls",
  text: "Electric bills: Maryland neighbors are weighing in on who should pay for the grid that data centers need.",
  link: "Add your view on Citizens Count",
};
export function ccLine(esc = s => s) {
  if (!CC_ISSUE) return "";
  return `<p class="cc-line" style="margin:18px 0 0;padding:12px 14px;border:1px solid var(--line,#d8dce2);border-radius:12px">${esc(CC_ISSUE.text)} <a href="${esc(CC_ISSUE.url)}" rel="noopener">${esc(CC_ISSUE.link)}</a></p>`;
}
