# Security remediation tracker (internal)

Single running tracker. Update it after every fix or scan; do not start a new document per scan.
Last updated: 2026-11-30 03:13 UTC. Independent server containment deployed; website content removal held for combined-publication approval.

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
| 8 | Paid goal templates in public browser assets | Critical | Yes, live | Protected server source deployed; public asset removal unpublished | Direct old JavaScript request HTTP 200 with paid text; new handler anonymous 401, four previews for non-buyers, 50 for active buyer/admin; owner-admin UI verified | Combined publication approval, old URL retest, ordinary buyer E2E |
| 9 | Internal administrator guide in public browser assets | Critical | Yes, live | Administrator-only server source deployed; public asset removal unpublished | Old JavaScript HTTP 200 with internal guide; new handler anonymous 401, non-admin 403 in isolated test, owner-admin UI sections work | Combined publication approval and old URL retest |
| 10 | Subscribe recent contacts / footer addresses (two Critical entries) | Critical | Yes | Independent consent containment deployed | Public form row no longer authorizes marketing; signed confirmation or verified ownership+yes; 18 access/consent tests pass; live nonexistent-address requests neutral and no mail | Controlled inbox first confirmation/repeat delivery; fresh deep confirmation |
| 11 | Recovery email trigger (three warnings across signup and recovery handler) | Warning | Intentional recovery with residual abuse/timing risk | Neutral replies and existing rate limits; not dismissed | Two entries duplicate the recovery handler; another is repeat signup. No token is returned publicly; sends only to stored inbox | Isolated timing/global-cap review; preserve recovery feature |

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
- Updated, unpublished: react-router-dom 6.30.6, lodash 4.18.1 (override), ws 8.23.1 (override). Current complete run: 73 website + 29 shared function + 18 new access/consent + 4 live denial tests = 124 passed. No further package upgrades made.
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

## November 30 03:01 approved containment follow-up

- 02:56 deep analysis completed with 5 Critical / 5 Warning entries, representing 4 Critical families: the additional recent-contact variant shares `emailoctopus-subscribe` with the footer variant. Dashboard snapshot with 4 Critical preceded that additional entry. All remain visible, none dismissed.
- Signup disclosure and disputed-download findings absent from that analysis. Newsletter trigger retained pre-fix dispatch evidence; current consent checks now block unverified and repeat welcome/subscription paths. Do not call independent confirmation complete until fresh analysis evaluates current checks.
- Live plaintext exposures confirmed on the two published JavaScript files. Backend-only changes cannot remove them. Conditional approval allows independent server deployment; combined frontend publication remains approval-gated and would also include held Router/Lodash/ws updates and neutral Story Pros signup receipt.
- Server deployments succeeded for goal templates, admin guide, subscription, newsletter confirmation and welcome sender. Existing owner administrator accesses guide and all 50 goals in preview, zero page errors. A buyer-only session has not been independently exercised; buyer/suspended/non-admin checks use fake records. Public unauthenticated new endpoints deny access.
- Four live denial tests rerun successfully. Earlier 103 = 71 website + 28 shared + 4 live denial. Earlier 101 = 71 website + 28 shared + 2 terms tests, with live tests omitted. Current 124 includes 73 website, 29 shared (new concurrency test), 18 content/consent and all 4 live denial tests. No tests deleted; earlier totals covered different selections.
- Read-only counts unchanged: 14 completed purchases, 254 profiles, 239 waitlist rows. Test .invalid address has zero send-log entries; no real newsletter or customer messages sent.
- Stripe official fulfilment guidance explicitly recommends landing-page fulfilment in addition to signed webhooks. Critical remains open pending isolated provider integration; original preview shares production, and Shopify blocks remix; use a new blank private Stripe-only Cloud project and separate test credentials. No live Stripe settings changed.
- Full evidence, warning reconciliation, historical markers, active outdated email schedule and publication checklist: `docs/security-containment-readiness.md`. Participant reports remain private. Fresh saved-revision scan requested after commit; database/dependency timestamps must be reported independently.

## Latest scan submission limitation

The deep scan started after commit d2cd82e1, but its returned task identifier names older revision 67fac838. It therefore cannot yet be treated as independent confirmation of this containment revision. No repeat scan loop or finding dismissal was performed. Quick database check refreshed at 03:13:47 UTC with no new actionable findings; connected-provider check skipped. Dependency check refreshed: Zod 3.25.76 high (requires owner-deferred Zod 4.6.6), Router 6.30.6 two moderate advisories (v7-only patches); no Lodash/ws advisory.
