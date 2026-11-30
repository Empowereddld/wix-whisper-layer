# Story Pros referral campaign closure proposal

Review only. No date, point freeze, messaging, participant communication, or shutdown has been activated. A read-only participant report is supplied privately for owner review.

## Decisions required before implementation

- Proposed closing time: December 7, 2026, 11:59 p.m. America/New_York (December 8, 04:59 UTC). Treat the first instant of December 8 Eastern as the exclusive cutoff if the intention is to include the entire final minute. Proposed date reaffirmed by owner November 30; activation still requires explicit approval.
- Mid-January 2027 beta is tentative, not a published commitment.
- Owner confirms the May 2026 revision: **Tier 6 at 500 points; first 20 qualifying members receive a signed Dan and Daria book with a handwritten note, no merch; subsequent qualifiers receive 100 Story Coins instead.** Original project chat dated May 11, 15:35 UTC explicitly requested this change throughout the system; owner reports May 27 and June 2 communications repeated it. One current Tier 4 email still says first 50 plus merch and is documented for review, not silently corrected or sent. Historical promises remain evidence, not current rules. Current lower-tier coins (75 at Tier 3, 200 at Tier 5) are unchanged; older variants must be reviewed if a participant presents a documented commitment.
- Confirm handling of referrals submitted before closing but verified afterwards, and professional approvals completed afterwards. Freezing all awards at the cutoff can deny benefits promised for pre-cutoff activity; define and approve that treatment explicitly.

## Current functionality and read-only inventory

Current tier thresholds: 0, 35, 75, 130, 250, 500. Signup adds 10 points; email verification adds 15; professional self-identification earns no professional bonus until admin approval. Verified referrals are ledger-protected; multipliers double from 250. Shares, clicks, social follows, profile completion, suggestions and admin approval can also affect points. Closure must account for every earning path, not only clicks.

Read-only database snapshot November 30: 179 active registrations (169 verified), 93 verified at 35+, 36 at 75+, 3 at 130+, none at 250 or 500, no founder slots, and no founder claim submissions. Seven guide claims are recorded. Two unverified 60-point rows are pending verification, not counted as earned verified benefits. Fifty-two soft-deleted 500-point rows have synthetic test addresses; no real deleted participant currently has 500 points. Two administrator high-tier email markers were explicitly backfilled in April/May, not evidence of qualification. See `docs/storypros-reward-review.md` and the privately delivered participant workbook. This is not a final closing snapshot; historical records remain untouched.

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

Current-code follow-up: `docs/security-followup-and-owner-checklist.md` consolidates owner/agent tests and a proposed, not deployed replacement for the active outdated Tier 4 reward line. Requested historical owner email-marker backfills do not prove Tier 6 qualification. Preserve the prior evidence report and refresh eligibility only at an approved final snapshot. Late verification/professional approval policy remains undecided; no closure state or email schedule has changed.

No historical deletions, balance resets, altered eligibility, automatic benefit revocation, or participant communication. No private-file migration, storage permission changes or payment changes. Implementation and publication wait for owner review and confirmation of the original terms and date.