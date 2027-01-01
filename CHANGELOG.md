# Changelog
## 0.56.1 - 2026-12-31
- No spaced dashes in what people read: where a sentence joined two thoughts with a dash it now uses a colon ("Power out: ZIP 21201", "Keep both doors shut: every opening costs cold"), or a comma when the sentence already has a colon. Page titles keep theirs.
## 0.56.0 - 2026-12-31
- Say it reads like a public service: "Report a local problem", a plain description of how reports are used, Topic, Describe the problem, Send report; "Loneliness and isolation" and "Other" as topics; no exclamation mark in the menu.
## 0.55.0 - 2026-12-31
- One plain line on Maryland ZIP pages (under More for the ZIP) and at the bottom of Say it! points to Citizens Count's open issue on electric bills and data centers (owner tapped "build the Local Signals line" once the issue was open). Never on DC ZIP pages. The link carries from=ls so Citizens Count can count visits from it. One place to change or remove it: src/civic.js. test/test_civic.mjs.
## 0.54.1 - 2026-12-31
- The Back link has no arrow, like the rest of the site.
## 0.54.0 - 2026-12-30
- Search box and alert examples use a Baltimore ZIP and town.
- Cleaner look: labels in normal case instead of all capitals, commas instead of dot separators, no arrows on links.
- "It's not just you" only when nearby ZIP codes have a group of homes out (5+); a home or two here and there is said as that.
- Washington, DC: Pepco's time stamp in DC's feed stopped moving on Dec 23, so its week-old numbers stay out of the home page's top five (still listed with their age).
- The Local Signal: the ZIP with the most outage hours "had outages adding up to" them - several outages, not one.

## 0.53.0 - 2026-12-30
- Say it! is open (owner tapped "Open it up"): a Say it! link in the top menu and under For you at the bottom of every page, /sayit in the sitemap, and the board can be found by search engines. The held list and Me too stay out of search (robots.txt and noindex), and the page is still never cached. (Numbering: 0.4.0 and 0.4.1 below were Say it! releases that should have followed 0.52.0; this one continues from 0.52.0.) test/test_sayit.mjs.

## 0.4.1 - 2026-12-30
- Say it! follows the site's light and dark themes: the form, topics and buttons use Local Signals' own colors, so nothing turns white-on-white in dark mode.

## 0.52.0 - 2026-12-30
- Flood heads-up (owner: "Yes - minor flood stage or higher forecast in the next 3 days"): every 6 hours Local Signals reads NOAA's river forecasts; when a Maryland river gauge is forecast to reach minor flood stage or higher within 3 days, that county's pages show a Flooding alert on the Be ready card - which river, how high, when, and what to do. It goes away when the forecast drops. NWS flood warnings still show as before; this comes days earlier. src/flood.js, migrations_2026-12-30_flood.sql; test/test_flood.mjs.

## 0.51.2 - 2026-12-30
- Browser extensions' own errors (runtime.sendMessage, extension scripts, "Extension context invalidated") no longer count as site errors - one made the health card say Local Signals needed a look.

## 0.51.1 - 2026-12-29
- Grid warnings can't fail quietly: each 15-minute run first re-reads the last known PJM posting; if it doesn't parse (a block page, a redesign), the run is logged as an error instead of "nothing new". Found checking the first live runs (2 ok, 0 new - right, since PJM's last posting was Dec 14, but a refused page would have looked the same). test/test_grid_ep.mjs.

## 0.51.0 - 2026-12-29
- The outage plan made personal, free (owner: "Shouldn't we provide that walkthrough on the site for free then they can print it out" -> "Yes"): Be ready gains "5. Make it yours" - what runs on electricity at home (heat pump, water heater, stove, well pump, sump pump, medical equipment), where the breaker panel and water shut-off are, who checks on whom, an out-of-area contact, a meeting place and a radio channel. Kept in the browser only, never sent. The saved sheet (now step 6) adds My home and My people when filled in, and always what grid warnings mean and what to do when the power comes back. Print prints the sheet alone. src/ready.js MINE_HOME; test/test_ready.mjs.

## 0.50.0 - 2026-12-29
- Grid warnings from PJM's official emergency postings (owner: "Add grid warnings"), in place of its news blog: read every 15 minutes and kept. For Maryland's areas, five kinds become a Be ready alert with plain words and steps - a hot or cold weather heads-up, the grid may run short, emergency steps under way, rolling outages possible, rolling outages under way - naming the utility areas (BGE, Pepco, SMECO, Delmarva Power, Potomac Edison) when only some are affected. src/grid_ep.js, migrations_2026-12-29_grid_posts.sql; test/test_grid_ep.mjs.

## 0.49.0 - 2026-12-29
- Ice in the forecast (owner: "yes"): the county, town and ZIP pages' Be ready card shows forecast ice for today and the next two days, from the National Weather Service readings recorded every 6 hours since Dec 6 (they weren't shown before). Three levels, each with steps: a glaze (slick steps and roads), about a tenth of an inch (scattered outages possible), a quarter inch and up (outages can last a day or more). src/forecast.js iceAhead/iceTop, src/home_base.js iceAlert; test/test_ice.mjs.

## 0.48.1 - 2026-12-29
- Health check quieter (owner: "Go ahead"): "Object Not Found Matching Id ..." reports come from a mail program's link scanner opening the page, not from visitors or the site, so they're no longer counted as browser script errors.

## 0.48.0 - 2026-12-28
- Community outreach (owner: "yes to rule"): HOAs and civic associations can be offered a free outage card for their residents - the same approve-in-Morty, one pitch and at most one follow-up, no-thanks link and postal line as installer outreach. The pitch quotes the place's own outage history when the archive has it. Only addresses an association publishes for itself are used.

