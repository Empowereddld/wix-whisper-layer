# Story Pros founding member closure: beta handoff

The December 16 release candidate is on the existing closure branch. The production operator must verify the live baseline before Camesha approves deployment and activation.

## Website changes

- The website owns the founding campaign cutoff, the 14-day verification grace period, member dashboard/reward display, and a separate Story Pros launch-update interest form.
- The campaign status is controlled by the database. The registration stop is recorded as `registration_closed_at` when migration 0023 installs. The referral cutoff is recorded separately when the service-only `close_storypros_founding_campaign()` function is activated after the coordinated web and Edge Function deployment.
- The separate launch-update form records name, email, request time, and consent text version. It does not add people to the founding campaign, award points, or send an email.
- Administrators can review and page through those requests in the Story Pros admin dashboard and export the visible page. The list endpoint verifies the administrator role and the signup table remains inaccessible to public and member clients.
- Existing Story Pros dashboard access, recorded points, coins, rewards, and earned tier status remain on the Empowered DLD site.

## External Story Pros application dependencies

The website repository contains no confirmed integration that creates beta accounts, issues invitations, provisions VIP access, handles app-side entitlements, or synchronizes subscription pricing into the external Story Pros application. The beta cannot be operationally fulfilled from this website change alone.

Please confirm with the external technology company:

1. **Eligibility contract:** how they will accept and verify an eligible founding member identity, including which confirmed tier or historical benefit grants VIP beta access. The website should provide only the minimum member identity and entitlement needed; do not send child profiles or child data.
2. **Invitation delivery:** who sends the invitation, how an existing Story Pros account is matched, how duplicate/retried invitations are handled, and how families recover access if the invite expires or uses a different email.
3. **Entitlement record:** how Tier 4 VIP beta eligibility and other earned benefits are represented, audited, and retained through beta and public launch. Confirm whether access is capacity-limited and reconcile that with previously communicated guaranteed access before selecting testers.
4. **Member status:** whether the external system can return an invitation/onboarding status for the website dashboard to display, with an auditable timestamp and a clear retry/support route.
5. **Feedback and privacy:** how families submit beta feedback, what consent is required, how feedback and any child data are stored, and which party handles deletion and support requests.
6. **Commercialization:** which service enforces eligible lifetime founder pricing, the applicable currency, exact eligibility rules, and how the $7.99/month commitment is retained against the intended regular $9.99/month price without silently overriding historical offers.
7. **Operational readiness:** test and production endpoints, credential exchange, rate limits, incident contact, rollback behavior, and a synthetic test account workflow. Do not send real invitations until the founding member entitlement roster and invitation copy are approved.

## Historical pricing evidence checked read-only

- A May 27, 2026 email sent to a founding member states that Tier 4 includes VIP beta access and Tier 5 includes founder pricing locked in for life. It does not state an amount or currency.
- The `$5.99 USD/month` wording tied to the first 100 members appears in a July 26, 2026 email to a web developer with homepage copy, not in a member-directed message found in the sent-mail searches. This does not establish whether it was later sent through another system or shown to eligible members.
- Earlier planning used $7.99/month for eligible founders and $9.99/month for regular membership. Camesha deferred final pricing and currency to paid membership planning. The closure preserves historical offers and existing eligibility. Neither billing nor a decision on those amounts is part of this release.

## Dot's read-only release check

1. In the publishing project's settings, match the production domain, repository, branch and linked Supabase project. Check the currently published revision and the release diff against the candidate. GitHub `main` was at `14805720714c2426ecee9dbb63e1ca3fdd05c0d8` on December 16. The repository alone cannot establish the live revision. Confirm the current approved frontend and backend versions are available for rollback.
2. Inspect the production migration ledger and the runner's proposed changes. For the Drizzle track, confirm history through `0022_merch_site_catalogue_and_orders` and just one new migration, `0023_storypros_founding_campaign_closure`. The timestamped Supabase copy contains the same SQL for installations using that track. Select the track that actually manages the project. If closure objects already exist, establish the installed revision and switch status before proceeding. Older entries include member updates. Any unexpected pending migration, drift or existing activation needs review.
3. Run [the metadata check](../scripts/storypros-closure-preflight.sql) in the linked project's SQL console. It reads PostgreSQL catalogs only. The expected result is zero issue rows. Confirm that the existing dashboard signing secret, service-role and cron credentials are present by name and that the operator can publish the website, functions and migration to that same project. Never copy secret values or member data into the handoff.
4. Reply to Camesha with the project match, current published revision, migration track and pending change, metadata result, and any difference. Stop here for her explicit approval.

## Coordinated release after approval

1. Record the approved commit. Apply the closure migration once through the selected runner in one transaction. Installation blocks all new founding registrations, including old signup requests. Read `SELECT public.get_storypros_campaign_status();` and confirm `registration_closed = true` with a timestamp, `closed = false` and a null referral cutoff and deadline. If staging fails, roll the transaction back and hold activation.
2. Ship the candidate's changed Edge Functions and their shared imports to the same project. The affected functions are `storybuilders-signup`, `storypros-launch-notify`, `admin-list-storypros-launch-notifications`, `verify-email-waitlist`, `resend-verification-waitlist`, `update-waitlist-profile`, `track-share`, `track-referral-click`, `claim-social-follow`, `admin-verify-stuck-waitlist`, `admin-nudge-unverified`, `send-waitlist-email`, `send-waitlist-email2`, `send-verification-reminders`, `send-nudge-emails`, `send-inactivity-emails`, `send-founder-scarcity-email` and `dispatch-tier-emails`. Apply the matching gateway configuration in `supabase/config.toml`. Confirm successful packaging and function version receipts for this revision. Allow in-flight work on superseded signup and bulk-admin handlers to finish before activation. Preserve current signing credentials, schedules, email holds and consent. A manual mail job, queue replay or campaign announcement is outside this release.
3. Publish the approved website, verify its revision in the provider and check the public landing page and signed-out dashboard link. Leave all forms unsubmitted. If either the web or function rollout is incomplete, keep the referral cutoff pending. Keep the registration guard in place and repair any missing components. Reverting the public page alone could show an unusable signup form.
4. With explicit approval for activation, run `SELECT * FROM public.close_storypros_founding_campaign();` once as the authorized backend role in an immediately committed, standalone transaction. Save the returned `closed_at` and `verification_grace_ends_at` in UTC. These are the official boundaries, including if activation falls after December 16. A retry returns the original timestamps.
5. Read public status again. Check that the recorded deadline is 336 hours after the cutoff. Open `/storypros` and `/storypros?ref=SAMPLE42` in a fresh browser and confirm the approved closed headline and launch form. Open `/storypros/dashboard` signed out and confirm dashboard recovery opens. Use the isolated checks for submission, points and delivery behavior. Report the timestamps and public checks to Camesha. After activation keep the cutoff and deadline intact and fix forward with a closure-aware version. Reopening registration or reverting the database would invalidate the cutoff.

Beta provisioning and final paid membership terms can proceed separately after closure.
