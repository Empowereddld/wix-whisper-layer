# Security follow-up and remaining checks

November 30, 2026. Targeted email protections deployed independently; no website publication, participant contact, campaign closure or finding dismissal.

## Current update, 04:48 UTC

- **155 tests pass:** 88 website, 63 isolated functions and four live private-download denials. Resend/referral network limits now use atomic fail-closed claims; administrator-role denials are uniformly false. Original reward values and historical records remain intact.
- Real owner-session Library access, two identical original French PNG downloads and administrator guide access pass; signed-out guide redirects to login. New password/email/OAuth/provider journeys are not claimed verified.
- The running deep scan targets pre-maintenance `cd33ddb7`, not these latest changes. A final committed-remediation scan is still needed after that task completes; the 04:47:53 basic check has no new actionable findings, with connected-provider check skipped.
- Separate Stripe project/test secrets and permission for an owner-controlled inbox remain unanswered prerequisites. No real email or charge sent. No publication readiness certification until provider/inbox/latest-scan gates are met.
- Older log retrieval by Lovable staff is not confirmed by official documentation. Absolute date selectors and 90-day email analytics do not prove historical queue-access retention; no staff contact was made.
- The obsolete Tier 4 reward line was already corrected and deployed at 04:03 under separate approval. Older sections below describe the state at their recorded time, not an outstanding copy request. Campaign closure/announcement remain inactive drafts.

The single authoritative evidence inventory is `docs/security-tracker.md`.

## Results

**Confirmed and fixed**
- Dashboard recovery previously waited for private member lookup and email delivery before replying, making matched and unmatched timing different. It now returns the same receipt before background work, just as signup does. Stored inboxes receive links; no token or member record is returned publicly.
- Signup recovery and dashboard recovery used separate allowances, permitting more emails by alternating paths. They now share three recipient requests per day and a fifteen-minute recipient cooldown, plus five requests per network/hour.
- Public email limits used separate read/insert steps and continued on lookup errors. Newsletter and recovery dispatch now use a server-only transaction claim with locks, refusing sends on failure and serializing simultaneous requests. Existing hashed limit history and two-day purge remain; no raw address is stored in the limiter.
- Person-entered email text was HTML-escaped already, including both verification reminders. It lacked a common presentation length/control-character bound. The sender now bounds text to 255 Unicode characters, strips header/direction control characters, escapes HTML, and strips subject controls. Accents, combining marks, apostrophes and non-Latin scripts remain; original stored names are not rewritten.
- Importing the legacy sender into tests exposed a missing weekly-digest subject that would fail rendering. Added the matching existing heading as its subject; no reward or reminder copy was rewritten.

**Investigated, no reproduced current bypass**
- Mailing-list finding cites the old recent-form authorization path. Current public footer/program calls request signed inbox confirmation, not immediate provider subscription. Contact/lead sources skip marketing; account sync uses the verified account's own address. Affirmative verified consent, suppression and atomic welcome protections remain. No finding dismissed; controlled inbox delivery still needed.
- Confirmation links bind inbox/source/expiry by signature. Invalid, modified and expired tokens fail. Public confirmation requests are intentionally possible and now atomically bounded; requiring login would break legitimate opt-in and is not proposed.
- Referral notifications follow the database's once-only verified award. The caller cannot select arbitrary recipients at the sender. Chosen names are bounded/escaped; earning rules, points, approved professional bonuses and ledger remain unchanged. A determined person with many verified accounts may still generate legitimate capped/ledger-controlled referral activity; no global campaign throttle or scoring change introduced.
- Recovery warning descriptions overlap: one signup path and two descriptions of the dashboard recovery path. Their private queries are necessary to email the stored inbox, not public record disclosure. Statistical timing and real inbox behavior await isolated/owner testing.

## Evidence and live status

- **139 passed:** 79 website tests, 56 isolated function tests, four live download-denial tests. New coverage includes atomic allowance claims, common recipient limits, fail-closed behavior, neutral background receipts, stored-inbox recovery with intercepted delivery, malicious/international names, signed confirmation tampering and Router backslash returns.
- Four deployed functions: dashboard recovery, signup, newsletter confirmation, waitlist email sender. The private atomic limit function is live and executable only by the email service; anonymous/member execution is denied.
- Live no-send probes: malformed recovery returns the neutral 200 receipt; unauthorized referral sender returns 403; invalid confirmation token returns 400. No real participant address was submitted.
- Content/checkout/access regression tests remain passing; no payment or storage code changed. No real checkout, bulk email, new participant signup, reward adjustment or participant contact was initiated.
- No frontend functional changes. New tests, generated database types, migration records and documentation remain saved but not published. The previously approved website deployment is unchanged.
- Existing test warnings concern dialog descriptions and Router future flags; all tests passed. Preview build reports success. Fresh quick/deep checks will be submitted from the saved remediation revision; findings remain active and independent confirmation is pending.