## 0.47.0 - 2026-12-28
- Alerts worth coming back for (owner: "go #1"): a "Power out" alert for a ZIP - phone or email - now says how long outages like it have lasted there (or across Maryland when the ZIP's own history is thin), the same guide as the ZIP page. Nothing is added when there are too few past outages to go on.

## 0.46.1 - 2026-12-28
- Electricity prices retired (owner: "Yes"): EIA answers this site's host with Access Denied since Dec 18. The prices page keeps the last months saved; no daily attempt and no health warning.

## 0.46.0 - 2026-12-27
- Videos off (owner: "remove the weekly and daily video from the site because it's stale"): no Short card, no weekly episode card or link, and /weekly sends visitors to the home page. The episodes stay in the database; Morty's publish door still works if videos come back.
- Alerts first (owner: "yes start"): while a ZIP has power, the banner's main button is "Alert me when the power goes out". During an outage, Report an outage stays the main button.
- Electricity prices: since Dec 18 EIA has answered the site with an HTML page instead of data. The collector now records what came back (status and page title) so the cause can be fixed.

## 0.45.1 - 2026-12-27
- The old workers.dev address is gone (owner: "Yes, take it out" - it carried the owner's account name): Cloudflare no longer serves it, the code no longer knows it, and the README, Dockerfile, bench and tests point at localsignals.org. Old links to it stop working; everything lives at localsignals.org.

## 0.45.0 - 2026-12-21
- Washington, DC under the terms DC GIS (OCTO) approved: its Pepco layer is read once every 15 minutes by the scheduled job, 1,000 records at most a call (the layer's own limit; the approval allows 2,000). Pages, the API and agents show the stored reading, so a visit never reaches DC's server. Before, each Cloudflare location read it itself.
- Failover: the last good reading is kept with no time limit. After two missed reads, or 3 hours without Pepco's own time moving, DC's pages say the numbers are the last good ones, from when and how old, and to report an outage to Pepco. An old zero reads "can't be read", never "no outages". A reply that is down, an error, a web page, cut off or missing a column is logged (collector_runs `dc`) and never stored. The layer lists only ZIP codes with outages, so an empty list counts as no outages only after 4 reads in a row.
- Fixed: a failed DC read while Maryland's worked could send "Power back" to someone watching a DC ZIP code. An unread or old feed now changes no alert.
- Fixed: DC's times ran 5 hours ahead ("as of 4:00 PM" at 11 AM); the layer keeps UTC clock times as Eastern ones.
- Fixed: the District page added a row naming several ZIP codes once for each (73 homes out for 49).
- Fixed: DC's moving time hid the notice that Maryland's numbers had stopped changing; the District page couldn't be read when Maryland's feed was down; DC descriptions said "MD".
- Credit on every page: "Data retrieved from Open Data DC catalog (https://opendata.dc.gov)", with Pepco's number to report an outage. DC answers list Pepco only.
- /health/report flags DC after an hour without a good read, with the reason.
## 0.44.7 - 2026-12-20
- Search Console reported "Not found (404)". Every page in the sitemap answers 200, and the site's own links all work. The 404s are the not-found pages that answer 404 since Dec 16 (Google listed them as "Soft 404" before). One more: a bare /zip - the search boxes' address, which a crawler can visit with nothing typed - now goes to the home page instead of a not-found page.
## 0.44.6 - 2026-12-20
- Browser errors: the "name in none of the page's scripts" check matches whole names. "nd" sits inside "window" and "and" on every page, so the injected "Can't find variable: nd" kept being reported and the health check kept saying a ZIP page had a script error.
## 0.44.5 - 2026-12-19
- Browser errors: a "missing variable" whose name appears in none of the page's own scripts isn't reported. An app's in-page browser injects its script with the page's address as its file, so the 0.44.4 filter still let it through.
## 0.44.4 - 2026-12-18
- Browser errors: only errors from the site's own scripts are reported. One "Can't find variable: nd" (line 1, no file) came from code an app or extension added to the page, and it made the health check say the site had a script error.
## 0.44.3 - 2026-12-17
- (owner: "Not seeing new ad on phone") the right column is hidden on phones, so its card - the ad, the sponsor, or Who to call during an outage - now also sits at the foot of the page on a phone.
- ZIP pages: a county with no sponsor shows the owner's own ad in the empty right-column spot (owner: "Yes" - market the website and job system on Local Signals): "For local businesses", labeled Ad, linking to transferstationb.com with ?ref=localsignals; clicks counted. A paying sponsor always takes the spot; nothing shows during an outage.
## 0.44.2 - 2026-12-17
- Stats no longer overload the database (owner: "Yes" - the Agents page's numbers went missing: D1 "overloaded, too many resources in a 10 second window"). Who each visit-log row was - a real visitor or agent, a crawler, a monitor, the owner's own - is worked out once when it's logged (r, nc, cr, pr; the same SQL as before) and the counts read those instead of re-checking every user agent 27 times. Old rows filled in by scripts/backfill_calls_flags.mjs in small steps. /stats is kept 15 minutes at the edge (?fresh=1 skips it), and a count it couldn't read comes back as null, not 0.
## 0.44.1 - 2026-12-17
- /stats: a query that fails is listed in "_failed" (count and first messages) instead of quietly reading as zero - the owner's daily page-view bars read 0 every day while the page counts were fine.
- Health report: when its database reads fail, it now says so first ("N database reads failed - <message>") instead of reporting every collector as "last never" and dropping the sponsor and outreach lines (owner's Agents page, Dec 17: all six collectors "never" while the database held today's readings).
## 0.44.0 - 2026-12-17
- ZIP page's right column on a computer (owner: "sell space along the right side under that more narrow column?" -> "Yes" to: no ads while the area is out; a Who to call card then; the county's sponsor on calm days):
  - During an outage: a "Who to call" card at the foot of the column that stays in view while scrolling (it never covers the cards above it) - the power companies' outage numbers with report-online links, the county's warming center and shelter lines (tap to call), 211, and 911 for a downed line.
  - With power on: the county's approved sponsor (labeled Sponsored, call and site links, taps counted) - never while the ZIP is out.
- The orange status box no longer repeats the banner: no "out since" line and no where-to-go links there when the banner tiles show; the estimate line says only how sure it is ("most outages like this were over within 3 h 30 min of starting. 1 in 5 took over 8 h").
## 0.43.3 - 2026-12-17
- Sponsor sign-ups can be deleted (owner: "a test sponsor form i completed for testing purposes and i have no way of deleting it"): /sponsor/decide takes "deleted" and removes the sign-up and its details for good. A live spot must be ended first. Morty's sponsor list has the Delete button.
- Whole-home quote requests can be deleted by the owner too: /quote/list gives each an id, and the owner-only /quote/delete removes one for good. Morty's quote list has Delete.
## 0.43.2 - 2026-12-17
- The outage that ends while people sleep (owner: "it's midnight and people might wake up and never even know"; "yes" to the rule said back): when an outage lasted 4 hours or more, the "Power back" (or "Mostly back") phone alert and email say how long it lasted and from when to when, and - if their home was out - to throw out milk, meat, eggs and leftovers from the fridge; a full freezer is likely still fine. The title ends "- check your fridge". Under 4 hours, unchanged.
## 0.43.1 - 2026-12-17
- ZIP page during an outage (owner: "make the out since time and unofficial estimated time of return be more prominent"): two big tiles in the banner, under the status - "Out since" (the time, and how long ago) and "Likely back" ("Around 1:45 AM", marked unofficial, from past outages like this; "Any time now" once it has run longer than most; "No estimate yet" when there are too few past outages to go on).
- Outage emails (owner: "can also provide a link to report the outage and also other important numbers like for heating centers"): the "Power out" email now lists the place's power companies with their outage numbers and report-online links, then what to do, then important numbers - the county's warming center and shelter lines (Montgomery, Prince George's, Frederick; 211 elsewhere), 211, 911 for a downed line, and where to go if it runs long.
## 0.43.0 - 2026-12-17
- Save your plan (owner: "I feel like I end up with purchasing a battery, but without a plan ... a sheet they can share or save to their notes ... the whole picture"): a new step 5 on the outage plan page shows the whole plan as one plain-text sheet - before an outage, when it goes out (report it with the county's power company numbers, food times, phones, staying warm or cool, surges, live status, where to go), what they'd keep running, their backup power and best fit, and who to call - written as "my plan" ("Report it to my power company (numbers below)"), with Save or share (the phone's share menu: Notes, Messages, Mail), Copy and Print. It follows their picks as they change them.
- Step 3 is shorter (owner: "a bit wordy"): "What you can cover for free", one short line per item, no "Left out of your battery size" under each.
- ZIP page during an outage (owner: "the link about if it runs long where to go shouldn't be under alerts"): "If it runs long: where to go" moved from the Get alerts panel into "Here's what you can do".
## 0.42.6 - 2026-12-16
- ZIP page on a computer during an outage (owner: "this section on the desktop still has big gaps"): "Ready for the next outage?" now sits in the left column under the streak during an outage too (as it already did without one), instead of full width below - the left column fills down to match "How NNNNN stacks up". Shown once. In that column the card keeps its picture banner at its own size and lists what the plan covers (food, phones, staying warm, optional backup power), with the plan button at the bottom - no stretched empty banner.
## 0.42.5 - 2026-12-16
- ZIP page during an outage (owner: "these two sections on the zip page look duplicative"): the power steps live only in "Here's what you can do"; the side card ("While the power is out") no longer repeats a Power item, and "Here's what you can do" no longer repeats the weather and water notes the side card has (no "Also near you").
- "Out at home, but nothing on the map?" under Report an outage shows only when no homes are out in that ZIP (owner).
## 0.42.4 - 2026-12-16
- Search Console "Soft 404" (owner forwarded the email): "Not found" pages (an unknown county, a malformed ZIP, an old owner link) now answer 404 with noindex instead of 200, so Google drops them instead of flagging them. test/test_worker.mjs checks it.
- The page Google actually flagged was /quote opened without a ZIP: it only said "Find your ZIP code first" with nothing to fill in. It now has a ZIP box that continues to the quote form.
## 0.42.3 - 2026-12-16
- ZIP page on a computer (owner: "the streak / compare zip widget and ready for next outage part ... is not filled in properly"): the streak card keeps its own height and the Be ready card fills the rest of the left column (its picture banner grows), so the left and right columns end together - no empty gap under the streak. The questions card's heading no longer sits 28px down from its top edge.
## 0.42.2 - 2026-12-16
- WSSC: only notices about the water itself are relayed (owner: "early cashier window closing? that's an alert we're relaying?") - a notice must name the water (boil, main break, low pressure, outage, advisory...), and office, cashier, holiday-hours and closure notices are left out unless they also name water service.
- ZIP page on a computer (owner): the streak, then "Ready for the next outage?" under it in the left column (portrait), with "How this ZIP stacks up" beside both on the right. Phones unchanged.
- Footer on wide pages lines up with the page instead of sitting in a narrower centered column.
## 0.42.1 - 2026-12-16
- "What if the feeds break" test (owner: "yes"), and the fixes it found. With a source down, erroring, sending junk or an empty reply, the ZIP and county pages used to show an all-green "Power is on all around you / across all N ZIP codes" map and a Be ready card saying "nothing to watch tonight" and "all normal". Now: an ArcGIS error or a reply without a features list counts as a failed read (it used to read as "no outages anywhere"), the same for the Weather Service and WSSC; the nearby-ZIP map is left out when the ZIP feed can't be read; the Be ready card says "Some checks can't be read right now". New: when the state's feed answers but its numbers haven't changed for 3 hours or more, every page says so ("may be out of date"). test/test_feeds_break.mjs covers all of it.
## 0.42.0 - 2026-12-16
- Map page, power only (owner: "remove layers. Let's just use the map for power outage monitoring"): no layer buttons (Reliability, Frost, Weather alerts, Water breaks); no "Weather across Maryland" card; no "Power out, but the map shows nothing?" How-to card; no PJM grid card. /api/layers stays for agents.
## 0.41.2 - 2026-12-16
- Owner's trims: the Be ready card's fold line is just "All checks: weather, water, grid" (the temperature is in the banner); the ZIP page drops the "If your power goes out" fold and the "Need proof of this outage?" / alerts card under the survey.
## 0.41.1 - 2026-12-16
- Owner's trims: the ZIP page loses the How-to card and the "checked ... updated every 15 minutes" line (the banner already says when it updated); its county and town links move into the banner's top line. The Be ready page loses the "Power out right now? What to do" line under the whole-home quote card.
## 0.41.0 - 2026-12-16
- Be ready card: every alert now says why (owner: "make it clear why you should be taking these steps. Does it apply to me?"). A type label - Water supply, Home systems, Power, Weather - then what's happening, a tinted "For you:" line saying who it affects and who it doesn't (e.g. "Homes on a well aren't affected"), then what to do. Share includes the "for you" line. The card is a white card inside the gray frame, like the mockup.
## 0.40.0 - 2026-12-16
- One Be ready card on ZIP, county and town pages (owner: "most of this can be hidden. If there is an alert show it then mitigation advice ... under one section called be ready" -> mockup -> "Go"). It replaces the weather card, the water heads-up and Be ready tonight. Each alert - power out here, a Weather Service warning, a freeze or hard freeze tonight, the water main heads-up, a WSSC notice, a grid alert - gets a tinted box with its own steps right under it. Weather, water and grid fold into one tap-to-open line. A quiet night shows the temperature and "nothing to watch tonight". Share sends the alerts and their steps. Steps now only show for an alert that calls for them (no wind advice on a calm night).
## 0.39.0 - 2026-12-16
- County and ZIP pages, less by default and more on a tap (owner: "do them next"): during an outage the what-to-do list shows three steps, with "All 8 steps" and "Report it: power company numbers" opening the rest; a county's ZIP list shows the ones out right now, with "All 44 ZIP codes" opening the full list; each page's questions open one at a time. A county page during an outage is about 40% shorter on a phone. The Be ready page stays as it is - it's already a step-by-step tool.
## 0.38.0 - 2026-12-15
- Home page, less by default and more on a tap (owner: "we don't have to by default show all the data ... you can expand to see more"): the county table shows the five with the most homes out (or an alert), with "Show all 24 counties and DC" opening the full list; The Local Signal shows its headline and lead, with "Read the rest". The page is about a quarter shorter on a phone.
- The banner's weather line (owner: "Storms in 2 counties ... might be the type of thing that is causing overwhelm") now shows only when the Weather Service has a warning, names where ("Winter Storm Warning: Worcester, Somerset +1 more") and opens Alerts. The weather card names up to two counties instead of a count.
## 0.37.0 - 2026-12-15
- Electricity prices page, simpler (owner, after a tester found it overwhelming: "a comparison was enough", "I liked the original for its simplicity"): the price sentence, three numbers, your bill in one paragraph, a "Bills hard to pay?" box linking the energy-assistance guide, then the chart. Why prices rose, Coming up, Ways to lower your bill and the month-by-month table each open with a tap ("More detail"). One comparison with the U.S. instead of three.
- Dark mode fixes (owner: "some don't show up well on dark"): the water heads-up icons, the logo mark, the outage "what to do" call button and its subtitle, the weather icon on the side cards (uses its light tint in dark), the prices chart's lines, labels and legend, the sponsor page's check marks, the EARLY tag, and a form hint. Checked with a dark-mode contrast scan of 29 pages (text and icons): none left.
## 0.36.2 - 2026-12-15
- "Need proof of an outage?" (ZIP page, ZIP and county history pages) now opens the records form with the ZIP or county already filled in (`/evidence?for=<zip>` or `?for=county/<slug>`), so people pick their own dates, instead of jumping straight to a 30-day record (owner).
- Records on iPhone: the print address opens in iPhone's in-app viewer, where the page's Print button did nothing (owner). That button is hidden there now, and the steps say to tap the Share icon in the bar at the bottom of the screen, then Print.
## 0.36.1 - 2026-12-15
- Map page (owner): the ZIP search box now sits right under the map, with the "Last 24 hours" summary below it. "Hardest hit" now reads "Hardest hit by power outages", with "Counties with the most homes out right now, as of <time>" and "out now" under each number. The lower sections use the new look: the county list is one rounded card with level pills and an "as of" line; the grid and electricity prices are soft tiles; the Short, weekly episode and news cards are rounded, with navy buttons.
- ZIP pages (owner): "Check another ZIP code" moved to the bottom of the page, just above the source line.
## 0.36.0 - 2026-12-15
- County pages get the ZIP page's principles (owner): the heading is the county's name; share in the banner's corner; "Report an outage" (the county's power companies, call or report online) and "Get alerts" under the badge; the weather / frost / water / grid rows (linked to their source when there's a notice) and the water main heads-up move into the side panel's weather card. The badge no longer says "Normal" (owner: "is it supposed to be normal when that many are out?"): it gives the count and the county's share, amber as soon as any ZIP has 25+ out, red at "act now". Town pages get the share button and the two buttons too.
- The quote form and the sponsor sign-up form in the new look: a soft rounded panel, full-width rounded fields, the contact choice as pills, a navy button; the quote page drops the sentence the banner already says; the sponsor preview reads "Installer in your county".
- Be ready: "See one · Paid link" stays on one line beside each "Good to have" item.
## 0.35.11 - 2026-12-15
- Be ready's "Your plan" section calmed down to match (owner): no bright blue header or heavy border - a soft rounded panel with a quiet "Your plan" label; each item a white rounded card; the labels read in sentence case as small soft pills ("Free option", "Battery optional", "Needs battery"); "Count it anyway" is a pill button.
## 0.35.10 - 2026-12-15
- The water main heads-up in the new look (owner): a rounded card like the side panel's, a small amber "Water heads-up" label, the headline, the reason in one quiet line, and the two steps with smaller round icons. Same words and steps; no thick border.
## 0.35.9 - 2026-12-15
- The new look on the help guides and Be ready's calculator (owner: "make these two look more like the newest design style"): every help guide opens with the navy banner (heading and first line in it), numbered steps become rounded cards with a navy number, and the "Make the next outage easier" band is quieter; on Be ready the device and length choices are rounded pills (navy when picked), "See my plan" is a navy button and the cards are rounded.
## 0.35.8 - 2026-12-15
- ZIP banner (owner: "yes"): the heading is just the place ("20874 · Germantown"; "power outage today" stays in the tab title for search); a share button in the top-right corner (the phone's share sheet, or copy the link); two buttons under the badge - "Report an outage" (the ZIP's power companies, each with Call and Report online) and "Get alerts" (phone and email sign-up). They replace the separate Alerts card. During an outage "Report an outage" is the main button and the box under the banner keeps since when, the estimate and what to do.
## 0.35.7 - 2026-12-15
- ZIP pages (owner: "yes"): with the power on, the big "Power is on" box - a repeat of the banner's badge - is now a small "Alerts for <ZIP>" card with "Out at your home?", the phone alert link and the email box. During an outage the box stays without the big count (the banner shows it): since when, the power company's estimate and what to do.
## 0.35.6 - 2026-12-15
- Be ready (owner's phone): the best-match spec boxes no longer spill past the card - four even columns on a computer, two by two on a phone, long values wrap ("gasoline or propane"); the "Back to ZIP" link and the tonight weather card are gone from the page.
## 0.35.5 - 2026-12-15
- ZIP pages, from the owner's marked-up printouts: the weather / frost / water / grid rows and the water main heads-up moved into the side panel's weather card (beside the map on a computer, right under "Around you" on a phone); the streak and "How it stacks up" sit side by side on a computer, with Be ready after them; the 30-day chart and recent outages moved below the questions.
## 0.35.4 - 2026-12-15
- "1 to 4", not "4" (owner: "yes"): in the archive, 50,791 of 175,469 ZIP readings are exactly 4 - Baltimore City has 14 ones, no twos or threes, and 11,584 fours - so some utilities (BGE clearly) report any small outage as 4. A ZIP or town at exactly 4 now reads "1 to 4 customers" (1–4 on the big number, map labels and ZIP lists), and sums that include a 4 say "up to". Still counted as a few homes out.
- EcoFlow approved Local Signals: the DELTA 3 Max (medium) and DELTA 3 Ultra (large) on Be ready now link to EcoFlow's own store through the owner's CJ links, marked Paid link. CJ's tracking image is left off.
## 0.35.4 - 2026-12-15
- "1 to 4", not "4" (owner: "yes"): in the archive, 50,791 of 175,469 ZIP readings are exactly 4 - Baltimore City has 14 ones, no twos or threes, and 11,584 fours - so some utilities (BGE clearly) report any small outage as 4. A ZIP or town at exactly 4 now reads "1 to 4 customers" (1–4 on the big number, map labels and ZIP lists), and sums that include a 4 say "up to". Still counted as a few homes out.
- EcoFlow approved Local Signals: the DELTA 3 Max (medium) and DELTA 3 Ultra (large) on Be ready now link to EcoFlow's own store through the owner's CJ links, marked Paid link. CJ's tracking image is left off.
## 0.35.3 - 2026-12-15
- The home map in the Weather Desk colors (owner: "the map I thought I was getting"): normal counties are a quiet light gray, outages show in yellow, amber, orange and red, darker as it gets worse; the legend and the replay use the same steps. The 24 printed county names give way to a dark callout on the two counties with the most homes out (100+), hidden during the replay; every county still names itself on hover and to screen readers.
## 0.35.2 - 2026-12-15
- Fixes from the owner's phone: in dark mode the side-panel cards were light with light text (now they use the page's own card color); one county's snow advisory turned the whole state's banner and Be ready steps snowy (now the banner and steps follow the weather a quarter or more of the counties have, and the line still names the most serious one); on phones the home page's weather, hardest-hit and Be ready cards sit right under the ZIP box instead of at the very bottom.
## 0.35.1 - 2026-12-15
- The sponsor sign-up page in the new look (owner: "update the sponsor sign up page"): "Be the installer homeowners see when they ask for a quote", the spot as it appears beside the quote form, how it works, why homeowners trust it, and the $49 founding price card beside it with a private monthly count of views, calls and website taps. The public "Who sees it" view counts are gone. The thank-you page links to the quote page.
## 0.35.0 - 2026-12-15
- Be ready, calmer (owner: "it looks like I'm trying too hard" -> the approved design): a "Your outage plan" banner (the area's weather sets its color), the free basics first (food, phones, staying warm or cool, medical devices), then backup power as an optional calculator with one best-fit card. Beside it: tonight's weather with one tip, three "Good to have" links (CO alarm, lantern, crank radio; each marked Paid link) instead of seven product cards, and one link to the quote page. Gone from this page: the whole-home card, the sponsor line, the extras and the long form.
- New /quote page (owner: "move it to quote page"): the whole-home quote form (same honest wording, consent and 90-day deletion), the county's sponsor beside it (labeled Sponsored; or the Kohler dealer quote where no installer sponsors the county), and "Before you ask": most homes need far less, with a link to size a smaller option first. Visitors no longer see a "Sponsor this spot" pitch.
## 0.34.2 - 2026-12-15
- The home page gets the Weather Desk look (owner: "YES" - ship 3): a banner with the statewide count ("141 homes without power"), a badge ("Normal · 0.04% of Maryland"; amber from 0.5%, red from 2%) and the weather across Maryland - the most serious kind any county has, and how many ("Freezing tonight in 6 counties") - which also sets the banner's color and icon. Beside the map (under it on phones): weather across Maryland with any county alerts, the three hardest-hit counties, Be ready steps for the weather, and a how-to. The map, its colors, replay and layers are unchanged.
## 0.34.1 - 2026-12-15
- Town and county pages get the home-base look (owner: "Keep going"): the weather banner with a calm badge ("Normal · 141 homes out" when a county is all clear), a map of the place's own ZIP codes with the ones around it in grey, one line on how many are out, and the side panel (Be ready steps; "while the power is out" only in a major outage, since most of a town or county still has power). Everything below is unchanged.
## 0.34.0 - 2026-12-14
- ZIP pages are the visitor's home base (owner: "YES" to the redesign): a Weather Desk banner whose color and icon follow the area's weather (the hourly sky archive, tonight's low and the county's weather alert; the moon on clear nights), the power status as one badge, and "Around you" - the nearby ZIP codes on the map, green or amber, each tappable, with one line answering "is it just me, or the neighborhood?". A side panel (stacked under "Around you" on phones) has the weather, two Be ready steps for the weather - or what to do while the power is out - one how-to and today's Short. Wider layout on these pages; gentle load effects that turn off for reduced motion. ZIP center points: the Census Bureau's 2024 Gazetteer (public domain), kept with the ZIP table in src/zipcounty.js. Everything below the new top is unchanged.
## 0.33.9 - 2026-12-14
- The menu shows where you are (a tester, via the owner): the current section's link - Map on the home page, Alerts, Records, About, For agents and their sub-pages - is bold and underlined, and marked for screen readers (aria-current). ZIP, county and town pages mark nothing.
## 0.33.8 - 2026-12-14
- Sky and temperature archive (owner: "start sky and temp archive"): every hour, each county's temperature, sky cover, rain or snow chance and the strongest weather named (snow, rain, thunderstorms...) from its National Weather Service grid cell, kept in sky_hour. Nothing shown yet; it will drive the Weather Desk banner's color and icon.
## 0.33.7 - 2026-12-14
- Titles and headings match how people search (owner: "yes" - Search Console showed "power outage gaithersburg md today update" and the like): town, county and ZIP pages read "<place> power outage today" and say "updated every 15 minutes". Gaithersburg, Silver Spring, Germantown and Rockville get a "Right now in <town>" line with the count and time under the heading.
## 0.33.6 - 2026-12-14
- The outage plan's match card is redesigned (owner: "looks amateur"): a quiet "Best match for your plan" pill instead of the colored band, the icon beside the product name, specs as four labeled numbers (capacity, output, outlets, weight), plain green checks instead of a tinted box, and a full-width button in the link color so it reads well in dark mode.
## 0.33.5 - 2026-12-14
- "Asked for, not found" in the owner's stats lists only lookups that asked for something - not bots or blank forms that named no ZIP, county or text (they showed as "None", 60 a week); a blank search box is no longer logged as a miss.
## 0.33.4 - 2026-12-14
- The power bank pick is the Anker Power Bank (20K, 87W, Built-In USB-C Cable), linked straight to Anker (owner: "yes" - Anker approved Local Signals; "avoid amazon when possible"). Same fit as the Belkin it replaces: about 72 Wh, 87 W (65 W to one device), a built-in USB-C cable plus two ports, about 1 lb - checked on Anker's pages Dec 14. Labeled Paid link; clicks count as anker-20k-87w.
## 0.33.3 - 2026-12-14
- The home map is bigger on a phone and looks modern (owner): edge to edge on phones (about 15% wider), a soft card with a shadow on wider screens, a light title with a green live dot instead of the navy bar, a subtle shadow under the shapes and a highlight on hover, and the legend as round dots in pills.
## 0.33.2 - 2026-12-14
- DC on the home map (owner: "Do easy version"): the District drawn in its real place between Montgomery and Prince George's (same Census file and projection, FIPS 11001), labeled DC, shaded by its share out like the counties, and linked to /county/dc. The replay and the reliability and frost layers are Maryland's only, so the District shows gray while they're on.
## 0.33.1 - 2026-12-14
- DC pages say DC: titles read "Washington, DC 20020" and "Washington, DC power outages now"; the steps card says "the District's outage feed"; no Maryland-based "how long it may last" estimate or empty history link on District pages until DC's own readings build up.
## 0.33.0 - 2026-12-14
- Washington, DC (owner: "Go"): Pepco's outages by ZIP code in the District, from DC GIS's public layer (public domain; credited "Open Data DC"), read with Maryland's every 15 minutes. DC ZIP pages show live counts (and read their own feed, so they stand when Maryland's is down); /county/dc is the District's page with its total, its ZIP codes, weather alerts (the Weather Service read now covers MD and DC) and Pepco's report line; search finds "DC", "Washington, DC" and "District of Columbia" ("Washington" alone is still Washington County); the home table ends with a Washington, DC row; alerts work for DC ZIPs; every page credits both sources. Each reading is kept (dc_time, dc_zip) for DC history later. The District stays out of the Maryland map, rankings and sponsor spots for now.
## 0.32.2 - 2026-12-14
- The people count leaves out Google's page testers (URL Inspection, Lighthouse, GoogleOther and the ad and shopping checkers): they run the page like a browser and were counting as new visitors. It applies to past days too, since the count is worked out when it's read.
## 0.32.1 - 2026-12-14
- The best fit reads as a match (owner: "looks weak. It's supposed to be identifying a great match"): a navy "Your match" band, a big icon and headline, and a green checklist built from your answers - "Runs your fridge, Wi-Fi router and CPAP", "Covers your 1 day, with charge for about 33 h", "Strong enough to start a fridge or freezer" - above a larger button.
## 0.32.0 - 2026-12-14
- Outage plan step 4 is the answer, not a shop (owner: "too noisy", "#4 should have the best fit presented as a widget/card", the other products "too distracting"): "4. Your best fit" is one card - what it's good for, the product, how long it runs for your answers, the button - with the other sizes folded under "Other sizes"; the battery size and Wh are small print under it. The whole-home card (quote, sponsor spot, Kohler when set) stands on its own after it, then Good to know. "What to look for" is gone, and so is the separate "Best fit:" line.
## 0.31.6 - 2026-12-14
- Outage plan asks what first, then how long (owner: "more natural to pick what I want then pick for how long"): "1. What needs to stay on?" then "2. How long might the power be out?".
## 0.31.5 - 2026-12-14
- Outage plan subtitle shortened (owner): "Pick what you'd want running and for how long."
## 0.31.4 - 2026-12-13
- Alerts pitched in a tester's own reasons (she'd sign up for "the fridge and deep freezer" and because "one of us is always teleworking"): the alerts page opens "Know the moment your fridge, freezer or home office loses power, and when it's back"; who it's for starts with food in the fridge or freezer and working from home; the ZIP page's alert card and link say the same.
## 0.31.3 - 2026-12-13
- From a tester: the menu link to the home page says Map (was "Maryland" - she never found the map); the outage plan explains Wh ("watt-hours: how much energy a battery holds") and cites its food times (FoodSafety.gov, CDC); /prices reads less chatty ("Ways to lower your bill", "Weigh solar carefully", "Community solar for renters and condo owners", "Comment on rate requests", "Getting a solar quote").
## 0.31.2 - 2026-12-13
- Product tiles say what each one powers first (owner: "go with #3" - fewer words): a bold "Good for ..." line (phones and a laptop; Wi-Fi, a CPAP and lights; a fridge, Wi-Fi and phones ...), then the name and how long it runs for your answers. Specs are small grey print, and the longer explanation shows on hover, on computers too.
## 0.31.1 - 2026-12-13
- Outage plan easier to follow (owner's wife: "am I trying to do a calculation?", "then wondered what to do", "too many words... cartoons would be better"): "Tap your answers. Your plan shows up below." up top; plainer questions ("How long might the power be out?", "What would you keep on?") with "the checked ones are in your plan"; picked choices show a check mark; a "See my plan" button after the choices; the results say "Your plan". Also worth having is picture cards: a big icon, the item, one short line, the button (the longer why shows on hover).
## 0.31.0 - 2026-12-13
- Be ready reads as an outage plan (owner: his wife didn't know what the page was; "plan feels right"): the page opens "Plan for the next power outage" and says in one line what you get and that it's free, before the questions. The ZIP and county card asks "Ready for the next outage?" with the button "Make my outage plan · 2 min" (was "Size my backup"). The footer link says Outage plan. The page address stays /ready.
## 0.30.1 - 2026-12-13
- A small share arrow in the top-right corner of the status banner on ZIP and town pages (owner): the phone's share sheet, or it copies the link and says Copied. The Share button lower down stays.
## 0.30.0 - 2026-12-13
- Community names (owner: "go" - town pages): 14 places people search by a name their ZIP doesn't carry - Pasadena, Largo, Montgomery Village, North Potomac, White Oak, Langley Park, New Carrollton, Urbana, Eldersburg, Arbutus, Woodlawn, Timonium, Elkridge, Cumberland - now lead their ZIP page's title, heading and questions ("Pasadena (Riviera Beach), MD 21122 power outage now", with the postal name under the heading), and the search boxes find them. One strong page each instead of a thin copy (src/towns.js AKA).
## 0.29.1 - 2026-12-13
- Quote forms make better leads (owner: "go with your recommendations"): own or rent is required, and a renter isn't saved - they get the way that works for them (ask the landlord; community solar for panels), since installers and Kohler only take homeowners. Picking email offers an optional phone ("installers reply faster by phone"), kept with the request's details and shown in Morty.
## 0.29.0 - 2026-12-13
- Kohler dealer quote (owner applied to Kohler's affiliate program): on Be ready's whole-home tile, "Homeowner? Free Kohler standby quote", labeled Paid link, only where no installer sponsors the county. Hidden until the KOHLER_URL Worker secret holds the tracking link (https only). Kohler pays only for homeowners who want to talk to a dealer, so the words say homeowner. Clicks count as kohler-quote. The site's own quote form is unchanged and nothing from it goes to Kohler.
## 0.28.2 - 2026-12-13
- Whole-home quote form says what's true until an installer buys requests (owner: "change the wording"): "We're lining up licensed installers county by county ... we'll email you as soon as one serving your county is ready - with their name, before anyone contacts you." The thank-you says the same.
- Home page title: "Maryland Power Outage Map, Live by ZIP Code - Local Signals" (owner), the words people search for. The banner on the page is unchanged.
## 0.28.1 - 2026-12-13
- ZIP page flow (owner: "check it flows naturally and is professional"): the weather / frost / water / grid rows sit right under the status, before the water heads-up and the cards, instead of below the report card.
- The report card no longer shows the threshold ("Significant = 25 or more customers out"); it says "a group of homes out, not just one or two".
## 0.28.0 - 2026-12-13
- County pages (owner: "we haven't really utilized the county pages"): Be ready card; "Every ZIP code in <county>" - each ZIP linked with its place name and live count, ones with outages first (so Google reaches every ZIP page from the site itself); the county's questions (power companies with outage numbers, out right now, how many ZIP codes, alerts) with FAQPage data.
- Outreach sends Tuesday-Thursday, 9 AM-noon Maryland time (owner asked the best time; B2B studies agree on midweek mornings). The owner can skip one before it's emailed (/outreach/skip; Morty "outreach skip N").
## 0.27.0 - 2026-12-13
- (and) "in in recent weeks" fixed in the outage-length answer (the period already says "in").
- Search (owner: "start where is best"; Search Console: 34 pages indexed, 132 crawled but not indexed, town and ZIP pages around position 9-11): each ZIP page answers the questions people search, from its own numbers - the power company and how to report, whether it's out right now, how long outages here usually last, the last outage, alerts - as a short section and FAQPage structured data (src/zipfaq.js). Town pages get the same: their ZIP codes, out now, the power companies, alerts.
## 0.26.0 - 2026-12-13
- Sponsor outreach (owner: "yes that's right"): Local Signals emails installers on a list the owner approves in Morty (`outreach`, `outreach send`) - one pitch, one follow-up a week later only if they haven't signed up, then never again; weekdays 9 AM-4 PM Maryland time, 5 a day; a no-thanks page (one button, so mail scanners can't unsubscribe anyone) plus one-click List-Unsubscribe; replies to the owner's address; a postal address at the bottom. Both come from Worker secrets (OUTREACH_REPLY_TO, OUTREACH_POSTAL), never the code; without them nothing sends. Table outreach (migrations_2026-12-13_outreach.sql); an address on file is never added back. The health report flags a batch waiting for approval.
## 0.25.0 - 2026-12-13
- (and) "counties still open" sits on its own line under the button, so it doesn't wrap beside it on a phone.
- /sponsor polished (owner: "make it an easy decision and easy to follow"): the facts up top ($49 a month, one installer per county, cancel anytime) with "Claim your county" and how many counties are open; what homeowners see beside three reasons; numbers as tiles; three steps; why homeowners trust the spot; one price card; four short questions; the form as "Step 1 of 2 - Your spot" with a live preview of their spot as they type and "Continue to payment". The agree checkbox lines up with its text.
## 0.24.4 - 2026-12-13
- /sponsor/decide also says whether the sign-up had paid, so Morty only mentions a refund when there is one.
## 0.24.3 - 2026-12-13
- /sponsor step 2 (owner: "confusing message about spot saved"; buttons "look terrible on dark"): "Step 2 of 2 - Subscribe to finish signing up", naming their business and county; PayPal's buttons gold, 48 px, on a white panel in light and dark; PayPal Credit and Pay Later left out (PayPal and card stay).
## 0.24.2 - 2026-12-13
- /sponsor: the sign-up form gets its own layout - full-width fields, two columns on a laptop, one on a phone (the quote box's styles didn't reach it).
## 0.24.1 - 2026-12-13
- /sponsor: the owner's PayPal subscription button ($49/month plan) appears after the form; its approval notes the PayPal subscription id on that sign-up (a one-time token ties them; only its hash is kept), then sends the sponsor to /sponsor/thanks. No alert popups. Morty's list shows paid / not paid yet.
## 0.24.0 - 2026-12-13
- County sponsors sign themselves up (owner: "yes that sounds right"): /sponsor shows the spot, who sees it (Be ready views by county, last 30 days), the rules and the $49/month founding price, with a sign-up form (county, business, one line, phone, website, an email to reach them). After sending, the owner's PayPal subscription link (`PAYPAL_SPONSOR_URL` in src/sponsor.js; until it's set, the page says a payment link comes by email). A spot goes live on Be ready's whole-home tile only after the owner approves it (Morty: `sponsor requests`, `sponsor approve N` / `decline N` / `end N`, through the owner-only /sponsor/list and /sponsor/decide). One sponsor per county; taken counties can't be picked. Table sponsor_requests (migrations_2026-12-13_sponsors.sql). An empty county spot on Be ready says "Sponsor this spot". The health report flags a sign-up waiting. The About page names county sponsors among how the site is paid for.
## 0.23.9 - 2026-12-13
- Daily Short data: when the water main heads-up is up, the tip is the shut-off valve; on a quiet day the rest of the seasonal rotation goes out as `alt_tips`, and the video maker uses the first tip the owner has filmed when today's has no clips (owner: "the daily short didn't use any of our library media"). A tip picked for the weather always stays.
## 0.23.8 - 2026-12-13
- Water main heads-up: the source line is gone (owner); "What to do" is two steps, each with an icon - find your main water shut-off valve (where it usually is; make sure it turns), keep some drinking water on hand (about a gallon per person per day).
## 0.23.7 - 2026-12-13
- Be ready: removed the longest-outage "Plan for that" card (owner). The 2-day option stays in the length choices.
## 0.23.6 - 2026-12-13
- ZIP page: Be ready sits between the streak card and "How NNNNN stacks up" (owner) - passed into cardHtml as `between`.
## 0.23.5 - 2026-12-13
- ZIP page: the Be ready card moved up, right under the streak card (owner). During an outage it stays lower, after the steps.
## 0.23.4 - 2026-12-13
- ZIP page: Be ready is the picture banner the owner picked (option C) - fridge, phone, Wi-Fi and power icons on navy, "Keep these on next time the power goes out", the free-ways-first line, and a "Size my backup · 2 min" button; the whole card is the link.
## 0.23.3 - 2026-12-13
- Be ready: removed "Two taps, no need to know your home's electricity use." (owner), and "Two taps." from its link description.
## 0.23.2 - 2026-12-13
- ZIP page: the water main heads-up (river low) moved right under the status card so people see it first (owner).
- ZIP page: Be ready is an action step - a tile with a battery-gauge badge, "how much backup power do you need?", what you get, and a Start pill (owner: "more of an action step with a badge").
## 0.23.1 - 2026-12-13
- Solar spot: two dated facts (owner: "Include both facts") - net metering closes to new customers in mid-2027; the state Solar Access Program pays $750/kW up to $7,500 for lower/moderate incomes, applications close May 31, 2027 (links to MEA).
## 0.23.0 - 2026-12-13
- Unique visitors, without identifying anyone (owner: "Yes"). The seen script keeps one value in the browser's own storage, the last day it was counted; the first view of a new day sends "new" (never counted before) or "back", every other view sends nothing extra. Saved in the seen row's status. /stats gives `visitors_by_day` (Maryland days, new and back). The privacy note says how it works. One person on two devices, or after clearing their browser, counts twice.
## 0.22.1 - 2026-12-12
- /prices: a solar spot after the best moves (owner: "yeah let's put the solar spot in") - why it's worth a look with prices this high, the honest catch (no federal credit for owned panels since 2026; ask about leases, PPAs and the state's income-based rebate; renters go to community solar), and the quote form with a ZIP box. Same rule as whole-home quotes: one licensed installer, their name told first, kept 90 days. Saved with service "solar" and solar questions (home, own/rent, roof, bill, when).
- Frost map: no-frost counties are soft green (owner: "make them green instead of black/empty"); the videos' frost maps too.
## 0.22.0 - 2026-12-12
- Electricity prices analysis on /prices (owner: research why prices rose, track it automatically, tell visitors what's notable and the best moves, solar included), `src/price_watch.js`. Worked out from the saved EIA months every time: tiles (price, two-year change, gap over the U.S.), "Notable this month" (a new high, 8%+ in a year, 5%+ in a month, a widening gap, prices easing - shown only when true), what it means for a 900 kWh home. Researched and sourced: why prices rose (PJM capacity costs - 800%+ in 2025 and at the cap through May 2029, data-center demand; delivery rates; the reliability-must-run plants), a dated "Coming up" (BGE rate decision early 2027, the February 2027 auction, June capacity years, and the June 1 / October 1 supply-price resets added every year automatically) and "What already happened". Best moves: check your supplier against the price to compare, budget billing, EmPOWER, bill help, solar (the federal credit ended for owned systems after 2025; leases still get it; full-retail net metering; income-qualified rebates), community solar, commenting on BGE's case. No paid links in it.
- Home page: one electricity-prices line above the weekly card - the notable line when there is one - linking to the analysis.
## 0.21.2 - 2026-12-12
- Map layer buttons, neater and more compact (owner): what the map shows is one even segmented row (Power now | Reliability | Frost), and the add-ons sit below as two equal pill toggles with a check box (Weather alerts, Water breaks). 42 px and 38 px tall instead of 44 px buttons of every width.
## 0.21.1 - 2026-12-12
- The daily Short and weekly episode players start playing after Watch on iPhones too (owner: "shouldn't it auto play after tapping watch?"): iPhones only start an embedded video by itself when it's muted, so there it starts muted with "Sound is off - tap the speaker in the video to hear it." Other browsers start with sound.
## 0.21.0 - 2026-12-12
- Power map colors, green to red (owner, after comparing blues, lights out and green to red on real county shapes): under 0.1% out green, then yellow, orange, red-orange and deep red at 5% or more. Darker as it gets worse, and the numbers stay in the legend and county pages. The replay uses the same steps.
## 0.20.2 - 2026-12-12
- Videos (daily Short, weekly episode, build.py): the frost map in the site's new colors - ice for frost possible and freeze, deep orange for hard freeze, a muted slate for no frost on the navy background.
## 0.20.1 - 2026-12-12
- Frost map colors (owner: "Ice with C's deep orange for hard freeze"): frost possible pale ice #cdeef6, freeze cyan #5fbfd6, hard freeze deep orange #c4521b; no frost takes the page's band color, so mild counties no longer glare in dark mode.
## 0.20.0 - 2026-12-12
- Home page: the weekly episode below the county list (owner), a slim card - "This week in Maryland outages", the episode's title and week, "Past episodes" to /weekly, and Watch, which opens the wide player over the page. No autostart (phones only autoplay muted, the player is heavy, and a video that starts itself pulls focus from the map). It replaces the home page's text link to the episode.
## 0.19.3 - 2026-12-12
- ZIP page heading and status in the report card's type (owner: "would look better in the newer font and size"; the rest of the site keeps today's mix): a bigger ZIP heading (34 px), the status bar as a small capital label, "Power is on" as a big headline when nothing's out, and the customer count at 48 px when it is.
## 0.19.2 - 2026-12-12
- ZIP report card: "Too many outages?" shows only where it fits - 3 or more significant outages, or the worse third for outage hours (owner: "keep it like you said"; in the first 30 days, 172 of 478 ZIPs had 3+). The guide stays reachable from "Out at your home?". The card's buttons no longer break their words ("Compare with other places").
## 0.19.1 - 2026-12-12
- Be ready: a mini power station tile, the Jackery Explorer 300 (292 Wh, 300 W, 2 AC outlets, 7.5 lb, LiFePO4; owner's Amazon link), before the Explorer 1000 v2 - most answers without a fridge need 100-500 Wh. It can't start a fridge, so fridge answers still go to the 1000 v2.
## 0.19.0 - 2026-12-12
- Be ready (owner: "the free tips seem disconnected" -> mockup -> "go for it"): the separate "Free ways through an outage first" box is gone. After the two questions, "3. What's covered for free first" answers each thing picked - Free option (left out of the size), Battery optional (left out unless "Count it anyway"), or Needs battery - with the free help that fits it: the car for phones, the 4-hour fridge rule against the ZIP's typical outage, the 48-hour freezer, the phone hotspot, telling the power company about a CPAP (county numbers), 211 for warmth. "4. What's left to power" sizes only what's counted, and says when nothing needs buying. A "Power out right now? Here's what to do" line at the top.
- Be ready: the whole product card is tappable (the button still there); the whole-home card keeps its separate quote and sponsor links.
## 0.18.0 - 2026-12-12
- Dark mode (owner: "can we make the site also have a dark setting?"). The page colors are CSS variables; dark swaps them (`DARK_VARS` in worker.js). Auto follows the phone or computer's own setting; Light / Dark / Auto buttons in the footer keep a choice in this browser (localStorage "theme"), applied before the page paints. Inline light colors in pages moved to the variables. The link-preview picture, emails and the embeddable card keep their own looks.
## 0.17.1 - 2026-12-12
- ZIP page status during an outage: the "as of" time is gone (owner: confusing next to "Out since"). The page says "4 customers without power in ZIP 20860 (Gaithersburg). Out since about 3:15 PM."; the "checked" time stays under the heading. Agents and the API keep the as-of time.
## 0.17.0 - 2026-12-12
- ZIP pages during an outage: one "Power out at your home? Here's what you can do" card (owner: "yes" to the mockup), `src/home_steps.js`, in place of the "If it's your home" fold and the generic "What to do" list. Steps: report it (that county's power companies only, two-line tap-to-call buttons, their outage maps), the food clock as clock times (fridge until 7:15 PM, full freezer Mon 3:15 PM), stay warm tonight (only when the low is 40°F or under; carbon monoxide first), little things that help, and "Also near you" (weather, WSSC, the water-main note, grid - only what's active). "Share these steps" shares the live line plus the steps to anyone; on a laptop it copies. Closed under 25 out, open at 25+. A red top stripe and dark navy header.
## 0.16.1 - 2026-12-12
- "Out at your home?" guide (`/help/just-me`), owner: "yes". The ZIP page now passes its ZIP; the report step lists that county's power companies with tap-to-call numbers; a new step "Does this keep happening?" links Too many outages? for that ZIP; the steps get room (numbered, bold lead line, space between - the Too many outages? page too); and a Be ready box after the free steps: "Keep your phone, Wi-Fi and fridge running next time".
## 0.16.0 - 2026-12-12
- ZIP pages: a link-preview picture (owner: "yes ready"). Texting or posting a ZIP page's link shows the card - streak, record, last 30 days and the rank - at `/og/zip/NNNNN.png` (1200x630). Drawn as SVG (`src/zipsvg.js`), made into a PNG with resvg as WebAssembly (`src/ogpng.js`, loaded only by that route), Public Sans TTFs in `fonts/`. Kept 30 minutes; the page links it with a `?v=` that changes every 30 minutes. If it can't be made, the plain app icon is used.
- ZIP pages: the "Other ZIP codes" tiles are gone when the card shows - its next-door bars link the same 4 ZIP codes. The "Check another ZIP code" box stays.
## 0.15.0 - 2026-12-12
- ZIP pages: a streak and report card (owner: "yes" to the mockup), in `src/zipcard.js`. The streak is the whole days since this ZIP's last significant outage, with the record (the longest quiet stretch since the archive began), a bar toward it, and the last 30 days as squares. The report card ("How 20874 stacks up") has the rank sentence and scale, the three counts, outage hours for this ZIP and its 4 neighbors (the same ZIPs as the tiles; each row links), and Share / Too many outages? / Compare buttons. With power on it sits right under the status (its Share button replaces the plain one); during an outage it moves down to where the reliability numbers were. It replaces the old "How reliable is power here?" block.
## 0.14.0 - 2026-12-12
- Email sign-ups follow the usual best practices (owner): the page always answers "Check your email" - it never shows whether an address is already signed up; an address already confirmed gets an email asking to confirm the change, and nothing changes until it's tapped (`/alerts/email/change`); after confirming, a page lists the places with change and stop links; every alert email says why it came, lists the places, and links to change them (`/alerts/email/manage`). The stop link opens a page with a Stop button (mail scanners open links); a POST - the button or Gmail's one-click - stops at once. The frost heads-up works the same way.
- Home map: Worcester's name moved left; county names stay on top when Weather alerts is on; the button no longer shows a count (owner).
## 0.13.0 - 2026-12-12
- Alerts page redesigned (owner: his wife found it "too simple" and didn't know what it was for): the benefit first ("Know when the power goes out at home, even when you're not there"), a sample of the alerts in their real wording, who it's for, then one ZIP-or-county box with a choice of phone notification or email. A browser that can't do phone alerts says so plainly and switches to email (the raw service-worker error is gone). The frost heads-up moves to the bottom, for gardeners.
## 0.12.1 - 2026-12-12
- Clip library: clips are found by the words in their names, in any order - the owner names them action, subject, place ("reset gfci upstairs bathroom", "turn Spigot backyard"); each shot has the words that mean it (`SHOT_WORDS` in video/weekly_video.py). "Library" with a capital works.
## 0.12.0 - 2026-12-12
- Clip library (owner: "name the clips so that the video maker can select from them in the future automatically without being numbered"): clips in Accessible Folder/library named "<tip> <shot> anything" (e.g. "drip faucet kitchen.mov") are picked by the weekly and the daily Short for the step that needs that shot; several takes rotate by day. Each tip's `shots` in `src/weekly.js` names its shots. Top-level files named 1, 2... still choose by step for the weekly.
## 0.11.3 - 2026-12-12
- Daily Short: a bar along the bottom fills left to right as it plays, so viewers see how much is left - drawn into the video, so it shows on YouTube or anywhere else (owner).
- Home map: Garrett, Allegany and Cecil names sit a little higher (owner).
## 0.11.2 - 2026-12-12
- Home: today's Short is a slim card under the ZIP box - a small tile, "Maryland's power today, in 30 seconds", the day's headline and Watch - and Watch opens it centered over the page at its tall shape (owner: the tall box "looks unprepared"). Esc, the X or the backdrop closes it; nothing loads from YouTube before Watch.
## 0.11.1 - 2026-12-12
- Home map: Garrett's name sits below the LIVE/REPLAY tag, and on a phone the tag moves to the lower left so it doesn't cover Garrett and Allegany; the Short's play box is a little smaller (200 px wide).
## 0.11.0 - 2026-12-12
- Home map: every county is named on the map, with a white halo so the names read on any shade (owner).
- Home: today's daily Short sits under the ZIP box - "Maryland's power today, in 30 seconds" - for a day and a half after it's posted; it plays from YouTube only when tapped (owner). Morty posts it with `daily published <link>` (`/daily/publish`, owner key; `daily_short` table).
## 0.10.2 - 2026-12-12
- Daily Short: the YouTube description reads as the owner tidied it for the first upload - plain sentences, the freeze said once, the longest outage by county.
## 0.10.1 - 2026-12-12
- Daily Short: the tip follows the opener (a hard freeze leads -> pipes, not storm prep for gusts at the beach), and a few hundred out reads "Power is on for nearly all of Maryland" with the count kept small - from the first real Short.
## 0.10.0 - 2026-12-12
- Daily Short (owner: "keep weekly. add auto daily short. make it relevant and important to the watchers"): `/daily/data` (owner key) gives the day's numbers - power out right now, the last 24 hours against a usual day, tonight's lows, wind, storm warnings - with the most important thing first and a tip that fits the weather. `video/daily_short.py` makes a ~30-second vertical video from it, with the owner's clips for the tip when he has them. `src/daily.js`, tests `test_daily.mjs`, `test_daily_short.py`.
## 0.9.3 - 2026-12-12
- Weekly video: each "one thing to do" now has one shot per spoken step, in order, so a clip's caption matches what it shows (owner: "weren't labeled correctly"). The outlet steps say "press the Reset button" then "a lamp or charger works again"; the fridge, carbon monoxide and shut-off shots line up too; no "Optional" shots.
- Weekly video: a long "one thing to do" title shrinks to fit instead of running off the screen.
## 0.9.2 - 2026-12-12
- Owner stats: "searches" counts which box a ZIP search came from - the header, the big box under the map, or a ZIP page's (owner). Visitors see nothing new.
## 0.9.1 - 2026-12-11
- ZIP page: four other ZIP codes, not six - a few, so the search still matters (owner). When nothing is out there, the help link reads just "Out at your home?" (owner).
## 0.9.0 - 2026-12-11
- Home: a big "Your ZIP code" box right under the map (owner: his wife, trying the site blind on a laptop, played with the map and never saw the search in the header).
- ZIP page: "Other ZIP codes in" the county - six nearby by number, each with its status right now - and a "Check another ZIP code" box (owner: checking ZIP after ZIP was the fun part).
## 0.8.4 - 2026-12-11
- "Too many outages?" box: "The free ways to get through come first." is gone (owner); Be ready itself still opens with them.
## 0.8.3 - 2026-12-11
- "Too many outages?" from a ZIP page is about that ZIP (owner): its outage count and hours, compared plainly with other ZIP codes; the county's power companies to call; a direct link to its printable record; "online" links to the Commission; the Be ready box opens Be ready for that ZIP.
- The weekly episode is linked (owner): "Weekly episode" in every page's footer, and a "This week in Maryland outages" line on the home and county pages while the newest episode is this week's.
## 0.8.2 - 2026-12-11
- ZIP 20874 is called Germantown, as most people know it, not Darnestown (owner).
## 0.8.1 - 2026-12-11
- Free ways: a power company's phone number no longer breaks across two lines on a phone.
## 0.8.0 - 2026-12-11
- Be ready: "Free ways through an outage first" is made from what the site knows about the ZIP (owner) - the county's power companies with their outage lines, the fridge advice set against how long outages there usually last, tonight's low and the county's own warming-center line, a pipes line on hard-freeze nights, and the medical guide one tap away. Plain versions without a ZIP. `src/free_ways.js`, `test/test_free_ways.mjs`.
## 0.7.27 - 2026-12-11
- ZIP and town pages: "Out at your home, but not here?" only shows when nothing is out there, not during a small outage (owner).
- "How long it may last" is one plain sentence: based on previous outages of this kind, the data suggests it will be over within X of starting. The counts behind it stay in the agents' text and the API (owner).
## 0.7.26 - 2026-12-11
- "Too many outages?" page: the Be ready box is a navy band with Be ready's power station drawing, the words, and a solid button side by side (stacked on a phone) (owner). Step 3 no longer ends "p.m..".
## 0.7.25 - 2026-12-11
- "Too many outages?" page: the Be ready box reads "Make the next outage easier", names what backup power keeps running, and its button says "Plan for the next one" (owner).
## 0.7.24 - 2026-12-11
- "Too many outages?" page: the box after the steps points to Be ready instead of one product, with a little more space above it (owner).
## 0.7.23 - 2026-12-11
- "Too many outages?" page: step 4 is gone; a labeled backup-battery pick (Bluetti AC180, brand link) sits after the steps, with the free ways on Be ready first (owner).
## 0.7.22 - 2026-12-11
- "Too many outages?" page: step 4 is now a backup battery for the next outage, with a link to Be ready, in place of the damages note (owner).
## 0.7.21 - 2026-12-11
- Site ownership tag for the Impact affiliate network in the page head (owner). Not Impact's tracking script - the site loads no outside trackers.
## 0.7.20 - 2026-12-11
- CI installs Pillow for the weekly video's test (the GitHub run failed without it).
## 0.7.19 - 2026-12-11
- `video/weekly_video.py`: the weekly captioned episode from the week's numbers in one run (scenes, the owner's clips by step, a soft pad), Inter fonts bundled (OFL) so it renders the same on any PC.
## 0.7.18 - 2026-12-11
- Local Signals Weekly as a captioned video, no presenter: the scene and clip scripts are in `video/` (owner). First episode published Dec 11.
## 0.7.17 - 2026-12-11
- Agent A/B tests (owner): the nightly fresh-agent test runs its browsing questions a second time from a variant home page (`/?ab=b`, never linked). First experiment: does a "Maryland only" line under the map help agents say the site covers Maryland only, against the live page (Maryland only in the description and the map banner)?
## 0.7.16 - 2026-12-11
- Home: no line under the map for Power now - the legend already says it (owner); the note still explains Reliability and Frost.
## 0.7.15 - 2026-12-11
- Home: the heading is a navy banner along the top of the map, smaller (owner).
## 0.7.14 - 2026-12-11
- Home: the heading is MARYLAND POWER OUTAGE MAP, with no subheading (owner).
## 0.7.13 - 2026-12-11
- Owner stats: directory bots that call every tool with no arguments (BrickBlueBot, ProngBot, KitScout) count as probes, not real questions; a ZIP page that found nothing shows the ZIP's first 3 digits under "asked for, not found".
## 0.7.12 - 2026-12-11
- Home map: the layer buttons look like the power needs calculator's (owner). ZIP page: the small-outage count line is gone (owner).
## 0.7.11 - 2026-12-11
- ZIP pages: an email box right in the status box, this ZIP filled in - one email when the power goes out here, one when it's back. Same confirmed sign-up as the Alerts page; from a ZIP page the ZIP is added to any places already picked.
## 0.7.10 - 2026-12-11
- The frost layer names the night it shows ("Frost Fri night"), and so do the replay summary and the county and ZIP frost lines (owner): it rolls to the next night at midnight, so "tonight" read early in the morning meant the coming night, not the one ending.
## 0.7.9 - 2026-12-11
- ZIP page: "Too many outages?" is a button like the calculator's (owner). Be ready: Good to know is down to medical devices and carbon monoxide; the heated blanket and lantern notes are shorter.
## 0.7.8 - 2026-12-11
- Errors we can see (owner): page crashes, browser script errors and parts left off a page are counted (page and error only, no visitor details) and flagged in the owner's health report. A crashing page shows a plain error page instead of Cloudflare's.
- Picks: a brand's own link comes before Amazon (owner); each tile's backups listed for the stock check to come.
## 0.7.7 - 2026-12-11
- Be ready stays available during outages (owner): the ZIP page's link and the page's picks show while the area is out, after the status and the free steps.
## 0.7.6 - 2026-12-11
- Selling rules (owner), written into the SOP. The Be ready page opens with free ways through an outage before any product; a ZIP page with an outage on shows no Be ready link; the About page says how Local Signals is paid for and that it never affects the data.
## 0.7.5 - 2026-12-10
- Potholes off the map (owner): only Baltimore City and Montgomery County publish pothole reports (Prince George's stops in 2022), so the layer would be empty for most visitors. Both feeds are still read every 3 hours for The Local Signal.
## 0.7.4 - 2026-12-10
- Potholes button: no count on it (owner).
## 0.7.3 - 2026-12-10
- The Local Signal leads with the day's most notable item from everything Local Signals collects (owner): the season's first freeze or frost, the most open pothole reports since we started counting, twice the usual water main breaks - written from the numbers, with its source; the outage story follows in brief ("Also:"). A quiet day keeps the outage story. Daily values kept in nugget_day (src/nuggets.js); records and "usual" need a week of history.
## 0.7.2 - 2026-12-10
- Potholes: each dot names just the street or intersection (the city and ZIP are trimmed).
## 0.7.1 - 2026-12-10
- Potholes: the first visit fills the empty list right away, so the layer shows without waiting for the hourly run.
## 0.7.0 - 2026-12-10
- Home map: a Potholes layer (owner). Open pothole reports from Baltimore City's 311 (a dot at each, with its address and day) and Montgomery County's MC311 (a count on the county - that feed gives only the ZIP code). Reports older than 60 days are left out. Read every 3 hours (src/potholes.js); the map projection for dots is src/geo.js.
## 0.6.17 - 2026-12-10
- The Local Signal's dateline is the Maryland date (it showed tomorrow's after 7 PM).
- Home map (owner): the landing replay plays in about 10 seconds (twice as fast); the Last 24 hours card waits a beat, then fades in.
## 0.6.16 - 2026-12-10
- Home map (owner): the Last 24 hours card stays on every layer; on phones it sits right under the slider (the text below stays where it was).
## 0.6.15 - 2026-12-10
- Home map: the 24-hour summary is a card headed "Last 24 hours" - in the empty lower-left of the map (Virginia / West Virginia) on wider screens, under the slider on phones (owner: it blended in). It hides on the Reliability and Frost layers.
## 0.6.14 - 2026-12-10
- Home map: after the replay, a line sums up the last 24 hours and tonight in words, written from the numbers (owner) - "A quiet day: outages stayed at minimal levels across Maryland. Freeze tonight in 9 counties." A busy day names the county, how many were out at the peak and what's still out. No percentages.
## 0.6.13 - 2026-12-10
- Water breaks key: an empty circle, "number of open water main breaks and leaks" - the sample 3 read like a count (owner). The counts on the map are centered in their circles.
## 0.6.12 - 2026-12-10
- Home map: the landing replay plays for everyone, reduced-motion settings included (owner's desktop showed only LIVE). Only the colours change; any tap stops it.
## 0.6.11 - 2026-12-10
- Home map: visitors with reduced motion on also see the LIVE tag on landing (the replay doesn't play for them).
## 0.6.10 - 2026-12-10
- Home map (owner): on landing, the replay plays the last 24 hours in about 20 seconds, then the tag on the map says LIVE (green). Tapping the slider or a layer button stops it; reduced-motion visitors land on live.
- Home subtitle: removed "Public data, checked ..." (owner).
## 0.6.9 - 2026-12-10
- Home map: the layer buttons work again (a quote in the Frost note's link broke the script).
- ZIP page, How reliable is power: removed the stale-report sentence (owner).
## 0.6.8 - 2026-12-10
- County and ZIP pages: "Tonight: Freeze (low 31°F)" (the word tonight was said twice).
## 0.6.7 - 2026-12-10
- Frost heads-up by email (owner): sign up on the alerts page (#frost) for ZIP codes or counties; one email the afternoon before the first frost of fall or a late spring frost (36°F or colder after 7+ frost-free nights), with what to cover or bring in, and a stop link. Not every winter night.
- County and ZIP pages say tonight's frost level ("Freeze tonight (low 30°F)") next to the weather alerts, so the map's Frost layer and the pages agree; the Frost layer's note links to the sign-up.
## 0.6.6 - 2026-12-10
- Map: "Cold tonight" is now "Frost tonight" (owner): hard freeze (28°F or below), freeze (29 to 32°F), frost possible (33 to 36°F), no frost - with what to do for plants, hoses and pipes.
## 0.6.5 - 2026-12-10
- Home map layers (owner). Buttons above the map: Power now (default, with the replay), Reliability (hours in notable outages over the archive's period) and Cold tonight (tonight's forecast low) take turns shading the counties, each with its own colours and key; Weather alerts (coloured outlines: warning, watch, advisory) and Water breaks (open WSSC breaks and leaks, a count on the county) go on top of any of them. New /api/layers (kept 10 minutes). A layer with no data has no button.
## 0.6.4 - 2026-12-10
- Home map: a 24-hour replay (owner). A slider under the map; dragging left repaints the counties from the archive's readings and shows REPLAY and the time on the map. Let go, and after a moment it plays forward to now and returns to Live on its own. New /api/replay (kept 5 minutes). Nothing shows if the readings can't load.
## 0.6.3 - 2026-12-10
- Backup power page: removed "Specs from the maker, checked ..." under Ways to keep power on (owner).
## 0.6.2 - 2026-12-10
- The DELTA 3 Ultra tile has an Amazon link until EcoFlow's CJ program approves. Every tile now has a button.
## 0.6.1 - 2026-12-10
- Small tile: Jackery Explorer 1000 v2 (1,070 Wh, 1,500 W / 3,000 W surge, 3 outlets, 23.8 lb) with the owner's Amazon link, in place of the Anker SOLIX C1000 Gen 2. Lineup: Belkin, Jackery, EcoFlow x2, Champion.
## 0.6.0 - 2026-12-10
- The CPAP battery card is the Bluetti X30 (297 Wh, 12/15/24 V CPAP plugs, about 4 lb) with the owner's Amazon link, in place of the X60 waiting on Bluetti's approval. Every Also worth having card now has its link.
## 0.5.99 - 2026-12-10
- The Basement Watchdog BWE card has its link (the 2,500 GPH listing); its battery stays the second button.
## 0.5.98 - 2026-12-10
- Lookups the site can't answer keep what was typed (new `asked` column: letters, digits and . , ' - only, 30 characters; nothing for answered lookups, nothing about the person), including the search boxes' misses (/api/where, tool `search`). /stats unknown_asks lists them. Also worth having: Lepro 1000LM lantern and the Esky hand crank radio (links), in place of the generic lantern and the Eton FRX3+.
## 0.5.97 - 2026-12-10
- Visitor counts leave out the owner's old check scripts (user agent "Morty-check", 22 calls on Dec 4-6).
## 0.5.96 - 2026-12-10
- The CO alarm card's link is the owner's CO400 listing.
## 0.5.95 - 2026-12-10
- Gas tile: Champion 4500W Electric Start Dual Fuel (3,500 / 4,500 W, 14 h gas / 21 h propane, 99.2 lb) with its Amazon link, in place of the gas-only 4000W. Also worth having: Sunbeam Royal Luxe heated blanket and foil emergency blankets (links), Basement Watchdog BWE (its BW-27AGM battery linked; the pump's link to come), First Alert CO400 battery CO alarm (link), Bluetti X60 CPAP battery (link when Bluetti approves), Eton FRX3+ crank radio in place of the sold-out Midland ER310 (link to come). A card can carry a second link; the paid-link notes show under the row.
## 0.5.94 - 2026-12-10
- Backup power page, reviewed against what Maryland visitors face (owner: "Yes go!"): the large tile is now the EcoFlow DELTA 3 Ultra (3,072 Wh, 72 lb) in place of the TITAN 5000 Classic (no link until EcoFlow's program approves); a new "Also worth having" row - a heated blanket, the Basement Watchdog BWE battery backup sump pump, a battery LED lantern, the Midland ER310 crank weather radio (buttons appear when their paid links are added); the calculator gains "Heated blanket (overnight)" and a "Sump pump" chip that explains why a backup sump pump is the answer. Their clicks count like the tiles'. The specs date shows the newest check.
## 0.5.93 - 2026-12-10
- Every HTML page names its canonical address (https://localsignals.org + path, no query), for Search Console's "Duplicate without user-selected canonical". The old workers.dev host already forwards its pages; the ones it keeps (the alerts app) now point at localsignals.org too.
## 0.5.92 - 2026-12-10
- The state portal answered "Invalid app_token specified" (403, its own JSON) to the token set this morning. The token is now trimmed, and a rejected token never stops a request: the archive pull and the live numbers try once more without it (the archive notes "[token rejected]").
## 0.5.91 - 2026-12-10
- Email alerts carry short steps: "Power out" - report it to your power company, keep the fridge and freezer closed (about 4 / 48 hours), generator outside only; "Power back"/"Mostly back" - the 40°F / 2-hour food rule and "still out at home? report again" with the Is it just me guide. Phone notifications unchanged.
## 0.5.90 - 2026-12-10
- /data: removed "- kept by Local Signals since November 12, 2026" from the opening line (owner).
## 0.5.89 - 2026-12-10
- Alerts page: removed "Free. Checked every 15 minutes from the State's outage feed." from the top and the confirm/stop/kept sentence under "Or by email" (owner).
## 0.5.88 - 2026-12-10
- Free data, modelled on the state's open-data portal: /data is a catalog of dataset cards (what it is, how often updated, rows) plus the full-history card; each dataset has its own page /data/<name> with a summary (who it's for, updated, rows, date range, source, license), CSV and JSON downloads, a column guide with types, a 10-row preview and a ready-to-copy citation. New /data/files/<name>.json. One cached copy of each file's rows a day feeds the page and both downloads. Dataset pages are in the sitemap.
## 0.5.87 - 2026-12-10
- The 403s continued with the app token set. A refused archive pull now records whether the token was sent, the content type and the start of the answer, to tell Socrata's own error from a block in front of it.
## 0.5.86 - 2026-12-10
- Maryland Open Data refused the hourly archive pull with HTTP 403 from Dec 9 ~21:17 UTC (Socrata's answer when unidentified requests from shared addresses pass its limit). Requests to opendata.maryland.gov now send the free app token from the Worker secret SOCRATA_TOKEN (X-App-Token) when it is set; without it nothing changes.
## 0.5.85 - 2026-12-09
- Home page: the big search box is gone; home uses the same small box under the menu as every page (hint "20874 or Germantown" - the long one was cut off on a phone). The line under the heading is unchanged (owner's earlier wording), then the map straight away; the ZIP-page line and the grid line moved under the map.
## 0.5.84 - 2026-12-09
- A compact "ZIP, town or county" search box under the menu on every page except home, so checking another place doesn't need Back. Same lookup and inline error as the home box; not sticky.
## 0.5.83 - 2026-12-09
- ZIP page: "Be ready:" lead-in restored before the reworded link ("how much backup power do you need?").
## 0.5.82 - 2026-12-09
- The ZIP page's backup power link reads "How much backup power do you need?" (owner's screenshot - that was the link meant); the footer is back to "Be ready for outages".
## 0.5.81 - 2026-12-09
- Only the footer link reads "How much backup power do you need?" (owner: "I just meant to change the wording of the be ready link"); the page's heading and title and the other links are back to "Be ready".
## 0.5.80 - 2026-12-09
- The backup power page is called "How much backup power do you need?" (owner, Dec 9) - its heading, title, and the links to it (footer, ZIP and county pages, About). Was "Be ready".
## 0.5.79 - 2026-12-09
- Under a ZIP's reliability numbers: "Too many outages? Your options" (was "Outages here too often?").
## 0.5.78 - 2026-12-09
- The ZIP page's alerts card no longer says "Free, nothing about you kept" (owner: "Get rid of").
## 0.5.77 - 2026-12-09
- The footer (owner: "The bottom of this page just all blends together"): links in three labeled groups - For you, The data, Share it - in the site's link color with room to tap, then the sources, privacy line and the API examples for programs as small print under a rule. The home page's More and For programs lines moved into it.
## 0.5.76 - 2026-12-09
- Email alerts send from alerts@mail.localsignals.org, the subdomain verified in Resend (DKIM, SPF and the bounce records in Cloudflare; DMARC p=none on localsignals.org).
## 0.5.75 - 2026-12-09
- Help for the person (owner: "how can we use the data to make life better for the individual person?" -> "all of them"): /help with five short guides, from the agencies themselves - power out but not on the map (is it just me?), your options when outages keep happening (the free outage record as proof, the Public Service Commission's complaint line), help with the bill (the Office of Home Energy Programs), when someone at home depends on power (the medical certification - honest that it doesn't speed restoration), and where to go in a long outage (each county's warming-center lines). Shown at the moment: 'Is it just me?' in a calm ZIP's status box; 'where to go' and 'medical equipment' during an outage; 'your options' under reliability; bill help by the prices. Footer: Help.
- Set up with your assistant (owner: Resend's "setup with your agent"): /agents has a prompt to connect an AI assistant to Local Signals; /embed has a prompt that adds the chosen card to a site, following the pick. Copy buttons.
- /health/report (owner-only, same key as /stats): when each daily job last succeeded, email failures, the alert lists against their caps, the visit log's size, the civic line's age, and the product links for Morty's weekly check. The public /health for uptime checks is unchanged.
## 0.5.74 - 2026-12-09
- Email alerts: if the confirmation email can't be sent (Resend refuses, e.g. while the domain is being verified), the person is told, nothing is kept, and the refusal is noted in collector_runs as `email`.
## 0.5.73 - 2026-12-09
- The card (owner: "make the widgets more robust. they look light/flimsy"): a solid status band - white icon and words on green, amber or red - a firmer frame, a LIVE marker, the tip in its own strip, and a footer with the Local Signals mark. New gallery: Solid, Signal (the whole card in the status color), Night (navy, for dark sites), Classic. Existing embeds keep their settings and get the new build.
- Alerts (owner's rules, agreed Dec 9): ZIP and town pages carry "Get an alert the next time power goes out here" in the status box, bold during an outage, opening the alerts page with the places filled in. Email alerts: a confirmed sign-up, one email when power goes out in a place picked and one when it's back (not "still out"), a one-tap unsubscribe that deletes the address; only the address and places kept (table email_subs). Sent through Resend; off until the RESEND_KEY secret is set. Capped at 80 addresses (the free plan's 100 a day).
## 0.5.72 - 2026-12-09
- The home page's box (owner: "wouldn't that be better handled on the same page?"): something that isn't a Maryland ZIP code, county or town gets a message right under the box instead of a new page (/api/where). The box also takes towns ("Germantown" -> the town page) and one-ZIP places ("Clarksburg" -> its ZIP page); without the script, /zip does the same.
## 0.5.71 - 2026-12-09
- Free data (owner's rule, agreed Dec 9): /data offers CSV downloads under CC BY 4.0 - reliability by ZIP and by county, the last 30 days of outage events and of each ZIP's daily figures, monthly electricity prices, and one fixed week of Montgomery County's raw 15-minute ZIP readings as a sample. The full raw history and anything older than 30 days stay behind "get access". Files are built once a day and kept at the edge; crawlers are kept off /data/files/. Downloads counted in /stats (`downloads`). Footer links Free data.
- The Local Signal (owner: "not digging the main page... the differences in style"): the site's own type and colors, and below the county table, so the page opens with the outage check.
## 0.5.70 - 2026-12-09
- Real API and MCP use (owner's rule, agreed Dec 9): a request counts as real only from a named AI assistant acting for a person or agent software that isn't a checker. Requests labeled "browser" or with no label are scripts (the site's own pages never call the API); clients named liveness, catalog, directory, index or census join the probes and monitors.
## 0.5.69 - 2026-12-09
- /api/outages (owner: "yeah - good idea"): every place with an outage of at least `min` customers (default 100), towns added up across their ZIP codes, biggest first; `county=` narrows it. Morty reads it to offer a post when a big outage hits.
## 0.5.68 - 2026-12-09
- Electricity prices (owner's rule, agreed Dec 9): once a day the site saves Maryland's monthly residential electricity price, and the U.S. average, from the U.S. Energy Information Administration (needs the EIA_KEY secret; table energy_price). The Local Signal adds one sentence on the latest month against the same month a year earlier, naming the month and the source; the civic line is shorter so the item stays under 100 words. New /prices page: Maryland against the U.S. over 24 months, chart and table.
## 0.5.67 - 2026-12-09
- The Local Signal (owner: "a 10 or 20 second micro article with the feel of a newspaper"): a short newspaper-style item on the home page and /news, written from the outage archive each day - the ZIP and county with the most outage hours, then Montgomery County's own line - and one dated, sourced line on the Public Service Commission's role (reliability standards, rate decisions). About 85 words; numbers and context only.
## 0.5.66 - 2026-12-09
- Search (owner: "start with #1" - organic traffic): titles read like the searches people make during an outage - "Germantown, MD 20874 power outage now", "Montgomery County, MD power outages now". Descriptions keep the live status first, then say what the page offers and, where service areas are clear (Montgomery, Frederick, Prince George's), the power companies. New town pages (/town/<slug>) for the 23 towns the State's ZIP names give more than one ZIP (Silver Spring, Gaithersburg, Germantown, Bethesda, Rockville and more): every ZIP's count on one page, each linked. ZIP pages link to their town, county pages list their towns, the sitemap lists the town pages.
## 0.5.65 - 2026-12-09
- Real page views (the owner's rule, agreed Dec 9): a page view counts only when the browser itself says the page was shown for 2 seconds (/api/seen, sent by a small script added to every logged page - the page's kind and place, nothing about the visitor). Something that only fetches pages never sends it, so scrapers with a browser label no longer count as people. /stats: by_hour, by_page, real_questions, top counties, Be ready by county and HOA card views now come from those signals (agents and the API are still counted by their requests, and a person's agent reading a page still counts); pages_fetched keeps the old page-fetch count for comparison; seen_start is the first day. Signals from other sites or with nonsense are dropped; signals faster than a person are automatic.
## 0.5.64 - 2026-12-09
- Quote form: optional details an installer needs, from short lists (what to back up, home type, own or rent, fuel at the house, when) - never free text, never health; tighter spacing with the details two across; the intro says "a licensed professional serving your county will be in touch" (the consent box still says who gets it); "Remove my request" without "(keep this link)". The whole-home tile's Get a quote button lines up with its neighbor's ("Free, no obligation" under it).
## 0.5.63 - 2026-12-09
- Whole-home backup quote requests (the owner's rule, agreed Dec 9): a "Get a quote" button on the whole-home tile opens a short form on the Be ready page - name, how to reach you (email, call or text) and a required box: "Share my request with one licensed installer serving my county, who may contact me the way I picked. Local Signals will tell me the installer's name first." Requests are kept 90 days, then deleted (hourly), and each sender gets a link to remove theirs. Not shown while the ZIP is out. /stats counts them by county; the owner's list is /quote/list (same key as /stats). The site's privacy line now says "...or ask for a quote."
## 0.5.62 - 2026-12-09
- County sponsor spots: the Be ready whole-home tile can show one installer per county (SPONSORS in products.js), only to visitors from that county's ZIPs, labeled Sponsored, with Call and Visit their site; their clicks count as sponsor-<county>-call / -site. None yet. Be ready views are logged with the county, and /stats lists `ready_by_county`.
## 0.5.61 - 2026-12-09
- Put Local Signals on your site: a gallery of four looks (Plain, Slate centered, Bold frame, Classic), each a live preview with "Use this look", plus a box for the host's own card title; the copy box follows the pick. Previews (?preview=1) aren't counted as card views.
## 0.5.60 - 2026-12-09
- The card: on a calm day, tapping "Out at your home? Report it" shows the utilities in its place instead of a floating box that covered the lines below it. The checked time no longer splits across two lines.
## 0.5.59 - 2026-12-09
- The HOA / embed card is redesigned: one big status (green "Power is ON", amber "A few homes out nearby", red "Power is OUT nearby" with the count), titled with the town or the host's own name - no "ZIP" anywhere. When homes are out it lists the county's utilities to tap and call (Montgomery: Pepco, Potomac Edison, BGE; elsewhere a link to the place's page); on a calm day "Out at your home? Report it" sits in the small print. One tip picked for the moment: fridge time during an outage, staying warm safely on a freezing night, charging up before a storm warning, or how long outages here usually last with a Plan for it link. The small print gives the record and when it was checked. Embed code is now 210 px tall.
## 0.5.58 - 2026-12-08
- Product links ready for the makers' own affiliate programs: each product names its store, the button says "See on Amazon" or "Order from EcoFlow" to match, a general line ("Links marked Paid link can earn Local Signals a commission, at no cost to you.") always shows, and Amazon's statement only while an Amazon link is on the page. Nothing visible changes yet - all links are still Amazon.
## 0.5.57 - 2026-12-08
- Be ready lineup: the Jackery Explorer 300 is gone; the Anker SOLIX C1000 Gen 2 is now the small power station, the EcoFlow DELTA 3 Max the medium, and the EcoFlow TITAN 5000 Classic (5,018 Wh, 4,000 W, 4 wall outlets, about 100 lb, adds batteries up to 30 kWh, 120 V only) the large. Each size takes the drawing one size up; the solar one goes to the TITAN. "20 ft away" stays on one line in the gas tile.
## 0.5.56 - 2026-12-08
- Be ready: the gas tile says its safety line once, in red ("Outdoors only, 20 ft away."); the reason no longer repeats it or the hours per tank. The length and keep-running choices now look like the tile buttons (navy outline, square-ish corners, filled when picked) instead of grey pills. Every reason ends with a period.
## 0.5.55 - 2026-12-08
- HOA cards: each ZIP card's views are counted per ZIP, and taps from a card to its ZIP page carry ?ref=card-<zip>; /stats lists both (`cards`, `card_taps`).
- Be ready: the gas generator tile is shorter on phones - "Champion 4000W", "About 10 h a tank", "Outdoors, 20 ft away." (the full safety advice stays in the reason on wider screens).
## 0.5.54 - 2026-12-08
- Visitor counts: a visitor loading more than 30 pages or API answers in 10 minutes is logged as automatic from then on, and /stats counts those apart (`automatic`). Told apart by a hash of address, browser and day kept only as an edge counter for those minutes - never in the database. Why: on Dec 7 something calling itself a plain browser walked every county and history page at 4 AM and 10 PM (about 1,800 views), which counted as visitors.
## 0.5.53 - 2026-12-08
- Be ready tiles: livelier drawings, same style for all six - navy outline, light-blue fill, white details, amber for power (bolts, the sun over the solar panel, the fuel drop) - and larger (52 px on phones, 64 px wider).
## 0.5.52 - 2026-12-08
- Be ready: more room above and below the "longest outage" box with Plan for that (20 px above, 24 px below, was 10 and 12).
## 0.5.51 - 2026-12-08
- Be ready tiles: the Amazon buttons of side-by-side tiles sit at the same height (the link row is pushed to each tile's bottom; a more specific paragraph margin had been overriding it).
## 0.5.50 - 2026-12-08
- Be ready tiles: the run line uses an en dash ("Runs about 8 h – covers your 2 h"), and a short last word of a product name stays with the one before it ("Gen 2" no longer leaves "2" alone on a line).
## 0.5.49 - 2026-12-08
- When the state's live outage feed fails (the owner saw every county "?" at 2:07 PM), pages use the last good copy, now kept 6 hours instead of 1; where this Cloudflare location has none, the latest stored reading from the archive (if under 6 hours old). Pages then say so: "The state's live outage feed isn't answering right now. Outage numbers here are from its last reading, <time>." A snapshot with a failed or stale outage feed is kept 10 seconds instead of a minute, so the page recovers as soon as the feed does.
## 0.5.48 - 2026-12-08
- Be ready tiles on phones: two side by side, each about a quarter of the screen (specs and reasons show on wider screens), so all six fit in a short scroll. A "Best fit: ..." line under the answer links down to the pick, and the size word matches it (a fridge needs a medium station even when the watt-hours fit a small one). The gas tile keeps "Outdoors only, 20 ft from the house." on phones.
## 0.5.47 - 2026-12-08
- Be ready: "Ways to keep power on" replaces "What fits" - six tiles with our own matching line drawings: power bank (Belkin UltraCharge 22K), small (Jackery Explorer 300), medium (Anker SOLIX C1000 Gen 2), large (EcoFlow DELTA 3 Max), gas inverter generator (Champion 4000-Watt, CO auto shutoff), and whole-home (ask an electrician, no product). Each shows how long it runs the picks; the best fit is marked with a filled "Order on Amazon" button. Paid link on each, no prices, hidden during an outage. The Jackery Explorer 1000 v2 pick is replaced by the Anker as the medium.
## 0.5.46 - 2026-12-08
- Spaced dashes in page text show as en dashes ("Two taps – no need"): on the iPhone the plain hyphen drew tight to the next word. Scripts, styles and tags are untouched.
## 0.5.45 - 2026-12-08
- Faster pages: the live snapshot is kept at the edge for a minute, and each of the five sources gets 6 seconds - a slow or failed feed falls back to its last good copy (kept an hour) instead of holding the page. The owner saw about 30 seconds on a refresh; pages took 3-5 s each before.
## 0.5.44 - 2026-12-08
- Be ready: "What fits" - power stations that cover the answer, with how long each runs the picks and whether that covers the length chosen. Each marked Paid link, no prices, straight to Amazon, the Associates statement shown with them and on About. Hidden while the ZIP has an outage. Clicks counted by product id only.
## 0.5.43 - 2026-12-08
- Be ready: the ZIP's longest outage, said honestly ("most of this ZIP was back within 2 hours 45 min, but the last home waited about 32 hours") with a Plan for that button that picks the matching length; a "What to look for" list (enough Wh, 500 W for a fridge, LiFePO4, solar input). Typical length reads in hours and minutes.
## 0.5.42 - 2026-12-07
- The early note is one short line: "Early numbers, still settling."
## 0.5.41 - 2026-12-07
- No day counts that read as "just started": periods read "in recent weeks", then "the last N months", then "a year"; the early note says the numbers settle as more weeks are counted.
## 0.5.40 - 2026-12-07
- The card says its numbers cover the whole ZIP and gives the size of the biggest outage ("up to 26 customers out somewhere in that ZIP"), so a neighbor who wasn't out can see why.
## 0.5.39 - 2026-12-07
- The embeddable card leaves out the comparison with other ZIP codes until the record covers 90 days; a few weeks of data swings it too much.
## 0.5.38 - 2026-12-07
- Times read as hours and minutes everywhere ("3 h 45 min", not "3.75 h"); one formatter in src/hours.js.
- The embeddable card says "Recent weeks" while the record is under two months, then "Last N months", then "Past year". Opened on its own page, it has room at the edges.
## 0.5.37 - 2026-12-07
- The embeddable card can match its host site (the owner, for two HOA sites): ?title= &accent= &border= &bw= &radius= &align=center &font=condensed|serif|system &icon=1. A few homes out reads calmly on the card too; it counts significant outages.
## 0.5.36 - 2026-12-07
- /sitemap.xml for search engines on localsignals.org (every county and ZIP page and history page), named in robots.txt.
## 0.5.35 - 2026-12-07
- Support line: "independent and free" (the owner chose it over "free, run by one person"), in the footer and on About.
## 0.5.34 - 2026-12-07
- ZIP pages: the Lasted column doesn't wrap ("4.75 h", not "4.75 / h") - the history pages were fixed in 0.5.30.
## 0.5.33 - 2026-12-07
- Reliability counts only the hours an outage had a neighborhood-sized number out (the owner: "Yes") - not the days one home waited after the rest came back. Each stored outage keeps its full length for histories and records, plus its significant hours (big_hours). Migration: migrations_2026-12-07_big_hours.sql; the archive's outages are worked out again.
## 0.5.32 - 2026-12-07
- Pull to refresh needs a longer pull (the owner: "A bit short"). The Compare page says it ranks significant outages (it still said "any customers out").
## 0.5.31 - 2026-12-07
- Pull down to refresh in the Home Screen app (the owner). Only there - Safari already does it.
## 0.5.30 - 2026-12-07
- History pages: "Right now ... as of" showed 10:46 AM for a 3:46 PM reading (the State's time was read as UTC); fixed for ZIP and county. The reliability card says "significant" with the small ones apart, like the ZIP page; 10 hours and up in whole hours; the Lasted column doesn't wrap.
## 0.5.29 - 2026-12-07
- The food clock reads at a glance (the owner): two tiles, Fridge and Freezer, each with one big status - green while safe, amber near the end, red past it - and one short line.
- When a few homes were out before most of the ZIP went dark (one ZIP: 1 from 11:31 AM, 88 from 3:16 PM), the food clock, the estimate and "out since" count from when most went out ("Most of it out since about 3:16 PM; a few since 11:31 AM").
## 0.5.28 - 2026-12-07
- Reliability ranks only significant outages - 25 or more customers at the peak, the same line as alerts and the weekly episode (the owner: "Yes"). Smaller ones are counted apart ("plus 21 small outages"), stay in the history and records, and don't move the rank. Migration: migrations_2026-12-07_small.sql.
## 0.5.27 - 2026-12-07
- "How long it may last" adds "1 in N took over 8 h" only when long outages are rare - it said "usually over within 8.5 h; most took over 8 h". "Probably one home or one street" comes right after the count. Hours from 10 up are whole: "151 h", not "150.75 h".
## 0.5.26 - 2026-12-07
- ZIP pages with fewer than 25 customers out are calm: a grey "A few homes out" banner, "Probably one home or one street", and the food clock and staying-warm card folded under "If it's your home" (the owner: one customer got the full alarm). 25 and up are unchanged - the same line the alerts use.
- WSSC water: the site's own notices (a supplier portal login) no longer show as water notices.
## 0.5.25 - 2026-12-07
- "1 customer without power", not "1 customers".
## 0.5.24 - 2026-12-07
- Every ZIP code form lines up like the Records form (the owner: "I don't like the text input box and the button alignment"): the label above a full-width box, a full-width button. The style is shared by all forms now.
## 0.5.23 - 2026-12-07
- iPhone: a page opened from another Home Screen app's browser sheet no longer counts as the Local Signals app (it matched "standalone" but can't get notifications - a tester got "Notifications are off"). It now shows how to add the app to the Home Screen; the Back button follows the same check. "Notifications are off" now says where to turn them on.
## 0.5.22 - 2026-12-07
- Local Signals Weekly in three beats (the owner: "build the three beat"): the week in numbers (shorter), one thing to do (a seasonal demonstration with camera notes for the presenter - water shut-off, frozen pipes, CO alarm, fridge thermometer, garage door, breaker, GFCI, storm prep, sump pump, storm drain) and one good thing (a reassuring number from the archive, or thanks to the crews). With a storm warning out, a short storm version: what we know, what to do tonight, how long outages here usually last.
## 0.5.21 - 2026-12-07
- docs/SOP.md: how Local Signals is run - voice and tone, the weekly episode, keeping the site up. Its machine-checkable rules are tested on every page (test/test_style.mjs): no dash before a number, no alert threshold, the name Local Signals. The share sheet title said "Local Signal"; fixed.
## 0.5.20 - 2026-12-07
- Card labels read "Power: 508 of 391,132 customers..." with a colon, and "..., which is normal." - a dash before a number looked like a minus sign (the owner). The old app's moved note says "Tap Stop alerts below" (a tester asked whether "Stop your places" meant texts).
## 0.5.19 - 2026-12-07
- The Home Screen app opens on the home page, not Alerts (the owner: "every time I open it it starts on that page"), and is called just "Local Signals". Alerts still work from anywhere in it. Apps already installed from the old address keep starting on Alerts, where their moved note is.
## 0.5.18 - 2026-12-07
- A record opened on print.localsignals.org without dates stays there when it fills in the last 30 days (it went back to localsignals.org, inside the app).
## 0.5.17 - 2026-12-07
- A Back button in the Home Screen app (the owner: "Should we have some sort of back button?"), which has no browser bar. Only there, not on the home page, never printed; it goes home when there's nothing to go back to.
## 0.5.16 - 2026-12-07
- The reliability rank reads "Fewer outage hours than most Maryland ZIP codes: 65% had more" - a colon, so the number no longer looks negative (the owner: "The -65 looks like a negative").
## 0.5.15 - 2026-12-07
- The alerts ad and the alerts page no longer mention the 25-customer threshold (the owner: "Users don't need to know"). The rule itself is unchanged.
## 0.5.14 - 2026-12-07
- Be ready: anything that plugs into the wall now needs a power station - "a power bank" only for phones and a laptop (the owner saw a fridge sized as a power bank). With a fridge or freezer it says to pick at least 500 W of output, for the start-up draw.
## 0.5.13 - 2026-12-07
- The alerts app installed from the old workers.dev address says Local Signals has moved and how to reinstall it from localsignals.org (its links now open outside it).
## 0.5.12 - 2026-12-07
- Be ready: a backup power calculator at /ready (the owner: "Yes"). Two taps - how long (a ZIP page fills in that ZIP's typical outage) and what to keep running (typical averages built in) - give the battery size in plain words. Linked from ZIP pages and About. Notes on heaters and pumps, medical devices and carbon monoxide. No products or paid links yet.
## 0.5.11 - 2026-12-07
- iPhone Home Screen app: "Print or save as PDF" works. The app opens other addresses in a browser sheet with Share → Print (the owner noticed the Buy Me a Coffee link does), so the button opens the same record on print.localsignals.org, with a note: tap Share, then Print; X goes back. No more copy-the-link steps.
## 0.5.10 - 2026-12-07
- The Records form lines up on a phone (the owner: "I don't like the way the alignment looks"): labels above full-width boxes of one height, From and To side by side, "Choose a county", a full-width button.
## 0.5.9 - 2026-12-07
- A quiet "Support Local Signals" link (Buy Me a Coffee) in the footer and a Support section on the About page. No pop-ups; the payment happens on Buy Me a Coffee, never here.
## 0.5.8 - 2026-12-07
- Renamed Local Signals, at https://localsignals.org (the owner: "go local signals" - the name now matches the address). localsignalmd.org, localsignalmd.com and the www names forward to it; the old workers.dev address works as in 0.5.7. Local Signal Weekly is now Local Signals Weekly.
## 0.5.7 - 2026-12-07
- Local Signal has its own address: https://localsignalmd.org (localsignalmd.com and the www names forward to it). Pages on the old workers.dev address forward there; its MCP endpoint, JSON API and alerts keep working as they are, so apps already using them don't break. Links, previews and the weekly script use the new address.
## 0.5.6 - 2026-12-06
- Printable outage records are easier to find (the owner found them hard to): "Records" in the top menu ("About & sources" is now "About", so the menu fits a phone on one line), a "record" link on each outage in the recent-outages tables, and a "Need proof of an outage?" card near the top of the history pages.
## 0.5.5 - 2026-12-06
- iPhone Home Screen app: "Print or save as PDF" no longer opens anything (opening the record got trapped inside the app). It shows how: Copy link, open Safari, paste, Share → Print - with Copy link and Share buttons.
## 0.5.4 - 2026-12-06
- Local Signal Weekly's script, made relatable (the owner's edits): "homes and businesses" instead of customers; "Maryland homes and businesses had 159 significant power outages" (no "25 or more" line); "That's down from the prior week's 414."; "about" for every rounded number; long outages as "about 48 hours - two full days"; place names from the State's own ZIP list (Towson, not the Census's Eudowood); a "what it means for you" line for power and water; "Charge your phones and power banks before the storm."
## 0.5.3 - 2026-12-06
- The history pages' recent outages leave off this year ("Dec 4, 11:31 AM"), so the table fits a phone; other years still show theirs.
## 0.5.2 - 2026-12-06
- The stdio MCP server starts again when run straight from git without installing packages (Glama's build): the QR code library loads only when a printable record is made.
## 0.5.1 - 2026-12-06
- Renamed: LocalSig is now **Local Signal** - the header, page titles, link previews, the home-screen app name, the About and agents pages, llms.txt, and the MCP server's title. The address, the MCP server id ("localsig") and the API stay the same, so existing links, alerts and agent setups keep working.
## 0.5.0 - 2026-12-06
- The weekly show is "Local Signal Weekly", and its script reads the way it's said aloud (the owner's marked-up printout): ordinal dates ("December 3rd"), big numbers rounded ("nearly 29,000"), hours in words ("47 and three-quarter hours"), the week before in its own sentence ("The week before, there were 414."), place before ZIP, no "Water:" or "Coming up:" read out, and the Potomac line explained (most tap water comes from the river; when it hits its coldest point, old mains crack more).
## 0.4.9 - 2026-12-06
- LocalSig Weekly's script comes in beats - open, power, water, coming up, close - one sentence a line (it was one paragraph, hard to read on camera). The /weekly transcripts keep the same breaks.
## 0.4.8 - 2026-12-06
- /weekly: LocalSig Weekly's page - each episode newest first, with its script as the transcript and a Share button. A YouTube episode shows a play card; nothing loads from YouTube until it's tapped, then the privacy-enhanced player (youtube-nocookie). Other sites' videos are plain links.
- The owner publishes an episode with the stats key (/weekly/publish), from Morty.
## 0.4.7 - 2026-12-06
- LocalSig Weekly: an owner-only /weekly/script writes a 60-second script for a short video report from the week's numbers - neighborhood-size outages (25+ in a ZIP) against the week before, the statewide worst moment, the longest and largest, the county with the most, water main breaks, the Potomac, and the days ahead. Numbers and context only.
- Visits from a link with ?ref=weekly are counted on their own (the name only), so the owner can see whether the videos bring people.
## 0.4.6 - 2026-12-06
- Alerts: a ZIP code counts as out at 25 or more customers (it was any customer - one house's problem, most days). Under 25 again: "Mostly back - N still out". Counties unchanged.
- One card on the ZIP page, chosen by the situation: a one-tap question ("Did this page help?" during or just after an outage; "What brought you here today?" otherwise) or a house ad for LocalSig's own features (alerts; a printable record after an outage) - never both, never anyone else's ads. A phone sees each question once; a tap says thank you. Kept: the answer, the question, the page, the ZIP's first 3 digits and the time - never who answered. Answers on the owner's /stats.
## 0.4.5 - 2026-12-06
- The reliability rank said plainly either way: "More outage hours than most Maryland ZIP codes - only 20% had more" (it read "Fewer outage hours than 20% of Maryland ZIP codes", which sounded like good news for one of the worse ZIPs). "Fewer ... than most" and "About the middle" for the rest; agents' text too.
- The reliability card says it is worked out once a day with likely stale reports left out, so it can differ a little from the live history numbers.
## 0.4.4 - 2026-12-06
- An outage whose count spiked and then stayed low reads "1,400 at peak; 1 for most of it" instead of "1,400 (mostly 1)", which a tester read as 1,400 homes out the whole time.
- Alerts on iPhone: the steps say to open the page in Safari first (other iPhone browsers vary in adding sites to the Home Screen).
## 0.4.3 - 2026-12-06
- Printed outage records, for the people who receive them (insurers, landlords, employers, the PSC):
  - a QR code back to the live record, so anyone holding the paper can check its number and fingerprint;
  - a fill-in box (name, address, power company and outage report number, what happened) - printed blank, nothing stored; the outage report number ties a ZIP-wide record to one address;
  - each outage links to a record of just its day(s), for a claim about one outage;
  - a record that includes today links to the same record through yesterday, whose fingerprint stays fixed;
  - cleaner pages: the site footer stays off the paper and the summary can break across pages (page 1 had been half empty).
- New dependency: qrcode-generator (MIT).
## 0.4.2 - 2026-12-06
- Outage records whose dates start before LocalSig's archive (Nov 12, 2026) say so on their own line, instead of counting those days as a gap; coverage counts from the archive's first reading (a printed record had read "82.8%" and "1, 120.5 h" of gaps for an archive with 99.7% of its readings).
- "1 gap, 120.5 h in all" rather than "1, 120.5 h"; the citation's dates read "Nov 7 to Dec 6, 2026".
## 0.4.1 - 2026-12-06
- iPhone home-screen app: "Print or save as PDF" on an outage record did nothing (the app can't print) - it now opens the record in Safari with the Share > Print steps shown. The CSV and JSON links open in Safari too, instead of over the app with no way back.
## 0.4.0 - 2026-12-06
- Staying warm: during an outage in cold weather (November-March, or a forecast low of 50°F or less), the ZIP page shows tonight's low for the county and the steps that matter - carbon monoxide first (never a generator, grill or camp stove indoors; generators 20 feet from doors, windows and vents), no heating with the oven, one warm room, dripping faucets in a hard freeze, 211 for warming centers.
- AI agents get the same: during an outage, get_zip and /api/zip add outage_help - how long outages like it lasted, the food clock, and the cold-weather steps with tonight's low.
- The forecast recording now keeps each county's overnight low (forecast_day.low_f).
## 0.3.9 - 2026-12-06
- Food clock: during an outage the ZIP page counts down the CDC/USDA food-safety times from when the outage began - fridge about 4 hours, full freezer about 48 (24 half full) - and says what to throw out once they pass.
- The power company list says its map also shows the restoration estimate for your address.
## 0.3.8 - 2026-12-06
- A Share button on ZIP, county and outage-record pages: the phone's own share sheet (Messages, WhatsApp, email), or copy the link on a computer, with the current status filled in ("Power's out in ZIP ...: N customers ..."). No social-network buttons or trackers.
- Link previews: each page tells messaging apps its own status (og:title, og:description), so a pasted link shows what's happening before anyone taps.
## 0.3.7 - 2026-12-06
- "How long it may last": during an outage, the ZIP page shows how long past outages lasted that were of similar size, had already lasted as long, and began while the county had a similar share of customers out - "usually over within X h; 1 in N took over 8 h (based on M)". The ZIP's own outages first, then Maryland-wide; nothing is shown under 20 matches.
- Each ZIP outage now records how busy its county was when it began (outage_event.busy).
- Forecast recording: each county's National Weather Service forecast (strongest gust, ice, snow) for today and the next 2 days, every 6 hours (forecast_day). Not shown yet - it's for measuring each ZIP's storm odds once the archive holds a winter of storms.
## 0.3.6 - 2026-12-06
- An embeddable power card for other sites (HOA pages, newsletters, local news): /widget/<ZIP> shows whether the power is out there right now and how reliable it has been; /embed previews it and hands out the code. Linked from every page's footer.
## 0.3.5 - 2026-12-06
- Dates people read now say "Nov 12" instead of 2026-11-12: the 30-day chart's ends and hover text, the outage record's tab title, and the summaries AI agents read out. The JSON API keeps yyyy-mm-dd for programs.
## 0.3.4 - 2026-12-06
- The "early" reliability note now says what is early: LocalSig has only been recording for N days, and the numbers get fairer after 6 months, once storms and every season are counted. The stale-report line says why those outages are left out (a tester couldn't tell what "it" meant).
## 0.3.3 - 2026-12-06
- The ZIP page's short list of recent outages says it's the latest few, with a link to all of them in the outage history (a tester read the two pages as disagreeing).
- Home page and listing: "Maryland only: power outages, weather alerts, water notices, and grid alerts for any ZIP code or county – and what to do about each." (a tester's wording).

## 0.3.2 - 2026-12-06
- Outage lengths are rounded the same way everywhere: to the nearest quarter hour (readings come every 15 minutes), minutes under an hour. Before, a ZIP's page said a typical outage lasts "1.8 h" while its history page said "1.75 h", and some lengths showed stray seconds ("7.24 h").

## 0.3.1 - 2026-12-06
- Fix: the water main break heads-up didn't show on the Montgomery and Prince George's county pages (it did on their ZIP pages and in the MCP tools) - the county page checked a flag its county object doesn't carry. A test now checks the card appears, not only that it stays off other counties.

## 0.3.0 - 2026-12-06
- Water data for agents (MCP): in Montgomery and Prince George's, `get_signals` and `get_zip` add the water main breaks and leaks WSSC has open right now and, while it's fresh, the heads-up after the Potomac's new seasonal low (`water_open`, `water_heads_up`); `get_zip_history` and `get_county_history` add break and leak counts and the typical repair time (`water`). Tool descriptions say so. The local stdio server is unchanged (it has no archive).

## 0.2.9 - 2026-12-06
- Water main break heads-up: LocalSig reads the Potomac's water temperature near Washington, DC (USGS 01646500) every 6 hours. When a day's low beats the season's lowest since Oct 1, Montgomery and Prince George's county and ZIP pages say for 5 days that WSSC Water expects main breaks to rise a few days after, with the temperature, the date and what to do. LocalSig's own break records then track whether breaks rose in the week after each new low; once 3 are checked, the card says how often it held. Table `river_day` (migrations_2026-12-06_river.sql).

## 0.2.8 - 2026-12-06
- History pages say what's happening right now: when customers are out, ZIP and county history pages lead with "Right now: 387 customers out (3.4%)" from the live reading (filled in fresh on every visit - the cached page body never hides a current outage), and whether it's at the level the county history counts.
- Water main breaks: WSSC Water's public map of reported breaks and leaks is read every 30 minutes and kept - WSSC shows only what's open and about 4 weeks of finished repairs. Each work order keeps its ZIP code (read out of the address, or from its map point through the State's ZIP layer), kind (main break or leak), priority, and when it was reported, fixed and closed - never the address, names or account numbers. ZIP and county history pages (Montgomery and Prince George's) and `/api/history` show breaks and leaks, what's open now and the typical repair time. Table `water_wo` (migrations_2026-12-06_water.sql).

## 0.2.7 - 2026-12-06
- A tab icon: LocalSig's pulse mark in white on its navy (`/favicon.svg`, `/favicon.ico` 16/32/48, `/apple-touch-icon.png` for home screens), linked from every page.

## 0.2.6 - 2026-12-05
- ZIP outage charts show each day's own largest reading. Before, a long outage's peak was drawn on every day it spanned, so one hour at 1,481 customers looked like four days of it. Outage tables add how many were out for most of an outage when that's far below its peak ("1,481 (mostly 4)"); history JSON events carry `mostly`. Hours are unchanged - still exactly as the State's readings give them.

## 0.2.5 - 2026-12-05
- Visitor counts closer to real people: the owner's own browsers are counted apart (a link only the owner's assistant can make, from the stats key, sets an HttpOnly cookie on that browser; `/owner/forget` undoes it); unnamed bots (user agents or MCP client names with bot / crawl / spider / +http / livecheck / scanner / registry) count as crawlers, while agents acting for a person right now (ChatGPT-User, Claude-User, Perplexity-User, MistralAI-User) still count as real. `/stats` adds `owner_views`, `by_page`, `alert_subscribers` and `signups`. Still never who: no IPs, no accounts, no visitor cookies.

## 0.2.4 - 2026-12-05
- Possibly stale reports (owner's rule): an outage whose customer count stays exactly the same for 24 hours or more - often a utility's outage ticket left open - is marked "possibly a stale report". It's left out of reliability numbers and rankings, still shown in history, the ZIP page and records with that note (`possibly_stale` in record JSON), and never deleted. Stored outages carry `flat`, their longest run of the same count.

## 0.2.3 - 2026-12-05
- A map of Maryland's counties on the home page, shaded by the share of customers without power (one blue, light to dark; the notable 1% and major 5% levels are the two darkest steps; gray = the State's numbers couldn't be read). Each county links to its page; a legend under it; the table stays below. Outlines: US Census county boundaries via us-atlas 3 (ISC - docs/us-atlas-LICENSE.txt), drawn once into src/mdmap.js by scripts/make_mdmap.mjs (7 KB, no map service).

## 0.2.2 - 2026-12-05
- A ZIP index on the outage archive (`outage_zip (zip, ts_utc)`): one ZIP's readings without scanning every ZIP's. Outage records cover up to 92 days again.

## 0.2.1 - 2026-12-05
- Hit D1's free 5M rows-read day: ZIP rows are stored by time, so every ZIP page, ZIP history, county ZIP table and ZIP record read every ZIP's rows for its whole period (~360k rows a view). Now ZIP history and the county ZIP tables come from the stored outages (outage_event, updated hourly - daily it also refreshes reliability) plus at most about an hour of raw rows; a ZIP record covers at most 31 days until there's a ZIP index.
- Pages keep working when the database refuses reads: live status shows; history and records say the archive isn't available.
- `robots.txt` keeps crawlers off records, the API and MCP; links to records are `nofollow`.

## 0.2.0 - 2026-12-04
- A new look (owner's pick, "Civic"): Public Sans, one navy accent, plain sections and rules instead of cards everywhere, a wordmark, a footer with the data credit and the privacy line. The font is served by LocalSig itself (`/font/public-sans-v1.woff2`, SIL OFL - fonts/OFL.txt), so no font service sees visitors.
- The ZIP page is the hub (`/zip/21201` or `/zip?zip=21201`): a status banner, what to do, weather/water/grid, how reliable power has been and its Maryland rank, the last 30 days, and links to an outage record and alerts. A county typed in the ZIP box goes to the county page.
- The home page leads with "Is the power out?" and the ZIP-or-county box, then the counties.

## 0.1.9 - 2026-12-04
- Reliability for every Maryland ZIP code and county: outages, hours with an outage and the typical (median) length over the last 365 days (or since the archive began), ranked against the other ZIPs or counties ("fewer outage hours than 70% of Maryland ZIP codes"). No grades or blended score; marked early until 6 months of data. A card on each history page, a compare page (`/reliability`), JSON (`/api/reliability?zip=|county=`, and in `/api/history`), and in the agents' history answers. Worked out once a day from a new `outage_event` table (each outage once); `POST /reliability/rebuild` (owner key) rebuilds from the whole archive.

## 0.1.8 - 2026-12-04
- Power outage records (`/evidence/<zip>` and `/evidence/county/<name>`, `?from=YYYY-MM-DD&to=YYYY-MM-DD`, up to 92 days): a printable, citable record of what the State's outage feed reported - every outage, the readings LocalSig has and any gaps, the source and credit, a SHA-256 fingerprint of the exact readings (`&format=csv`, byte for byte), a ready-made citation and the record's limits (utility-reported, area-level, not an official certification). `&format=json` for programs; agent tool `get_outage_record`. One link per record: links without explicit dates redirect to them. History pages link their record.

## 0.1.7 - 2026-12-04
- Outage alerts by push (`/alerts`): pick up to 5 ZIP codes or counties; a notification when power goes out there, if it's still out after an hour, and when it's back. Checked every 15 minutes from the live feed (cron `*/15`). Standard Web Push (VAPID + aes128gcm, src/push.js) - free, no app, no texts; on iPhone, add LocalSig to the Home Screen first. Keeps only the phone's push subscription and the places picked (table alert_subs); "Stop alerts" deletes it; a subscription the push service reports gone is deleted.
- ZIP-to-county table stored as offsets (no ZIP codes written out); test data uses Baltimore ZIPs and example.com addresses.

## 0.1.6 - 2026-12-04
- Agent tools `get_zip_history` and `get_county_history` (MCP, hosted server only - they read the archive); llms.txt lists them and the history pages.
- A typical (median) outage length on ZIP and county history pages and in their JSON (`typical_hours`).
- Durations under an hour read as minutes ("20 min", not "0.3 h").
- County history lists the county's hardest-hit ZIP codes (hours with any customers out, most first, with place names) - a town spans several ZIPs. ZIP-to-county from the 2000 Census ZCTA data (src/zipcounty.js); place names from the State's outage layer where it has them.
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
