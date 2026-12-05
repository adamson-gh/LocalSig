# LocalSig notes
- v0.1 (Nov 27, 2026): Maryland only. Sources answer from Cloudflare (probe: all 200). Each request reads the sources through
  Cloudflare's cache (5 minutes); the only database is the log of what was asked (below).
- Levels: power notable at 1%+ or 1,000+ out, major at 5%+ or 20,000+; weather warning = major, watch = notable, advisory = minor;
  WSSC boil/do-not-drink = major, other notices notable, lifted minor; PJM alerts notable.
- A source that couldn't be read is never "all clear": the county status is "can't tell".
- Fresh-agent tests (bench/agent_eval.py): 10 tasks, connected (MCP) and browsing (website only), graded against LocalSig's own JSON fetched at the same time. Run nightly by LocalBit's bench/nightly.py (other_evals) with the same models.
- Next: MCP Registry and lists.
- Log (Nov 27): D1 table calls (schema.sql) - kind, client, agent, tool, county, ZIP's first 3 digits, status; never IPs. /stats needs the STATS_KEY secret (the owner's, same as LocalBit's).
- (Nov 28) Home: 'Maryland only', each county's weather/water alerts column, grid line once; the eval counts 'never got past the home page' only with a wrong answer, md_only reads through markdown, weather none = said none.
- (Nov 28) agent_eval read_page unescapes HTML entities (as real readers do).
- (Nov 28) md_only allows up to 90 characters between 'only' and 'Maryland'.
- (Dec 3, v0.1.5) Outage archive (src/archive.js): the state's county and ZIP outage feeds keep only 3 weeks, so every 15-minute reading
  is kept - outage_county (all 24 areas), outage_zip (only ZIPs with outages; a ZIP in the reading's zip_set with no row had 0),
  outage_time (UTC + the state's own clock time, status ok/county_only/zip_only), outage_fix (a stored reading the state changed later;
  newest kept). The Worker pulls hourly (cron 17 * * * *) from the newest complete reading on, so a late change is caught; it waits
  until the PC backfill has loaded something. Backfill: scripts/archive_backfill.mjs download, then load (newest days first, 60k rows
  a run for D1's free write limit); raw downloads kept gzipped in archive_raw/ (not in git). Owner-only /archive/status (STATS_KEY):
  span, gaps > 20 min, hours behind, recent runs. Nothing public is built on it until people ask.
- (Dec 3) Hit the account's D1 free limit (100k row writes a day, all databases, index writes count): the hourly pull now rewrites a re-read reading only if it was partial or changed; the backfill loads 25k rows a night (~10 nights).
- (Dec 4, owner: "Yes") Outage history per ZIP (src/history.js): `/history/<zip>` and `/api/history?zip=` read the archive back -
  outages = stretches of readings with any customers out (a gap over 50 min in the archive splits one), hours without power =
  readings with an outage x 15 min, longest, worst reading, each Maryland day's worst reading (chart), recent 5. Free; it's the
  storefront for a paid full-history download/API later. The page carries a "get access" sign-up (`/access`, table
  access_requests: ts, email, use, zip3) - the owner's demand test; `/access/list` and `/archive/status` (signups count) need the
  key. Honeypot field + 30 an hour. access_requests is never in the public snapshots (Morty's scripts/public_snapshot.py names its
  tables). The raw monthly snapshots ARE public on GitHub - a paid offer has to be the convenience/analysis, or those stop (owner's call).
- (Dec 4, owner: "yes") County history (countySummary/countyHistory in src/history.js): outage = readings at the notable level (1% or
  1,000 customers out, signals.js outageLevel), typical = median customers out. Every county page has a history box (county link +
  ZIP form). History pages/JSON go through cached() - Cloudflare's edge cache, 1 h - so crawlers don't each read D1 (5M reads/day free).
  outage_county got an (area, ts_utc) index; outage_zip's ZIP query still scans the range's rows - index it once the daily write room
  is checked (one write per existing row).
- (Dec 4, owner: "a town is several ZIP codes - how would a user use one?") County history has a "Hardest-hit ZIP codes" table
  (history.js countyZips/rankZips): each of the county's ZIPs (src/zipcounty.js, 2000 Census ZCTA -> main county, public domain)
  by hours with any customers out. Place names: the State's ZIP layer (where=1=1, ZIPCODE1/ZIPName, fetched once per Worker life),
  else the Census name. JSON carries them as `zips`. Four columns so it fits a phone. D1: one IN query per county (45 ZIPs at most,
  under D1's 100 bound parameters), cached 1 h.
- (Dec 4, owner: "1, 2 and 4" - "Yes") Agents: get_zip_history / get_county_history (runHistory in worker.js; need env.DB, so the
  stdio launcher answers "use the hosted server"). Restoration: typical_hours = median outage length on both summaries. A
  by-utility comparison waits for a ZIP->utility map (the State's feeds don't name the utility per ZIP).
- (Dec 4, owner: "Yes" to the rule) Outage alerts (src/alerts.js, src/push.js): /alerts page + manifest + sw.js + icon; POST
  /alerts/subscribe|stop|mine; table alert_subs (the push subscription, places, current-outage state - nothing else). Cron */15:
  fetchAll -> check(): per place "Power out" / "Still out after an hour" / "Power back" (ZIP: any customers out; county: the notable
  level). Already out at sign-up isn't news. 404/410 from the push service deletes the row. Key: secret VAPID_JWK (P-256 private
  JWK, made once by scripts/make_vapid.mjs into the owner's secrets folder - a new key means everyone re-subscribes). iPhone needs
  Home Screen (iOS 16.4+). Limits: 5 places a phone, 2000 phones.

## Evidence records (0.1.8, Dec 4)
src/evidence.js. The rule (owner: "Go"): a record shows only what the state feed reported, with source, retrieval times and a
checkable fingerprint, and never claims more than area-level, utility-reported data supports - the limits list prints on every
record. Dates are Maryland days (mdMidnight handles DST); ranges up to 92 days. The fingerprint is SHA-256 of readingsCsv() -
the CSV download byte for byte (ZIP: every reading time with 0 when none out; county: out and served). Gaps are stretches over
50 min with no reading, the range's start and end included. A gap later filled by the backfill changes a record's fingerprint
(said on the record). Links always carry explicit from/to (others redirect), so a printed link gives the same record. Cached an
hour at the edge like history.

## Reliability (0.1.9, Dec 4)
src/reliability.js. The rule (owner: "Yes"): outages per year, hours out per year and typical length, ranked against other
Maryland ZIPs or counties; no grades or blended score; marked early until 6 months (182 days) of data - before that the page shows
counts for the days so far, after it per-year figures. Daily at the 10 UTC :17 run: outage events from the last week (new or still
changing ones only, to save D1 writes; ~240 ZIP events a day) into outage_event via one SQL gaps-and-islands query per kind (D1 does
the work, not the Worker's CPU), then the reliability table (one row per place, ~445 rows) from the last 365 days. An event ends at
a reading with nobody out (county: below the notable level) or a missing reading - slightly stricter than history.js, which lets a
missing reading under 50 min pass. ZIP peers are the ZIPs in the State's latest zip_set (so PO-box ZIPs don't pad the ranks).
Rebuild after a backfill fills old gaps: POST /reliability/rebuild?days=14&skip=N (owner key; Morty's oneoff script walks the archive).

## Look and the ZIP hub (0.2.0, Dec 4)
Owner picked direction A ("Civic") from two mockups. CSS in worker.js (const CSS): Public Sans from src/font.js (base64 woff2,
served at /font/public-sans-v1.woff2 - bump the name if the file changes), accent #1a4480, status colours #c05600 (some out),
#b50909 (1,000+), #00703c (none), #565c65 (can't read). The ZIP page's history and reliability come from cachedJson (15 min at
the edge) so the live status stays fresh. Avoid AI-looking tells: cards only where they mean something, fine print on the About
page, plain local words.

## D1 reads (0.2.1, Dec 5)
outage_zip's key is (ts_utc, zip): any "WHERE zip = ?" scans every ZIP's rows in the time range (~15,600 rows a day of archive).
Dec 5 the account hit the free 5M rows-read day. Rules now: page views never scan raw ZIP rows beyond the last outage_event run
(hourly at :17, daily at 10 UTC; marker = collector_runs name 'outage_events'); county ZIP tables read outage_event; ZIP records
are capped at 31 days (MAX_DAYS) - the raw scan is the price - until a (zip, ts_utc) index exists, which costs ~1 write per stored
ZIP row to build (over the free 100k/day). Every D1 read in history/evidence/reliability is caught: pages degrade, never 500.
Dec 5 later: the owner moved the account to Workers Paid; outage_zip_zip (zip, ts_utc) built (~1 write per stored ZIP row, once), MAX_DAYS back to 92. The stored-outages pages stay - still the cheapest path.

## Possibly stale reports (0.2.4, Dec 5)
Owner's rule: the same count for 24 h or more (96 readings) = "possibly a stale report" - out of reliability (buildReliability filters flat < 96), noted in history/ZIP page/records, never deleted. flat = longest run of identical readings within an outage (SQL: a second gaps-and-islands on the value; JS: summarize tracks run/last). Prompted by a ZIP that showed 19 customers out for ~4 days with nobody aware of an outage.
