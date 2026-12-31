# Local Signals - how we run it

How the site is kept up, how each week's episode is made, and the voice everything is written in.
Every change to the site updates this page in the same commit. The rules marked **(tested)** are checked by
`test/test_style.mjs` (and the tests named next to them): a change that breaks one stops before it goes live.

## 1. Voice and tone

Local Signals is a calm, plain-spoken neighbor who reads the State's numbers so you don't have to.


## Selling rules (Dec 11, 2026, owner: "can you assure me that we aren't crossing a line by selling too closely to the main data?" -> "yes")
The line: the data serves the reader, never the sale. Every change is checked against these.
1. The answer comes first and complete: status, what to do, who to call, safety. Never shortened, moved or hidden for an offer; an offer only ever comes after it.
2. Free help before paid help: wherever backup power comes up, the free answer comes first - on Be ready, inside the assessment ("3. What's covered for free first", before the size and the picks), including when the free answer is "you don't need to buy this" (owner, Dec 12).
3. No pressure: no "act now", fear, countdowns or urgency in anything that sells.
4. Always labeled: every paid link says Paid link (and the Amazon associate note where Amazon links are used).
5. Money never touches the data: ranks, reliability, the news, the summaries and product order on data pages are never shaped by commission.
6. During an outage, status and safety come first on the page; the Be ready link and its picks stay available after them (owner, Dec 11: "people are mostly safe, are still getting the help, plus can start their research").
7. Say how the site is paid for: the About page's "How Local Signals is paid for".

Links (Dec 11, owner: "we should avoid amazon when possible"): a brand's own link through CJ comes first; Amazon only where no brand link
exists or the brand's pick is out of stock. The daily stock check (to come, once the CJ token is in) will order each tile's picks the same way (CJ picks, then Amazon). When a
brand approves deep links (EcoFlow, Jackery), its Amazon links are swapped for brand links.

- **Plain words.** "Homes and businesses", not "customers"; "about 48 hours - two full days", not "47.75 h".
  Round big numbers and say "about".
- **Numbers people can picture.** One comparison is better than three figures: "down from 414 the week before".
- **Impartial.** No place or utility is good or bad. Rankings say "more than most" or "fewer than most" with the
  share, never praise or blame. No opinions about utilities, officials or policy.
- **Something to do.** Every warning comes with an action: charge phones, find the water shut-off, check on a neighbor.
- **Calm in a storm.** Lead with what to do tonight. Say what's known and what isn't. Don't over-reassure, and don't
  dramatize. Use the archive calmly: "outages like this usually last about X hours here."
- **Never** (tested):
  - a dash right before a number - it reads as a minus sign ("Power - 508", "ZIP codes - 65%"). Use a colon or a comma.
  - the alert threshold (25 customers). It's a rule inside the site, not something people need to read.
  - the old names "LocalSig" or "Local Signal". The name is **Local Signals**; the address is **localsignals.org**.
  - how long Local Signals has been recording ("only 26 days", "days so far"). Say "recent weeks", then "the last N months",
    then "a year". Early numbers are marked early with one short line: "Early numbers, still settling." (`test_early_wording.mjs`).
    Printed records still give their exact dates - a record needs them.
- "Significant" outages are the ones the site ranks and reports in the weekly episode (the same line as alerts); smaller
  ones are "small outages, likely one home or one street" - counted, shown in histories and records, never ranked.
- Write " - " in page text as usual; pages show it as an en dash (" – ") because the plain hyphen drew tight to the next word
  on the iPhone (`test_style.mjs`).
- Card labels end in a colon: "**Power:** 508 of 391,132 customers..." (tested in `test_food_clock.mjs` and here).
- Product links, when there are any, say "Paid link" next to them, and never appear on outage records, rankings or
  in a storm (see the Be ready page). A power bank is never suggested for anything that plugs into the wall (`test_ready.mjs`).

**Place names (Dec 11, 2026, owner):** ZIP 20874 is Germantown (the Census list said Darnestown). Fix a name people don't use in `src/zipcounty.js`, with a comment.

