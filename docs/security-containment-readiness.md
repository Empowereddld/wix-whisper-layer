# Targeted security containment and readiness

November 30, 2026. No website publication, campaign closure, participant notices or finding dismissals.

## Confirmed live exposure and containment

Unauthenticated Chromium requests on the published domain returned HTTP 200 for `IEPGoalBuilder-ByGz03lk.js` (including paid template text) and `AdminWaitlistGuide-DmMN68Lx.js` (internal procedures). This is live, not development-only. Route guards cannot protect static files.

Independent server deployment succeeded for `get-goal-templates`, `get-admin-guide`, `emailoctopus-subscribe`, `newsletter-confirm` and `send-email` after regression tests. Paid content now has a protected server source: verified member, exact active completed purchase or administrator; non-buyers receive four existing previews and locked headings, never the other 46 template texts or fields. Guide requires verified administrator and sends no-store responses. Unauthenticated requests to both new services return 401. Owner administrator opened the entire guide, collapsed/reopened sections, and filled the fifth paid goal in preview, with no page errors. Ordinary purchaser and non-admin checks are isolated tests, not a newly completed buyer login.

Newsletter containment is already live independently: a public form record no longer authorizes mailing-list subscription. Footer requests use signed inbox confirmation; program updates use source-bound confirmation; contact/lead form entries do not automatically create marketing subscriptions. Confirmed member sync uses the account's own email; general newsletter tags require affirmative consent tied to confirmed ownership or server-recorded inbox confirmation. Existing suppression and unsubscribe behavior remains. Duplicate welcome claims remain atomic; unconfirmed public welcome requests send nothing. Repeat existing newsletter requests have no tag/welcome side effects; confirmation requests have an additional 15-minute cooldown. Existing records/subscriptions are not bulk changed.

**Important remaining exposure:** the published site still serves its old two JavaScript files. The new website removes their plaintext, but cannot take effect until publication. No hosting control to selectively publish just these pages or purge an old hashed asset was established. Do not claim old URLs are protected until requesting both after approved publication. Cached or previously downloaded copies cannot be recalled. If old assets persist, further hosting-level removal must be arranged before declaring containment complete.

## Everything website publication would include

- IEP tool loads protected templates from the server instead of embedding all 50 in public JavaScript. Fixed four preview IDs remain fixed when filtering; reordering/search cannot turn another goal into a preview.
- Internal administrator guide loads its preserved first-party HTML from the administrator-only service; printing, section navigation and native expandable sections remain.
- Previously held neutral Story Pros signup receipt and client handling; no membership details disclosed.
- Previously held targeted dependencies: React Router 6.30.6, Lodash 4.18.1 and ws 8.23.1. No Router 7 or Zod 4 update.
- Associated tests, lockfile, generated type information and internal documentation, which introduce no additional public page features.

Selective frontend publication is not available in the documented flow. User conditional approval requires this list followed by explicit combined-publication approval. Publication is therefore held.

## Checkout against official Stripe guidance

Reference: https://docs.stripe.com/checkout/fulfillment?ui=full-page

Stripe explicitly recommends invoking the same fulfilment function from a landing page in addition to verified webhooks. Webhooks are required because the buyer may never return. That design alone is not a bypass. Our return path fetches the Checkout Session from Stripe, checks signed-in ownership, then shares fulfilment with the signed webhook. Both retrieve current session state, check paid/completed one-time payment, exact product/resource/price, one line item of quantity one, matching currency and positive amount. Matching Stripe price is authoritative; code does not blindly equate charged total with current catalogue price, because discounts/taxes can legitimately differ.

Database unique indexes cover checkout session, payment intent and completed member/resource (plus guest email/resource). Eight isolated fulfilment tests now include concurrent return/webhook calls, besides wrong-account/product/unpaid/replay checks. Refund/dispute policy tests cover partial/full refunds, suspend/won/lost and unrelated entitlement preservation. The Critical checkout finding remains open until actual isolated provider integration completes.

Limits still requiring integration evidence: real signature delivery/configuration; browser closed after Stripe confirms payment; durable one-record read-back and exactly-once email effects; concurrent database behavior against real provider events; refund/dispute handling through notification delivery. The existing member receipt is a post-insert action, so a failure/crash cannot be treated as verified reliable email delivery from isolated entitlement tests alone. No payment processing code or live purchase records changed in this follow-up.

## Isolated payment environment

A network-free synthetic harness is prepared in the repository tests, including concurrent fulfilment and access-policy scenarios. It is not a Stripe test-mode environment. A separate private project is required for actual provider integration; the current preview and live website share Cloud and Stripe. Owner attempted remix and Lovable refused because Shopify-connected projects cannot be remixed. Do not disconnect Shopify. Alternative: create a new blank private project named `Empowered DLD Security Test`, enable its own Cloud, and copy only the checkout/verification/webhook/download handlers and their shared dependencies into it, with a minimal test UI and synthetic catalogue. Do not copy the full app or its Shopify integration. Agent tools available here cannot create that project automatically. Owner can share the new project here for preparation. Do not copy live customer rows, password hashes or secrets.

