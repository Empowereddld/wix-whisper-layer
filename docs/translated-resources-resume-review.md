# Translated Resources: Preview Improvements and Updated Migration Review

## Update after checklist approval (November 29, 2026)

The owner approved adding the existing **Could it be DLD? Common Red Flags Checklist**. One published Resource Library record was added, ID `be753d26-5288-45af-878d-19c77c38ce1e`, reusing `resources/fact-sheets/could-it-be-dld-checklist.png` without moving or replacing it. A smaller local WebP is used only for display. The Awareness Day blog now links to `/hub/resource/be753d26-5288-45af-878d-19c77c38ce1e`; a complete before/after comparison confirmed that only this URL changed, with all article text preserved.

Verified: signed-in blog link opens the exact checklist and Download delivers the original 1,616,176-byte PNG with matching SHA-256. Signed-out blog selection reaches login and signup with the exact checklist remembered. Eleven existing preview/download/translation tests passed. Actual email verification was not repeated, and physical iPhone saving remains a manual check.

Current inventory is now **29 resources, 28 published, 22 published public originals**, plus the unchanged unpublished test artifact and six private mappings. The checklist is no longer outside the Library. Its public original is an additional candidate for the separately approved migration; this approval authorized its Library entry and blog link only, not file migration. Storage object counts remain unchanged.

Because the Library and blog use shared records, this data addition and link correction are visible on the existing website without publishing new website code. No website publication occurred. All sections below retain the earlier 28-record review snapshot for comparison; the checklist decision is now resolved, and the original-file migration still awaits separate approval.

## Completed and tested

- Updated 33 existing display images: 20 Resource Library card images and 13 sample pages. Together they decreased from 52.94 MB to 2.95 MB, a 94.4% reduction. These totals describe the complete set, not the size of one page load.
- Display copies are WebP, at most 1200 pixels on the longest side. Existing framing, layout and image content remain unchanged. No watermarks were added.
- All seven translated poster previews are unchanged. Future editor uploads continue using their saved preview addresses automatically.
- Original downloads, resource IDs, accounts, purchases, payment rules, authentication, resource editor and Parent Guidebook delivery were not changed. The standalone Parent Guidebook page images were not changed.
- Desktop and phone-sized checks passed: sample switching, image loading, no horizontal overflow, signed-in poster access and exact French-poster links. No page errors were observed.
- Desktop and phone-size Download/Save file returned the original French PNG (2,103,076 bytes) and English PDF (758,010 bytes). SHA-256 checksums matched direct original-file reads. Phone-size testing used Chromium with its save fallback, not a physical iPhone or Safari share sheet.
- Signed-out selection still reaches login with the exact French poster remembered. Signup, email confirmation and onboarding were not changed. Your previously completed email-confirmation-to-exact-poster journey remains an owner-confirmed pass; it was not repeated.
- 22 automated tests passed across preview isolation, filename/delivery rules, name validation, resource organization and translated resource/book mapping. Latest preview build reports no errors.

## Blog correction: decision required

The Awareness Day article links to `resources/fact-sheets/could-it-be-dld-checklist.png`, the **Could It Be DLD? Common Red Flags Checklist**. This checklist has no matching Resource Library record. **Language Impact Checklist is a different resource and was not substituted.**

The link remains unchanged while you choose whether to add this existing checklist to the Library or hold the correction. Adding a matching record is not silently included in an image optimization. Article wording remains unchanged.

## Current resource and storage inventory

| Item | Current count |
|---|---:|
| Resource records | 28 |
| Published records | 27 |
| Unpublished test drafts | 1 |
| Published translated PNG posters | 7 |
| Library originals already mapped to private storage | 6 |
| Published Library originals still public | 21 |
| Unpublished test original still public | 1 |
| Public original outside Library: blog checklist | 1 |
| Public `resources` bucket objects | 32 |
| Private bucket objects | 7 |
| Public `thumbnails` bucket objects | 49 |

