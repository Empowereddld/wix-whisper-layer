import { WAITING_LIST_ID } from "./waitingList.ts";

// Only pass a user returned by auth.getUser(). A checkout email supplied by
// the browser, profile or JWT metadata is never proof of inbox ownership.
export type AudioMember = { id: string; email?: string; email_confirmed_at?: string | null };

export async function verifiedGuestAudioPurchase(admin: any, member: AudioMember): Promise<boolean> {
  const email = member.email?.trim().toLowerCase();
  if (!member.id || !member.email_confirmed_at || !email || email.length > 254) return false;

  // Keep the guest order intact so the original email and recovery links
  // keep working. Recheck the order on every private file request.
  const { data, error } = await admin.from("purchases")
    .select("customer_email")
    .eq("resource_id", WAITING_LIST_ID)
    .is("user_id", null)
    .eq("status", "completed")
    .eq("access_status", "active")
    .ilike("customer_email", email.replace(/[\\%_]/g, "\\$&"))
    .limit(1).maybeSingle();
  if (error) throw new Error("Audio purchase lookup failed");
  return data?.customer_email?.toLowerCase() === email;
}
