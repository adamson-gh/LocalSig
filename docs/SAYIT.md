# Say it! - the record

Started Dec 30, 2026. Part of the owner's agenda: "find out the people's needs as a prior stage to finding solutions to our society."

## What he asked for (his words)
- "I'd like a place people feel comfortable sharing anonymously their grief. Say it!" -> grievances, not loss.
- "i want the zip and a summary of the issue available for the public to see."
- Moderation: "only flagged ones" wait for him; everything else goes up at once.
- Topics and neutral sentence starters (both).
- "feels good to do?" -> designed for relief, not compulsion.
- "Add the Say it table to the Local Signals database and deploy Say it to localsignals.org/sayit unlisted."

## How it works (src/sayit.js, routes in src/worker.js, table `sayit`)
- Post: Maryland ZIP -> one topic -> their words (up to 400 letters) -> "Say it". Optional "Just let it go": counted, words not kept.
- Kept: ZIP, topic, words after scrubbing, the day, a Me too count. Never: name, email, IP, browser details. No account.
- Scrubbed before anything shows: emails, links, phone numbers, @handles, street addresses, a name after a title. The post says what was removed.
- Check: crisis words -> 988 shown, nothing stored or counted. Threats, hate words, or what looks like a named person -> held for the owner at /sayit/held (his browser only; Publish or Remove - remove deletes).
- After posting: the words lift away (skipped with reduced motion); "Said. It's out there now." and how many others in that ZIP said something about the same topic.
- Public page: recent posts (all Maryland or one ZIP via ?zip=), counts by topic, Me too (one per browser).
- Left out on purpose: comments, streaks, badges, points, endless scroll.

## Learned from (Dec 30 research)
Care Opinion (reads before publishing, de-identifies, no public comments), FixMyStreet (location first, public, shows edits, routes to who can fix it), Pol.is ("me too" turns many voices into one countable signal), Yik Yak (anonymity + comments + posts about people = bullying).

## Status and next steps
- 0.4.0: live but unlisted (no menu link, noindex) so the owner can try it first. Opening it up = add the menu link and allow indexing.
- Later ideas, not built: AI summaries (monthly cost), a monthly count by ZIP for local officials, volunteer readers, topics grown from "Something else".