These are exact current database object counts, including nested folders. The older report’s approximate thumbnail counts and “15 English + 7 translated” wording should not be used as the migration inventory: there are **14 published English originals + 7 translated originals + 1 unpublished test artifact** in the Library public-file group. The separate blog checklist is not one of the 28 Library records.

No additional resource records are present compared with the previous 28-record review. The newest stored objects are dated November 16. A historical object-by-object snapshot from the prior review is unavailable, so additions/deletions of individual preview files cannot be proven from the earlier rounded counts. This work added only local display copies to website source, not new storage objects.

## Exact proposed migration list: 21 published originals

**Proposal only. No original was moved, deleted or made private.** All 21 currently returned their original bytes without signing in. Keep formats and resource IDs unchanged; move file access behind existing verified-account delivery only after separate approval.

| Resource | Language | Resource ID | Current original path in public storage |
|---|---|---|---|
| Self Advocacy | Catalan | `71191caa-4d07-475f-8a0e-081bb128d63f` | `resources/translations/self-advocacy-catalan.png` |
| Word Finding Strategies | French | `10ff43d4-5181-4b67-9d12-059fba417205` | `resources/translations/word-finding-strategies-french.png` |
| Daria's Tips for Little Talkers | Welsh | `8380b512-fbd9-4f6e-adbd-ab8d1cb8ca64` | `resources/translations/little-talkers-welsh.png` |
| What DLD Looks Like Every Day | French | `ac721150-99cb-45c8-a063-ed0d0430a96d` | `resources/translations/dld-everyday-french.png` |
| What DLD Looks Like Every Day | Italian | `6f6da8bb-9fa5-4c91-a798-fea06c8a0944` | `resources/translations/dld-everyday-italian.png` |
| Navigating DLD Together: A Parent Overview | English | `b7e364af-405f-45bb-b9ef-3fe4e75479db` | `resources/navigating-dld-together-parent-guide.pdf` |
| Dan and Daria Self Advocacy Poster | English | `aa22b1a2-f9cb-4f8f-a837-cdd6266189b2` | `resources/dan-daria-self-advocacy-poster.pdf` |
| Developmental Language Disorder Infographic | English | `a3ff1443-3134-42c9-ad82-c087697db045` | `resources/developmental-language-disorder-infographic.pdf` |
| Language Impact Checklist | English | `84599638-0542-4d33-aa05-1e2e07fc5922` | `resources/language-impact-checklist.pdf` |
| Parent Child Conversation Starters Guide | English | `2630ce77-c3b2-49cd-bf73-da63799d0d0a` | `resources/Parent_and_Child_Conversation_Cards.pdf` |
| Accommodations and Modifications for DLD | English | `ef7ab4af-391c-47d8-afa6-9ecd7d88167f` | `resources/accommodations-modifications-dld.pdf` |
| Dan and Daria's Tips for Little Talkers Poster | English | `1ec8b8da-5a01-40af-af4e-329df0e36230` | `resources/tips-for-little-talkers-poster.pdf` |
| Classroom Discussion Questions and Activities | English | `a91a8a2d-c4bb-4e02-a50b-3eeee21c1ba0` | `resources/classroom-discussion-questions-activities.pdf` |
| My Child Was Just Diagnosed with DLD: Now What? | English | `cdc2fc35-7b4d-4604-b583-9bcc9bcbd5fd` | `resources/DLD_Starter_Kit_Now_What.pdf` |
| Word Finding Strategies Poster | English | `c2234d34-419b-44a8-83ac-a3e64adeff16` | `resources/word-finding-strategies-poster.pdf` |
| Emotion Words Poster and Guide | English | `d4dc87d2-138c-4d62-9c20-65eb94d95644` | `resources/emotion-words-poster.pdf` |
| Describing and Connecting Words Posters | English | `f48cb30f-88c0-4c24-9610-b0d05bb8154a` | `resources/describing-connecting-words-poster.pdf` |
| Parent Email Templates | English | `8b4aeeb0-e64d-41dc-9901-28edfe559dc0` | `resources/parent-email-templates.pdf` |
| Supporting a Child with DLD: A Guide for Tutors | English | `ca08f2dd-6e0c-42dc-8dbe-51e7b3b8739b` | `resources/supporting-child-dld-tutor-guide.pdf` |
| Self Advocacy | French | `fe7e9f91-24f9-4e48-bd7e-e5062f929927` | `resources/translations/self-advocacy-french.png` |
| Self Advocacy | Spanish | `164a1236-dd57-4c08-8a14-61ea404fb052` | `resources/translations/self-advocacy-spanish.png` |

