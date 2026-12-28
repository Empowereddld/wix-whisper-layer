# Merch checkout and Gelato orders

- Merch is sold from the site's own catalogue (`merch_products`/`merch_variants`, regional prices in minor units, photos under `public/merch`); `merch-checkout` re-prices every cart on the server, quotes Gelato shipping for the entered address and takes payment only for options whose print files are saved, so the browser never sets an amount and nobody pays for an unprintable item.
- Paid merch sessions carry `metadata.kind = "merch"` and are fulfilled only by `_shared/merchRules.ts` `fulfilMerchSession` (atomic claim from `awaiting_payment`, fixed Gelato order reference per order), shared by stripe-webhook and the return page, so an order is sent to Gelato once and never grants a download.
- The legacy shop cart link in `src/lib/merch.ts` is a temporary fallback for options without saved print files; remove it, the shop order webhook and its secret together once every option is print-ready.
- Checkout re-checks, before payment, that the artwork was verified for the current product code and is stored unchanged in the private `merch-print-files` bucket, then pins its files and book page count in the order line, so replacing artwork never alters a paid order.
- A staff resend first looks the order up at Gelato by its fixed reference and adopts it, because Gelato does not promise to reject a repeated reference.
