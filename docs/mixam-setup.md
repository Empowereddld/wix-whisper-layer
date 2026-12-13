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