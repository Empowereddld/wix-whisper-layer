// Stored yes is necessary, but public form writes alone never prove inbox ownership.
export async function verifiedNewsletterConsent(admin: any, email: string): Promise<boolean> {
  const { data: rows, error } = await admin.from("newsletter_consents")
    .select("source,user_id,waitlist_id").eq("email", email).eq("consented", true);
  if (error) throw new Error("Consent lookup failed");
  for (const row of rows ?? []) {
    if (row.source === "footer-newsletter-confirmed" && !row.user_id && !row.waitlist_id) return true;
    if (row.user_id) {
      const { data, error: authError } = await admin.auth.admin.getUserById(row.user_id);
      if (!authError && data?.user?.email_confirmed_at && data.user.email?.toLowerCase() === email) return true;
    }
    if (row.waitlist_id && !row.user_id) {
      const { data, error: memberError } = await admin.from("storybuilders_waitlist")
        .select("email,email_verified,deleted_at").eq("id", row.waitlist_id).maybeSingle();
      if (!memberError && data?.email_verified && !data.deleted_at && data.email.toLowerCase() === email) return true;
    }
  }
  return false;
}
