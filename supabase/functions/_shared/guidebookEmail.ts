// Parent Guidebook guest and audio guide guest/member confirmation emails.
// Sent through the existing Resend sender with a per-purchase idempotency key,
// guarded by an atomic claim on purchases.confirmation_email_status
// (pending | sending | accepted | failed | gave_up). Logs never include the
// recipient, the access pass or the access link.
// deno-lint-ignore-file no-explicit-any
import { escapeHtml } from "./html.ts";
import { issueAccessToken } from "./guidebookAccess.ts";
import { LISTEN_PATH, WAITING_LIST_ID, waitingListOrigin, waitingListRecipient } from "./waitingList.ts";

export const GUIDEBOOK_RESOURCE_ID = "1d54403b-1185-46dd-8307-b918a731e580";
export const MAX_EMAIL_ATTEMPTS = 6;
export const STALE_CLAIM_MS = 10 * 60 * 1000;
const SITE = "https://www.empowereddld.com";
const FROM = "Empowered DLD <hello@mail.empowereddld.com>";
const REPLY_TO = "hello@empowereddld.com";

export const GUIDEBOOK_EMAIL_SUBJECT = "Your Empowered DLD Parent Guidebook is ready 💜";

/** Personal access link: the pass sits after "#", so it is never sent to servers or analytics. */
export function guidebookAccessLink(token: string): string {
  return `${SITE}/shop/guidebook-access#t=${encodeURIComponent(token)}`;
}

export function guidebookEmailText(link: string): string {
  return [
    "Thank you for purchasing Discussing DLD with Your Child!",
    "",
    "We're so glad you've chosen to explore these important conversations with your child.",
    "",
    "Your digital guidebook is ready to download.",
    "",
    `Access Your Parent Guidebook: ${link}`,
    "",
    "You can save the PDF to your device and print the activities whenever you'd like.",
    "",
    "Remember, you don't need to cover everything in one sitting. Follow your child's lead, celebrate their strengths, and revisit these conversations as their understanding grows.",
    "",
    "Thank you for supporting Empowered DLD. Every purchase helps us continue creating resources for families navigating DLD.",
    "",
    "Warmly,",
    "Jinean and Camesha",
    "Empowered DLD",
  ].join("\n");
}

export function guidebookEmailHtml(link: string): string {
  const href = escapeHtml(link);
  const p = (t: string) =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#2b2b2b;">${t}</p>`;
  return `<!doctype html><html lang="en"><body style="margin:0;padding:0;background:#ffffff;font-family:'DM Sans',Arial,sans-serif;">
<div style="max-width:560px;margin:0 auto;padding:32px 24px;">
${p("<strong>Thank you for purchasing Discussing DLD with Your Child!</strong>")}
${p("We're so glad you've chosen to explore these important conversations with your child.")}
${p("Your digital guidebook is ready to download.")}
<p style="margin:8px 0 24px;"><a href="${href}" style="display:inline-block;background:#5B2D8E;color:#ffffff;padding:14px 28px;text-decoration:none;border-radius:8px;font-weight:700;font-size:16px;">Access Your Parent Guidebook</a></p>
${p("You can save the PDF to your device and print the activities whenever you'd like.")}
${p("Remember, you don't need to cover everything in one sitting. Follow your child's lead, celebrate their strengths, and revisit these conversations as their understanding grows.")}
${p("Thank you for supporting Empowered DLD. Every purchase helps us continue creating resources for families navigating DLD.")}
${p("Warmly,<br/>Jinean and Camesha<br/>Empowered DLD")}
</div></body></html>`;
}

/** Members sign in as usual. Only guests receive a personal access pass. */
export function waitingListEmail(guestPass?: string, origin = waitingListOrigin()) {
  // The opaque wordmark keeps its light background in dark-mode email clients.
  const logo = origin + "/email-assets/waiting-list-logo.png";
  const link = origin + LISTEN_PATH + (guestPass ? `#t=${encodeURIComponent(guestPass)}` : "");
  const intro = "Your guide is ready. You can listen to all ten episodes, read the transcripts or print the guide and workbook.";
  const access = guestPass
    ? "Keep this email for easy access. Your browser saves your place."
    : "Sign in with the account you used at checkout. You can also open your guide from the Resource Library.";
  return {
    subject: "Your audio guide is ready",
    text: ["Hi there,", "While You’re on a Waiting List", intro, `Open my guide: ${link}`, access, "Warmly,\nJinean and Camesha\nEmpowered DLD"].join("\n\n"),
    html: `<!doctype html><html lang="en-CA"><body style="margin:0;background:#fffaf4;color:#312552;font:16px/1.55 Arial,sans-serif"><div style="max-width:520px;margin:0 auto;padding:28px 22px"><img src="${escapeHtml(logo)}" width="164" alt="Empowered DLD" style="display:block;width:164px;max-width:100%;height:auto;border:0;background-color:#fffaf4;color:#30244e;font-weight:bold"><p style="color:#6541a0;font-weight:bold;font-size:13px;letter-spacing:1px;margin:26px 0 6px">PARENT AUDIO GUIDE</p><h1 style="font:700 29px/1.18 Georgia,serif;color:#30244e;margin:0 0 21px;text-wrap:balance">While You’re on a <span style="white-space:nowrap">Waiting List</span></h1>
<p>Hi there,</p>
<p>${intro}</p><p style="margin:24px 0 12px"><a href="${escapeHtml(link)}" style="display:inline-block;padding:15px 25px;background-color:#663bbf;color:white;font-weight:bold;border-radius:12px;text-decoration:none">Open my guide</a></p>
<p>${access}</p>
<p>Warmly,<br>Jinean and Camesha<br><b>Empowered DLD</b></p></div></body></html>`,
  };
}

