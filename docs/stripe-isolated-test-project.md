# Private Stripe-only integration test project

Prepared November 30, 2026. Planning only: no new project, billing change, provider connection or production modification has been made.

## Owner setup

1. Create a **new blank project** from the Lovable dashboard, not a remix or full website import. Name it **Empowered DLD Security Test**. Shopify remains connected to the existing production project.
2. Keep the new project private/personal and do not make a shared preview link. If testers need a published site, set publish visibility to **Private**, inviting only named testers, before its first publication. The current workspace is on Pro; named-person private publication is available. A private website does not itself protect its public webhook: signature verification remains mandatory.
3. Paste the setup request below into the new project's chat. Enable **its own Lovable Cloud** only there. Before copying handlers, confirm its database, storage and function destination differ from production. Do not reuse a production environment file or connect an existing database.
4. Reference **Empowered DLD Parenting** using an @mention in the new project. Ask its agent to copy only the selected checkout handlers and required shared helpers from the reviewed saved revision, not the full website, secrets, integrations or customer data. Cross-project access must be allowed in the workspace. No remix is required.
5. In Stripe, create/select a **separate sandbox**, not live mode. Use that sandbox's test secret key and, if required, test publishable key. Add keys through the new project's secret-entry controls, never chat. Do not edit live Stripe keys, products, notification destinations or settings. Prefer a sandbox because some ordinary test-mode settings can be shared with live mode.
6. After the test project's webhook is deployed, use its exact displayed endpoint in Stripe sandbox **Workbench → Webhooks** to add a separate event destination. Store its signing secret only in the test project. Subscribe to the events listed below; keep every production destination unchanged.
7. Review the isolation checklist and costs below before enabling provider calls. No production export, account migration, participant contact or real card payment is required.

## Setup request to paste

> Create a private Stripe-only integration test project with its own Lovable Cloud and synthetic accounts, products and private test files. Do not connect the production database, Shopify, EmailOctopus, a live email provider, production customer records or live Stripe credentials. Use an @mention of Empowered DLD Parenting to copy only the approved checkout, verification, signed webhook, entitlement/download handlers and their necessary shared helpers/tests. Preserve the production fulfilment and access-policy logic; put test-mode rejection and a non-delivering email sink at the test project's boundaries. Keep live mode rejected, all return URLs test-only, and provider calls disabled until we verify independent Cloud and sandbox credentials. Do not publish publicly or copy production environment files, secrets, jobs or data. Show the isolation checklist and expected usage costs before proceeding.

## Technical scope and parity

- Copy `create-checkout`, `verify-payment`, `stripe-webhook`, `generate-download-url` and the guest-access handler where needed, plus their transitive shared helpers including `fulfillCheckout`, `memberPurchaseAccess`, `guidebookAccess`, `guidebookEmail`, `html` and required rate-limit support.
- Recreate only the required schema, authorization rules, unique entitlement indexes and test storage mappings in the independent database. Do not run the production migration archive indiscriminately: it contains unrelated tables, backfills and scheduled tasks.
- Keep the production fulfilment and entitlement checks identical. Record the source revision and compare copied modules before each test run. Change only external configuration and explicitly identified isolation adapters; never silently substitute a simplified fulfilment implementation.
- Seed synthetic buyer A, stranger B, administrator, two different paid products and one no-cost resource. All addresses must be non-deliverable synthetic addresses. In the test project only, create confirmed test accounts without sending messages; do not change production confirmation settings.
- Intercept email transport into an internal non-delivering sink while preserving claims, retries and idempotency behavior. No email credentials, contact imports, production consent history or real outgoing emails. The sink proves intended side effects, not real provider delivery.
- At test boundaries reject live keys, `livemode: true` sessions/events, production origins and non-test price/catalogue IDs. No production-host network requests. Restrict CORS/returns to the test project; keep Stripe webhook signature checks mandatory.
- Webhook events used by the current handler: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `charge.refunded`, `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`, `charge.dispute.funds_reinstated`. Use the same pinned API configuration as the copied handler; compare sandbox event versions before testing.

## Acceptance tests

1. Complete Stripe-hosted checkout using an official test card for buyer A. Close the tab before return; the real signed sandbox notification must create exactly one entitlement. Reopen the UI and read that entitlement back.
2. Attempt to claim A's session as B; no B entitlement. Attempt to unlock product B from product A's checkout; refuse it. Test unpaid/expired sessions, quantity, price and currency mismatches.
3. Replay a delivered event and invoke the return handler concurrently. Verify one database entitlement and one sink receipt, including retry after a controlled failure.
4. Test missing/invalid signature rejection and delayed payment states with real sandbox notifications, not only fabricated JSON. CLI sample events alone do not establish real checkout fulfilment parity.
5. Issue sandbox partial/full refunds and supported dispute scenarios; verify exact matching access suspension/restoration/revocation, preserving the other product's entitlement.
6. Read authorization back through the test UI: buyer downloads twice; stranger and suspended buyer are denied; administrator guide remains administrator-only.
7. Separate actual Stripe sandbox end-to-end evidence from isolated unit tests and simulated notifications. Do not dismiss the production checkout finding until the owner reviews results.

## Costs and constraints

- The current workspace is Pro. A second project does not require disconnecting Shopify or buying a custom domain. No plan upgrade is proposed; confirm private visibility in the new project's settings before publishing.
- Building and testing consumes usage-based Lovable credits. The independent Cloud instance also consumes Cloud credits for instance size, function activity, storage and transfer. The workspace's monthly Cloud allowance is 20 credits, shared across projects, not a new allowance for each project; available remaining allowance must be checked before provisioning. Usage beyond it draws from available credits; no reliable fixed total can be quoted before provisioning.
- Stripe sandbox payments move no real money and are not live transaction charges. No live Stripe processing fees should arise from these test payments; optional paid Stripe products are outside scope and must not be enabled without review.
- Do not add AI, email delivery, a custom domain, paid add-ons or larger Cloud capacity. Review workspace usage limits before building; request approval before any upgrade or top-up.
- The existing preview shares the production database and is not this test environment. Tools in the current project cannot create the new project automatically. The owner must create it; implementation and credential entry then happen in that project's chat.

References: [Stripe sandboxes](https://docs.stripe.com/sandboxes), [testing](https://docs.stripe.com/testing), [webhooks](https://docs.stripe.com/webhooks), [Checkout fulfilment](https://docs.stripe.com/checkout/fulfillment).