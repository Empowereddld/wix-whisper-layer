# Project architecture rules

- Shared `secureDownload` fetches original bytes through existing public or authorized signed URLs and delivers named files; touch delivery uses a ready-to-save action to preserve Safari activation, while previews and payment authorization stay unchanged.
- Registration and incomplete onboarding collect validated names into existing profiles; completed members bypass onboarding unchanged, so name collection never becomes a forced account migration.

- Cloud authentication emails use the managed scaffolded auth-email-hook and action-specific templates; signup copy changes never rewrite confirmation URLs or app-email templates, so authentication and unrelated product messages remain separate.

- Resource organization reuses existing resource records and categories; optional canonical-resource translation links connect versions, while URL gallery state and allowlisted tab-only authentication return paths preserve selections without changing payment or file access rules.
- The public translated page derives posters from published Resource Library records and links by resource ID; book editions use product-specific purchase destinations with mismatches excluded, so no duplicate catalogue or alternative download/authentication path is introduced.

- Use GuidebookHero (separate from the For Parents page hero) as the Parent Guidebook page's sole hero with an opt-in purchase-button slot and the same card/cropped-photo layout as the For Parents hero. All guidebook purchase placements reuse GuidebookBuyButton's existing checkout invocation and single analytics call, so presentation cannot fork payment behavior.

- Keep previewed imagery as in-repo WebP imports rather than CDN asset pointers, because the local preview does not serve `/__l5e/` asset URLs and pointer-based images render broken during preview review.
- Resource Library preview optimization uses exact original-URL mappings to local WebP imports in presentation components only; unknown/editor URLs pass through unchanged and download helpers never use the map, so optimization cannot alter original bytes or payment access.

- Keep evergreen article presentation local to its page and derive visible FAQs and FAQ structured data from one array, so approved copy stays aligned without affecting other pages.

- Guidebook GA4 uses analytics-only explicit browser opt-in, manually allowlisted URLs/events, and stable hashed transaction IDs returned only after server payment verification; no customer identifiers or visit tables, so measurement never replaces payment records or exposes checkout capabilities. Configure enhanced measurement off before activation.

- Header purchase-focused styling is opt-in and announcement exclusions are exact route checks, so guidebook campaign refinements leave other pages unchanged.

- Shared book-promotion sections make page-specific contextual links opt-in, so a targeted editorial change does not add links on unrelated pages.

- Keep long-term music releases on the expandable `/music` page and isolate temporary promotions in dated home-page campaign components, so future songs do not require restructuring permanent content.- Public email-sending functions and Story Pros new signups rate limit through `supabase/functions/_shared/rateLimit.ts` (keyed hashes of the edge-set client address, 2-day purge job), so no raw IPs are stored and browsers cannot spoof the network.
- Public `send-email` templates must match a just-saved form row and render from stored values; privileged callers prove identity with CRON_SECRET, the exact service key, or a verified admin session, never decoded token claims.
- Story Pros dashboard ownership is proven only by the signed, expiring token in `supabase/functions/_shared/dashboardToken.ts` (sliding expiry, absolute cap), never by a referral code, so share links cannot unlock private data.
- Resource purchases are fulfilled only by `verify-payment` from the Stripe session fetched server-side (owner, paid status, line item and currency checked) and unique indexes on `purchases`, so the browser can never declare or repeat a purchase.
- Private resource files are released only by `generate-download-url`, which fails closed: admin, the caller's own completed purchase, or a published resource with zero product rows; any pricing row or lookup error blocks non-purchasers, so price changes can never make a private file free.
- Story Pros points change only through service-role SECURITY DEFINER functions called by edge functions; referral points are awarded once per referred member after verification via `award_referral_for_member` (referral_awards primary key), so browsers can never award or repeat points.
- Professional referral bonuses require administrator-verified status and a ledger claim; delayed approval uses the original referral multiplier, while unknown historical awards never receive automatic top-ups to avoid duplicates.
- Bulk-email diagnostics allowlist error categories and HTTP status only, never provider messages or response bodies, because failures may embed recipient information.
- Admin CSV exports go only through `src/lib/safeCsv.ts` (formula-prefix escaping, quoted cells) and person-supplied text in edge-function email HTML goes through `_shared/html.ts` escapeHtml, so spreadsheets and staff emails never execute user input.
- The Story Pros Tier 2 guide lives only in the private bucket and is released by `_shared/rewardFile.ts` (signed email link or dashboard pass, verified 35+ points, 5-minute link), so reward files never sit at a public URL.

- `emailoctopus-subscribe` trusts only the exact service key/CRON_SECRET for chosen tags; browser calls send `{source}` and get fixed server-side tags, form sources must match a just-saved row and `hub` uses the caller's own confirmed email, so the public can never subscribe arbitrary addresses or tags.
- Footer newsletter signups go through `newsletter-confirm` action `subscribe` in a fixed order: do-not-email list first, append-only consent record for a just-saved footer row, tag restore only for an existing yes consent record, otherwise a signed confirmation link; consent records, not contact lists, are the source of truth.
- Paid checkouts are recorded only through `_shared/fulfillCheckout.ts`, shared by verify-payment and stripe-webhook, and guest guidebook emails only through `_shared/guidebookEmail.ts` (atomic claim, provider idempotency key, scheduled retry, admin resend), so a purchase is recorded once and its email is never sent from a second code path.
- Guest access passes travel only in the URL fragment and tab-only sessionStorage (`src/lib/guidebookPass.ts`), never query strings, logs or analytics, so links cannot leak through servers or referrers.

- Translated books live in `src/lib/translatedBooks.ts`: published editions carry official covers and a purchase link only when verified (null hides the button); upcoming editions are text-only with no cover or link, so unpublished books never show stand-in artwork.
- Translated language selection uses the allowlisted `lang` query parameter; counts derive from the displayed catalogue with unique resource IDs, and published grids remain separate from compact upcoming lists, so shared links and growing collections need no duplicate data.
- Security pins for transitive packages (lodash, ws) live in package.json `overrides` within their existing major versions; React Router stays on patched 6.30.x until a planned v7 migration, so fixes never force framework upgrades.
- Email-queue RPCs run only as service_role; `increment_download_count` counts only signed-in callers once per resource/hour (`download_count_ledger`); `send-email` templates send only to the verified recipient with one uniform public reply, so queues, counts and form presence cannot be abused.
- `has_role` answers others' roles only for service_role/DB/admins; verification resends share a per-member daily cap; referral clicks never award points and their public endpoint has no database access, because a referral code proves nothing about the caller.
- Email/resend limits use atomic, fail-closed claims; Unicode-safe email text bounds prevent races and injection.
- Digital items keep one USD base price; other regions are charged the fixed price from `_shared/digitalPrices.ts`, imported by both the storefront and `create-checkout`, and fulfilment checks the amount stamped at checkout, so shown and charged prices cannot differ. Sales in different currencies are never summed.
