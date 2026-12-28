import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { WAITING_LIST_ID } from "../_shared/waitingList.ts";
import { GUEST_EXCHANGE_WINDOW_S, guestConfirmationFields, memberConfirmationFields } from "./confirmation.ts";

const result = {
  kind: "ok" as const, resourceId: WAITING_LIST_ID, isGuest: false, recordedNow: false,
  duplicatePayment: false, purchaseId: "purchase-1",
};
const now = 1_800_000_000;
const guest = { ...result, isGuest: true };
const email = "parent@example.invalid";
const member = { id: "member-1", email, email_confirmed_at: "2026-01-01T00:00:00Z" };
const session = { id: "cs_test_fixture", created: now - 10, customer_details: { email } };
const row = {
  id: result.purchaseId, user_id: null, status: "completed", access_status: "active",
  stripe_checkout_session_id: session.id, confirmation_email_status: "accepted", customer_email: email,
};
const pending = { confirmation_email_accepted: false };
const anonymous = { confirmation_email_accepted: true };
const addressed = { ...anonymous, confirmation_email_recipient: email };
const accepted = () => Promise.resolve({ data: { confirmation_email_status: "accepted" } });
const sent = () => Promise.resolve({ data: { recipient_email: email } });

Deno.test("guest recipient requires the exact accepted active purchase in the original exchange window", () => {
  assertEquals(guestConfirmationFields(guest, session, row, now), addressed);
  assertEquals(guestConfirmationFields(guest, session, null, now), pending);
  for (const changes of [
    { user_id: "other" }, { id: "other" }, { stripe_checkout_session_id: "other" },
    { status: "refunded" }, { access_status: "revoked" }, { confirmation_email_status: "pending" },
  ]) {
    assertEquals(guestConfirmationFields(guest, session, { ...row, ...changes }, now), pending);
  }
  for (const created of [now - GUEST_EXCHANGE_WINDOW_S - 1, now + 1, NaN]) {
    assertEquals(guestConfirmationFields(guest, { ...session, created }, row, now), pending);
  }
  assertEquals(guestConfirmationFields({ ...guest, duplicatePayment: true }, session, row, now), pending);
  assertEquals(guestConfirmationFields({ ...guest, resourceId: "other" }, session, row, now), {});
  assertEquals(guestConfirmationFields(result, session, row, now), {});
});

Deno.test("guest recipient is omitted on mismatched, missing or invalid addresses", () => {
  assertEquals(guestConfirmationFields(guest, session, { ...row, customer_email: "other@example.invalid" }, now), anonymous);
  for (const value of [null, "", "invalid", "two@x@x", "p@example.invalid\n", "<p@example.invalid>"]) {
    assertEquals(guestConfirmationFields(guest, { ...session, customer_details: { email: value } },
      { ...row, customer_email: value }, now), anonymous);
  }
});

Deno.test("only the signed-in member's exact purchase and recorded send reveal their confirmed address", async () => {
  let observed: Record<string, string> | undefined;
  let purchaseId: string | undefined;
  const fields = await memberConfirmationFields(result, member, session.id,
    (filters) => { observed = filters; return accepted(); },
    (id) => { purchaseId = id; return sent(); });
  assertEquals(fields, addressed);
  assertEquals(observed, {
    id: result.purchaseId, user_id: member.id, resource_id: WAITING_LIST_ID,
    stripe_checkout_session_id: session.id, status: "completed", access_status: "active",
  });
  assertEquals(purchaseId, result.purchaseId);
  assertEquals(await memberConfirmationFields(result, null, session.id, accepted, sent), pending);
  for (const changes of [{ duplicatePayment: true }, { purchaseId: null }]) {
    assertEquals(await memberConfirmationFields({ ...result, ...changes }, member, session.id, accepted, sent), pending);
  }
  for (const changes of [{ isGuest: true }, { resourceId: "other" }]) {
    assertEquals(await memberConfirmationFields({ ...result, ...changes }, member, session.id, accepted, sent), {});
  }
});

Deno.test("unavailable, delayed or changed member delivery data never exposes an address", async () => {
  const check = (lookup: Parameters<typeof memberConfirmationFields>[3]) =>
    memberConfirmationFields(result, member, session.id, lookup, sent);
  for (const status of ["failed", "pending", "sending", "gave_up"]) {
    assertEquals(await check(() => Promise.resolve({ data: { confirmation_email_status: status } })), pending);
  }
  assertEquals(await check(() => Promise.resolve({ data: null })), pending);
  assertEquals(await check(() => Promise.resolve({
    data: { confirmation_email_status: "accepted" }, error: "failed",
  })), pending);
  assertEquals(await check(() => Promise.reject(new Error("offline"))), pending);
  const verify = (log: Parameters<typeof memberConfirmationFields>[4]) =>
    memberConfirmationFields(result, member, session.id, accepted, log);
  assertEquals(await verify(() => Promise.resolve({ data: null })), anonymous);
  assertEquals(await verify(() => Promise.resolve({ data: { recipient_email: "old@example.invalid" } })), anonymous);
  assertEquals(await verify(() => Promise.resolve({ data: { recipient_email: email }, error: "ambiguous" })), anonymous);
  assertEquals(await verify(() => Promise.reject(new Error("offline"))), anonymous);
  const unverified = { ...member, email_confirmed_at: undefined };
  assertEquals(await memberConfirmationFields(result, unverified, session.id, accepted, sent), anonymous);
});
