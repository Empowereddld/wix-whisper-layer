# Security follow-up and remaining checks

November 30, 2026. Targeted email protections deployed independently; no website publication, participant contact, campaign closure or finding dismissal.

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

**Installer caveat:** Bun/installed packages use Router 6.30.6, Lodash 4.18.1 and ws 8.23.1. The secondary npm lock still contains 6.30.1 / 4.17.21 / 8.19.0. It was not used for these tests; this review did not establish every hosting install command. Do not use `npm ci` from that lock for a new deployment/export. Synchronize it with the approved versions in a separately inspected lock-only maintenance step; no package upgrade or broad regeneration was performed here. Existing advisory findings are not cleared by reachability assessment.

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

After approval, closure needs one transaction-safe earning cutoff across every award path, immutable final eligibility snapshot, continued waitlist/verification/recovery/beta access, preserved claiming/fulfilment and consent preferences. Do not force existing members to register again. No campaign close, reward revocation, retroactive point change or participant message is authorized here.