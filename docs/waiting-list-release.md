# While You’re on a Waiting List

The storefront uses `/shop/while-youre-on-a-waiting-list`. The player and guest recovery share `/listen/while-youre-on-a-waiting-list`. Both purchase types use the existing checkout, verified fulfilment and email retry infrastructure. New installations seed an inactive product.

## Price for new purchases

The one-time guide price is **$15.99 USD**. Both purchase buttons and the Resource Library read the active `products` row for resource `1e2b966c-72d1-46ad-ae40-e64c6790d151`. Store `price = 1599` in cents and `currency = 'USD'`. The storefront and checkout share the approved price check in `supabase/functions/_shared/waitingListPrice.ts`. Checkout also retrieves the configured Stripe Price and checks its ID, amount, currency and one-time terms. A mismatch blocks new sessions. Only this guide’s sessions set `adaptive_pricing.enabled = false` to keep checkout in USD.

The draft seed leaves sales disabled and the Stripe Price ID empty. It skips existing rows. If a previous draft was seeded, keep sales off until outstanding sessions have expired or settled. Then update only this guide’s product row with the new amount, currency and matching `stripe_price_id` together. Use a separate fixed one-time Stripe Price for each environment. Preserve prior purchases, recorded amounts and listening access.

## Confirmation after payment

The guide alone uses Stripe’s per-session branding settings with API version `2025-09-30.clover`. Checkout uses `/email-assets/empowered-dld.png` and `/apple-touch-icon.png`. Other products keep their current Stripe API version and branding.

The guide confirmation and recovery emails use the Empowered DLD wordmark on an opaque cream background at `/email-assets/waiting-list-logo.png`. Check that the configured HTTPS origin serves all three images without requiring sign-in. A Gmail image proxy must be able to fetch the logo. Check a fresh message in light and dark mode and verify that blocking remote images still leaves “Empowered DLD” and the listening link readable.

After payment, Stripe returns to the listening URL. A pending payment shows a verification message. A successful server exchange shows **Your guide is ready** and waits for **Start listening**. Keep prices and payment labels off the guide confirmation. Show the listening link destination only when the server verifies the recipient and the email provider has accepted the message. Returning by email or an existing pass opens the player directly. Confirm on a phone that the new page is visible before the player and that the player stays closed after a failed payment.

Stripe’s signed webhook and the return handler share the same purchase and email claim. Test email dispatch with delayed, failed and repeated events. Check that the on-screen email status reflects provider acceptance, that a delay still allows listening after successful payment, and that a completed order sends only one copy. The separate rehearsal has its own email handler and player. Verify the website webhook and guest link independently.

## Immediate email in the isolated sandbox

