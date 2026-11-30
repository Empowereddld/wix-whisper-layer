# Manual verification guide

No payments or real bulk emails were initiated during this work. The isolated tests use synthetic payment objects and a fake database, not Stripe transactions. The browser download check used an existing account and the real original French PNG twice.

## 1. Confirm the live Stripe notification endpoint

1. Open your Stripe account and ensure you are viewing **live mode**, not a sandbox.
2. Open **Workbench → Webhooks** (some accounts show Developers → Webhooks).
3. Select the website's existing notification destination. Confirm it is enabled and is the destination ending in `/functions/v1/stripe-webhook`. Do not create a replacement or change its signing secret during review.
4. Confirm these event subscriptions: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `charge.refunded`, `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`, `charge.dispute.funds_reinstated`.
5. Inspect a prior completed checkout's delivery: expected HTTP 200 and no unresolved retries. Provide only delivery time, event type and status, never the signing secret or customer's details. This confirms configuration, not a new payment.

## 2. Test-mode purchase, with browser closed immediately

**Blocked prerequisite:** the existing preview and live website share the same database and live checkout configuration. A Stripe sandbox alone is not sufficient to test this site's fulfilment safely. There is currently no verified isolated website/payment test environment. Do not use a test card on the live site's Buy button, switch its secrets, or send Stripe test events to its live notification destination.

When an isolated test environment has been separately approved and provisioned:

1. Confirm it has a separate database, Stripe sandbox secret and signing secret, matching sandbox product/price records, test-only users, and an email sink or approved test inbox. Confirm it cannot read/write live purchases or send customer emails.
2. In Stripe, select the sandbox/test mode. Confirm the isolated website's checkout shows test mode and uses the matching sandbox price. Use only your test account.
3. Purchase through the isolated website using Stripe's successful test card **4242 4242 4242 4242**, a future expiry, and any valid CVC. No actual money moves.
4. Click Pay, wait for Stripe to indicate successful payment, then immediately close that browser tab before visiting the site's return page. Closing before Stripe completes payment is not the required test.
5. In Stripe sandbox deliveries, confirm `checkout.session.completed` is delivered to the isolated destination with HTTP 200.
6. Reopen the isolated website and sign in as the buyer. Confirm the correct resource is unlocked and downloads. Sign in as a second test member: that resource must remain locked. An unrelated resource must not be unlocked for either account.
7. Ask me to read the isolated database: exactly one completed purchase for the session/payment, correct user/resource/product, active access, and one entitlement. Do not rely solely on a successful redirect.
8. Resend that same sandbox event, then visit its return page: record count and entitlement must remain one. Do not resend a live event for this test.

A Dashboard-created sandbox Payment Link can test Stripe itself, but cannot prove this website's product matching, account ownership or entitlement integration. It is not a substitute for the isolated environment.

## 3. Registration and email verification

This is a real website account activity, not a payment test. Use an owner-controlled test inbox; expect one real confirmation email and a new account. Do not use another person's address.

1. Sign out, open a translated resource, choose its Library link, then Register.
2. Enter a new test inbox, required first name, optional last name and a unique password. Leave newsletter consent unchecked unless you intend to opt in.
3. Confirm no download access is granted before email verification.
4. Open the actual confirmation email and click Verify Email.
5. Complete the account questions. Confirm you arrive at the original selected resource and can download its original file.
6. Repeat sign-in with the now-completed account: onboarding should not repeat.

For the Story Pros privacy fix, new and existing signup submissions now show the same check-email receipt. A new member's verification email and an existing member's private dashboard link are sent only to the submitted inbox. Compare valid new/existing HTTP responses and latency in an isolated environment with email delivery intercepted. Do not probe real third-party addresses. The automated tests cover non-blocking identical receipts; statistical timing behaviour under production load remains unmeasured.

## 4. Password reset

1. Sign out of your designated test account and choose Forgot password.
2. Submit its email, open the actual reset message, and set a new password.
3. Sign out again; the old password must fail and the new one must work.
4. Confirm a selected-resource destination is retained where the flow provides one. This sends one real transactional email; it does not change any other member's password.

## 5. Google and Apple sign-in

1. In a private browser window, start from a specific translated poster's Library page.
2. Select Google and complete the actual provider sign-in with your controlled account.
3. Complete onboarding only if this is a genuinely new member, then confirm the exact selected poster opens.
4. Sign out and repeat with Apple, including Hide My Email if you want that option checked.
5. Cancel one provider attempt: no unintended sign-in or external return destination should occur.

Actual provider credentials and inbox access are required. Simulated provider return tests are not a completed Google/Apple end-to-end verification.

## Other manual checks

- One first-time newsletter signup receives a welcome, then repeat submissions and confirmation clicks do not send additional welcomes. Use a controlled inbox, preferably in the isolated environment. Atomic claim/backfill and retry tests passed, but real provider delivery was deliberately not triggered.
- In an isolated environment, open a dispute for one purchase: that resource's new links must be denied, unrelated active purchases stay available, and winning the dispute restores access. Never dispute a real customer's charge to test. Existing signed URLs remain usable until expiry (member links up to 60 seconds); saved copies cannot be recalled.