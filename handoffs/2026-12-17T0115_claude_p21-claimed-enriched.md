# Handoff — P21 claimed + enriched listings (2026-12-17 01:15 UTC, Claude Opus 5.5)

## Open
1. **#42 email carries a false paragraph.** The notify_owner email to drew.listings@beinsight.co (01:08Z) says an
   automatic reply "we sent on December 11" was in error. No such reply was sent: the Dec 11 "Re: …" messages in
   ops `contact@leverageai.network` are unsent drafts (folder `draft`, no message_id). Mike decides whether to send a
   one-line follow-up.
2. **Claims (P21.6).** #41: John writes from @summitderm.com; when he replies, run CloseCraft `directory claim --id 41`.
   #42: needs the owner, not the agency.
3. **No-rebuild architecture + Astro 7 (P21.7):** `docs/LISTINGS-WITHOUT-REBUILDS-AND-ASTRO-7_V-0.01.md`.
4. **Copy rule conflict:** the listing template prints "Google rating" / "Google reviews" / "Google rating and review
   count as of …" and the footer names Google Maps; memory `feedback-directory-copy-rules` (Mike 2026-10-24) says
   never name Google in public copy, while P20 D1 (2026-11-21) adopted the footer wording. Not touched; Mike's call.

## Done
Build 0 failures, deployed 5ada233e, PRs #7/#8 merged, live checked + screenshots in R2, both requesters emailed.
Pipeline: CloseCraft ARD 008; editing guide §2.10.
