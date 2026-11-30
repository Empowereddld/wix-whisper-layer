export async function claimNewsletterWelcome(admin: any, email: string): Promise<boolean> {
  const { data, error } = await admin.rpc("claim_newsletter_welcome", { p_email: email });
  if (error) throw new Error("Newsletter welcome claim failed");
  return data === true;
}

export async function newsletterWelcomeKey(email: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email.trim().toLowerCase()));
  return "newsletter-welcome-" + Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
}