# Merch print artwork

- Only a verified admin session may use it; the bucket has no browser policies, and uploads use one-file signed targets whose path (option id, content digest, type) is built here and never overwritten.
- Templates live in `_shared/merchTemplates.ts`, matched by exact Gelato product code from official Gelato sources only; an unknown code is refused, never estimated. Cover size is read from Gelato for the file's own page count.
- `print_ready` turns on only through `register_merch_artwork` after the stored bytes are re-verified with a proof reference and confirmation; a database trigger refuses any other route.
- Shirts, the tote and the bottle have no Gelato template to read, so exact codes map to catalogue print areas; each printed side is its own one-page PDF (`default` front, `back`), and checkout refuses a two-sided product missing a side, because a half-printed item must never be sold.