### Not included in the 21-resource migration batch

- Unpublished editor test draft, `846f94b9-844b-4f02-976c-e0350bd97d2b`, original `resources/f9f58b0e-e156-49b0-a327-d8679b139f5d.png`. Keep it unpublished and preserved. Migration or deletion requires a separate explicit decision; its current original URL remains public.
- Standalone checklist: `resources/fact-sheets/could-it-be-dld-checklist.png` (1,616,176 bytes). It is public but has no Library record. Resolve its exact Library page first, then decide separately whether to include this original in migration.

## Already-private Library originals: leave unchanged

| Resource | Resource ID | Private original path |
|---|---|---|
| Executive Function Skills for Your Child | `d9836a63-003e-44bc-9da4-a27d6d478d1a` | `resources-private/executive-function-skills.pdf` |
| Why Representation Matters for Students with DLD | `8088506a-57ac-450a-ad6a-b96e7f4e4542` | `resources-private/why-representation-matters-students-dld.pdf` |
| Interactive IEP Goal Builder + Printable Goal Bank | `a1b2c3d4-e5f6-7890-abcd-ef1234567890` | `resources-private/Empowered_DLD_IEP_Goal_Bank.pdf` |
| Daria's Tips for Starting Conversations Poster | `a97360be-fe8e-41f5-bbbb-167254772e7c` | `resources-private/daria-tips-starting-conversations-poster.pdf` |
| Parent Guidebook: Dan and the Paper Airplane | `1d54403b-1185-46dd-8307-b918a731e580` | `resources-private/parent-guidebook-dan.pdf` |
| Dan and Daria's Graphic Organizers | `31f2e93e-7b0e-4750-9be5-e8ef9ebc35f3` | `resources-private/dan-daria-graphic-organizers.pdf` |

All six returned a non-success response when their private paths were requested through a public file address. This is a public-read denial check, not a new payment or purchase test.

The seventh private object, `resources-private/storypros/executive-function-skills-guide.pdf`, belongs to Story Pros and is excluded from Resource Library migration.

## Display files that should remain public

- Nine sample JPEGs in `resources/samples/`: five `dan-daria-graphic-organizers-1.jpg` through `-5.jpg`, plus `exec-func-intro.jpg`, `exec-func-page-1.jpg`, `exec-func-page-4.jpg`, and `exec-func-page-6.jpg`.
- The 49 objects in `thumbnails`: 20 active English card PNGs, four IEP preview PNG pages, three existing IEP preview WebPs, seven unchanged translated poster WebPs, one unpublished test thumbnail, one unused email-template thumbnail and 13 blog cover WebPs.
- The new 33 local display WebPs are publicly served presentation copies. They are never used as download originals.

**Important limitation:** larger pre-existing public sample/preview URLs remain accessible because you did not approve removal or permission changes. Display optimization reduces normal page image loads; it does not make old public previews or original downloads private, and it is not a guarantee against saving a preview image.

### Active English card thumbnails

