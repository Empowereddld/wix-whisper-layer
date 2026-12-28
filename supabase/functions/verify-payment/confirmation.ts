import type { FulfillResult } from "../_shared/fulfillCheckout.ts";
import { WAITING_LIST_ID } from "../_shared/waitingList.ts";

type VerifiedOrder = Extract<FulfillResult, { kind: "ok" }>;
type Lookup<T> = PromiseLike<{ data: T | null; error?: unknown }>;
type GuestPurchase = {
  id: string;
  status: string;
  access_status: string;
  user_id: string | null;
  stripe_checkout_session_id: string;
  confirmation_email_status: string;
  customer_email: string | null;
};

export const GUEST_EXCHANGE_WINDOW_S = 48 * 60 * 60;
const unconfirmed = { confirmation_email_accepted: false };
const accepted = { confirmation_email_accepted: true };

function matchingAddress(address: unknown, expected: unknown): address is string {
  return typeof address === "string" && address === expected && address.length <= 254 &&
    /^[^@\s<>\x00-\x1f\x7f]+@[^@\s<>\x00-\x1f\x7f]+$/u.test(address);
}

// A guest's address is shown only in the original, time-limited exchange.
// An old purchase found by the duplicate-payment fallback never qualifies.
export function guestConfirmationFields(
  result: VerifiedOrder,
  session: { id: string; created: number; customer_details?: { email?: string | null } | null },
  row: GuestPurchase | null,
  now = Math.floor(Date.now() / 1000),
) {
  if (!result.isGuest || result.resourceId !== WAITING_LIST_ID) return {};
  if (!row || result.duplicatePayment || !result.purchaseId || row.id !== result.purchaseId ||
      row.user_id !== null || !session.id || row.stripe_checkout_session_id !== session.id ||
      !Number.isSafeInteger(session.created) || session.created > now || now - session.created > GUEST_EXCHANGE_WINDOW_S ||
      row.status !== "completed" || row.access_status !== "active" || row.confirmation_email_status !== "accepted") {
    return unconfirmed;
  }
  return matchingAddress(row.customer_email, session.customer_details?.email)
    ? { ...accepted, confirmation_email_recipient: row.customer_email }
    : accepted;
}

// The signed-in email can change after checkout. Match the authenticated,
// confirmed address to the original send without exposing a historical address.
export async function memberConfirmationFields(
  result: VerifiedOrder,
  user: { id: string; email?: string; email_confirmed_at?: string } | null,
  sessionId: string,
  lookup: (filters: Record<string, string>) => Lookup<{ confirmation_email_status?: string }>,
  sentTo: (purchaseId: string) => Lookup<{ recipient_email?: string }>,
) {
  if (result.isGuest || result.resourceId !== WAITING_LIST_ID) return {};
  if (!user?.id || !sessionId || !result.purchaseId || result.duplicatePayment) return unconfirmed;
  try {
    const { data, error } = await lookup({
      id: result.purchaseId,
      user_id: user.id,
      resource_id: WAITING_LIST_ID,
      stripe_checkout_session_id: sessionId,
      status: "completed",
      access_status: "active",
    });
    if (error || data?.confirmation_email_status !== "accepted") return unconfirmed;
  } catch {
    return unconfirmed;
  }
  if (!user.email_confirmed_at || !user.email) return accepted;
  try {
    const { data, error } = await sentTo(result.purchaseId);
    if (!error && matchingAddress(user.email, data?.recipient_email)) {
      return { ...accepted, confirmation_email_recipient: user.email };
    }
  } catch {
    // A missing delivery record must not affect access or issue another email.
  }
  return accepted;
}
