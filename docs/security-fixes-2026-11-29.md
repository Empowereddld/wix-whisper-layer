# Targeted security fixes, 2026-11-29

## Effective in the shared live database
- Professional referral bonus decisions use administrator-verified professional status, not the signup claim.
- Ordinary referral (25), first-referral bonus (10), professional referral bonus (25) and the existing 250-point doubling threshold are preserved.
- New referrals track professional bonus amounts, original multipliers and award times. Delayed administrator approval awards the deferred bonus in the approval transaction, once, without adding another invite or first-referral bonus.
- Existing administrator-approved member bonuses are unchanged. Unknown historical referral breakdowns are never automatically topped up.
- Browser roles still cannot execute the referral award function; professional approval still requires the administrator role internally.

## Website publication required
- BulkEmailComposer removes recipient addresses and raw provider errors from all three diagnostic paths.
- Diagnostics retain only allowlisted failure categories and HTTP status, not provider messages, response bodies or arbitrary properties.
- Recipient selection, personalization, delivery calls, success/failure counts and administrator controls are preserved.
- No website publication was requested or performed for these fixes.

## Historical review, read-only
The nine existing referral ledger entries all have unknown original award amounts. Seven referred members currently claim professional status and are approved now, but the ledger does not establish approval at the time of the original award. Six have a linked referrer; one no longer has a linked referrer. No quantified, non-legacy unapproved award was found. These are review candidates, not confirmed abuse.

Linked professional candidates (referred member IDs):
- 1a7c5640-3718-46bc-b5fb-13611c728014
- 5bcc9920-3760-4542-a16f-2abb01ef941e
- 087866cc-1e55-4773-b2ed-c86f4bdb33e0
- c0549187-cd9d-4723-b1bf-ac70c8603125
- a16951d7-5176-4a90-90a9-968a590f54f6
- 034c5056-fafb-4b5b-bec9-36490a43bf13

Professional candidate without a current referrer: 3c9e4964-e227-4429-b266-16087e1d66e5.

Other legacy entries with unknown amounts: ea419be7-6fdc-4773-8047-06ea60702ded and 24840c28-e8f0-4f62-bae6-224bd7b77aa7.

`referral-reward-history-review.sql` preserves the read-only administrator lookup. No member balances, reward claims or historical ledger rows were modified.

## Verification
- 16 regression tests pass: 11 execute the applied migration in isolated PostgreSQL, three cover diagnostic sanitization and two exercise the administrator email form with simulated delivery failures. No real emails sent.
- Live function definitions and role execution privileges read back correctly. The live ledger remains nine historical entries, with zero newly awarded entries from this testing.
- The quick database security check reports no new actionable findings; previously dismissed findings were not changed or re-dismissed.
- Dependency recheck still reports four high and seven moderate production advisories; dependency upgrades are outside this two-finding fix.
- Fresh deep-scan confirmation is pending separately; production bulk-email logging remains unchanged until website publication.
- No payment processing, Resource Library access, storage permissions, original files, purchase records or private-file migration changes.