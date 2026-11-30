# Security remediation tracker (internal)

Single running tracker. Update it after every fix or scan; do not start a new document per scan.
Last updated: 2026-11-30 02:05 UTC. Revision: a70572ee (+ this file).

## Open scanner findings

| # | Finding | Level | Genuine? | Status | Evidence | Next action |
|---|---|---|---|---|---|---|
| 1 | Paid access granted from payment return page | Critical | No (design choice) | Safeguarded, live | 7/7 isolated checkout tests (wrong account, wrong product, unpaid, replay, duplicate payment); webhook signature rejection tested; shared fulfilment path | Owner decides whether to dismiss in Security view; confirm Stripe webhook endpoint active |
| 2 | Referral clicks award points | Critical | Intended feature | Safeguarded, live | Max 3 members per network per day, once per member per day, daily points cap, malformed codes rejected (239 existing codes pass) | Owner decides whether to accept as intended risk |
| 3 | Verification email resend by typed address | Warning | Low | Safeguarded, live | 4 resends/member/day, 15 min wait, old links stay valid 7 days, unknown address gets neutral reply | Accept, or remove typed-address resend (feature change) |
| 4 | Newsletter re-sends welcome to existing yes subscriber | Warning | Yes, low impact | Open | Rate-limited, no private content | Narrow fix awaits owner approval |
| 5 | Newsletter action reads waitlist records | Warning | Low | Safeguarded | Rate-limited, uniform reply | Accept |
| 6 | Member can download paid resource during open dispute | Warning | Yes, minor | Open | Full refunds and lost disputes already block | Narrow fix awaits owner approval |

## Resolved (confirmed absent in deep scan of current code)
- Story Pros self-claimed professional bonus: admin verification + ledger, live; no balances changed.
- Bulk-email diagnostics leaking addresses: allowlisted categories only, published.
- Email-queue functions callable anonymously: service_role only, live (401 confirmed).
- Welcome email to chosen address; form-submission enumeration: fixed, absent from fresh deep scan.
- Public download-count inflation: signed-in, once per member/resource/hour; downloads themselves unlimited.
- Administrator-status probing: own account only (services/admins excepted), live.

## Previously dismissed by owner (6)
- Public inserts on contact, lead capture and waitlist forms (3): intended public forms.
- Public music link click records (1): anonymous counters, no personal data.
- Listing public resource files and thumbnails (2): already public assets.

## Dependencies
- Updated, unpublished: react-router-dom 6.30.6, lodash 4.18.1 (override), ws 8.23.1 (override). 67 web + 19 function tests pass.
- Remaining: zod 3.25.76 high (fix needs Zod 4, deferred by owner; server-side inputs are size-bounded). React Router 2 moderate (fix only in v7; SSR not used; return paths allowlisted).

## Accepted risks / limits
- Backend logs only cover a few days with no export; older email-queue access cannot be reviewed. Records look clean.
- Private-file migration deferred by owner.

## Manual checks outstanding
Stripe webhook active; one test-mode or real purchase closing browser after paying; real signup + verification; password reset; Google/Apple sign-in on live site.
