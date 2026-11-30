import { hashId, clientIp, type Limit } from "./rateLimit.ts";

// Bound presentation text only; original stored names and international letters stay intact.
export function emailPersonText(value: unknown): string {
  if (typeof value !== "string") return "";
  return Array.from(value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, " ").trim()).slice(0, 255).join("");
}

export function recoveryLimits(req: Request, email: string): Limit[] {
  return [
    { bucket: "recovery-shared:ip", id: clientIp(req), max: 5, windowMin: 60 },
    { bucket: "recovery-shared:email", id: email.trim().toLowerCase(), max: 3, windowMin: 1440 },
    { bucket: "recovery-shared:cooldown", id: email.trim().toLowerCase(), max: 1, windowMin: 15 },
  ];
}

// Errors deny sending; transaction locks prevent simultaneous requests exceeding a cap.
export async function claimPublicEmailLimits(admin: any, limits: Limit[]): Promise<boolean> {
  try {
    const p_limits = await Promise.all(limits.map(async l => ({
      bucket: l.bucket, key_hash: await hashId(l.id), max: l.max, window_min: l.windowMin,
    })));
    const { data, error } = await admin.rpc("claim_public_email_limits", { p_limits });
    return !error && data === true;
  } catch { return false; }
}

export const recoveryReceipt = () => ({ ok: true, found: true, message: "If that email is on our waitlist, we just sent you a link." });

export function schedulePrivateEmail(schedule: (task: Promise<unknown>) => void, work: () => Promise<unknown>) {
  schedule(Promise.resolve().then(work).catch(() => console.error("Private email processing failed")));
}