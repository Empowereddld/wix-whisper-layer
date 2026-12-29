# Gelato product check (`gelato-sync`)

- Only the managed schedule credential or a verified admin session may start a check; the Gelato key stays server-side and is never returned.
- Customers never trigger these requests, and checks are limited to one per minute.
- `merch_products`/`merch_variants` are the only authority for what is sold, prices, photos, wording, status and product codes. The check reads them and has no way to write them, because the owner requires the shop to run without Shopify and a store listing must never open, close or change an option.
- It asks Gelato's product API once per distinct active product code (at most four at a time). Never use Gelato's e-commerce store API: its only store is the old Shopify one.
- Only a 404 or a deactivated product is `unsupported`; timeouts, refusals and unreadable answers are `not_checked`, never "good" or "gone". Books are also compared with `_shared/merchTemplates.ts` and the page counts in use.
- Do not judge a product by its `supportedCountries` list: it is empty for the kids T-shirts, which Gelato still quotes. Checkout's live quote is the delivery check.
- A run succeeds only when every code is confirmed; record only allowlisted error categories, never provider messages or bodies.
- `gelato_products` is a read-only archive of the old store. `gelato_sync_runs.removed_count` is set only on those old runs, which is how staff history tells them apart from direct checks.
- It does not take payments or submit orders; `merch-checkout` does that from the site's own merch catalogue.
