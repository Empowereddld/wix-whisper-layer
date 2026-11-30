# Story Pros referral campaign closure proposal

Review only. No date, point freeze, messaging, participant communication, or shutdown has been activated. A read-only participant report is supplied privately for owner review.

## Proposed timeline, November 30 owner request

| Milestone | Eastern Time | Exact boundary |
|---|---|---|
| Participant announcement | November 30, 2026, time to be approved | Draft only, no mailing scheduled |
| Last eligible new campaign activity | December 7, 2026, 11:59 p.m., entire minute included | Exclusive cutoff December 8, 05:00:00 UTC |
| Verification grace ends | December 14, 2026, 11:59 p.m., entire minute included | Exclusive cutoff December 15, 05:00:00 UTC |
| Separate beta launch | Anticipated around mid-January 2027 | Subject to developer confirmation, not a promised date |

These dates are for planning only. Approving the Tier 4 correction does not approve any announcement, scheduled cutoff, grace activation, website publication or participant send.

## Decisions required before implementation

- Proposed closing time: December 7, 2026, 11:59 p.m. America/New_York (December 8, 04:59 UTC). Treat the first instant of December 8 Eastern as the exclusive cutoff if the intention is to include the entire final minute. Proposed date reaffirmed by owner November 30; activation still requires explicit approval.
- Mid-January 2027 beta is tentative, not a published commitment.
- Owner confirms the May 2026 revision: **Tier 6 at 500 points; first 20 qualifying members receive a signed Dan and Daria book with a handwritten note, no merch; subsequent qualifiers receive 100 Story Coins instead.** Original project chat dated May 11, 15:35 UTC explicitly requested this change throughout the system; owner reports May 27 and June 2 communications repeated it. November 30 owner explicitly approved correction of the obsolete Tier 4 first-50/merch sentence only. Historical promises remain evidence, not current rules. Current lower-tier coins (75 at Tier 3, 200 at Tier 5) are unchanged; older variants must be reviewed if a participant presents a documented commitment.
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

Current-code follow-up: `docs/security-followup-and-owner-checklist.md` consolidates owner/agent tests. The Tier 4 obsolete reward sentence correction is separately authorized November 30, without changes to reward rules or schedules. Requested historical owner email-marker backfills do not prove Tier 6 qualification and must remain unchanged. Preserve the prior evidence report and refresh eligibility only at an approved final snapshot. Seven-day verification grace and later staff review are proposed above, not approved or activated; no closure state or email schedule has changed.

## Implementation detail for approval, not code activation

- Inventory every earning entry: signup/verification, verified referrals, delayed professional approvals, clicks, shares, follows, profile completion, suggestions and administrative awards. Apply one authoritative activity cutoff inside the award transactions, not only in page text or scheduled jobs. Transactions racing with cutoff must use server time and one shared lock/state.
- Preserve existing records. Add protected cutoff evidence and an append-only deferred-award review trail only after approval; never rewrite points or historical markers. Record original activity time, originating member/referral identity, verification time, original multiplier, award ledger identity and decision reason. Missing history stays unresolved for individual review.
- Until approval, do not seed a cutoff date or enable a date-triggered job. After approval, implement inactive first, test synthetic boundary times (just before, at and after both exclusive cutoffs), concurrent awards, repeated verification and retries; then request separate activation/publication approval.
- Grace permits only existing awards tied to documented pre-cutoff activity. New waitlist entries after closure receive updates interest registration, not campaign eligibility or points. No new shares/clicks/follows/suggestions earn campaign points after cutoff. Preserve earlier rewards and all permitted delayed verification/professional awards exactly once.
- Clarify whether members' own verification bonuses as well as referred-member awards are eligible during grace; the proposal includes both for pre-cutoff registrations. Clarify professional review deadline and limited-slot ties/evidence before coding; December 21 staff review remains a proposal, not an additional earning window.
- Keep the existing verified/signed dashboard, recovery, regular waitlist, beta list, reward claiming, founder claims and fulfilment operational. Do not force re-registration or make beta eligibility depend on campaign closure. Keep Story Pros updates consent separate from general newsletter consent and honour suppression/unsubscribe preferences.
- Prepare announcement, approaching-deadline, closed-campaign and grace-ended wording as distinct drafts. Disable or revise earning-only nudges/scarcity/digests after approved closure, without disabling verification/recovery/benefit fulfilment. Do not create mailing jobs now. Review audience/deduplication and consent before any separately approved send.
- Before activation, retain backup/checksum, baseline eligibility counts, immutable cutoff snapshot and rollback instructions that cannot replay awards or overwrite records. Validate new-interest signup without scoring, old-member access, claims, suppression, grace and finalization in isolation. Report exceptions separately for owner decision.

## Draft participant announcement, not scheduled or sent

**Proposed send date:** November 30, 2026, only after approval.

**Subject:** Story Pros referral rewards: December 7 closing date

**Preview:** Your existing benefits stay protected, with verification grace through December 14.

Hi [first name],

Thank you for helping build the Story Pros community.

The current Story Pros referral rewards campaign will close on **December 7, 2026, at 11:59 p.m. Eastern Time**. Qualifying campaign activity must be completed before that deadline.

If legitimate activity completed before closure still needs email verification, there will be a grace period through **December 14, 2026, at 11:59 p.m. Eastern Time**. This is time to complete verification, not an extension for new campaign-earning activity.

Your existing registration, recorded referral points, earned rewards and benefits, founding-member eligibility, beta tester information and previously agreed commitments will be preserved. You do not need to register again.

As shared in our May reward update, Tier 6 is reached at **500 points**. The first **20 qualifying participants** receive a signed Dan and Daria book with a handwritten note. Later Tier 6 qualifiers receive **100 Story Coins** instead. If you believe an earlier individual commitment applies to you, please reply so we can review it before finalizing rewards.

The regular Story Pros waitlist will remain open for people who want future launch updates.

**The referral campaign closing is separate from the Story Pros beta launch.** We anticipate beta beginning around **mid-January 2027**, subject to developer confirmation. We will share a confirmed schedule when it is available.

You can review your current points and benefits on your Story Pros dashboard.

Warmly,
Camesha and Jinean
Empowered DLD

**Draft button:** View my Story Pros dashboard

**Delivery note:** Reuse each recipient's existing secure dashboard-link generation and suppression/consent handling after send approval. Do not put personal links or recipient records in the draft. Existing unsubscribe choices remain respected. Professional-review exceptions and slot-ranking rules must be resolved before approving this notice; no December 21 participant promise is added here.

No historical deletions, balance resets, altered eligibility, automatic benefit revocation, or participant communication. No private-file migration, storage permission changes or payment changes. Implementation and publication wait for owner review and confirmation of the original terms and date.