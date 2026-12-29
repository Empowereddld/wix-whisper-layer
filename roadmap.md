# Roadmap

## Merch checkout on this site with direct Gelato orders (2026-12-14)
- [x] Live Gelato check 03:40 UTC: quotes need a full address; store-variant orders come out not connected (no artwork); product code plus print file gives a priced draft; same order reference returns the same order; all practice drafts deleted.
- [x] Own catalogue (prices per region saved from the shop, photos copied onto the site), cart on the site.
- [x] Stripe checkout for merch, order recorded once (webhook and return page), sent to Gelato automatically; 12 tests pass; browser check on desktop and phone reached the Stripe payment page with CA$25.99 + CA$8.37 shipping. No real payment made.
- [x] Merch Orders admin: send again, status and tracking (not yet seen with a real order).
- [ ] After artwork: save files privately, mark options print-ready, place one real paid order end to end. (Old shop fallback removed 2026-12-29; checkout is Stripe only.)
- [x] 2026-12-28: sync now puts finished Gelato products on the site automatically with shop prices and photos; five books sold through a book, language and format picker on Books and Shop All (34 editions).
- [x] 2026-12-29: shop runs without Shopify: old carts load only site photos, and the weekly/manual refresh checks this site's product codes directly with Gelato (report only). Frontend waits for the owner to publish.
- [ ] Disconnect the Shopify store connection and remaining webhook secret only after the new checkout is verified. (Order receiver removed 2026-12-29.)
- [x] Owner decisions 04:03 UTC: customers pay Gelato's shipping cost; paid orders are sent to Gelato automatically (no approval step).
- [x] 2026-12-29: direct Gelato design ordering live; 13 Book 1 editions open (32 options open, 12 closed). Arabic stays on hold.
- [x] 2026-12-29: Spanish hardcover, eight kids T-shirts and the bottle opened after the agency checked the current designs in the Gelato editor. 42 options open; only the two Arabic editions stay closed (on hold).
- [ ] First real design-based order: Gelato's acceptance is confirmed by its documentation only; waiting on the owner to approve one real or draft order.
- [x] 2026-12-29: /shop lists every product with category tabs and sorting.
- [ ] Owner supplies or confirms print artwork: bottle (recovered file differs from current design), kids T-shirts (back logo size unconfirmed), Book 1 and remaining closed editions. Tote opened 2026-12-29.
- [x] Book 1 back cover address corrected in Gelato; 12 editions now linked to the corrected saved designs (2026-12-29). Each Gelato edit creates a new design number, so an edited option must be linked again.
- [x] Czech paperback and hardcover linked to their fixed Gelato covers; all 14 open Paper Airplane editions now use the corrected designs. 13 shop back cover photos (and the book's main gallery) replaced (2026-12-29).
- [ ] Arabic and English editions (on hold) still show the old address on their two shop back cover photos and have no corrected cover in Gelato. Waits on the owner correcting them or lifting the hold.

## Mixam automatic Dan & Daria printing (2026-12-13)
- [x] Securely save manual API token and region; confirm Dan & Daria books as first physical products.
- [x] Add server-written, administrator-readable print-order tracking without touching existing purchases.
- [x] Prepare protected Print Orders portal and configuration handler; 94 website tests pass, actual administrator desktop/mobile/refresh and signed-out redirect pass; live status/empty-ledger checks pass, invalid caller 401 and submit action 400.
- [x] Retrieve official OpenAPI specification (mixam.ca `/v3/api-docs/public`, saved in Files 2026-12-14).
- [x] Order submission with administrator review, test-only sending, status updates and Mixam notifications (2026-12-14); 18 tests pass, administrator desktop/phone check passes.
- [x] Mixam account sign-in saved; live check 02:55 UTC: connected, billing address ready, specification lookup returns the reviewed copy count.
- [ ] Owner sends one test order with real print files from Print Orders; verify Mixam's reply, status updates and proof.
- [x] Owner decision 2026-12-14: test orders only for now; paid printing stays off until the owner switches it on.
- [ ] Customer-facing physical-book checkout feeding this review queue: needs editions, print files, prices and shipping decisions. Existing Amazon and digital sales remain unchanged.
- [ ] Publication and paid printing remain held for explicit approval.

## Scoped security maintenance (2026-11-30 04:40)
- [x] Repair resend/referral concurrency/fail-open gaps using existing atomic claims; normalize unauthorized role checks after test exposed null/false disclosure. Deployed, no points/records changed.
- [x] 155 tests pass (88 website/63 isolated/four live download denial); live invalid probes and actual owner repeat PNG downloads/admin guide/signed-out denial pass; dependencies/design preserved.
- [x] Update existing tracker with current and historical/dismissed findings, severity/impact, tests/live status/risks; official docs do not confirm older staff log recovery.
- [x] Basic scan post-fix 04:47:53 no new actionable issues; dependency scan retains three advisories. Running deep baseline targets cd33ddb7, predates this maintenance, no dismissals.
- [x] Read 48547732 follow-up completed 05:00:07: zero Critical/three Warnings; reminder evidence superseded, two referral risks retained; mailing/recovery absent, no dismissals or integration certification.
- [x] Fresh basic check 05:00:35 no new actionable findings (provider checks skipped); submit final reminder-inclusive scan before edits, exact source 784833f2 includes all runtime repairs.
- [x] Final 784833f2 deep scan completed 05:07:37: zero Critical/one referral-points Warning; reminder injection absent. All runtime fixes included, only docs differ; stale dependency/provider gaps retained. No findings dismissed or further scan loop.
- [x] Baseline 04:51 one Critical/four Warnings reviewed; two overlapping referral entries, superseded mailing evidence and intentional recovery tracked; checkout absence is not integration proof.
- [x] Confirm/fix administrator-reminder name injection; Unicode bounds/escaping and link escaping, two new tests plus 16 affected regressions pass, deployed sender only without sending. Total retained coverage 157; full prior 155 run retained.
- [ ] Signed Stripe sandbox browser-close/refund/dispute/access checks await independent test project and test credentials; real inbox journeys await owner-controlled inbox authorization.
- [ ] Publication remains held for explicit approval; campaign remains open, records/rewards/storage unchanged.

## Approved reward-message correction and closure preparation (2026-11-30 04:00)
- [x] Correct only Tier 4 obsolete first-50/merch sentence; audit 21 named template branches/other senders and public referral source/live page; no other first-50 physical promise found, 11 targeted tests passed without sending.
- [x] Deploy send-waitlist-email correction only (source hash recorded); owner markers, both accounts, points, rewards, schedules and records unchanged; real inbox verification not performed.
- [x] Expand existing review-only implementation plan and unsent announcement for Nov 30, Dec 7 activity cutoff and Dec 14 verification grace; exact UTC boundaries and separate tentative mid-January beta.
- [x] Update existing tracker with completed two-Critical/two-Warning scan and evidence limitations; no further security changes, dismissals or website publication.
- [ ] Closure activation, announcement/send/publication and professional-review/slot-ranking exception rules await owner approval; no dates or communications scheduled.

## Consolidation requested (2026-11-30 03:45)
- [x] Submit deep scan against saved email-protection revision 853f6fed and label outdated evidence; no dismissals.
- [x] Reconcile complete secondary npm record to all 772 tested Bun versions/integrities; npm dry-run validation and 82 website tests pass; remaining three advisories documented, no major upgrades.
- [x] Prepare exact private Stripe prompt, beginner setup, costs and prioritized manual checklist for direct-chat delivery.
- [x] Read back two owner-marker records; document unchanged active outdated reward email and proposed seven-day verification grace/staff-review policy; keep campaign and records unchanged.
- [x] Read completed 03:53 scan: two Critical/two Warnings; current recovery evidence, superseded mailing handler and old referral SQL clearly distinguished; no dismissals.
- [ ] Independent mailing finding confirmation remains unresolved because retained evidence is outdated; isolated Stripe testing awaits owner-created private project and sandbox credentials; inbox checks and campaign/email changes require approval.

## Approved current-code security follow-up (2026-11-30 03:33)
- [x] Investigate email/recovery warnings; deploy timing, shared atomic limit and bounded international-text fixes; 139 tests pass, no real emails.
- [x] Assess dependency reachability: no affected collection/SSR/untrusted return identified; secondary npm lock discrepancy documented without major upgrades.
- [x] Consolidate beginner Stripe prompt, costs, campaign-marker/email clarification and owner-versus-agent checklist.
- [x] Update tracker with tests/deployed status; no website publication, dismissal, campaign closure or participant contact.
- [ ] Independent Stripe/inbox/provider checks wait for owner-created isolated project, test keys and controlled inbox approval. Campaign late-award policy and obsolete email correction require owner approval.

## Approved combined publication and isolated Stripe plan (2026-11-30 03:17)
- [x] Confirm only reviewed content protections, neutral signup receipt, dependency updates and supporting security records are included; rerun 124 tests and preview member/admin/Shopify checks.
- [x] Publish approved website; verify old chunks 404 on all three domains, no paid-template/guide plaintext in 177 current scripts, live member/admin/Shopify/language/mobile checks pass. Prior caches cannot be recalled.
- [x] Prepare exact new blank private Stripe-only project instructions, independent Cloud, synthetic data, parity checks, separate sandbox webhook and cost caveats.
- [x] Update tracker with production evidence, 03:22:57 quick scan, dependency results and fresh saved-code deep submission. Older scan completed stale; new reminder warning awaits review. No dismissals or campaign changes.
- [x] Read completed 03:27:24 scan: two Critical/six warnings; paid content/guide absent, mailing entry retains old snippet, new referral-email warning requires investigation. No finding dismissed.
- [ ] Real isolated Stripe end-to-end checks wait for owner-created project and test-only credentials; no production connection.

## Approved targeted containment preparation (2026-11-30 03:01)
- [x] Conditional approval 03:04: independent content/consent services deployed after tests. Counts unchanged; anonymous denied, owner-admin UI works, real emails not sent.
- [x] Confirm live paid-template/admin-guide exposure. Old public files remain exposed until website publication; backend cannot revoke static assets.
- [x] Prepare server-enforced paid templates/admin guide and verified-consent subscriptions; 124 tests pass, no website publication.
- [x] Review Stripe official guidance; add simultaneous fulfilment harness test and document isolated environment requirements without live credential changes.
- [ ] Actual isolated Stripe environment blocked: Shopify-connected project cannot remix. Alternative: new blank private Cloud project with only selected checkout handlers and synthetic data; owner creates project, then separately configures test Stripe secrets. No Shopify disconnect.
- [x] Reconcile scanner counts, warnings, test counts and historical reward markers; update single tracker. Active outdated tier email still scheduled, no copy change/contact.
- [x] Combined publication approved and verified November 30 03:20:52; ordinary purchaser integration still waits for isolated test project.
- [x] Run tests and refresh database/dependency scans; deep saved-revision analysis requested, findings/campaign held.

## Confirmed campaign terms and participant review (2026-11-30)
- [x] Record owner-confirmed May revision: Tier 6 at 500, first 20 signed books, later qualifiers 100 Story Coins; proposed December 7, 11:59 p.m. Eastern remains inactive.
- [x] Locate remaining outdated public/email promises and examine earlier qualification without altering balances. Tier 4 email still says first 50 plus merch; three non-owner exposure candidates; owner high-tier markers explained by requested backfill. No evidenced real book qualifier; historical archive limits documented.
- [x] Deliver all-participant reward report with historical exceptions and privacy-preserving internal summary. Private workbook: 179 active members, 93 verified Tier 2+ earners, all 60 deleted rows reviewed, no current Tier 6 qualifiers or claims.
- [x] Rerun approved protection tests; 71 web and 28 isolated function tests pass. No publication or participant contact.
- [x] Read completed 02:56 scan: 5 Critical/5 warnings, including overlapping mailing/recovery findings; current containment follows explicit approval.

## Approved final security checks (2026-11-30)
- [x] Deduplicate newsletter welcomes across all send paths; atomic live claim, 3 known sends backfilled, isolated first-time/concurrency/failure tests pass. Real inbox check deliberately not sent.
- [x] Enforce active paid entitlements during disputes; deployed, restoration and unrelated purchases pass isolated tests; no live purchase changes.
- [x] Remove Story Pros signup disclosure: identical non-blocking receipt, common pre-lookup limits, no private response values; deployed, simulated receipt and isolated scheduling tests pass. Actual email/timing comparison awaits isolated environment.
- [x] Prepare campaign closure proposal only; 20-versus-50 eligibility conflict documented. Waitlist and benefits unchanged.
- [x] Confirm original campaign terms: owner reaffirms May first-20 revision, supported by May 11 project chat; proposed closing date reaffirmed, no closure configured. Delivered May 27/June 2 email copies remain uninspected.
- [x] Provide isolated Stripe test-mode and account verification instructions; payment integration needs a separately approved isolated backend and test Stripe configuration.
- [x] Rerun tests (71 web + 32 function), dependency and quick checks, update tracker; hold publication and dismissals.
- [ ] Independent deep confirmation: baseline finished on pre-edit 139bb371; fresh committed-remediation scan requested. New baseline Critical entries need review, no dismissal or unrelated changes.

## Targeted security fixes (2026-11-29)
- [x] Require approved professional referral bonuses, preserve base awards and original multipliers, prevent duplicates including delayed approval; applied and live definitions/privileges verified.
- [x] Identify historical candidates read-only: nine unknown legacy amounts, seven professional claims (six linked referrers); preserve balances and claimed rewards. Review IDs and query in docs.
- [x] Remove recipient data and raw provider errors from bulk-email diagnostics; 16 tests pass, including isolated PostgreSQL award behavior and both administrator form failure paths. Website publication required for production diagnostics.
- [x] Rerun quick checks and dependency scan: no new actionable database findings; four high and seven moderate dependency advisories remain outside scope.
- [ ] Fresh saved-code deep-scan confirmation awaits scanner completion. No website publication.

## Approved production deployment (2026-11-29)
- [x] Owner approved all reviewed website updates; refreshed security scan has no unresolved critical findings; publication requested for the existing live domain.
- [x] Publication confirmed at 20:25:56 UTC. Production checks pass: both pages, all 10 language URLs and accordion toggles, desktop/mobile navigation, nine exact poster titles and member Download actions, valid original French PNG download, signed-out exact-resource return, matching $9.99 recommended purchase window and guidebook page, seven PDF addresses return non-PDF 404s, desktop/mobile layouts match preview, zero observed console/page/HTTP errors. No payments, migration, permission or purchase-record changes. Fresh password/social login, emailed verification, physical iPhone saving and completed payments remain manual-only; owner previously verified login/downloads/retailer links before approval.

## Targeted deployment preparation (2026-11-29)
- [x] No active source, resource, blog or private-mapping dependency on bundled PDFs found; removed only seven approved copies and confirmed none serves PDF bytes. Storage originals and mappings untouched.
- [x] Nine translated buttons match exact records and signed-in page titles; Google/Apple return wiring tests pass with simulated providers. Real member recommendation opens correct $9.99 guidebook window without changing current page; simulated checkout uses selected resource. Three Music URLs return 200. No charges or checkout sessions.
- [x] Czech pending-link card and nine upcoming listings retained; unpublished draft absent from public Library. Approved design unchanged; publication held. Actual Google/Apple provider login and completed payment remain untested, requiring manual credentials/safe payment environment respectively.

## Translated Resources final refinements (2026-11-29)
- [x] Stack full-width categories with consistent responsive grids, contained images, purple bottom-aligned actions and compact upcoming lists; hide empty categories.
- [x] Add dynamic collection/header counts (10 languages, eight published books, nine unique resources) and allowlisted ?lang= links; preserve bilingual titles using existing originals only.
- [x] Eight grouping/count/link tests pass; Welsh, French, Spanish and Jamaican Creole checked at 1440, 1067, 768, 480 and 393px. Direct-link expansion, selector URL update, reload and exact-poster navigation pass; images load without cropping, rows keep equal widths and aligned purple actions, no horizontal overflow. No publishing or data/access changes.

## Translated Resources resume (2026-11-29)
- [x] Owner reconfirmed registration, actual email verification and arrival at the exact French Word-Finding Strategies poster; do not repeat that completed journey.
- [x] Optimize 33 oversized display previews only (52.94 MB to 2.95 MB), preserving layout, original downloads and seven translated poster previews; no watermarks. Exact-URL mapping leaves future editor uploads unchanged.
- [x] Owner approved existing Could It Be DLD checklist: added one published Library entry be753d26-5288-45af-878d-19c77c38ce1e reusing current PNG, corrected only the blog URL, verified blog-to-resource download (1,616,176 bytes, matching checksum), signed-out login/signup exact return and unchanged article body. Shared-data changes are live without website publication; originals/permissions unchanged.
- [x] Refresh resource/storage inventory: 28 resources (27 published), 21 published public originals plus unpublished artifact, six private mappings; separate public blog checklist. Actual bucket totals 32 resources / 7 private / 49 thumbnails. Report and original SHA-256 baseline in docs.
- [x] Reconcile current collection: seven posters/six book editions listed in report, against owner's nine/eight totals; no missing identities or purchase URLs invented.
- [x] Phase 4 (preview only): eight official covers from Timo's folder, text-only Coming Soon cards, two Czech posters added to the Library from original PNGs (nine posters total).
- [x] Czech Book 1 purchase link supplied and connected (AbeBooks, ISBN 9781069763600); card now shows the purple View / Buy Book button.
- [x] Report 22 passing tests, desktop/mobile sample checks, checksum-matching original PNG/PDF downloads, signed-out exact-poster login return. Owner password-login and physical iPhone saving remain manual. No publishing, original movement, permissions, payments/accounts or deletions.
- [ ] Original-file migration awaits separate approval of inventory, backups, checksums, controlled cutover, tests and rollback.

## Phase 3 registration and download follow-up (2026-11-16)
- [x] Owner confirmed actual email verification, onboarding and arrival at the exact French Word-Finding Strategies poster. This is a manual pass of the previous journey.
- [x] Collect required first name and optional last name on both registration pages and new-member onboarding, using existing profiles only; completed accounts continue bypassing onboarding unchanged.
- [x] Shared PNG/PDF delivery downloads original bytes with descriptive title/language filenames, without changing previews. Desktop 1280px, mobile 393px and touch Save file flows return valid PNG (2,103,076 bytes) and PDF (758,010 bytes). Download click produced zero console/page/request errors. Eighteen automated tests pass.
- [x] Real signup via selected French poster saved ResourceTest / Verification into the existing profile and reached the verification-required screen; email confirmation remains false, no bypass. New test sent to jinean+resource-test-20261116@empowereddld.com (alias delivery unverified).
- [ ] Post-change actual emailed-link click, onboarding name edit/save and final exact-poster arrival require owner verification; no mailbox access. Physical iOS Safari share sheet/save also requires manual check.
- [x] Private-file migration review and proposed backup/rollback/denial tests documented in the Phase 3 test report; public files still accessible directly, no migration or deletion. Separate approval remains required.
- [x] No publishing; deferred email review remains deferred. Website changes are preview-only; the new test account is in the shared backend.

## Phase 3 translated-page connection (2026-11-16)
- [x] Language accordions derive from published Library records and every Get Free Resource opens the corresponding /hub/resource/:id. Seven original PNG posters added once to the existing Library, all downloaded bytes verified against originals; existing records/files and unpublished editor test draft preserved.
- [ ] Six product-specific book destinations reused from existing Books page (French, Spanish, Welsh, Persian), but Amazon blocks independent automated verification (500/503). Existing Czech link resolves to a Persian listing, so no Czech purchase card added. Correct Czech destination and independent retail verification remain outstanding; no invented URLs or changes to Books page.
- [x] Signed-in direct translated-poster access and signed-out poster-to-login-to-signup exact next path verified. Desktop/393px layouts checked, previews loaded and no horizontal overflow. Twelve automated grouping, exact-link, book-destination and existing resource-return tests pass.
- [x] Prior full new-account journey passed by owner report: actual email confirmation, onboarding and final French Word Finding Strategies poster arrival. Post-change named-account retest remains separately pending above; no verification bypass used.
- [x] No website publishing or private-file migration; no account, purchase, authentication or editor changes. Adding published resource rows makes the seven posters available in the existing live Library as well as preview, since they share the same backend.

## Verification email visual refinements (2026-11-16)
- [x] Signup confirmation centred in responsive 560px container with balanced spacing, purple button, unchanged copy and confirmation URL. Deployed auth-email-hook only; deployed preview checked at 1280px and 375px, no images or horizontal overflow. Eight resource/return tests passed; no website publishing.
- [ ] DNS check: managed notify sender active; root SPF authorizes Google, delegated notify SPF authorizes mailgun.org; root and notify DMARC each p=none (monitoring). Google root DKIM key exists, but actual managed-message DKIM selector/signature and SPF/DMARC alignment require received email headers; not independently verified. No DNS changes made or proposed without this evidence.
- [ ] Jinean account remains unconfirmed; updated confirmation resent successfully with hosted preview /signup/role?next pointing to exact Dan and Daria resource. Signed-out resource-to-signup link preserves that same next destination. Waiting for Jinean to click newest email and complete account questions; verification was not bypassed.
- [ ] Later phase: review welcome, password-reset and other account emails for consistent branding and accurate wording. Deferred by user, do not redesign now.

## Resource Library verification email wording (2026-11-16)
- [x] Applied exact approved signup email subject/body/button through managed auth templates and deployed auth-email-hook only. Confirmation URL forwarding unchanged; unrelated app/product email functions unchanged; eight resource/return tests passed.
- [ ] Updated-email delivery and confirmation test: managed auth emails active, first resend accepted during activation but no custom send log; resend after activation hit over_email_send_rate_limit. Retry after hourly cap clears, then owner reviews email and clicks confirmation. Auth limits unchanged; no website publishing or file migration.

## Resource Library language organization (2026-11-15)
- [x] Draft editor check: created, uploaded PNG download + preview, assigned French and Strategy poster category, linked original, saved, edited and reloaded. Test draft remains unpublished.
- [x] Existing-account session and download: original resource opened and Download returned a valid 758,010-byte PDF; nine automated tests passed. Password login itself not exercised.
- [ ] Complete new registration, actual email confirmation and exact-resource return: approved test account created through signup, confirmation email sent, no immediate session; waiting for owner to click email and complete preview onboarding. Local test email redirect mapped to allowlisted hosted preview, no hosted settings changed. Selected-resource-to-signup handoff verified.
- [ ] Phase 3 public Translated Resources connection: waits for complete registration test; private-file migration remains separately approval-gated. No publishing.
- [x] Inspect existing resources, account access, gallery, individual pages and downloads.
- [x] Add combined language/type filters and preserve return-to-gallery selections.
- [x] Add editable language and translation relationships using existing resource records.
- [ ] Full integration and private-file migration: deferred for separate backup, verification and rollback review; preserve seven original PNG posters and support PNG/PDF uploads.
- [x] Phase 2: self-service language/category/translation editing and exact selected-resource return through login/signup/onboarding; no existing file changes.
- [x] Prioritize same-language recommendations; verify authenticated existing resource and editor flows, counts and automated logic tests; no publishing. Live signup email/provider flows and file migration remain separately unverified.

## Music heading comparison (2026-11-15)
- [x] Compare Music title sizing with similarly styled purple page banners; report only, no page changes or publishing.

## Parent Guidebook pre-campaign purchase audit (2026-10-26)
- [x] Audit guest checkout, paid verification, secure PDF delivery, receipt email, recording, analytics and later retrieval; report gaps and proposed fixes without changing checkout or publishing.
- [x] Inspect the current stored PDF and correct the Resource Library's 26-page description only if 27 pages is confirmed.
- [x] Stage 1: per-purchase guest access pass, secure 5-minute download, guest path fix (rollback point 1)
- [x] Stage 2: confirmation page processing state and exact thank-you wording
- [x] Stage 3: Stripe notifications built, signing secret stored (real delivery confirmed by purchase test)
- [x] Stage 4: exact confirmation email with per-customer link, safe retries
  - [x] After 6 failed attempts: purchase kept, admin can find and resend securely, no links/PII in logs
  - [x] Access link works after address-bar removal, including page refresh
  - [x] Stage 5: full test pass (automated checks done; live download + receipt verified by owner purchase 2026-10-26; access-pass retrieval via emailed link on the published site confirmed 2026-10-26; PDF download from the published access page confirmed 2026-10-26)
  - [ ] Stage 6: neutral, rate-limited lost-email recovery
  - [~] Refund test (refund a purchase and confirm access is removed) — deferred by user 2026-10-26
  - [x] Real $9.99 purchase test by owner (2026-10-26: live Stripe session, immediate download worked, exact confirmation email arrived, one purchase record, email accepted on first attempt)

## Parent Guidebook single hero (2026-10-26)
- [x] Remove the original hero at source, connect the new hero to the existing checkout button, and preserve other sections and /for-parents.
- [x] Check desktop/mobile previews, guest checkout initiation and single analytics call; do not publish.

## Parent Guidebook hero photo swap (2026-10-26)
- [x] Replace the shared hero photo with the user's sunlit desk flat-lay (guidebook on a tablet), keeping the same hero layout, and update its description.
- [x] Verify the photo renders on desktop and phone with no overflow or errors; do not publish.

## Parent Guidebook parent introduction (2026-10-26)
- [x] Add the exact existing For Parents hero above all guidebook information without changing the existing content.
- [x] Verify the shared hero and unchanged guidebook content in preview; do not publish.

## Parent Guidebook announcement banner (2026-10-26)
- [x] Apply the approved burgundy campaign banner with the exact wording, full-banner link to /shop/parent-guidebook, and preserved Story Pros config for restore.
- [x] Bold only "Not sure how to talk to your child about DLD" at the user's request; verify desktop/mobile weight, colour and fit in preview.
- [x] Unhide the landing page: noindex removed, /shop/parent-guidebook added to the sitemap, "Parent Guidebook" added to the Shop menu (desktop + mobile).
  - [x] User to complete one real $9.99 test purchase, then confirm the download link and receipt email arrive (done 2026-10-26, live Stripe).
  - [x] Publish requested 2026-10-26 with the user's approval (quick security scan clean first: 6 warnings/info, all previously ignored by the user, no critical findings). The emailed access link points at the live domain, so it can now be tested.

## Explain DLD article approved replacement (2026-10-25)
- [x] Replace article copy exactly, retain approved callout/cards/product layouts and links, and align four FAQs with structured data.
- [x] Verify desktop/mobile content, images, links and accordions in preview only; do not publish.

## Parent Guidebook GA4 preparation (2026-10-25)
- [x] Prepare analytics-only opt-in, safe visits/UTMs, checkout starts and verified deduplicated USD purchase reporting without extra database tables.
- [x] Test prepared tracking and privacy controls with 11 passing tests and synthetic browser flows; native analytics audit reported, nothing published or deployed.
  - [ ] Connect GA4, configure its web stream and verify receipt (waiting on Measurement ID; deferred by user 2026-10-26)
  - [x] Verify real paid download and receipt delivery (owner test purchase 2026-10-26 succeeded).

## Parent Guidebook focused conversion refinement (2026-10-25)
- [x] Apply the approved shorter hero and introduction, improve readability, and emphasize PDF format and closing purchase.
- [x] Keep Story Pros hidden and library navigation secondary only on this page; verify layout, enlargement, FAQ and checkout.
- [x] Use the owner's clarified FAQ: recommended alongside the story, some activities usable independently.

## Contextual books links (2026-10-12)
- [x] Add the eight approved contextual links, preserving designs and existing purchase links.
- [x] Verify all eight destinations and report anchors; do not create topic pages.

## Books final copy cleanup and SEO audit (2026-10-08)
- [x] Apply only the five approved wording corrections, keeping the existing design and other descriptions.
- [x] Verify rendered corrections and report technical SEO, schema, images, and internal anchors; report-only SEO issues left unchanged.

## EmailOctopus integration updates — DONE (2026-10-01)
1. Footer newsletter: duplicate emails now treated as success, `newsletter` tag still synced (src/components/Footer.tsx).
2. Google sign-in name fallback in src/contexts/AuthContext.tsx (only when our fields are blank).
3. Server-side Resource Library sync: sync-hub-emailoctopus edge function, hourly cron, emailoctopus_synced_users table. Backfill completed: 150/150 confirmed accounts synced.
4. Consent wording report delivered; no wording changes (user deferred).

## Standing
- Never change list or tag names in EmailOctopus.
- Never resubscribe contacts who unsubscribed in EmailOctopus.
- Announcement bar wording is locked.

## Newsletter consent flow (approved 2026-10-01)
- [x] Add newsletter_consents table (append-only audit, service-only)
- [x] Story Pros checkbox (new approved wording) + signup fn consent handling
- [x] Resource Library checkbox on /signup/role + consent save
- [x] EmailOctopus: multi-tag support; newsletter tag only on affirmative consent
- [x] verify-email-waitlist + sync-hub-emailoctopus read consent before tagging
- [ ] Test all paths; no list/tag renames; never resubscribe unsubscribed

## Existing-member newsletter prompt (approved 2026-10-01)
- [x] Hub dialog (X/Escape saves nothing; Continue unchecked = decline)
- [x] Story Pros dashboard card (ignored = re-show at most every 14 days)
- [x] newsletter-prompt server function

## Empowered DLD music (approved 2026-10-03)
- [x] Add permanent, expandable `/music` page with the approved song copy and streaming smart link
- [x] Add `/music` metadata, lazy route, and sitemap entry
- [x] Add home-page-only delayed popup for October 3–31 with a 7-day dismissal cooldown
- [x] Verify popup behavior, desktop/mobile music page, metadata, sitemap, and build

- [paused] Set up Google Analytics to track "Listen to What Is DLD?" clicks — waiting on user (husband to help). Existing streaming_link_clicks counter already tracks listens in the meantime.

## Critical security fixes (approved 2026-10-05, one batch at a time)
- [x] Batch 1: A1/A2 + C1 + A6 + rate limits on public email functions (hashed IDs, 2-day retention)
- [x] Fix internal callers (tier, nudge, scarcity, inactivity) — fixed and tested 2026-10-06
- [ ] Decide on held backlog (13 tier + 9 nudge, automated_email_hold_at) — waiting on user
- [ ] Batch 2: A5 founder claims (signed link only, minimal status, confirm before replacing a submission)
- [ ] Batch 3: A4 + A3 + B1 (dashboard token with fixed expiry and absolute max lifetime)
- [ ] Batch 4: B2 + B3 (report first: existing unsubscribe links use ?email= with no signed token)
- [ ] Review function + outbound email logs for past abuse; then delete old waitlist_recovery_attempts rows
- [ ] Retry deep scan

## Security batch 6 (approved 2026-10-07)
- [x] C1 newsletter prompt requires dashboard pass
- [x] C2 mailing-list subscribe locked to trusted callers / fixed per-form tags
- [x] W1 SLP staff alert escaped
- [x] T1 click tracking uses shared address helper
- [x] W2 repeat signup records no consent
- [ ] T2 pre-create Stripe prices (deferred by user)
- [ ] Build 'How to Explain DLD to Your Child' page (preview only, awaiting review before publish)
- [x] Parent Guidebook stage 2: guest checkout (create-checkout/verify-payment guest paths, purchases.user_id nullable + customer_email, /shop/payment-success, newsletter opt-in checkbox with consent record)
- [x] Real-money purchase test of guest guidebook checkout (batch 5A, done 2026-10-26 by owner)
- [x] Make /shop/parent-guidebook indexable and add it to the sitemap and Shop menu (done 2026-10-26)

## Pre-migration review (checks only)
- [ ] Phase 3 verification — waiting on user: iPhone + own-account sign-in, confirm landing page
- [x] Preview image resolution review + no-watermark recommendation
- [x] Migration inventory + public links that would break (incl. externally shared)
- [x] Explain record count changes (resources/profiles/purchases)

## Security maintenance (Nov 30, awaiting owner review, not published)
- Done: react-router-dom 6.30.6, lodash 4.18.1, ws 8.23.1; tests and browser regression passed.
- Open: new deep-scan findings (email queue functions callable by anyone; send-email recipient issues; download-count function) await owner decision.

## Gelato catalogue (2026-12-14)
- [x] Saved Gelato catalogue, weekly automatic sync, admin "Sync from Gelato" button and Gelato Products admin page
- [ ] Confirm the first weekly automatic sync appears in Recent syncs (runs Monday 04:26 UTC)
- [x] Checkout choice for Gelato products: Stripe only, never the old shop (owner, 2026-12-29; replaces the 2026-12-14 choice)

## Story Pros closure retry (2026-12-17)
- [x] Step 1 attempt rejected by the database and rolled back (custom setting in function headers); nothing applied or deployed.
- [x] Corrected closure change prepared and tested in an isolated database; original left untouched for comparison.
- [x] Owner approved: rejected 0023 switched off, corrected change applied once (registration closed 2026-12-17 03:22:27 UTC), 18 Story Pros functions deployed, read-only checks passed, members unchanged.
- [ ] Closing action (ends point earning, starts 14-day grace) awaits separate owner approval; not run.
- [x] Digital items charge real local prices (Dec 29 2026, owner request): no estimates. Live once published; a real local-currency payment is still untested.

## Five-book English paperback set (2026-12-29)
- [x] CA$84.95 set, Canada only: checkout server deployed, shop cards, own page, cart and tests done
- [ ] Publish the site so the set appears to visitors; waiting on the owner
