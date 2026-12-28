# Gelato catalogue sync

- Only the managed schedule credential or a verified admin session may start a sync; the Gelato key stays server-side and is never returned.
- Customers never trigger Gelato requests: pages read the saved catalogue, and syncs are limited to one per minute.
- A failed or empty provider answer leaves the saved catalogue untouched; products missing from a successful answer are marked removed, not deleted.
- Record only allowlisted error categories, never provider messages or bodies.
- Save only lasting image links (the shop CDN ones); Gelato's own preview links expire within a day.
- `merch_products`/`merch_variants` are the authority for prices, photos and wording; a sync (pure, tested `siteCatalogue.ts`) only opens or closes existing options and updates their Gelato product code, so losing the old shop changes nothing. A changed code clears `print_ready` by database trigger.
- New Gelato items are reported in `unplaced` for review and never listed without a site price; malformed, truncated or suddenly much smaller answers are refused as `partial_catalogue`.
- It does not take payments or submit orders; `merch-checkout` does that from the site's own merch catalogue.
