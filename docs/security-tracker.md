# Security remediation tracker (internal)

Single running tracker. Update it after every fix or scan; do not start a new document per scan.
Last updated: 2026-11-30 03:41 UTC. Targeted email safety deployed independently after tests; website remains at approved 03:20:52 publication. No finding dismissed.

## Open scanner findings

| # | Finding | Level | Genuine? | Status | Evidence | Next action |
|---|---|---|---|---|---|---|
| 1 | Paid access granted from payment return page | Critical | No (design choice) | Safeguarded, live | 7/7 isolated checkout tests (wrong account, wrong product, unpaid, replay, duplicate payment); webhook signature rejection tested; shared fulfilment path | Owner decides whether to dismiss in Security view; confirm Stripe webhook endpoint active |
| 2 | Referral clicks award points | Warning | Intended feature | Safeguarded, live | Max 3 members per network per day, once per member per day, daily points cap, malformed codes rejected (239 existing codes pass) | May reward revision confirmed; closure remains proposed and inactive |
| 3 | Verification email resend by typed address | Warning | Low | Safeguarded, live | 4 resends/member/day, 15 min wait, old links stay valid 7 days, unknown address gets neutral reply | Accept, or remove typed-address resend (feature change) |
| 4 | Newsletter re-sends welcome to existing yes subscriber | Warning | Yes | Fixed in live service, independent scan pending | Atomic private claim across all send paths; 3 historical sends backfilled; existing consent restores tag without welcome; 4 isolated database and 3 helper tests | Controlled-inbox delivery check, fresh saved-revision scan |
| 5 | Newsletter action reads waitlist records | Warning | Low | Safeguarded | Rate-limited, uniform reply | Accept |
| 6 | Member can download paid resource during open dispute (two scan entries) | Warning | Yes | Fixed in live service, independent scan pending | Exact member/resource lookup now requires completed + active; 3 lookup regression tests, restoration policy tested; no purchase rows changed | Isolated dispute integration test, fresh saved-revision scan |
| 7 | Story Pros signup reveals whether an email registered | Warning | Yes | Fixed in live service and published website | Same HTTP 200/body before membership work; common validation/network limit; background errors cannot alter reply; no count, token, points or referral code returned; 2 non-blocking receipt tests and simulated browser test | Actual new/existing inbox journey and statistical timing test in isolated environment; fresh saved-revision scan |
| 8 | Paid goal templates in public browser assets | Critical | Confirmed prior exposure | Published removal verified; scanner finding unchanged | Old chunk 404 across www/apex/Lovable domains, normal and cache-busting requests; 177 current scripts contain none of the 46 protected templates; live owner-admin fifth goal works | Ordinary buyer E2E in isolated project; fresh scan confirmation; prior downloads/caches cannot be recalled |
| 9 | Internal administrator guide in public browser assets | Critical | Confirmed prior exposure | Published removal verified; scanner finding unchanged | Old chunk 404 across all three domains; current scripts omit guide markers; live administrator guide and sections work; signed-out route requires login | Fresh scan confirmation; non-admin isolation test passed, real non-admin session still manual |
| 10 | Subscribe recent contacts / footer addresses (two Critical entries) | Critical | Yes | Independent consent containment deployed | Public form row no longer authorizes marketing; signed confirmation or verified ownership+yes; 18 access/consent tests pass; live nonexistent-address requests neutral and no mail | Controlled inbox first confirmation/repeat delivery; fresh deep confirmation |
| 11 | Recovery email trigger (three warnings across signup and recovery handler) | Warning | Necessary recovery; timing/cross-path allowance gaps confirmed | Background neutral replies and shared atomic limits live; not dismissed | Both recovery entry paths share 3/day and 15-minute recipient cooldown; failure denies sending; stored-inbox intercepted test passes | Owner-controlled inbox check and isolated statistical timing review |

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
- Updated and published: react-router-dom 6.30.6, lodash 4.18.1 (override), ws 8.23.1 (override). Current complete run: 73 website + 29 shared function + 18 new access/consent + 4 live denial tests = 124 passed. No further package upgrades made.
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

## Approved publication verification, November 30 03:25 UTC

