# Story Pros referral campaign closure proposal

Review only. No date, point freeze, messaging, participant communication, or shutdown has been activated. A read-only participant report is supplied privately for owner review.

## Decisions required before implementation

- Proposed closing time: December 7, 2026, 11:59 p.m. America/New_York (December 8, 04:59 UTC). Treat the first instant of December 8 Eastern as the exclusive cutoff if the intention is to include the entire final minute. Proposed date reaffirmed by owner November 30; activation still requires explicit approval.
- Mid-January 2027 beta is tentative, not a published commitment.
- Owner confirms the May 2026 revision: **Tier 6 at 500 points; first 20 qualifying members receive a signed Dan and Daria book with a handwritten note, no merch; subsequent qualifiers receive 100 Story Coins instead.** Original project chat dated May 11, 15:35 UTC explicitly requested this change throughout the system; owner reports May 27 and June 2 communications repeated it. One current Tier 4 email still says first 50 plus merch and is documented for review, not silently corrected or sent. Historical promises remain evidence, not current rules. Current lower-tier coins (75 at Tier 3, 200 at Tier 5) are unchanged; older variants must be reviewed if a participant presents a documented commitment.
- Owner preference confirmed November 30: honour legitimate qualifying activity completed before the deadline when verification occurs within a clearly defined reasonable grace period. The duration below remains a proposal, not an activated rule.

## Proposed late-verification policy, awaiting approval

1. Include the full final minute of the proposed December 7, 2026, 11:59 p.m. Eastern deadline. The exclusive activity cutoff is December 8, 05:00 UTC. This is not yet configured.
2. Allow seven calendar days for verification of accounts/referrals already recorded before that cutoff: through December 14, 2026, 11:59 p.m. Eastern, exclusive December 15, 05:00 UTC. No new campaign-earning activity after the activity cutoff; the ordinary waitlist stays open.
3. Verification in that window may release the existing verification/referral awards for documented pre-cutoff signups/referrals. Do not add a new grace-period bonus or duplicate an award. Use the multiplier belonging to the original eligible activity, not a multiplier reached during grace.
4. Professional status must still be administrator-verified. A claim and supporting eligible activity recorded before cutoff and verified within grace can remain pending for staff review, proposed through December 21, 11:59 p.m. Eastern. Staff delay alone must not remove eligibility. Cases still unresolved at that review date require explicit owner review, not automatic rejection or award.
5. Capture an immutable cutoff snapshot and append deferred decisions to a separate audit trail. Seal final eligibility after grace/review; never overwrite the cutoff evidence or reset existing balances. Preserve earlier promised benefits and uncertain historical cases for explicit review.
6. Where evidence supports it, rank limited book slots by the effective pre-cutoff time at which the qualifying activity reached 500 points, not the later verification timestamp. Incomplete histories/ties need an owner-approved fair review rule; never infer rank from signup order, current points or email markers alone.
7. Verification/recovery, beta information, reward claiming, fulfilment and separate consent preferences continue. Any public notice or participant email requires separate approval. No closure or policy implementation authorized by this proposal.

## Current functionality and read-only inventory

Current tier thresholds: 0, 35, 75, 130, 250, 500. Signup adds 10 points; email verification adds 15; professional self-identification earns no professional bonus until admin approval. Verified referrals are ledger-protected; multipliers double from 250. Shares, clicks, social follows, profile completion, suggestions and admin approval can also affect points. Closure must account for every earning path, not only clicks.

Read-only database snapshot November 30: 179 active registrations (169 verified), 93 verified at 35+, 36 at 75+, 3 at 130+, none at 250 or 500, no founder slots, and no founder claim submissions. Seven guide claims are recorded. Two unverified 60-point rows are pending verification, not counted as earned verified benefits. Fifty-two soft-deleted 500-point rows have synthetic test addresses; no real deleted participant currently has 500 points. Two administrator high-tier email markers were explicitly backfilled in April/May, not evidence of qualification. See `docs/storypros-reward-review.md` and the privately delivered participant workbook. This is not a final closing snapshot; historical records remain untouched.

## Safe implementation sequence after approval

1. Reconcile original eligibility and cutoff in an owner-approved rules table. Capture a protected, read-only baseline and checksum before changes.
2. Add one server-side campaign state with timezone-aware cutoff. Apply it inside every points-awarding database transaction, including verification, signup, referrals, professional bonuses, clicks, shares, follows, profiles and suggestions. Serialize closing against awards so concurrent requests cannot slip through.
3. Prepare an admin-only participant report: internal ID, name/email, verification state, final points/tier, referral ledger, professional approval, founder slot, book eligibility, claim/fulfilment status, beta status and founding-price entitlement. Export via the existing safe CSV helper. Mark uncertain historical breakdowns for review; never reduce balances.
4. At closing, record an immutable activity-cutoff snapshot and disable new campaign earning without deleting balances, awards, claims or registrations. If the grace policy is approved, release only ledger-protected deferred awards for documented pre-cutoff activity and append decisions separately; seal final eligibility after grace and exception review. Existing benefits stay available. Disable unnecessary award-only jobs after checking their other responsibilities; keep verification, dashboard recovery, update preferences and reward fulfilment functioning.
5. Keep the waitlist open. Present a simple secure updates signup with explicit optional newsletter consent, no referral scoring after closing, neutral privacy-preserving replies, and no re-registration requirement for existing members.
6. Retain signed read-only participant access to final points and earned benefits for an owner-approved period. Keep reward claiming and fulfilment separate from earning.
7. Use approved public copy before closing and replacement ended-campaign copy afterwards. Do not announce a confirmed beta date until developers confirm it. Participant emails require separate approval.
8. Test boundary times, concurrent requests, deferred verification/approval, each earning path, continued waitlist signups, consent separation, final reports, benefit claims and rollback. Rollback must not replay awards or overwrite history.

## Safeguards

Current-code follow-up: `docs/security-followup-and-owner-checklist.md` consolidates owner/agent tests and a proposed, not deployed replacement for the active outdated Tier 4 reward line. Requested historical owner email-marker backfills do not prove Tier 6 qualification. Preserve the prior evidence report and refresh eligibility only at an approved final snapshot. Seven-day verification grace and later staff review are proposed above, not approved or activated; no closure state or email schedule has changed.

No historical deletions, balance resets, altered eligibility, automatic benefit revocation, or participant communication. No private-file migration, storage permission changes or payment changes. Implementation and publication wait for owner review and confirmation of the original terms and date.