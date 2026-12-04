# Changelog
## 0.1.6 - 2026-12-04
- County outage history (`/history/county/<name>`, `/api/history?county=`): an outage is 1% of the county's customers or 1,000 out, or more (the site's notable level); every county page links it and has a ZIP history box. History answers are cached an hour at the edge; an index on outage_county (area, ts_utc) keeps a county read small.
- "1 customer" (not "1 customers"); no doubled dot in the footer on pages without a live check.
- Outage history per ZIP code (`/history/<zip>`, `/api/history?zip=`): outages, hours without power, the longest and the worst reading, each day's worst reading, recent outages - read back from the archive. Linked from each ZIP page and the home page.
- "Get access" sign-up (`/access`): the one thing LocalSig keeps that a person typed - an email they choose to give, only to reply about access. Never in the public snapshots or the repo; the owner reads it at `/access/list` (key). A hidden field turns bots away; 30 sign-ups an hour at most.

## 0.1.5 - 2026-12-03
- stdio launcher (`bin/localsig-stdio.mjs`) and a Dockerfile, for local MCP clients and registry build checks; CI, CodeQL and Dependabot on GitHub.
- Outage archive: every 15-minute reading of Maryland's public county and ZIP outage feeds is kept (they hold only 3 weeks), with implied zeros for ZIPs, UTC and source times, and a log of later corrections. Hourly pull; owner-only `/archive/status`; a backfill script for the PC.

## 0.1.4 - 2026-11-29
- Tool descriptions (the directory's review): each says when to use another tool instead; get_zip says what it returns and what happens outside Maryland; list_counties says it always lists all 24 and when to use it; get_advice says what comes back and explains every event value, including weather and water_lifted.
## 0.1.3 - 2026-11-28
- Home page: says Maryland only; each county's weather and water alerts in the table; the regional grid status once above it - so an agent that only reads the home page has the whole picture. The fresh-agent test grades a right answer from the home page as right, reads "only covers **Maryland**" through markdown, and takes "no weather alerts" as matching LocalSig's none.
- Power-out advice is a short list, one step per line, and the power companies one per line. A ZIP code with nobody out folds it away under "If your power goes out".
## 0.1.2 - 2026-11-27
- Home page titled Local Outage Guidance, with when it was checked. Tool what_to_do is now get_advice (verb_noun).
## 0.1.1 - 2026-11-27
- One time format everywhere ("Fri Nov 27, 9:00 AM", Maryland time); the JSON says its time zone.
- What to do once your power is out (ready.gov) and every Maryland power company's outage number (Maryland PSC).
- For agents is a page; llms.txt stays for agents. Quiet sources say so plainly. A log of what was asked, never who.
## 0.1.0 - 2026-11-27
- First version: Maryland counties and ZIP codes - power outages, NWS alerts, WSSC notices, PJM alerts, with what to do. Pages, JSON, MCP.