- Only reviewed website changes published: protected tool/guide loading, neutral signup receipt, targeted dependency updates, supporting tests/types/style extraction. Shopify, checkout UI, auth flows, Library, translated resources and music have no unrelated source changes. Already deployed security functions and migration records were included in the saved repository, not new unreviewed behavior.
- Publication confirmed 03:20:52.926 UTC. Before final documentation changes, publish settings reported no unpublished changes. This follow-up adds internal documentation only; no second publication needed for functionality.
- Both old protected chunks and the old entry script return 404 on `www.empowereddld.com`, `empowereddld.com`, and `wix-whisper-layer.lovable.app`, with and without cache-busting query. New protected chunks return 200 without plaintext. All 177 scripts referenced by the current entry were checked against all 46 paid template strings and guide markers: zero matches.
- Cache limit: prior chunks advertised one-year immutable caching. Fresh requests on all three domains no longer deliver them, but existing browser caches, earlier downloads, third-party archives and every geographic CDN edge cannot be recalled or globally certified by these checks. No claim of universal erasure.
- Actual production browser: owner-member Library and two original French PNG downloads, each 2,103,076 bytes; administrator guide sections and fifth paid goal; four analytics chart surfaces and Story Pros chart; all ten language-code accordions; nine exact-resource login returns; eight new-tab book links; Resources dropdown. Shopify catalogue/product/variant/cart controls render. Desktop 1440 and mobile 393 have no horizontal overflow. Zero observed page errors.
- Payment/ownership/dispute/non-buyer cases are isolated tests, not new Stripe transactions. Google/Apple return tests and paid selection are simulated. New signup, emailed confirmation/reset, ordinary non-admin/non-buyer sessions, completed Shopify cart/checkout and actual Stripe notification integration remain manual/isolated follow-ups. No real payments, bulk emails, participant contact, storage changes, balance changes or campaign closure.
- Quick database scan 03:22:57 UTC: no new actionable findings; connected-provider check skipped. Dependency scan after publication: Zod high and two Router moderate remain; no Lodash/ws advisory. No Zod 4/Router 7 update.
- Fresh deep scan submitted after publication request against saved website revision `9bdb26cb` (contains all approved protections), task `security_scan/security-scan-51a660d5-acfd-48f5-86f4-38b3ac526ca2-9bdb26cb75f40b5488aea51371d51d5ebeff3f9e-c2f5e03c`; pending. Later documentation-only commits may mark it stale without changing protected website code.
- Older scan task on `67fac838` completed 03:24:18 UTC, explicitly not up to date: four Critical entries (paid templates, guide, two mailing-list paths), six warnings (newsletter trigger/lookup, signup recovery, two dashboard recovery paths, new reminder-email HTML injection). It omits checkout but that is not approval to dismiss or proof of provider integration. Old plaintext snippets contradict verified published removal; do not treat this as latest-code confirmation. New reminder warning awaits evidence review; no automatic fix or dismissal.
- Separate Stripe plan: `docs/stripe-isolated-test-project.md`. Owner must create a blank private project; its own Cloud, synthetic data, test keys and distinct signed sandbox webhook are prerequisites. No Shopify disconnect, production credentials or customer export. Usage-based build/Cloud costs explained; no purchase or provisioning initiated.

## Completed post-publication scan, 03:27:24 UTC

- Requested saved-code scan `9bdb26cb` completed: **2 Critical, 6 Warning**, code analysis explicitly `up_to_date: false` after documentation-only commits. Paid-template, administrator-guide, recent-contact subscription, newsletter-private-lookup and earlier reminder-HTML entries are absent. This supports the verified content removal, not a universal clean-security claim.
- Critical checkout return fulfilment remains; eight isolated cases and direct Stripe re-fetch protect ownership/product/duplicate access. Separate sandbox provider integration still required; no dismissal.
- Critical arbitrary mailing-list subscription remains with the old recent-form authorization snippet, not the current consent handler. Treat as unresolved scanner confirmation despite deployed ownership/consent protections; no repeat scan or automatic dismissal.
- Warnings: public newsletter confirmation trigger; referral-notification emails carrying chosen member names (new); dashboard recovery endpoint trigger; signup-triggered recovery email; private recovery lookup (overlaps recovery trigger); referral-click points (intended, capped). New referral-email warning needs bounds/escaping/rate-limit investigation; not yet confirmed exploitation. Earlier reminder-HTML warning absent, not silently dismissed by the agent.
- Database scan at 03:26:20 is current and has no active findings. Supply-chain result in this deep output is stale at 01:19:34; use the separately refreshed dependency scan (Zod high, two Router moderate), not its empty list.
- No code, permissions, records, campaign settings or finding statuses changed in this completion follow-up. Published deployment remains verified; all subsequent edits are internal evidence only.

## Current-code email investigation and fixes, 03:41 UTC

- Current subscription handler does not authorize marketing from recent public form rows; source/verified consent and suppression protections tested. Remaining Critical mailing finding retains pre-fix snippet; do not dismiss automatically.
- Confirmed recovery response timing gap, independent per-path allowances and read-then-insert/fail-open public email limit behavior. Added service-only atomic claim RPC on existing hashed limit history; newsletter/recovery use it and fail closed. Signup/recovery share 3 recipient requests/day, 15-minute cooldown, 5 network/hour. No global points or campaign throttle added.
- Recovery now replies before private lookup/send and uses stored inbox only. Invalid live recovery gets generic 200; unauthorized waitlist sender 403; invalid newsletter signature 400. No participant inbox tested, real email sent or existing record edited.
- Referral/reminder names were already HTML-escaped; common 255-Unicode-character bound and control/header stripping now applied at sender rendering without changing stored names. International text tests pass. Reminder content remains unchanged. Added missing legacy weekly-digest subject exposed by imported renderer tests, not campaign copy.
- Deployed `find-storypros-dashboard`, `storybuilders-signup`, `newsletter-confirm`, `send-waitlist-email`; service-only RPC privileges read back correctly. No website publication needed for these server fixes; frontend functional code unchanged.
- **139 total passing:** 79 website, 56 isolated functions, four live download-denial checks. Actual intercepted recovery creates signed stored-inbox link; this is not real provider delivery. Build OK. No finding status changed. Fresh quick/deep checks will be submitted from the saved remediation revision; independent confirmation remains pending.
- Dependency source investigation: no Zod collection schema, no Router SSR hydration, narrow return destinations pass added raw/encoded backslash and stored-path tests. Advisories remain, no major update. Secondary npm lock differs from tested Bun/installed versions (Router 6.30.1, lodash 4.17.21, ws 8.19.0); do not certify exports/npm installs patched until lock-only reconciliation, no package changes made here.
- Campaign plan continues only: backfilled owner markers are not reward evidence, obsolete Tier 4 first-50/merch email remains active and unchanged. Proposed replacement documented for explicit copy approval; regular waitlist, eligibility, beta information and all balances preserved. Late verification/approval rules require owner decision.
- Consolidated beginner setup prompt, costs, owner-versus-agent checklist, dependency evidence and campaign clarification: `docs/security-followup-and-owner-checklist.md`. No production integrations connected to a test environment; owner creation/test keys still required.