## Deferred dependency assessment

| Advisory | Actual implementation | Conclusion / next step |
|---|---|---|
| Zod 3.25.76, oversized collection traversal, GHSA-mrhx-c7xc-m3w5 | Application schemas are fixed objects of strings; no application array/set/map schema or server Zod import found | No affected collection input identified. Keep Zod 4 upgrade deferred; reject collection length before parsing if one is introduced. Browser input lengths are not server ingress limits. |
| Router 6.30.6 SSR constructor injection, GHSA-337j-9hxr-rhxg | Client createRoot + declarative BrowserRouter; no SSR hydration | Vulnerable hydration prerequisite not used. Reassess before introducing SSR/data-router hydration. Patched version listed upstream is 7.18.0; no major upgrade made. |
| Router backslash redirect, GHSA-wrjc-x8rr-h8h6 | Auth/resource returns pass through the narrow /hub and resource-ID allowlist, including stored fallback | No attacker-controlled navigation authority identified. New raw/encoded backslash/control-path tests pass. Do not broaden to arbitrary slash-prefixed URLs. |

**Installer reconciliation, November 30:** The secondary npm record now matches the current complete manifest and all 772 Bun package versions and integrity hashes, including Router 6.30.6, Lodash 4.18.1 and ws 8.23.1. Its old missing dependencies and older Cloud-auth entry were reconciled to already-tested Bun versions, not upgraded beyond them. Prepared/validated in isolation; `npm ci --dry-run --ignore-scripts` accepts it. No production installation or publication, and no complete npm-installed app/browser certification. `package.json`, Bun records and installed packages remain unchanged. A permanent parity test prevents drift. Existing advisory findings are not cleared by reconciliation or reachability assessment.

## What you need to do personally

Use only your own controlled inbox/accounts. Each email test sends a real message only when you choose to run it.

- [ ] **Create the separate test project:** follow the initial prompt and setup below; do not remix or disconnect Shopify.
- [ ] **Private visibility and costs:** verify named-tester private access; review usage limits and approve any extra credits/capacity before provisioning.
- [ ] **Stripe test secrets:** select a separate sandbox; enter test keys and its separate webhook secret through the new project's secret controls, never chat. Leave all production settings unchanged.
- [ ] **Actual account journey:** choose a translated poster, create a controlled account, verify its received email, complete onboarding, confirm the same poster opens and downloads. Existing completed accounts should skip onboarding.
- [ ] **Password reset:** receive the reset email for that controlled account; old password fails, new password works.
- [ ] **Google and Apple:** complete provider login from a chosen poster; confirm its return and cancellation behavior. Include Apple Hide My Email only if you want it tested.
- [ ] **Newsletter inbox:** first request receives confirmation but is not subscribed before clicking; confirm once and receive one welcome; repeats do not duplicate welcomes; suppressed/unsubscribed addresses stay excluded. Prefer the isolated test environment for repeat/failure scenarios.
- [ ] **Story Pros inbox:** with approved controlled test accounts, check new verification versus existing recovery email, recovery across both entry paths, names with accents, and cooldown behavior. Do not test on participant addresses.
- [ ] **Physical phone:** save an original file twice on iPhone Safari; desktop/emulated checks do not prove the native save sheet.
- [ ] **Live Stripe configuration, read-only:** inspect the existing enabled notification destination and prior delivery statuses; share only event type/time/status, never customer information or secrets. Do not resend live events.
- [ ] **Shopify:** review existing cart/variant interaction with your own browser. Completed payment/order testing is separate and not performed or required by this security review.
- [ ] **Campaign policy:** approve how pre-closing referrals verified afterwards and professional approvals afterwards are handled. Provide delivered May 27/June 2 emails if independently confirming their copy is desired; do not forward participant secrets.

## What I can verify independently

