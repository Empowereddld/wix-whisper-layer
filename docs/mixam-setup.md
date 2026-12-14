# Mixam automatic Dan & Daria printing

## Verified preparation

- The owner selected automatic physical-order fulfillment, manual API-token authentication and Dan & Daria books as the first product family.
- MIXAM_API_TOKEN and MIXAM_REGION are saved in Lovable Cloud. Only presence is checked; neither credential validity nor a provider connection has been verified.
- Preview page `/admin/print-orders` uses the existing administrator guard and layout. Its server handler verifies the JWT and the caller's protected administrator role before responding.
- The print_orders ledger is empty. Authenticated callers have SELECT only, with RLS restricting it to administrators. Anonymous callers have no grant. Only service_role can write. Migrations 0018 and 0019 were applied; the second explicitly removes inherited default grants discovered in read-back.
- The deployed mixam-print handler supports status and orders only. It makes no Mixam requests and does not accept submission, artwork, address or payment parameters.
- Existing Amazon links, Shopify orders, digital guidebook checkout and fulfillment are unchanged. No participant messages, print orders, charges or website publication.

## Checks this turn

- 94 website tests passed with one worker, including six new handler safeguards. Initial two-worker run hit existing local database-test startup timeouts; no test limits or assertions changed.
- Actual info@entreprenerdsagency.com administrator session: desktop and 393px phone layout, saved-credential flags, empty ledger and refresh passed; no page errors. Signed-out access redirected to `/hub/login`.
- Deployed handler: administrator status and orders returned 200, invalid Authorization returned 401, submit action returned 400.
- Latest compilation after the compatible string replacement and grant migration: build OK.

## Official API contract retrieval

The owner requested independent retrieval. Direct HTTP and headless Chromium visits to https://mixam.ca/documentation/api/public both returned 403. US and UK documentation downloads were also blocked. Search-indexed official documentation confirms product/metadata/offer/order route names and TEST_ORDER behavior but does not establish the exact API server, security scheme, complete payload/response schema, status endpoint or idempotency semantics. Accessible official developer repositories did not expose the specification. Do not implement credential-bearing requests from guessed details.

Reference: https://mixam.com/documentation/api/public

## Remaining activation gates

1. Obtain the actual official OpenAPI contract through an accessible official source and verify authentication/server details. No secret-bearing request until its destination is verified.
2. Confirm book editions and languages, approved print-ready cover/interior PDFs and metadata-supported specifications.
3. Confirm physical selling prices, delivery destinations and shipping charges; implement a separate physical-book checkout without replacing digital or Amazon purchases.
4. Build verified-payment-only fulfillment with durable unique claims and uncertain-outcome reconciliation. Never auto-retry order creation until provider idempotency behavior is verified.
5. Verify a TEST_ORDER and proof without payment or printing. Live ordering and publication require separate approval.

This is a setup foundation, not a completed Mixam integration or active automatic fulfillment.

## Order submission with administrator review (2026-12-14)

Contract source: Mixam's official OpenAPI 3.1 file from `https://mixam.ca/v3/api-docs/public` (saved in project Files as `mixam-public-openapi.json`) plus the public documentation page.

- Flow: an administrator prepares an order in Print Orders (book title, Mixam universal key or quote link, copies, cover and inside-page PDF links, delivery address). It is saved as awaiting review. Review shows the saved details, Mixam's reading of the specification and the billing address from the Mixam account; sending needs a ticked confirmation.
- Calls used: `GET /api/public/user`, `GET /api/public/item-specification/{universalKey}`, `POST /api/public/orders`, `GET /api/public/orders/{orderId}/status`, `GET /api/public/user/orders` (reconciliation by `externalOrderId` = `EDLD-<ledger id>`).
- The universal key's leading number is the copy count; the saved key is rewritten with the reviewed number of copies.
- Payment: TEST_ORDER unless the owner sets `MIXAM_LIVE_PAYMENT_METHOD` to `CARD_ON_FILE` or `ACCOUNT`. Not set, so paid printing is off.
- Status updates: `mixam-print-callback` receives Mixam's notifications; Update status reads the same information on demand. Optional `MIXAM_WEBHOOK_SECRET` (created in the Mixam account) enables signature verification.
- Sign-in: Mixam tokens expire after one hour and belong to one site. The saved `MIXAM_API_TOKEN` was not accepted on 2026-12-14. `MIXAM_USER_EMAIL` and `MIXAM_USER_PASSWORD` let the server request a fresh token for each session.
- Checked: 18 handler and rule tests (including Mixam's documented signature test vector); real administrator session on desktop and 443px phone: validation messages, save for review, review dialog, Send disabled while Mixam is not connected, cancel. Practice rows removed.
- Not yet checked: a real Mixam reply to order creation, specification lookup, status read or notification, because no accepted sign-in is saved. No order has been sent.
- Before paid printing: verify one test order end to end, show Mixam's price in the review (`POST /api/public/offers`), confirm delivery service choice, and get the owner's approval. A customer-facing physical-book checkout is still a separate, unbuilt step.
- Update 02:55 UTC: `MIXAM_USER_EMAIL` and `MIXAM_USER_PASSWORD` saved. Live read-only checks pass: account connection, complete billing address, and specification lookup (documented example key resolved with the rewritten copy count). Still unverified: order creation reply, status read and notification, which need the owner's first test order with real print files. Owner confirmed test orders only.