**Finding and exploring ZIPs (Dec 11, 2026, owner, from his wife's first visit):** the home page has a big ZIP box under the map (people look below the map, not up at the header). Each ZIP page lists four other ZIPs in its county ("a few is fine" - the search should still matter) (closest by number - not true distance) with their status now (power on / a few out / N out - never the alert threshold), then a "Check another ZIP code" box. Both sit below the outage status and help. Each box sends `from=` (header, box-home, box-zip); the owner stats' `searches` counts them (Dec 12) - read it a few days on to see if the home box fixed the drop-off from the map.

**Weekly episode links (Dec 11, 2026, owner: "yes add them"):** footer "Weekly episode" on every page; home and county pages show "This week in Maryland outages" for 8 days after the newest episode's date, below the outage status.

**Alerts page (Dec 12, 2026, owner):** benefit first, a sample of what arrives (keep it in the real wording from src/alerts.js), who it's for, one place box with [Phone notification] [Email]. A browser that can't do phone alerts gets plain words and email. Frost is a closed section at the bottom ("For gardeners"); /alerts#frost opens it.

**ZIP page status, Dec 12, 2026 (owner):** no "as of" time during an outage (the page says "Out since"; agents and the API keep the as-of); the ZIP heading (`h1.zh`, 34 px) and status (`.zs`: capital-letter bar, "Power is on" headline, 48 px count) use the report card's type - the rest of the site keeps its mix.
**"Too many outages?" button (Dec 12, 2026, owner):** on the report card only for 3+ significant outages or the worse third for outage hours (the first 30 days: 172 of 478 ZIPs had 3+). The guide stays reachable from "Out at your home?". Card buttons never break their words (`white-space:nowrap`).
**Be ready lineup (Dec 12, 2026, owner):** power bank, mini (Jackery Explorer 300, 292 Wh, can't start a fridge), small (Explorer 1000 v2, fridge answers), medium, large, gas, whole-home. Whole product cards are tappable (the button's link stretched over the card; extra links sit above it). Strings in the calculator's script: escape apostrophes - a test checks the script parses.

**Match card (Dec 14, 2026, owner: "looks amateur"):** step 4 shows the best fit as one clean card: a "Best match for your plan" pill, icon beside the name, four labeled specs (`statsHtml`), plain green checks, and a full-width button in the link color. Keep it neutral: no colored bands or tinted boxes.

**Weekly episode on the home page (Dec 12, 2026, owner):** `weeklyCardHtml` (episodes.js) below the county list whenever the newest episode has a video; tap to play, never autostart; "Past episodes" -> /weekly.

**Electricity prices analysis (Dec 12, 2026, owner):** `src/price_watch.js`. Numbers and "Notable this month" come from the EIA rows automatically. `EVENTS` is the hand-kept, sourced list of dated things that move bills (PJM auctions, rate decisions); June 1 / Oct 1 supply resets are added by code. Keep at least two events ahead - `test_price_watch.mjs` prints a NOTE when they run low. When an event passes, it moves to "What already happened" by itself. The analysis carries no paid links (selling rule 1); a solar quote partner would go below it, labeled.

**Power map colors (Dec 12, 2026, owner):** green (power on) -> yellow -> orange -> red-orange -> deep red (`SHADES` in worker.js). Never color alone: the steps darken as they worsen and every map has its legend.

**Frost map colors (Dec 12, 2026, owner):** ice for frost possible and freeze, deep orange for hard freeze (pipes), soft green #8fcf9c for no frost (owner, Dec 12: "make them green"; videos #5aa66b) (`COLD_STEPS` in layers.js; a CSS fill so it follows dark mode).

**Dark mode (Dec 12, 2026, owner):** write page colors as the variables (`var(--bg)`, `--ink`, `--mute`, `--soft`, `--line`, `--link`, `--band`, `--okbg`/`--warnbg`/`--badbg`, `--tint`), not hex - a hex white or near-black shows as a bright box or invisible text in dark. Navy button fills (#1a4480/#162e51) with white text are fine in both. Check a new page with Dark picked in the footer.

**Outage steps card (Dec 12, 2026, owner):** `src/home_steps.js` - shown on a ZIP page whenever anyone is out; `open` at 25+ (SIGNIFICANT). Companies from `POWER_BY_COUNTY` + `lineOf`, maps from `UTILITIES`. Food times from the same `since` as before (outage_help). Share text = the page's live line + the steps; Local Signals never sends it - the reader's phone does. The river card moves into "Also near you" during an outage.

**"Out at your home?" guide (Dec 12, 2026, owner):** `/help/just-me?zip=` - same standard as Too many outages?: the ZIP's power companies, a path to Too many outages? for repeat outages, Be ready box after the steps (`rightsAd` takes its own title/text). Roomy steps: `<ol class="steps roomy">`.

**ZIP link-preview picture (Dec 12, 2026, owner):** `/og/zip/NNNNN.png` - `src/zipsvg.js` draws it (text placed by hand: the renderer doesn't wrap, so keep lines short), `src/ogpng.js` makes the PNG (resvg-wasm, about 1 MB of the Worker; fonts via the `**/*.ttf` Data rule in wrangler.toml). Check a change by opening the PNG URL; Messages caches previews per URL, hence the 30-minute `?v=`.

**ZIP streak and report card (Dec 12, 2026, owner):** `src/zipcard.js`. Streak = days since the last significant (25+) outage that isn't a stale report; record = the longest gap since the archive's first reading, so it grows with the archive. During an outage of 25+ the streak shows 0 and the card moves below What to do. Neighbor bars use `nearPick` - the same 4 ZIPs as the tiles. Data rides in the ZIP page's 15-minute cache (`__zip_more`).

**Email sign-ups (Dec 12, 2026, owner: best practices):** one answer for everyone ("Check your email..." - never "already signed up"); a confirmed address's change waits for the link in its own email; every alert email says why, lists the places, links to change and stop; stop is a button page plus the RFC 8058 one-click POST. Alert emails never carry a product pick (that would make them commercial mail).

**Free ways (Dec 11, 2026, owner: "yes"):** the Be ready free box is personal when there's a ZIP (`src/free_ways.js`): the county's power companies and outage lines (Office of People's Counsel list; re-check yearly), the fridge line set against the ZIP's typical outage, tonight's low with the county's warming line, pipes on a hard-freeze night (28°F or colder), the medical guide. It always comes before any paid pick.

**ZIP page during an outage (Dec 11, 2026, owner):** "Out at your home?" (to the is-it-just-me guide) shows only when nothing is out in that ZIP or town. "How long it may last" is one sentence ("based on previous outages of this kind, the data suggests it will be over within X of starting") plus "A guide from past outages, not a promise." The counts behind it stay in the agents' text and the API.

**Too many outages? page (Dec 11, 2026, owner):** three steps, then a box (15px above it), "Make the next outage easier" / "Plan for the next one" (a light navy band: drawing, words, solid button in a row; stacked on a phone), sending people to Be ready, where the free ways come first and the calculator finds the right size. No product or paid link on the page itself (`test_selling.mjs`). From a ZIP page (`/help/rights?zip=`), it leads with that ZIP's outages and hours (rankText - impartial), lists the county's power companies, links its printable record directly, and the box opens `/ready?zip=`. The box no longer says the free ways come first (owner) - Be ready shows it.

**Affiliate networks (Dec 11, 2026):** CJ (Bluetti, Jackery), Impact (Anker, Home Depot, Lowe's), Awin (EcoFlow). Impact owns-the-site proof is a meta tag plus comment in the page head (`src/worker.js`). Never add a network's tracking or link-rewriting script; links are added by hand on Be ready, under the rules above.

## 1b. Where to share an outage (Dec 14, 2026, owner: "keep these urls and post copy to be prepared")

Share only during a real event, say it's the owner's site, link the county or ZIP page people need, never paid links.

**Southern Maryland (Calvert, St. Mary's, Charles)**
- Forum: Southern Maryland Community Forums, "Life in Southern Maryland" (major events and emergencies fit; no politics, nothing general). Rules: https://forums.somd.com/threads/readme-now-important-information-on-posting-in-the-life-in-so-md-forum.343098/ . Not the PSA forum (non-profits, churches, schools, government only). Owner's account made Dec 14 - post a couple of ordinary replies before any link; best as a reply in an existing storm/outage thread.
- News tip (no account): TheBayNet (thebaynet.com) - its tip text line and email are on its site. Sent once Dec 14 (Calvert, ~720 out).
- Pages: https://localsignals.org/county/calvert · https://localsignals.org/county/st-marys · https://localsignals.org/county/charles

Forum post (title, then body):
> **Live power outage counts for Calvert, St. Mary's and Charles (free)**
> I built a free site that shows how many homes are out by county and ZIP, updated every 15 minutes from the utilities: localsignals.org/county/calvert (also /county/st-marys, /county/charles). No sign-up. For restore times, check SMECO's or BGE's outage map.

Short reply in an outage thread:
> Live count by ZIP, updated every 15 minutes (my free site, no sign-up): localsignals.org/county/calvert

News tip email - subject: "Tip: about [N] [County] homes without power tonight"; body: the count and time, "also showing on PowerOutage.us" when it is, the county page link, "It's my site: no sign-up and no ads on the outage pages."

Check the count on the page and on PowerOutage.us before posting - they can differ (Dec 14: Caroline 782 vs 161).

## 2. The weekly episode (Local Signals Weekly)

About 90 seconds, published Sunday evening or Monday morning.

**Format**
1. **The week in numbers (about 30 seconds):** 3 or 4 figures that matter - outages and how that compares,
   the worst moment, the longest, water main breaks.
2. **One thing to do (30-45 seconds):** a short demonstration that fits the season - find and shut the main water
   valve, drip a faucet on freezing nights, test the CO alarm, open the garage door by hand, reset a breaker or a
   GFCI outlet. Never open an electrical panel's cover or turn gas back on on camera; show where the gas shut-off
   is and say only the gas company turns it back on.
3. **One good thing (about 15 seconds):** a reassuring number from the archive ("9 in 10 outages here were back
   within 3 hours"), thanks to the crews who worked overnight, or a neighbor helping a neighbor.

**Captioned episodes (Dec 11, owner: "i'd like to use my own footage. otherwise proceed").** No presenter or voice: news-style
captions over our own data visuals (number cards, the frost or outage map), the owner's own phone clips for the "one thing to
do" steps, and a soft pad made in code (`video/pad.py` - no license). Written for the ear even on screen: one idea per line,
20 words or fewer, present tense, the source on every data screen. `video/build.py` draws the scenes from the week's numbers,
`video/clips.py` cuts the owner's clips in full screen with the lower third (people's faces and personal photos framed out),
1920x1080 30 fps, joined with -c copy. The owner reviews every episode, uploads it, then Morty `weekly published <link>`.
First one: Dec 11, 2026 (https://youtu.be/-ImMaEfvw_0).
**One command (Dec 11, owner: "yes").** In Morty: `weekly video`. It takes the week's numbers and the frost lows,
`video/weekly_video.py` makes the episode in about a minute and puts it in Movies › Accessible Folder as
"Local Signals Weekly - Maryland outages, <dates>.mp4"; `weekly video status` says when it's ready. The on-screen text is saved
as the week's script, so `weekly published <link>` posts a matching transcript. A hard freeze in the forecast picks the four freeze
steps; otherwise the script's own demo, one idea a line. **Clips:** name them `1 …`, `2 …` in step order (otherwise the newest
from the last week go in filming order); a step without a clip gets a text card. Fonts: Inter (SIL OFL, `video/fonts`).
The owner watches every episode before uploading - faces and personal photos are his call, framed out where he wants.

**Storm week:** a shorter episode (about 45 seconds) the evening before - what to do tonight, what's known and
unknown, how long outages like this usually last here.

**Steps**
1. Ask Morty: `weekly script`. It writes the week's script from the archive in the three beats, picks the week's demo
   (the season's list, or getting ready when a storm is in the forecast, or freeze protection in a hard freeze) and lists
   what to film for it. When a storm warning is out it writes the short storm version instead.
2. Record it (tips below) and put the video file in the owner's **Movies** folder.
3. Ask Claude to edit it: cut the stumbles, add the intro card, the localsignals.org panel, the number cards and
   the end card (widescreen, presenter on the left, numbers on the right - so YouTube captions never cover them).
4. Watch the edit all the way through. Check every number card against what was said.
5. Upload to YouTube. Title: `Local Signals Weekly · Maryland outages, <dates>`. Description: one line on what it
   covers, then `https://localsignals.org/?ref=weekly` and `https://buymeacoffee.com/localsignals`.
   Not made for kids. Unlisted to check it, then Public.
6. Tell Morty: `weekly published <YouTube link>`. The episode appears on localsignals.org/weekly. Publishing again
   on the same day replaces that day's episode.
7. Share the episode link. Visits from it show as "from the weekly link" in `localsig counts`.

**Recording tips**
- Phone upright, at eye level, a little above the shoulders; light in front of the presenter, not behind.
- Read from the script. After a stumble, pause two seconds and start the sentence again - the pause makes it easy
  to cut. Don't apologize on camera; the edit takes care of it.
- Say the name and address the way viewers will type them: "Local Signals, at local signals dot org".
- Stop recording before the chat afterward.

**Shots match steps (Dec 12, 2026, owner):** in `src/weekly.js` DEMOS, `film[i]` is the shot for spoken step i+1 (clip 1 = step 1). Never more shots than steps and no "Optional" shots, or a clip gets the wrong caption (`test_demos_match.mjs`). A long title shrinks to fit the screen.

## 2b. The daily Short (Dec 12, 2026, owner: "make it relevant and important to the watchers")
A vertical video of about 30 seconds each morning, made by Morty from `/daily/data` (`src/daily.js`, `video/daily_short.py`).
- **It opens with what matters most today**, in this order: power out right now (1,000+ statewide or 1% of a county), a storm warning,
  a hard freeze tonight, gusts of 40 mph or more, freezing in 3+ counties - otherwise the last day's count against a usual day.
- Then: right now, the last 24 hours (compared with the 7 days before, and the longest outage), tonight's map, one thing to do, the site.
- **The tip follows the opener:** thousands out -> is the food safe; storm warning or wind -> get ready; hard freeze -> pipes; otherwise it rotates daily.
- **Right now** under 500 out reads "Power is on for nearly all of Maryland", with the count kept small.
- **Clips:** the owner's clips for a tip live in `Accessible Folder/tips/<tip id>/1 ..., 2 ...` (ids: shutoff, drip, co, fridge, garage,
  breaker, gfci, charge, sump, drain). Without them the steps are text cards. Same rules as the weekly: shots match steps.
- An amber bar along the bottom fills as it plays (how much is left), drawn into the video itself.
- The link is `?ref=daily` so visits from the Shorts are counted. Never the alert threshold; same impartial wording.

**On the site (Dec 12):** Morty's `daily published <link>` puts today's Short under the home page's ZIP box for 36 hours as a slim card (headline + Watch); Watch opens it centered over the page (nothing from YouTube before). The home map names every county (`COUNTY_LABELS` in worker.js - nudge a name there if it sits badly).

**Clip library (Dec 12, 2026, owner):** Accessible Folder/library holds every clip. The owner names them action, subject, place ("reset gfci upstairs bathroom"); a clip is matched by the words in its name (`SHOT_WORDS` in video/weekly_video.py - add words there when a name doesn't match), or `<tip> <shot> anything`. Tips and shots
(`DEMOS.shots` in src/weekly.js; the weekly's hard-freeze steps add `spigot drain`): shutoff valve/turn/show, drip faucet/cabinet,
co test, fridge thermometer/reading, garage cord/lift, breaker door/switch, gfci reset/lamp, charge phones/bottles/flashlight,
sump pour/pump, drain rake. Several takes of one shot rotate by day. A new tip gets one-word shot names, one per film shot.

## 3. Keeping the site up

- **How changes go out.** Claude writes the change and its tests, then a file in Morty's `queue` folder that calls
  Morty's `scripts\ship.py localsig` (since Dec 8). Morty's `.\do` runs it on its own: tests first, then commit
  (the message from a file, with a Why: line), publish (`wrangler deploy`, tried twice) and a live check of the page.
  Each step prints an `AT` line in `logs\terminal.log` (`AT tests ok`, `AT commit ok`, `AT deploy ok`, `AT live ok`,
  `AT shipped`). The first failure prints `STOPPED`; the file stays in the queue and runs again, skipping a commit it
  already made. Nothing is published when tests or the commit fail.
- **"check".** Asking Claude to check reads those `AT` lines and says what went live and what didn't.
- **GitHub "All jobs have failed" email.** The public repository runs the same tests on every push. One failure
  followed by passing pushes is usually code pushed a few minutes before its tests. A second failure in a row is
  real: forward the email.
- **Addresses.** localsignals.org is the main address. localsignalmd.org, localsignalmd.com and the www names forward
  to it. print.localsignals.org shows records only, so the iPhone app can print. The old workers.dev address forwards
  its pages but keeps its MCP endpoint, API and alerts working for apps that already use them.
- **MCP Registry.** After `server.json` changes: `C:\Projects\localbit\tools\mcp-publisher.exe login github`,
  then `...mcp-publisher.exe publish` from the Local Signals folder, right away (the sign-in lasts only minutes).
  The description must be 100 characters or fewer.
- **Glama.** After a release worth listing: in Glama, open the server, check the latest commit, build, then publish.
- **Home Screen app.** Add it from localsignals.org in Safari (Share, Add to Home Screen). It opens on the home page
  and has its own Back button. Print opens the record in a browser sheet: Share, then Print.
- **HOA and partner sites.** The card at `/widget/<ZIP>` can match a host site: `?title=Power in <Community>`,
  `&accent=` and `&border=` (6-digit hex, no #), `&bw=` border width, `&radius=` corner rounding, `&align=center`,
  `&font=condensed|serif|system`, `&icon=1` (a bolt, for sites whose sections each start with an icon). Offer it
  beside a site's emergency or utility information, never in its header. Keep the iframe about 170 px tall.
  The card shows no ZIP-code ranking until its record covers 90 days. It says its numbers cover the whole ZIP and names
  the biggest outage's size, so residents who weren't out don't doubt it.
- **Be ready page.** The "longest here" line uses the ZIP's longest significant outage: how long most homes were out
  (big_hours) and how long the last home waited (hours) - never the long tail alone as if it were everyone's. Shown only at
  8 hours or more. Good to know keeps two notes: medical devices and carbon monoxide (Dec 11, owner). Product notes stay short:
  one line on why, one on what to check.
- **Frost nights.** The frost layer, the replay summary and the county/ZIP frost lines name the night ("Friday night"), never
  "tonight": the forecast low for a day is the night that starts that evening, and the site moves to the next night at midnight
  (Dec 11, owner).
- **ZIP page email box (Dec 11).** Under the alert link in the status box: an email box with the ZIP filled in (`zipEmailBox`),
  only when email alerts are on (RESEND_KEY). It posts to /alerts/email with add: true, so a confirmed subscriber's ZIP is added
  to their places, not swapped in. Same confirm-first sign-up, cap and stop link as the Alerts page.
- **Home heading (Dec 11, owner).** MARYLAND POWER OUTAGE MAP, no subheading, as a navy banner along the top of the map (`mdMap(..., banner)`, class map-banner); no note under the map for Power now (the legend says it), only for the other layers; "Maryland" stays in the page description.
- **Buttons.** Every button and action link (the map's layer buttons, Too many outages?) looks like the calculator's: white, navy
  2px outline, bold, 44 px tall; pressed = navy fill, white text (Dec 11, owner). The ZIP page doesn't show the small-outage count.
- **Product picks (Amazon Associates, since Dec 8).** They live in `src/products.js`: one pick per kind of backup
  (power bank, small/medium/large power station, gas inverter generator, whole-home with no product), each with specs
  from the maker, one plain reason, the Amazon link, the date checked, and its line drawing in `ART` - our own art in one
  style (navy #1a4480 outline, light-blue #d9e8f6 fill, white details, amber #e5a000 for power; 52 px on phones, 64 px wider), never Amazon's photos. The Be ready page shows them as "Ways to keep power on" tiles,
  small to large, and marks the best fit for the visitor's answers: the smallest battery that covers the hours with enough
  output (500 W for a fridge or freezer, a wall outlet when needed); a gas generator when no battery does. The best fit's
  button says "Order on Amazon" (filled); the others say "See on Amazon". On phones the tiles sit two across, about a
  quarter of the screen each (specs and reasons hidden there; the gas safety line never is). A "Best fit" line under the
  answer links down to the pick, and the size word follows it. Never shown while that ZIP has an outage.
  Rules: "Paid link" beside every link; the line "As an Amazon Associate I earn from qualifying purchases." with the
  tiles and on About; **no prices** (Amazon allows only live prices from Amazon); links go straight to Amazon (its own
  `link.amazon` or `amzn.to` short links, or the maker's own affiliate link) - never through a redirect of ours. Each product
  names its `store`; the button reads "on Amazon" or "from <store>", the general paid-link line always shows, and
  Amazon's statement only while an Amazon link does. Keep at least one Amazon link (3 sales in 180 days keeps the account); picks are for fit, never commission. The gas
  tile always says outdoors only, 20 ft from the house, and what it can't run. Clicks are counted by product id only
  (`kind = click` in the calls table; `/stats` lists them as `clicks`; `by_hour` and `page_spread` show the shape of page views). To change one: give Claude the link and the exact product title; Claude checks
  the maker's specs and updates it with tests.
- **When a feed fails.** Each source falls back to its last good copy (6 hours at the edge, per Cloudflare location),
  then, for outages and ZIPs, to the latest archive reading in D1 if under 6 hours old. Any page showing fallback outage
  numbers says so, with the reading's time. A snapshot with a failed or stale outage feed is cached 10 seconds, not 60.
- **Times.** Lengths of time read as hours and minutes ("3 h 45 min"), whole hours from 10 h, minutes under an hour.
  All of it goes through `src/hours.js`; never write decimal hours on a page.
- **The card's content (Dec 9).** Status first (ON / a few out / OUT), the town or host's name as the title, never "ZIP".
  Utilities to call come from `CARD_UTILS` in worker.js, by county, only where the public service areas are clear
  (Montgomery, Frederick, Prince George's); anywhere else "Report it" opens the place's page. Tips (`cardTip`): out ->
  fridge time (or staying warm safely when tonight's low is at or below 32°F); a weather warning -> charge up; freezing ->
  hold heat; otherwise the typical outage length and Plan for it. Embed code height 210 px.
- **ZIP page order (Dec 13, owner).** Status card, then any heads-up (river card) right under it, then the streak card, Be ready, then "How NNNNN stacks up" (cardHtml `between`; with no card, Be ready follows Share); during an outage the steps card leads and Be ready sits lower. Be ready is `readyAct()` - the picture banner (owner picked option C on the design canvas, Dec 13); keep it an action step, not a plain link.
- **Unique visitors (Dec 13, owner: "Yes").** `seenScript` (worker.js) keeps localStorage "ls_day" in the browser only; the first view of a new day sends v="new"/"back", stored as the seen row's status. `/stats` visitors_by_day. Never add anything that identifies a browser (no IDs, no fingerprints, no IPs) - only that word. Counts before Dec 13 have none.
- **Solar quotes (Dec 12, owner).** `solarQuoteHtml` on /prices, after the best moves (the free/cheap answers come first). Same rule as below; saved with details.service = "solar" and `SOLAR_DETAILS`. Keep the honest catch line (no federal credit for owned panels since 2026; leases/PPAs; renters to community solar) and the two dated facts (net metering closes to new customers mid-2027; MSAP $750/kW up to $7,500, applications close May 31, 2027) current - recheck each July when MEA opens the new year. No solar installer partner yet - the owner shares requests by hand.
- **Search (Dec 13).** Search Console (domain property localsignals.org; the owner signs in): Dec 13 baseline 34 indexed, 132 crawled-not-indexed, 235 impressions/90 days, avg position 19; towns and ZIPs rank best. ZIP, town and county pages carry a questions section + FAQPage data (src/zipfaq.js); county pages link every ZIP code in the county built from their own numbers; keep it free of thresholds and in plain words. Re-check the indexing report monthly.
- **Sponsor outreach (Dec 13, the owner's rule).** src/outreach.js. Only installers the owner approved in Morty; one pitch, one follow-up after 7 days unless they signed up, never a third; Tuesday-Thursday 9 AM-noon Maryland time, DAILY = 5; the owner can skip one first (`outreach skip N`); no-thanks link + List-Unsubscribe; reply-to, postal address and the owner's first name (From and sign-off) from Worker secrets OUTREACH_REPLY_TO / OUTREACH_POSTAL / OUTREACH_NAME (never in the code or repo). Business addresses only, from each company's own public site. Opt-outs are kept so they're never added back.
- **Community outreach (Dec 28, the owner's rule).** Same table and timing (kind = community, optional zip). HOAs and civic associations get a free card for residents (communityText), quoting the place's outage history when the archive has it (historyOf). Only addresses an association publishes for itself - its own site or its management company's - never personal emails from county lists; each approved in Morty first; one pitch, at most one follow-up. Migration: migrations_2026-12-28_outreach_kind.sql.
- **County sponsors (Dec 13, the owner's rule).** Sponsors sign up on /sponsor, pay through the owner's PayPal subscription button (`PAYPAL_PLAN_ID` / `PAYPAL_CLIENT_ID`, src/sponsor.js; the payment's subscription id is saved on the sign-up via /sponsor/paid), and their spot goes live only after the owner approves it in Morty (`sponsor requests`); declined = the owner refunds in PayPal. One per county, Be ready's whole-home tile only, labeled Sponsored; never on outage numbers, records or rankings. Business details only; nothing about visitors. When a sponsor cancels in PayPal, `sponsor end N` at the close of their paid month.
- **Quote requests (Dec 9, the owner's rule).** Only with the consent box checked; shared with ONE installer serving that
  county, and only after the owner tells the person the installer's name (by the way they picked). Kept 90 days, then
  deleted automatically; the removal link deletes at once. Never sold in bulk, never shared with more than one installer,
  nothing collected beyond name, one contact and method, ZIP, and the optional details in `DETAILS` (quote.js) - short lists only, no free text, never health or medical needs. Owner's list: /quote/list. When one is shared, set
  `shared_with` on its row.
- **Lead quality (Dec 13).** Own or rent is required on both quote forms; renters get advice, not a saved request. With email,
  an optional phone goes in details.phone. Fuel and timing stay optional.
- **County sponsors (Dec 9).** `SPONSORS` in products.js, keyed by county slug: name, one line, phone, url. Shown on the
  whole-home tile only for that county's ZIPs, labeled Sponsored, never as a pick "for fit". Clicks: sponsor-<county>-call
  and -site. `/stats` `ready_by_county` is the number to pitch with; the monthly report gives views and clicks by county.
- **Kohler dealer quote (Dec 13).** Worker secret `KOHLER_URL` (the impact.com tracking link) turns on a paid link on the
  whole-home tile where no county sponsor is live; unset = hidden. Clicks: `kohler-quote`. Leads, rejections and pay are on
  impact.com ($50 per accepted lead; homeowners only; last click, 180 days). Never pass the site's quote-form people to Kohler.
- **Community names (Dec 13).** `AKA` in towns.js: ZIP -> the name people search when it isn't the postal one. Add one only
  where the community is that ZIP's main area; it leads the ZIP page's title and heading, and whereTo() finds it. Multi-ZIP towns
  stay in RAW (their own /town page).
- **Washington, DC (Dec 14).** `DC` in counties.js (not in COUNTIES), `DC_ZIPS` in zipcounty.js, `SRC.dc` / `parseDc` in sources.js
  (DC GIS PepcoPowerOutages2020 layer 1; customers 345,579 from the DC PSC). Not yet: DC history and reliability.
  **Terms (DC GIS approved Dec 21):** read every 15 minutes, 2,000 records a call at most, credit "Data retrieved from Open Data DC catalog
  (https://opendata.dc.gov)", tell people to report outages to Pepco. There is no Open Data DC copy of this layer, and it can change
  without notice. **One reader:** collectDc in src/dc.js, run by the 15-minute job; everything else uses readDc (the stored reading,
  dc_time / dc_zip). Never add a second live read.
  **When it fails:** nothing is stored, the reason goes to collector_runs `dc`, and DC's pages keep the last good numbers with their age
  (after 35 minutes, or when Pepco's time hasn't moved for 3 hours). An old zero shows as "can't be read". Alerts don't change on old
  numbers. An empty list is believed after 4 reads in a row, because the layer lists only ZIPs with outages. /health/report flags an
  hour without a good read. If the reason is a missing column or HTTP 404, the layer changed: open its page, fix `SRC.dc` / `parseDc`.
  **Its times** are UTC clock times stored as Eastern (4-5 hours ahead); dcStamp puts them right. Test: test/test_dc.mjs.
  Dominion and NOVEC asked by email (Dec 14) about Northern Virginia.
- **Card looks.** The embed page offers `CARD_LOOKS` (worker.js); add a look there. Previews use `?preview=1` and are not logged.
- **HOA cards.** Card views are logged as `widget:<zip>` and taps through as `?ref=card-<zip>`; `/stats` lists `cards`
  and `card_taps` per ZIP (a ZIP is a public area, not a person).
- **Help guides (Dec 9).** src/help.js: phone numbers, programs and rules from the agencies (sources linked in each
  guide), checked on CHECKED. Re-check them when touching the file, and at least yearly (energy assistance changes each
  July). Never claim the medical certification speeds restoration - it pauses shut-offs for unpaid bills.
- **Health report (Dec 9).** /health/report (STATS_KEY) judges each job against LATE in src/health.js. Morty reads it
  every 12 hours and checks product links weekly; the Agents page says "Needs you" only when something is late or failing.
  A new collector: add it to LATE and healthFacts.
- **Email alerts (Dec 9).** src/email_alerts.js, the same on/off logic as phone alerts (alerts.js step). Needs the
  `RESEND_KEY` secret and mail.localsignals.org verified in Resend Dec 9 (DNS records in Cloudflare, DMARC p=none on localsignals.org); sends from
  alerts@mail.localsignals.org. Confirm first; out and back only; every email has the stop link (and List-Unsubscribe),
  which deletes the row. MAX_EMAIL_SUBS 80 while on Resend's free plan (100 emails a day) - raise it with the plan.
- **The card's looks (Dec 9).** Solid (default), Signal (style=tile), Night (style=dark), Classic. Old parameters
  (accent, font, align, border) still work on the new build, so existing embeds never break.
- **Free data (Dec 9).** src/data.js: free = summaries, the last 30 days, prices and a fixed one-week Montgomery
  sample of raw readings; paid ("get access") = the full raw history and anything older than 30 days. Principle: one
  place is free (ZIP pages, printable records); bulk over time is what's sold. Free to reporters and nonprofits on
  request. Never widen the free files to the full history without the owner's yes.
- **/api/outages (Dec 9).** Places with at least `min` customers out (towns added up), for Morty's outage post and
  for agents. Public data only; Morty's reads count as the owner's.
- **Electricity prices (Dec 9).** src/prices.js saves EIA's monthly Maryland and U.S. residential price once a day
  (11 UTC, or the first hour while the table is empty). Needs the `EIA_KEY` Worker secret - the owner sets it with
  `npx wrangler secret put EIA_KEY`; never in code or logs. Direction is always against the same month a year earlier;
  the month is always named (EIA runs about two months behind). Runs show in collector_runs as `prices`.
- **The Local Signal (Dec 9).** src/news.js writes the home page's newspaper item from the reliability table each day.
  The civic line (`CIVIC`) is fixed text from the public record, dated: update its text, date and sources when the
  Public Service Commission decides something new (a rate case, new standards). Facts only - who decided what and
  when - never whether it was right. Keep the item under 100 words (test_news.mjs checks).
- **Search titles (Dec 14, owner: "yes").** Search Console showed people type "power outage <town> md today update"; town,
  county and ZIP titles and headings now lead with "<place> power outage today" and say "updated every 15 minutes".
  Gaithersburg, Silver Spring, Germantown and Rockville (page 5 for their own searches) get a "Right now in <town>"
  line under the heading (NOW_TOWNS in src/worker.js). Re-check their positions in Search Console in about two weeks.
  Second count: Cloudflare Web Analytics is on (automatic setup, bots excluded); compare its visits with the owner
  stats' people count weekly - Edge on Windows 11 there is mostly the owner.
- **Search titles and town pages (Dec 9; wording updated Dec 14).** Page titles lead with the place and "power outage now", the way people
  search. Descriptions: live status first, then what the page offers; power companies named only where CARD_UTILS
  has the county. Town pages come from src/towns.js (the State's ZIP names shared by 2+ ZIPs). A new county's
  utilities go in CARD_UTILS only when its service areas are clear.
- **Real API and MCP use (Dec 9).** Only named assistants acting for a person, or agent software that isn't a checker,
  count. "browser" or blank labels on the API are scripts; names with probe, monitor, liveness, catalog, directory, bot, livecheck, free-test (Dec 11: directory bots call
  every tool with no arguments),
  index or census are checkers (`probe_calls`). Don't quote API totals without this filter.
- **Real page views (Dec 9).** A page view counts only when the browser sends /api/seen, which the script added to every
  logged page does once the page has been visible for 2 seconds (withSeen in worker.js). Scrapers that only fetch pages
  never send it. /stats by_hour, by_page, Be ready by county and HOA card views use these signals; `pages_fetched` is the
  old fetch count, for comparison only. Never quote fetch counts as visitors. Counts before Dec 9 are fetches, not people.
- **Automatic visitors.** More than 30 page or API views in 10 minutes from one visitor (a daily hash of address and
  browser, held only as an edge counter, never stored) are logged with ua `auto-burst`, left out of visitor counts and
  counted in `/stats` as `automatic`.
- **Asked for, not found.** A lookup the site can't answer keeps what was typed in `calls.asked` (askedText in log.js: cleaned, 30
  characters), never for an answered one and never with anything about the person. Morty shows the top ones. Use them to spot
  Maryland ZIPs or town names the site should know; out-of-state ZIPs need nothing.
- **Owner's browser.** Visits from the owner's marked browser don't count as visitors; Morty gives the marking link.

- **ZIP pages as home base (Dec 14, owner: "YES").** src/home_base.js (pure) + zipPage in src/worker.js: banner (wxKind picks
  storm/snow/rain/heat/freezing/cloudy/clear/night from sky_hour, tonight's low and the weather alert), badge, "Around you" (nearby
  ZIPs from ZIP_XY in src/zipcounty.js inside a 90x50 map-unit box; rebuild with scripts/make_zipxy.mjs from the Census Gazetteer ZCTA file and paste over ZIP_XY), and
  the side panel (desktop copy beside, phone copy under "Around you"). Designs: the "Local Signals map styles" canvas. Next ships:
  the home map, Be ready, the quote page with the sponsor spot and the sponsor sign-up. Town and county pages (Dec 15) use
  hbGroup in src/worker.js (aroundSet/groupLine in src/home_base.js); their side panel says "while the power is out" only
  for a town at 1,000+ out or a county at "act now".
  Home (Dec 15): stateWx/homeSide in src/home_base.js; homeWx in src/worker.js reads every county's latest sky_hour row and
  tonight's low (kept 15 minutes). The map uses the Weather Desk colors (Dec 15, owner): gray for normal, yellow to red for outages, callouts on the top two counties. Under the map (Dec 15): the ZIP box, then the replay's "Last 24 hours" text (moved out of replayBar's spot by homePage), then on phones the side panel; the lower sections sit in `.hl` (HL_CSS in worker.js). The ZIP page's "Check another ZIP code" box is at the bottom, above the source line.
  Be ready and /quote (Dec 15): readyBody and quotePageBody in src/ready.js; the county sponsor spot now shows on /quote only
  (approvedSponsor, then SPONSORS). The sponsor sign-up (src/sponsor.js, Dec 15) sells the quote-page spot and shows no public view counts.
- **"4" means 1 to 4 (Dec 15, owner).** Some utilities report any small ZIP outage as exactly 4 (Baltimore City: 11,584 fours, no
  twos or threes, Nov 12-Dec 2). Pages say "1 to 4 customers" (cust/num4 in src/worker.js, n4 in src/home_base.js, forZip's answer).
- **EcoFlow on CJ (Dec 15).** The two EcoFlow power stations link through the owner's CJ links (src/products.js); never add CJ's 1x1 image.
- **"4" means 1 to 4 (Dec 15, owner).** Some utilities report any small ZIP outage as exactly 4 (Baltimore City: 11,584 fours, no
  twos or threes, Nov 12-Dec 2). Pages say "1 to 4 customers" (cust/num4 in src/worker.js, n4 in src/home_base.js, forZip's answer).
- **EcoFlow on CJ (Dec 15).** The two EcoFlow power stations link through the owner's CJ links (src/products.js); never add CJ's 1x1 image.
- **Menu shows where you are (Dec 14, a tester).** markNav in src/worker.js, applied with the canonical tag to every page:
  the current section's menu link is bold and underlined with aria-current="page".
- **Search on every page.** Every page, home included, has the same small "ZIP, town or county" box under the menu
  (searchBar in worker.js; home passes the hint "20874 or Germantown"). The home page leads with the map. It uses /api/where like the home box and shows
  the not-found line in place. It is not sticky on purpose: on a phone it would cover the page.

- **The Local Signal's lead** (Dec 10, owner: "yes"; src/nuggets.js). Candidates, best first: first freeze (tonight <=32°F after 7+
  nights above, frost.js dueFromRows at 32) 90 · first frost (<=36 after 7+ above) 80 · open pothole reports above every earlier day
  (7+ days of nugget_day history, 10+ open) 70 · open water main breaks at least twice the usual (median of earlier days, 4+) 60. The
  winner leads with its source on /news; the outage story follows as "Also:"; none = the outage story alone. nugget_day: one value per
  Maryland day per key (potholes_open, water_breaks_open), written hourly and when the news is built. Add a nugget: a key in recordDay,
  a candidate in candidates() with a score, a test in test/test_nuggets.mjs.

- **Potholes (news only since Dec 10, owner: "yes" - no map layer: only Baltimore City and Montgomery publish reports; Prince George's 311 data stops in July 2022).** src/potholes.js, table potholes (migrations_2026-12-10_potholes.sql), every 3 hours (UTC hour % 3 == 2) or when empty.
  Baltimore City: Open Baltimore's ArcGIS 311 layer, SRType 'TRM-Potholes', SRStatus 'Open' (duplicates excluded) - address and location,
  drawn as dots with src/geo.js (the map's own Lambert projection, checked against d3). Montgomery: dataMontgomery s6aq-s5u8 (open MC311,
  sub-area 'Pothole Repair') - ZIP only, drawn as a count on the county. Reports older than 60 days are left out (some stay "in progress"
  for years). A report gone from the open list is marked open = 0 (closed_seen). Errors: collector_runs 'potholes'. An empty table is filled
  on the first /api/layers call too. Owner (Dec 10): no drive briefing - the intersection or address on each report is enough. Pothole,
  frost, water and outage numbers are "nuggets" for the auto-written news (The Local Signal).

- **Sky and temperature archive (Dec 14, owner: "start sky and temp archive").** src/forecast.js updateSky, table sky_hour
  (migrations_2026-12-14_sky.sql), every hour at :17 from the same NWS grid cells as the forecast (forecast_point; a county
  with no cell yet waits for the 6-hourly forecast run). Logged in collector_runs as 'sky'. Not shown yet.
- **Frost heads-up emails.** src/frost.js, table frost_subs (migrations_2026-12-10_frost_subs.sql). Sign-up on /alerts#frost
  (confirm link, stop link that deletes the row; the cap is shared with the outage emails). The hourly run sends at 3 PM Maryland time:
  a county is due when tonight's newest forecast low is 36°F or below and each of the 7+ nights before had a recorded low of 37°F or
  above (a missing night ends the run, so a new archive never fires). One email per sign-up per day (last_sent). County and ZIP pages
  show tonight's frost level (frostLine) because NWS frost/freeze advisories stop after the growing season - "Weather alerts: none" and
  "Freeze tonight" are both true.

- **Map layers.** Above the home map (layers.js; /api/layers cached 10 minutes). Shadings, one at a time: Power now (live share,
  blue; the replay slider shows only here), Reliability (orange: reliability table's county hours in notable outages, the period in
  words), Frost tonight (purple, owner Dec 10: frost risk from forecast_day's newest low for today's Maryland day - hard freeze <=28, freeze 29-32, frost possible 33-36, no frost). Overlays on any shading: Weather alerts (county
  outline in the status colours - warning red, watch orange, advisory gray - from the live weather signals) and Water breaks (a count of
  open WSSC work orders per county, on the county). The key and the note under the map change with the shading. A layer whose data is
  missing has no button; without the script the map is Power now. Test: test/test_layers.mjs.

- **Replay on landing** (Dec 10, owner): the home map plays the last 24 hours in about 20 seconds, then shows a green LIVE tag. It plays even with reduced motion on (only colours change); tapping the slider or a layer button stops it.
- **The 24-hour summary** (Dec 10, owner; replay.js summarize): shown under the slider at Live. Quiet (every county under 0.1% at its peak) = "minimal levels"; normal = small, scattered; busy/major = a county reached the notable (1% or 1,000) / major (5%) level - its peak count and time, how many other counties, and what's still out. Then tonight's frost by county count. Never a percentage (owner: levels are more understandable).
- **24-hour map replay.** Under the home map (replay.js; /api/replay = outage_county for the last 24 hours, county percents in
  COUNTIES order, readings missing most counties left out, cached 5 minutes). Right end of the slider = Live. Dragging shows the REPLAY tag
  with the time (Maryland clock) on the map; 2.5 s after letting go it plays forward to now (about 2.5 s; with reduced motion it jumps)
  and returns to Live. The archive is read hourly, so the newest replay step can be up to an hour old - the live map covers that.
  Hidden until at least 4 readings load. Test: test/test_replay.mjs.

- **Backup power picks.** Tiles stay in size order (power bank, small, medium, large, gas, whole-home): the "Best fit" marker takes
  the first battery that covers the hours, so the order is how it finds the smallest. "Also worth having" (ESSENTIALS in
  products.js) is for what a battery can't do - warmth, the sump pump, light, news. A card or tile gets its button only with a
  paid link (url + store); specs from the maker's sheet with the date checked.

- **Canonical addresses.** Every HTML page gets `<link rel="canonical">` naming https://localsignals.org + its path, no query
  (withCanonical in worker.js). Pages differing only by ?ref= or ?zip= are one page to Google. A page whose query really
  changes its content would need its own canonical - none does today.

- **Email alert steps.** "Power out" and "Power back"/"Mostly back" emails carry a few steps (stepsFor in email_alerts.js:
  report it, fridge closed 4/48 hours, generator outside; the 40 F / 2-hour food rule, "report again"). Food times are the
  USDA/FDA guidance - change them only if that guidance changes. Phone notifications stay one line.

- **Free data pages.** /data is the catalog; /data/<name with dashes> is one dataset (src/data.js: FILES for the columns and
  query, META for who it's for, how often it updates and its date column, TYPE for column types). A new free file needs all
  three, or its page shows blanks. Rows are built once a day and cached; the page, CSV and JSON all read that copy.

- **State feed token.** Maryland Open Data answers HTTP 403 when unidentified requests from Cloudflare's shared addresses
  pass its limit (first seen Dec 9). The Worker sends the free Socrata app token from the secret SOCRATA_TOKEN to
  opendata.maryland.gov only. If the archive falls behind again, check collector_runs `outage_archive` for 403s and the token.
  Missed readings come back with scripts/archive_backfill.mjs while the state still keeps them (about 3 weeks).

- **Speed.** Pages read one live snapshot kept at the edge for a minute; each source gets 6 seconds and falls back to its
  last good copy (an hour old at most). A page slower than a few seconds means a feed is down or the cache was just
  emptied by a deploy - check again a minute later before changing anything.

**Agent A/B tests (Dec 11, owner: "yes").** People traffic is too small for A/B tests on visitors (about 120 page views a
week), so experiments run on the nightly fresh-agent test: `bench/agent_eval.py` runs the browsing questions again from
`/?ab=<variant>` (AB_VARIANT, AB_WHAT say which and what it changes; "" switches it off) and records them as mode
`browsing-<variant>`. A variant is never linked and never shown to visitors who don't type it. Never test safety steps, outage
numbers or anything that puts products ahead of free help. Current: B = a "Maryland only" line under the home map; A (live) =
Maryland only in the page description and the map banner (owner's pick). Read it after a week of nights: the md_only
questions (not_maryland, bad_zip) per mode.

- **Ice in the forecast (Dec 29, owner: "yes").** The Be ready card (county, town and ZIP pages) shows the most ice the National
  Weather Service forecasts for the county today or the next two Maryland days (forecast_day.ice_in, newest reading per day -
  src/forecast.js iceAhead, kept 15 minutes at the edge). Under 0.01 inch: nothing. A glaze (under 0.1): slick steps and roads; about
  0.1 inch: scattered outages possible; 0.25 inch and up: heavy ice, outages can last a day or more. Each level has its own steps
  (src/home_base.js ICE), in the site's voice: what to do first, no dash before a number (test/test_ice.mjs).

- **Flood heads-up (Dec 30, owner: "Yes - minor flood stage or higher forecast in the next 3 days").** Every 6 hours (hourly cron,
  UTC hour % 6 == 5, or the first run) src/flood.js reads NOAA's National Water Prediction Service gauge list for a box around
  Maryland (one request), keeps Maryland gauges whose highest forecast (status.forecast) is minor, moderate or major flood stage with
  its crest in the next 72 hours (or up to 6 hours past), and replaces table flood_ahead whole - so a dropped forecast goes away at the
  next read. County names are matched with findCounty. The Be ready card on that county's county, town and ZIP pages shows one
  "Flooding" alert (the worst category, then the soonest; "N more river gauges" when there are more): which river, how high, when,
  and two steps (never drive or walk through water on a road; move cars and things out of low spots). An answer with no Maryland
  gauges is logged as an error in collector_runs (name 'flood'), never a quiet "nothing ahead". Action stage is not shown (owner's
  rule). Small first: a review card in Morty a week after it ships. test/test_flood.mjs.
- **Grid warnings from PJM's official postings (Dec 29, owner: "Add grid warnings").** src/grid_ep.js, table grid_posts
  (migrations_2026-12-29_grid_posts.sql). Every 15 minutes the worker reads PJM Emergency Procedures' public posting pages
  (viewposting.jsf?id=N; ids run in order with no gaps): the ids after the last one kept, at most 12 a run, stopping at the first
  unused id, then re-reads the Maryland ones still running (PJM ends some early). Every posting is kept; md = 1 marks a kind that
  reaches Maryland homes: a region-wide posting (PJM-RTO, MIDATL, MAD) or a Maryland zone (BGE, PEPCO, SMECO, DPL, FE-AP).
  Logged in collector_runs as 'grid'; each run first re-reads the last known posting, so a page PJM serves that isn't a posting is an
  error there, never a quiet "nothing new" (0.51.1). Five kinds become one Be ready alert each (worst first): hot or cold weather alert (minor,
  a heads-up), the grid may run short (Max Gen / Load Management Alert, EEA1: notable), emergency steps under way (load
  management, voltage reduction: notable), rolling outages possible (Manual Load Dump Warning, EEA3: major), rolling outages
  under way (Manual Load Dump Action, Load Shed Directive: major). Local transmission notices, special notices and local load
  relief are left out. A posting shows from 36 hours before it starts until it ends. Pages read it with the snapshot (fetchAll's
  `ep` reader); without the record (MCP over stdio, tests) the old PJM Inside Lines headline check still runs. Alerting (push,
  email) is unchanged. Tests: test/test_grid_ep.mjs (a real posting page's markup).
- **The outage plan, made personal (Dec 29, owner: "Shouldn't we provide that walkthrough on the site for free then they can print
  it out" -> "Yes").** Decided instead of selling a fill-in outage plan: the walkthrough is free on Be ready (/ready). "5. Make it
  yours" (src/ready.js MINE_HOME): the home's electric loads, breaker panel and water shut-off, who checks on whom, an out-of-area
  contact, a meeting place, a radio channel. Kept in localStorage ('ls-myplan') on the visitor's device, never sent (the page says
  so). The sheet (6. Save your plan) adds MY HOME and MY PEOPLE when filled, and always GRID WARNINGS (the five PJM levels in three
  lines, matching src/grid_ep.js) and WHEN THE POWER COMES BACK (FoodSafety.gov's 40°F / 2 hours rule). Print (body.pp) prints the
  sheet alone. Money stays where the selling rules put it: the labeled backup-power picks after the free answer, and sponsors.
## 4. When something breaks

| What you see | Usually | Who |
| --- | --- | --- |
| Numbers stop updating | The State's feed is down; the page says so | Wait; Claude checks if it lasts hours |
| A page looks wrong on a phone | Layout | Screenshot to Claude |
| Links open outside the app | App installed from an old address | Reinstall from localsignals.org |
| Alerts arrive twice | Old and new app both subscribed | Tap Stop alerts in the old one |
| A queue file keeps failing | A test or a check | Say "check" to Claude |

**Errors we watch (Dec 11, owner: "yes proceed").** Three kinds are counted in the `site_errors` table (src/errors.js), one row per
day + kind + page + error, with a count. Only the page, the error's name and its message are kept (links, emails and ZIP codes masked,
200 characters at most) - never an IP or anything about the visitor.
- **Page crash:** a page that throws. The visitor gets a plain "Something went wrong" page instead of Cloudflare's.
- **Browser script error:** a script on the page that fails in the visitor's browser (the Dec 10 dead layer buttons were one). A small
  script first in every page's head reports it to `/e`; at most 5 per page view, and 500 a day for everyone together.
  Messages that come from outside the site are dropped (`NOT_OURS` in src/errors.js) - e.g. a mail program's link scanner's
  "Object Not Found Matching Id" (Dec 29).
- **Part left off a page:** a quiet fallback (outage help, water history, the water line, QR codes) - the page still works without it.
`/health/report` flags each kind whenever it happened in the last day, with the top few. Morty's nightly check passes that on, and the
morning readout says it. Nothing is sent to anyone else.


**Records links (Dec 15):** "Need proof of an outage?" links go to `/evidence?for=<zip>` or `?for=county/<slug>`, which shows the records form filled in (evidenceAsk's `pre`). Anything else in `for` shows the empty form. On print.localsignals.org on iPhone/iPad, the Print button (#pb) is hidden and #pn shows the Share-icon steps, because window.print() does nothing in the in-app viewer.

## Old workers.dev address: turned off (Dec 27)
- Owner: "publish the Local Signals change that turns off the old workers.dev address". workers_dev = false in wrangler.toml, OLD_HOST and the moved-app note removed. Anything that still used the old address has to use localsignals.org. Don't turn workers_dev back on.

- (Dec 30) Not our errors: `errors.js NOT_OURS` drops mail link scanners and browser extensions talking to themselves (runtime.sendMessage, *-extension:// scripts). Add a pattern there when a health card blames the site for something an extension or app injected.

## Citizens Count line (Dec 31)
- Owner: "Yes, one line on Maryland pages and Say it!", then "I opened it - build the Local Signals line". One plain line on Maryland ZIP pages and Say it! links to the open Citizens Count issue (electric bills and data centers), with from=ls so Citizens Count counts visits from it. Never on DC ZIP pages. It is a civic pointer, not an ad: it follows the voice rules (plain, impartial, no pressure) and takes no side on the issue. To change or remove it, edit or null CC_ISSUE in `src/civic.js` (tested in `test/test_civic.mjs`).