- [x] Code paths, signature/ownership/consent checks, malicious name escaping and international characters.
- [x] Isolated recovery/dispatch failures and parallel allowance claims, including service-only execution.
- [x] Protected content/access/checkout regression suite; invalid live requests that cannot send emails.
- [x] Published old-file removal, public script content checks, signed-in administrator/member pages and repeat downloads (completed in prior publication verification).
- [ ] Once the independent project exists: synthetic buyer/stranger entitlements, wrong-product access, duplicate/replayed and simultaneous return/webhook fulfilment, controlled sink retries, refunds/disputes and download read-back.
- [ ] Real signed Stripe sandbox events: actual checkout and browser-close test, event delivery/read-back and duplicate notifications. These need the test project/keys first; unit tests are not substitutes.
- [ ] Fresh saved-code scanner confirmation and inspection of any retained pre-fix evidence, only when requested. Never dismiss automatically.

## Exact initial prompt

Paste this into a **new blank private Lovable project**:

> Create a private project named Empowered DLD Security Test with its own independent Lovable Cloud database and storage. This is an isolated Stripe-only test, not a copy of our live website. Do not connect Shopify, our production database, production Stripe credentials, customer records, EmailOctopus, real email delivery or existing integrations. Use synthetic confirmed test accounts, synthetic products and private test files. After I add an @mention of Empowered DLD Parenting, copy only the relevant reviewed checkout creation, payment verification, signed webhook, entitlement/download handlers and required shared helpers/tests. Keep production fulfilment and entitlement logic identical; place test-mode rejection and a non-delivering email sink at the test boundaries. Reject live Stripe keys/events, production destinations and non-test catalogue IDs. Keep provider calls disabled until independent Cloud, test-only credentials and a separate sandbox webhook are confirmed. Do not import environment files, real records, jobs or secrets. Keep the project private and do not publish publicly. Show the isolation checklist and usage costs first; ask before any paid upgrade, extra capacity or top-up. Prepare buyer, stranger, duplicate-event, closed-browser, refund and dispute tests with database and UI read-back.

### Simple setup steps

1. In the Lovable dashboard, start a new blank project. Paste the prompt above; name it **Empowered DLD Security Test**. Do not use Remix.
2. Keep project access private. Approve a new Cloud instance only in that project; its agent must confirm it is independent.
3. In its chat, type `@` and select **Empowered DLD Parenting** to allow selected code reading, not service sharing.
4. Review its proposed usage/costs before further work. Your current Pro plan supports named-person private publication; no plan upgrade or custom domain is proposed. Building consumes usage-based credits; the second Cloud consumes the workspace's shared Cloud allowance/credits. No fixed total is promised. Stripe test payments move no real money and incur no live processing charges; do not enable paid add-ons.
5. Open Stripe and choose/create a separate sandbox. Supply only its test keys through the new project's secret-entry controls.
6. Let the new project's agent deploy its test webhook, then use the exact displayed test endpoint to add a separate sandbox notification destination in Stripe Workbench. Enter that destination's signing secret only in the new project. Never edit the live destination.
7. Invite only named testers if privately publishing the test website. Ask its agent to verify isolation before the first test checkout. All test card purchases must happen there, never on empowereddld.com.

## Campaign preparation, not activation

Confirmed current rule: Tier 6 at 500; first 20 signed Dan and Daria books with handwritten note, later qualifiers 100 Story Coins; no merch. Proposed deadline remains December 7, 2026, 11:59 p.m. Eastern, inactive. Keep the full final minute only if approved; the exclusive boundary would be December 8, 05:00 UTC.

Historical owner high-tier email timestamps were requested backfills to prevent catch-up emails; they do not establish qualification or delivered promises. Synthetic deleted test records likewise do not establish real book eligibility. No evidenced real Tier 6 qualifier/slot was found in the previous read-only snapshot; that is not proof about every historical maximum.

The Tier 4 email still contains the outdated first-50-plus-merch line and its normal dispatch schedule remains active. **No copy or schedule changed under this request.** Suggested owner-review replacement: “The first 20 qualifying members to reach Tier 6 (500 points) receive a signed Dan and Daria book with a handwritten note. Later qualifiers receive 100 Story Coins instead.” Approve this targeted email correction separately before deployment; no announcement or participant notice is implied. Three earlier beta qualifiers remain review candidates for the older promise; exact delivered copy is unproven. Preserve evidence, balances and existing benefits.

After approval, closure needs one transaction-safe earning cutoff across every award path, immutable cutoff evidence plus final eligibility after any approved grace period, continued waitlist/verification/recovery/beta access, preserved claiming/fulfilment and consent preferences. Do not force existing members to register again. No campaign close, reward revocation, retroactive point change or participant message is authorized here.

