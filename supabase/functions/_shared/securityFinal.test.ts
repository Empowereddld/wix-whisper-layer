import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { acceptSignup, signupReceipt } from "./signupPrivacy.ts";
import { claimNewsletterWelcome, newsletterWelcomeKey } from "./newsletterWelcome.ts";
import { accessAfterCharge } from "./fulfillCheckout.ts";
import { purchaseGrantsAccess } from "./guidebookAccess.ts";

Deno.test("new and existing signup work produce identical replies before either task finishes", async () => {
  const tasks: Promise<unknown>[] = [];
  let release: (() => void) | undefined;
  const slow = new Promise<void>(resolve => { release = resolve; });
  let completed = 0;
  const existing = acceptSignup(t => tasks.push(t), async () => { await slow; completed++; });
  const fresh = acceptSignup(t => tasks.push(t), async () => { completed++; });
  assertEquals(existing, { already_joined: false, check_email: true });
  assertEquals(fresh, existing);
  assertEquals(completed, 0);
  release?.();
  await Promise.all(tasks);
  assertEquals(completed, 2);
});

Deno.test("signup background failure does not expose membership through its response", async () => {
  const tasks: Promise<unknown>[] = [];
  assertEquals(acceptSignup(t => tasks.push(t), async () => { throw new Error("failure"); }), signupReceipt());
  await Promise.all(tasks);
});

Deno.test("newsletter first welcome claims once; concurrent repeats cannot send", async () => {
  let claimed = false;
  const admin = { rpc: async () => { const data = !claimed; claimed = true; return { data, error: null }; } };
  assertEquals(await Promise.all([claimNewsletterWelcome(admin, "test@example.invalid"), claimNewsletterWelcome(admin, "test@example.invalid")]), [true, false]);
});

Deno.test("newsletter claim error fails closed rather than sending a duplicate", async () => {
  let failed = false;
  try { await claimNewsletterWelcome({ rpc: async () => ({ error: true }) }, "test@example.invalid"); } catch { failed = true; }
  assert(failed);
});

Deno.test("newsletter retry key is stable and contains no email address", async () => {
  const key = await newsletterWelcomeKey("Test@Example.invalid");
  assertEquals(key, await newsletterWelcomeKey(" test@example.invalid "));
  assert(!key.includes("@"));
});

Deno.test("specific disputed purchase suspends then restores, unrelated entitlement stays active", () => {
  const active = { status: "completed", access_status: "active", access_token_version: 1 };
  const disputed = { ...active, ...accessAfterCharge({ amount: 999, amount_refunded: 0, disputed: true, dispute_status: "needs_response" }) };
  assert(!purchaseGrantsAccess(disputed, 1));
  assert(purchaseGrantsAccess(active, 1));
  const restored = { ...disputed, ...accessAfterCharge({ amount: 999, amount_refunded: 0, disputed: true, dispute_status: "won" }) };
  assert(purchaseGrantsAccess(restored, 1));
});