import { verifiedNewsletterConsent } from "../_shared/verifiedConsent.ts";
import { verifyProgramConfirmation } from "../_shared/programConfirmation.ts";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/;
const TAGS = new Set(["story-pros", "resource-hub", "newsletter", "workshop", "educational-app", "contact", "lead", "legacy-list"]);
export async function subscriptionTarget(admin: any, payload: Record<string, unknown>, trusted: boolean, token: string) {
  const source = typeof payload.source === "string" ? payload.source : "";
  const emailInput = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (source === "contact" || source === "lead") return { kind: "skip" as const };
  if (!trusted && source !== "hub") {
    if (!["footer", "workshop", "educational-app"].includes(source)) return { kind: "invalid" as const };
    if (!EMAIL_RE.test(emailInput) || emailInput.length > 254) return { kind: "invalid" as const };
    return { kind: "confirm" as const, email: emailInput, source };
  }
  let email = emailInput;
  let tags: string[] = [];
  let firstName = typeof payload.first_name === "string" ? payload.first_name.slice(0, 100) : "";
  let lastName = typeof payload.last_name === "string" ? payload.last_name.slice(0, 100) : "";
  if (!trusted) {
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data?.user?.email_confirmed_at || !data.user.email) return { kind: "unauthorized" as const };
    email = data.user.email.toLowerCase();
    const { data: profile } = await admin.from("profiles").select("first_name,last_name").eq("id", data.user.id).maybeSingle();
    firstName = profile?.first_name ?? ""; lastName = profile?.last_name ?? "";
    tags = ["resource-hub"];
    if (await verifiedNewsletterConsent(admin, email)) tags.push("newsletter");
  } else {
    tags = [...new Set([...(Array.isArray(payload.tags) ? payload.tags.filter((t): t is string => typeof t === "string") : []), ...(typeof payload.tag === "string" ? [payload.tag] : [])])];
    if (!tags.length || tags.some(t => !TAGS.has(t))) return { kind: "invalid" as const };
    const program = payload.confirmation_token ? await verifyProgramConfirmation(payload.confirmation_token) : null;
    if (tags.some(t => ["workshop", "educational-app"].includes(t)) && (!program || program.email !== email || tags.some(t => t !== program.source))) return { kind: "skip" as const };
    if (tags.includes("newsletter") && !await verifiedNewsletterConsent(admin, email)) {
      tags = tags.filter(t => t !== "newsletter");
      if (!tags.length) return { kind: "confirm" as const, email, source: "footer" };
    }
    if (tags.includes("story-pros")) {
      const { data, error } = await admin.from("storybuilders_waitlist").select("email_verified,deleted_at").eq("email", email).is("deleted_at", null).maybeSingle();
      if (error || !data?.email_verified) return { kind: "skip" as const };
    }
    if (tags.some(t => ["contact", "lead", "legacy-list"].includes(t))) return { kind: "skip" as const };
  }
  if (!EMAIL_RE.test(email) || email.length > 254) return { kind: "invalid" as const };
  const { data: suppressed, error } = await admin.from("suppressed_emails").select("id").eq("email", email).limit(1);
  if (error) throw new Error("Suppression lookup failed");
  if (suppressed?.length) return { kind: "skip" as const };
  return { kind: "subscribe" as const, email, tags, firstName, lastName };
}