# Security remediation tracker (internal)

Single running tracker. Update it after every fix or scan; do not start a new document per scan.
Last updated: 2026-11-30 02:55 UTC. Approved three-gap remediation is saved in revision 21911360; fresh scan started against saved revision 74d69ec5.

## Open scanner findings

| # | Finding | Level | Genuine? | Status | Evidence | Next action |
|---|---|---|---|---|---|---|
| 1 | Paid access granted from payment return page | Critical | No (design choice) | Safeguarded, live | 7/7 isolated checkout tests (wrong account, wrong product, unpaid, replay, duplicate payment); webhook signature rejection tested; shared fulfilment path | Owner decides whether to dismiss in Security view; confirm Stripe webhook endpoint active |
| 2 | Referral clicks award points | Warning | Intended feature | Safeguarded, live | Max 3 members per network per day, once per member per day, daily points cap, malformed codes rejected (239 existing codes pass) | May reward revision confirmed; closure remains proposed and inactive |
| 3 | Verification email resend by typed address | Warning | Low | Safeguarded, live | 4 resends/member/day, 15 min wait, old links stay valid 7 days, unknown address gets neutral reply | Accept, or remove typed-address resend (feature change) |
| 4 | Newsletter re-sends welcome to existing yes subscriber | Warning | Yes | Fixed in live service, independent scan pending | Atomic private claim across all send paths; 3 historical sends backfilled; existing consent restores tag without welcome; 4 isolated database and 3 helper tests | Controlled-inbox delivery check, fresh saved-revision scan |
| 5 | Newsletter action reads waitlist records | Warning | Low | Safeguarded | Rate-limited, uniform reply | Accept |
| 6 | Member can download paid resource during open dispute (two scan entries) | Warning | Yes | Fixed in live service, independent scan pending | Exact member/resource lookup now requires completed + active; 3 lookup regression tests, restoration policy tested; no purchase rows changed | Isolated dispute integration test, fresh saved-revision scan |
| 7 | Story Pros signup reveals whether an email registered | Warning | Yes | Fixed in live service; website receipt copy unpublished | Same HTTP 200/body before membership work; common validation/network limit; background errors cannot alter reply; no count, token, points or referral code returned; 2 non-blocking receipt tests and simulated browser test | Actual new/existing inbox journey and statistical timing test in isolated environment; fresh saved-revision scan |

## Resolved (confirmed absent in deep scan of current code)
- Story Pros self-claimed professional bonus: admin verification + ledger, live; no balances changed.
- Bulk-email diagnostics leaking addresses: allowlisted categories only, published.
- Email-queue functions callable anonymously: service_role only, live (401 confirmed).
- Welcome email to chosen address; form-submission enumeration: fixed, absent from fresh deep scan.
- Public download-count inflation: signed-in, once per member/resource/hour; downloads themselves unlimited.
- Administrator-status probing: own account only (services/admins excepted), live.

## Previously dismissed by owner (6)
- Public inserts on contact, lead capture and waitlist forms (3): intended public forms.
- Public music link click records (1): anonymous counters, no personal data.
- Listing public resource files and thumbnails (2): already public assets.

## Dependencies
- Updated, unpublished: react-router-dom 6.30.6, lodash 4.18.1 (override), ws 8.23.1 (override). Latest full suite: 71 website tests + 32 function tests pass. No further package upgrades made.
- Remaining: zod 3.25.76 high (fix needs Zod 4, deferred by owner; server-side inputs are size-bounded). React Router 2 moderate (fix only in v7; SSR not used; return paths allowlisted).

## Accepted risks / limits
- Backend logs only cover a few days with no export; older email-queue access cannot be reviewed. Records look clean.
- Private-file migration deferred by owner.

## Manual checks outstanding
Stripe webhook active; one test-mode or real purchase closing browser after paying; real signup + verification; password reset; Google/Apple sign-in on live site.

## Latest verification and limitations

- Quick scan 02:46:08 UTC: no new actionable database findings. Connected-provider check skipped because its connector is not configured; do not call all services independently verified.
- Baseline deep scan completed 02:46:25 UTC against **139bb371**, before this turn's fixes. It lists 4 Critical and 10 Warning entries (including duplicated dispute paths). A fresh scan of remediation **21911360** is required; baseline is not current-fix evidence.
- Newly reported Critical entries require investigation, not dismissal: public paid goal templates; public admin waitlist guide; subscribing another person to a mailing list. None is confirmed exploitable in this turn. Checkout Critical remains open. Newly reported recovery/newsletter-trigger warnings also await evidence review. Do not clear these based on prior assurances or broaden this turn's authorized fixes.
- Retry completed 02:47:39 UTC but reused code-analysis timestamp 02:46:25 and pre-fix snippets (newsletter welcome branch, download query and signup response). Despite `up_to_date: true`, this result does not independently confirm remediation. No repeated scan loop initiated; current-revision analysis remains unverified. Database checks refreshed, dependency results still older than the separately run dependency check.
- Dependency check: Zod 3.25.76 high; Router 6.30.6 two moderate advisories remain. SSR hydration path unused; return paths allowlisted. No Lodash/ws advisories remain. Zod 4 and Router 7 still deferred by owner.
- Actual signed-in browser: French original PNG downloaded twice (2,103,076 bytes each); Library/admin/Translated Resources/Music/Story Pros render without page errors. Download-count restriction is analytics-only. Signup browser receipt was simulated, no emails sent. Private paid-resource dispute tests use fake records, not modified live purchases.
- Live migration adds only private newsletter delivery state and seeds known prior welcome sends. No waitlist registrations, consent rows, rewards, member balances, purchase rows or storage permissions changed.
- Publication would include approved dependency updates **and** the targeted neutral signup receipt copy. Backend protections are already deployed. No unrelated design changes; publication and finding dismissal remain held.
- Instructions and blockers: `docs/manual-security-verification.md`. Campaign proposal: `docs/storypros-campaign-closure-proposal.md`; historical promise review: `docs/storypros-reward-review.md`. May first-20 revision confirmed from owner and original May 11 chat; no campaign closure implemented.
- November 30 follow-up: quick scan 02:49:57 UTC adds no actionable database findings; connected-provider check remains skipped. Fresh deep scan started against saved 74d69ec5, containing the three deployed protections, not the pre-fix baseline. Result pending; no findings dismissed.
- Tests rerun: 71 website tests and 28 isolated function tests passed. Newsletter database claims deny anonymous/member execution; three known historical welcomes remain sent. Function tests cover identical signup receipts, first-time/concurrent welcome claims, suspended access refusal, unrelated entitlement preservation, restoration and checkout ownership/product/replay checks. These are isolated tests, not completed real signup/inbox/payment/dispute journeys. No live purchase rows, membership status, email messages or storage permissions changed in this follow-up.