## Consolidated priority order, November 30 03:45 request

1. Read-only live Stripe destination/event-status check; no resends or changes. Create the isolated private test project and confirm isolation/costs/test secrets. These unblock the remaining Critical payment integration evidence.
2. In that isolated project, real signed sandbox checkout, browser-close fulfilment, wrong account/product, replay/concurrency, refunds/disputes and UI/download read-back. Agent drives; owner supplies project and secrets. No live payment.
3. Owner-controlled newsletter first confirmation, one welcome, repeats, suppression/unsubscribe. Owner-controlled Story Pros verification/recovery across both entry paths and cooldown. These send real messages only after owner chooses to proceed; never participant inboxes.
4. Fresh controlled Resource Library signup, received verification, onboarding names and exact-resource return; password reset including old-password failure/new-password success. Earlier owner-passed signup is preserved as evidence, but predates tonight's protections.
5. Actual Google/Apple return and cancellation from a selected resource; optional Apple Hide My Email. Ordinary non-admin/non-buyer must not see administrator guide or private paid content.
6. Physical iPhone Safari two saves of the same original PNG and PDF. Previous owner checks remain valid; recheck only for current-change confidence, not because they are erased.
7. Shopify product/variant/cart smoke check without ordering; book links/navigation/languages already passed and need not all be repeated unless affected.

## Scanner evidence, November 30 03:45 request

- Basic database check completed 03:46:12 UTC: no new actionable findings; connected-provider check skipped because the connector is not configured.
- New deep task explicitly targets saved **853f6fed849bb3fa77103710529aa02730bb089d**, which includes tonight's deployed email protections. Submitted before dependency/documentation edits; result pending. This is saved-code analysis, not live-provider/inbox proof. Later documentation/lock/test commits must not be confused with older email logic.
- Previous deep code analysis remains timestamped 03:27:24 UTC with `up_to_date: false`, before tonight's email protections. All eight retained entries belong to that older analysis: two Critical (checkout, mailing-list subscription) and six Warnings (newsletter trigger, chosen-name referral email, three overlapping recovery entries, referral clicks). Mailing-list evidence explicitly cites the pre-consent recent-form handler. Newsletter/recovery/referral-email evidence does not independently evaluate the new atomic limits/background replies/text bounds. Checkout and referral clicks remain integration/intentional-feature follow-ups, not erased by this email work.
- Supply-chain evidence in that older output is 01:19:34 UTC and stale. Fresh separate dependency scan reports Zod high and two Router moderate advisories, no Lodash/ws advisories. Findings not dismissed.
- A subsequent older-revision task on **90b3e5a7** completed **03:48:41 UTC**: **2 Critical / 5 Warnings**, explicitly not up to date. It retains checkout/mailing, newsletter/referral-name/two recovery/referral-click entries; the separate private-lookup warning is absent, not dismissed by the agent. The referral-click warning is renamed "Anyone can award points to other members" but cites the same capped click-award path. The newer **853f6fed** task is still pending. A newer completion timestamp does not imply newer source evidence.

## Proposed grace policy

Owner prefers legitimate pre-deadline activity to be honoured after timely verification. Proposed seven calendar days through December 14, 2026, 11:59 p.m. Eastern after the proposed December 7 deadline; staff-only professional reviews proposed through December 21 with unresolved cases preserved for owner review. New post-cutoff earning is excluded, existing verification/referral awards may settle once for documented earlier activity, and original multipliers are preserved. Exact policy/ranking/exception rules await approval. Full proposal: `docs/storypros-campaign-closure-proposal.md`. Campaign stays open; no records or emails changed.

## Requested scan completed, 03:53 UTC

The 853f6fed task completed with two Critical findings (checkout, mailing subscription) and two Warnings (dashboard recovery, referral clicks). Recovery snippets match tonight's current handler, while the retained mailing-list handler snippet is demonstrably superseded. Referral SQL still matches the live RPC; the current calling handler adds network caps, so historical file location alone is not evidence that this warning is obsolete. Newsletter-trigger, referral-name and signup-recovery warnings are absent, not agent-dismissed. Global freshness is false after lock/test/documentation-only changes; it does not invalidate all current source evidence or prove all live protections. Controlled inbox and real signed Stripe tests remain required. The refreshed empty supply-chain findings do not clear the separately identified Zod/Router advisories. No publication, contact, scoring change or finding dismissal.