/** Pure decision: may this row be (re)sent now? */
export function emailSendable(
  row: { confirmation_email_status?: string; confirmation_email_attempts?: number; confirmation_email_claimed_at?: string | null },
  now = Date.now(),
  opts: { manual?: boolean } = {},
): boolean {
  const s = row.confirmation_email_status;
  if (s === "accepted") return false;
  if (s === "sending") {
    const t = row.confirmation_email_claimed_at ? Date.parse(row.confirmation_email_claimed_at) : 0;
    return now - t > STALE_CLAIM_MS;
  }
  if (s === "gave_up") return !!opts.manual;
  return opts.manual || (row.confirmation_email_attempts ?? 0) < MAX_EMAIL_ATTEMPTS;
}

type SendOutcome = "accepted" | "failed" | "gave_up" | "skipped";

/**
 * Claims the purchase row, sends the approved email, records the provider's result.
 * `manual` lets an admin resend after automatic attempts are exhausted.
 */
export async function sendGuidebookConfirmation(admin: any, purchaseId: string, opts: { manual?: boolean } = {}): Promise<SendOutcome> {
  const { data: row } = await admin.from("purchases")
    .select("id, user_id, resource_id, customer_email, status, access_status, access_token_version, confirmation_email_status, confirmation_email_attempts, confirmation_email_claimed_at")
    .eq("id", purchaseId).maybeSingle();
  if (!row || row.status !== "completed" || row.access_status !== "active") return "skipped";
  const isAudioGuide = row.resource_id === WAITING_LIST_ID;
  if (row.user_id ? !isAudioGuide : !row.customer_email) return "skipped";
  if (!emailSendable(row, Date.now(), opts)) return "skipped";

  // Atomic claim: only succeeds if the status is still what we just read.
  const nowIso = new Date().toISOString();
  let claim = admin.from("purchases").update({
    confirmation_email_status: "sending",
    confirmation_email_claimed_at: nowIso,
    confirmation_email_attempts: (row.confirmation_email_attempts ?? 0) + 1,
  }).eq("id", row.id).eq("confirmation_email_status", row.confirmation_email_status)
    .eq("status", "completed").eq("access_status", "active").eq("access_token_version", row.access_token_version);
  claim = row.confirmation_email_claimed_at
    ? claim.eq("confirmation_email_claimed_at", row.confirmation_email_claimed_at)
    : claim.is("confirmation_email_claimed_at", null);
  const { data: claimed } = await claim.select("id");
  if (!claimed || claimed.length === 0) return "skipped";

  const attempts = (row.confirmation_email_attempts ?? 0) + 1;
  let recipient = row.customer_email;
  let errorNote: string | null = null;
  try {
    if (row.user_id) {
      const { data } = await admin.auth.admin.getUserById(row.user_id);
      recipient = data?.user?.email;
      if (!recipient) throw new Error("Member email unavailable");
    }
    if (isAudioGuide) recipient = waitingListRecipient(recipient);
    const pass = row.user_id ? undefined : await issueAccessToken(row.id, row.access_token_version);
    const message = isAudioGuide ? waitingListEmail(pass) : {
      subject: GUIDEBOOK_EMAIL_SUBJECT,
      html: guidebookEmailHtml(guidebookAccessLink(pass!)),
      text: guidebookEmailText(guidebookAccessLink(pass!)),
    };
    const lovableKey = Deno.env.get("LOVABLE_API_KEY");
    const resendKey = Deno.env.get("RESEND_API_KEY");
    if (!lovableKey || !resendKey) throw new Error("email keys missing");
    const res = await fetch("https://connector-gateway.lovable.dev/resend/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": resendKey,
        "Content-Type": "application/json",
        // Resend drops repeats of the same key for 24h. The pass inside the link
        // is identical for a given version, so repeats carry the same content.
        "Idempotency-Key": opts.manual
          ? `guidebook-confirm-${row.id}-v${row.access_token_version}-manual-${attempts}`
          : `guidebook-confirm-${row.id}-v${row.access_token_version}`,
      },
      body: JSON.stringify({
        from: FROM,
        to: [recipient],
        reply_to: REPLY_TO,
        ...message,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      // Provider error names only; never the body (could echo the recipient).
      let name = "";
      try { name = String(JSON.parse(body)?.name ?? ""); } catch { /* ignore */ }
      errorNote = `provider ${res.status}${name ? ` ${name}` : ""}`.slice(0, 120);
    }
  } catch {
    errorNote = "confirmation delivery failed";
  }

  if (!errorNote) {
    await admin.from("purchases").update({
      confirmation_email_status: "accepted",
      confirmation_email_sent_at: new Date().toISOString(),
      confirmation_email_last_error: null,
    }).eq("id", row.id);
    await admin.from("email_send_log").insert({
      template_name: isAudioGuide ? "waiting-list-confirmation" : "guidebook-confirmation",
      recipient_email: recipient, status: "sent",
      metadata: { purchase_id: row.id, manual: !!opts.manual },
    });
    console.log("guidebook email accepted", { purchase: row.id, attempts });
    return "accepted";
  }

  const finalStatus = !opts.manual && attempts >= MAX_EMAIL_ATTEMPTS ? "gave_up" : "failed";
  await admin.from("purchases").update({
    confirmation_email_status: finalStatus,
    confirmation_email_last_error: errorNote,
  }).eq("id", row.id);
  console.warn("guidebook email not accepted", { purchase: row.id, attempts, status: finalStatus, error: errorNote });
  return finalStatus;
}
