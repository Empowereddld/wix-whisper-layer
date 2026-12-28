# Gelato catalogue sync

- Only the managed schedule credential or a verified admin session may start a sync; the Gelato key stays server-side and is never returned.
- Customers never trigger Gelato requests: pages read the saved catalogue, and syncs are limited to one per minute.
- A failed or empty provider answer leaves the saved catalogue untouched; products missing from a successful answer are marked removed, not deleted.
- Record only allowlisted error categories, never provider messages or bodies.
- Save only lasting image links (the shop CDN ones); Gelato's own preview links expire within a day.
- Each sync also publishes sellable products to `merch_products`/`merch_variants` via the pure, tested `siteCatalogue.ts`, reading regional prices and photos from the shop's public storefront first, so a shop failure changes nothing. It never writes `print_ready` and keeps edited wording/photos of merch already on the site.
- Book editions are separate Gelato products grouped into one book with Language and Format options, read from the edition's name; unknown names are reported as unplaced, never guessed onto the site.
- It does not take payments or submit orders; `merch-checkout` does that from the site's own merch catalogue.
