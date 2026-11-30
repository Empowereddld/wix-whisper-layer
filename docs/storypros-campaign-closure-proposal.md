# Story Pros referral campaign closure proposal

Review only. No date, point freeze, messaging, participant communication, report export, or shutdown has been activated.

## Decisions required before implementation

- Proposed closing time: December 7, 2026, 11:59 p.m. America/New_York (December 8, 04:59 UTC). Treat the first instant of December 8 Eastern as the exclusive cutoff if the intention is to include the entire final minute. Owner must confirm.
- Mid-January 2027 beta is tentative, not a published commitment.
- Original terms have not been established from the website's general terms. Current public page, reward constants and slot assignment say **first 20** at **500 points**; approved historical email copy says **first 50**, and one current email still mentions 50. Coins also conflict (current 75 plus 200, historical copy 50); pricing variants appear in historical emails. Do not resolve these by silently selecting one version. Obtain original announcements and terms, and honour documented promises.
- Confirm handling of referrals submitted before closing but verified afterwards, and professional approvals completed afterwards. Freezing all awards at the cutoff can deny benefits promised for pre-cutoff activity; define and approve that treatment explicitly.

## Current functionality and read-only inventory

Current tier thresholds: 0, 35, 75, 130, 250, 500. Signup adds 10 points; email verification adds 15; professional self-identification earns no professional bonus until admin approval. Verified referrals are ledger-protected; multipliers double from 250. Shares, clicks, social follows, profile completion, suggestions and admin approval can also affect points. Closure must account for every earning path, not only clicks.

Read-only database check on November 30: 179 active registrations, 3 at beta tier (130+), none at 250 or 500, and no founder slots assigned. This is a pre-closure snapshot, not a final eligibility determination. Historical rows and soft-deleted records remain untouched.

## Safe implementation sequence after approval

1. Reconcile original eligibility and cutoff in an owner-approved rules table. Capture a protected, read-only baseline and checksum before changes.
2. Add one server-side campaign state with timezone-aware cutoff. Apply it inside every points-awarding database transaction, including verification, signup, referrals, professional bonuses, clicks, shares, follows, profiles and suggestions. Serialize closing against awards so concurrent requests cannot slip through.
3. Prepare an admin-only participant report: internal ID, name/email, verification state, final points/tier, referral ledger, professional approval, founder slot, book eligibility, claim/fulfilment status, beta status and founding-price entitlement. Export via the existing safe CSV helper. Mark uncertain historical breakdowns for review; never reduce balances.
4. At closing, record an immutable final campaign snapshot and disable further campaign earning without deleting balances, awards, claims or registrations. Existing benefits stay available. Disable unnecessary award-only jobs after checking their other responsibilities; keep verification, dashboard recovery, update preferences and reward fulfilment functioning.
5. Keep the waitlist open. Present a simple secure updates signup with explicit optional newsletter consent, no referral scoring after closing, neutral privacy-preserving replies, and no re-registration requirement for existing members.
6. Retain signed read-only participant access to final points and earned benefits for an owner-approved period. Keep reward claiming and fulfilment separate from earning.
7. Use approved public copy before closing and replacement ended-campaign copy afterwards. Do not announce a confirmed beta date until developers confirm it. Participant emails require separate approval.
8. Test boundary times, concurrent requests, deferred verification/approval, each earning path, continued waitlist signups, consent separation, final reports, benefit claims and rollback. Rollback must not replay awards or overwrite history.

## Safeguards

No historical deletions, balance resets, altered eligibility, automatic benefit revocation, or participant communication. No private-file migration, storage permission changes or payment changes. Implementation and publication wait for owner review and confirmation of the original terms and date.