- `thumbnails/representation-matters-thumbnail.png`
- `thumbnails/parent-overview-thumbnail.png`
- `thumbnails/self-advocacy-thumbnail.png`
- `thumbnails/dld-infographic-thumbnail.png`
- `thumbnails/resource-checklist-preview.png`
- `thumbnails/conversation-starters-thumbnail.png`
- `thumbnails/accommodations-thumbnail.png`
- `thumbnails/little-talkers-thumbnail.png`
- `thumbnails/starting-conversations-thumbnail.png`
- `thumbnails/parent-guidebook-dan.png`
- `thumbnails/classroom-discussion-thumbnail.png`
- `thumbnails/iep-goal-builder-thumbnail.png`
- `thumbnails/dld-starter-kit-now-what.png`
- `thumbnails/word-finding-thumbnail.png`
- `thumbnails/emotion-words-thumbnail.png`
- `thumbnails/describing-connecting-words-thumbnail.png`
- `thumbnails/resource-parent-email-templates.png`
- `thumbnails/resource-graphic-organizers-preview.png`
- `thumbnails/supporting-child-dld-tutors.png`
- `thumbnails/executive-function-thumbnail.png`

## Direct links and migration safeguards

- The Awareness Day blog checklist is the confirmed website direct-file link. Its correction is held as described above.
- Resource Library Download uses existing resource files or authorized signed file links, not the new preview map.
- Direct storage addresses previously shared in newsletters, email, social posts or documents may stop working when originals become private. Those external shares cannot be inventoried from website source; please supply a list or search for storage/file links before approval.
- Old storage URLs do not automatically become website sign-in redirects. Redirects would require a separately reviewed solution; this review does not promise them.

Before any separately approved migration: export exact records/private mappings; back up original bytes; record SHA-256 and file sizes; copy without deleting originals; compare every checksum; switch a small controlled batch to existing authorized delivery; test verified and unverified access, existing-member downloads, PNG/PDF saving and paid/guest isolation; confirm original public URLs are blocked only in the approved cutover; retain a documented rollback. No new migration permissions have been applied.

## Phase 4 reconciliation

### Posters already included: 7 of your confirmed 9

- French: Self Advocacy; Word Finding Strategies; What DLD Looks Like Every Day.
- Spanish: Self Advocacy.
- Catalan: Self Advocacy.
- Welsh: Daria’s Tips for Little Talkers.
- Italian: What DLD Looks Like Every Day.

Two remaining poster identities cannot be established from current Library records. Please send the official titles/languages and original files (or identify their existing records). No substitutes or duplicate records were added.

### Book editions currently linked: 8 of your confirmed 8

| Language | Book | Existing edition identifier |
|---|---|---|
| French | Dan and the Paper Airplane | B0DZCNPK9J |
| French | Dan & Daria Make Friends | B0G4DGGN5V |
| Spanish | Dan and the Paper Airplane | B0F12L8T4S |
| Welsh | Dan and the Paper Airplane | B0FR8Y17HG |
| Welsh | Dan & Daria Make Friends | B0FR9K8JJT |
| Welsh | Dan and Daria Go to a Birthday Party | B0FRXSCBZN |
| Persian | Dan and the Paper Airplane | 1069763616 |
| Czech | Dan and the Paper Airplane | ISBN 9781069763600 (AbeBooks) |

These destinations are reused book-specific listings from the existing website plus the owner-supplied Czech listing; automated retail checks against Amazon were blocked. The earlier Czech-labelled destination resolved to a Persian edition and was excluded; on 29 November 2026 the owner supplied the correct Czech destination (Dan a papírové letadlo, ISBN-13 9781069763600 / ISBN-10 1069763608), which was confirmed to serve the Czech edition before being connected.

Please supply the authoritative list of eight editions, each book’s language, official translated cover image and verified exact purchase URL. The six existing translated-page book entries currently have no cover image. Two remaining edition identities are not confirmed; Czech may be one only if your official list confirms it. All ten language accordions remain available.

## Outstanding owner checks and approvals

1. Decide whether the existing blog checklist may be added to the Resource Library.
2. Supply official Phase 4 poster/edition list, missing originals, covers and verified purchase destinations.
3. Existing-member sign-in using your own password, returning to the exact selected resource. No member passwords were accessed.
4. Physical iPhone Safari: download and save one PNG and one PDF to Files/Photos, including the actual native save/share behavior.
5. Original-file migration remains separately approval-gated, including external-link review and backup/cutover/rollback safeguards.

**Nothing was published; originals and storage permissions are unchanged; no test records were deleted.**
