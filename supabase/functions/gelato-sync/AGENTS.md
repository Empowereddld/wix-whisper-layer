# Gelato catalogue sync

- Only the managed schedule credential or a verified admin session may start a sync; the Gelato key stays server-side and is never returned.
- Customers never trigger Gelato requests: pages read the saved catalogue, and syncs are limited to one per minute.
- A failed or empty provider answer leaves the saved catalogue untouched; products missing from a successful answer are marked removed, not deleted.
- Record only allowlisted error categories, never provider messages or bodies.
- Save only lasting image links (the shop CDN ones); Gelato's own preview links expire within a day.
- This function caches the catalogue only. It does not take payments or submit orders; `merch-checkout` does that from the site's own merch catalogue.