1. Use an independent test database and a test-only Stripe key. Keep the storefront private. Use an intercepted mail provider with synthetic addresses first. Set the server-only test origin and inbox before opening checkout. Never put either a real recipient address or a secret into Git.
2. Deploy the matching functions to that project only. The Stripe endpoint accepts a raw POST without a Supabase user token. The handler verifies the Stripe signature before reading the session or database. Register the sandbox destination at the deployed `/functions/v1/stripe-webhook` URL for `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Store its own signing secret as `STRIPE_WEBHOOK_SECRET`. Keep production endpoints untouched.
3. Create the purchase through this build's own checkout with its configured test Price. The separate phone demo uses a different product reference and cannot drive this handler. Use a fixed one-time $15.99 USD sandbox Price and no tax for this rehearsal only. Send an invalid signature and confirm HTTP 400 before trying a successful order.
4. Confirm the sink records one message with the correct private player link. For a phone delivery test, configure only the authorized test inbox and a verified sandbox sender. Confirm the existing gateway keys and disable click tracking. Keep real customers out of the database. Use a fresh synthetic guest identity for each purchase.
5. Complete the test on a phone with Stripe's test card. Close the checkout tab after payment. Check for one provider acceptance and one message in the test inbox. Open the email on the phone and confirm the player opens directly. Replay the same signed event in Stripe. There should still be one message. Check declined and delayed payments separately. Do not treat a redirect as payment evidence.
6. The first attempt runs during fulfilment. An authenticated retry job handles temporary provider failures. Check its authorization separately. The same email claim and idempotency key cover concurrent browser and webhook attempts. Confirm the server exposes no recipient address on the sandbox confirmation screen. Disable the isolated checkout after the test.

### Offline verification

With Deno and the imports already cached, run this from the project root. The test uses Stripe's local signing helper, captures the actual webhook handler and intercepts Stripe retrieval, database writes and mail delivery. It needs no credentials or network permission.

```sh
T=supabase/tests/waiting-list
deno test --no-config --cached-only --no-lock --node-modules-dir=none --deny-net --import-map="$T/imports.json" "$T/guide.test.ts"
```

## Release controls

| Setting | Location | Purpose |
| --- | --- | --- |
| `VITE_WAITING_LIST_VISIBLE` | Build environment including sitemap prebuild | Defaults to `true`. Set to `false` to hide the landing page and listings. |
| `VITE_WAITING_LIST_SAMPLE_URL` | Frontend build | Defaults to the approved free sample. An explicit empty value hides the sample. |
| `WAITING_LIST_SALES_ENABLED` | Server | Defaults to `true` on the official backend only. Set to `false` to pause new sessions. The product, private resource and Stripe Price must also pass the server checks. |
| `WAITING_LIST_TEST_ORIGIN` | Sandbox server | Required for test keys. Use the isolated HTTPS frontend origin with no trailing slash. Live keys use the canonical production origin. |
| `WAITING_LIST_TEST_INBOX` | Sandbox server | One approved address for audio guide confirmation, retries and recovery, regardless of checkout input. Required for test keys. Remove it entirely in production. A test inbox with live credentials blocks checkout and delivery. |

1. Use the isolation plan in [Stripe integration tests](stripe-isolated-test-project.md). Use a separate database, synthetic accounts, private fixtures, sandbox keys and a mail sink. Confirm that project configuration targets the isolated environment. Keep production credentials, jobs, customer records and storage out of tests.
2. Check that the existing purchase, private resource, retry and rate-limit schema is in place. Apply the draft seed once via the project's normal migration runner. The Drizzle and Supabase copies are equivalent. Confirm the resource is private and unpublished with no file URL and the product is inactive with no Stripe Price ID. Check the seeded amount and currency against the price above.
3. Deploy matching versions of `create-checkout`, `verify-payment`, `stripe-webhook`, `generate-download-url`, `recover-audio-guide`, `guidebook-email-retry` and their shared modules. Configure per-environment secrets through the project's secret manager. Check gateway routing to the signed Stripe webhook and the authenticated retry job. Verify signature checks, active purchase checks and email limits.
4. Use private storage under `resources-private/waiting-list/`. Block direct public and ordinary client reads. Test byte ranges and signed URLs. Use synthetic fixtures for isolated testing. For approved releases, keep the recordings, scripts, PDFs and release archives outside this repository. From the repository root, run `node scripts/upload-waiting-list.mjs /path/to/Private` on Node 22.18 or newer. This checks 22 required files and the transcript timing indexes locally. If recordings change, regenerate and review the corresponding timings. Only after confirming the target and approval, supply server-only `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` locally and append `--upload`. The helper refuses to overwrite different bytes.
5. Match the Stripe Price ID, one-time fixed amount and currency to the product. Enable the test product, publish the private test resource and turn on both switches only in the isolated environment. Verify purchase as guest and member, cancellation, delayed confirmation, duplicate webhooks, tab closure before redirect, sign-in and guest recovery. Check emails in the sink and verify access restrictions for unpaid, unrelated and refunded users. Test the original Parent Guidebook too.
6. After sign-off, deploy with both switches off. Confirm production storage permissions, email sender, private links without tracking, tax treatment, final price and published resource privacy. Enable the approved sales configuration and rebuild the frontend for launch. Monitor checkout, mail retry, media errors and transfer usage.

To pause new sales, turn off the server switch first and rebuild with listings hidden. Leave the matching price, verification, webhook, buyer access, email recovery and private storage available for existing and in-flight orders.