Provision only after verifying the new project has its own Cloud instance: synthetic buyer and stranger, test catalogue IDs/prices, private test files, Stripe test key and separate test notification signing secret, mail sink, no live email provider credentials or live scheduled jobs. Never reuse production signing secrets. All URLs/return destinations must point to the test project. Reject any Stripe event/session with livemode=true in the test harness and any production origin. Enable real Stripe integration checks only after independent isolation evidence. See manual verification guide for the end-to-end steps.

## Scanner and test reconciliation

The 02:56 analysis has five Critical entries: paid templates, internal guide, checkout, and two mailing-list entries (recent-contact and footer paths). They represent four issue families because both mailing entries share the same handler; the earlier dashboard snapshot showed four entries before the additional recent-contact variant. No issue was hidden or dismissed.

Five warnings are newsletter triggering, newsletter private lookup, signup recovery trigger, and two recovery-endpoint entries describing the same operation. The newsletter trigger carried pre-fix dispatch evidence. New server checks now prevent unconfirmed welcome/subscription and repeat existing-welcome dispatch. Private newsletter queries return no rows externally, but response timing under load is not certified. Recovery-by-email is intentionally public, neutral and rate-limited; two paths have separate buckets and await complete statistical timing/global-cap review, not declared risk-free. Verification resend is absent from this latest list; existing four/day, typed-email cooldown and old-link preservation remain, not removed. Referral click warning also absent, campaign functionality untouched.

Earlier 103 tests meant 71 website tests + 28 shared function tests + four live download-denial tests. The shorter 101 follow-up meant 71 website + 28 shared + two added terms tests, omitting those four network tests. No deleted test or failed test was concealed; comparing only totals was misleading. Current run: 73 website tests + 29 shared tests (new concurrent case) + 18 new access/consent tests; the four live denial checks also passed. Total current run is 124 tests.

New security scan must start from the committed revision, with quick database and dependency scans separately refreshed. A deep scan can remain marked stale if documentation is committed later or reuse older snippets; report timestamps and actual evidence rather than claiming a fully current clean result.

## Participant history clarification

Highest active balances: Amy Thorpe 170, Danielle 169, Kate Makepeace 151, Catalina Fernandez 127, Britney Morrish 109 (another 109-point member also exists). No active Tier 5/6 qualifier; no founder slots or claims. Two old high-tier markers belong to Jinean and Camesha: original April 30/May 1 instructions requested timestamp backfilling to prevent catch-up mail, so they do not prove book eligibility. Their verified lower-tier benefits remain preserved.

Fifty-two deleted 500-point records are synthetic test accounts, not established real book qualifiers. Current points alone cannot exclude an undocumented earlier maximum; no real earlier physical-book qualification was evidenced. Preserve all records and review any credible original promise/qualification separately.

The outdated `email5_tier4` still promises first 50 plus merch, and `dispatch-tier-emails` remains active every five minutes, so new qualifiers can still receive it. No email template changed or participant notice sent under this security scope. Potential prior recipients are Danielle (May 26), Kate Makepeace (May 28) and Amy Thorpe (July 4); two owner markers were backfilled. Stored provider-event sends closely match Kate/Amy timestamps but do not retain subject/body, so exact outdated copy is unverified; Danielle's marker predates stored email logs. Keep participant details and reports private, not in public website assets.

## Preservation and remaining manual checks

Read-only before/after counts remain: 14 purchases, all completed; 254 profiles; 239 waitlist rows. No member balances, rewards, claims, purchase rows, consent history or storage permissions changed. No test emails logged for the nonexistent .invalid address used to check neutral responses. No real payments or bulk emails sent.

Needed: combined-publication approval; post-publication old-URL rejection; real ordinary purchaser access and real non-admin denial; controlled first-time newsletter confirmation/welcome/repeat check; controlled signup/reset and Google/Apple journeys; isolated Stripe-only project and notification test (Shopify prevents remix; use a new blank project). Internal guide and owner-admin tool UI already verified. Campaign and finding dismissals remain held.

### New-project setup request

Create a new blank Lovable project, not a remix, and paste: "Create a private Empowered DLD Security Test project with independent Lovable Cloud. No Shopify, live customer data, live email delivery or live Stripe credentials. Reuse only the selected checkout security handlers from Empowered DLD Parenting after verifying isolation. Use synthetic users/products/files and an intercepted email sink. Do not enable live payments. Hold provider calls until test Stripe configuration is confirmed." Share the project back here; its own agent can provision it. No production integration changes are necessary.

## Latest scan submission limitation

The deep scan started after commit d2cd82e1, but its returned task identifier names older revision 67fac838. It therefore cannot yet be treated as independent confirmation of this containment revision. No repeat scan loop or finding dismissal was performed. Quick database check refreshed at 03:13:47 UTC with no new actionable findings; connected-provider check skipped. Dependency check refreshed: Zod 3.25.76 high (requires owner-deferred Zod 4.6.6), Router 6.30.6 two moderate advisories (v7-only patches); no Lodash/ws advisory.
