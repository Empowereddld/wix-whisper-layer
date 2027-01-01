import { supabase } from "@/integrations/supabase/client";
import { isPlausiblePass, passFromHash } from "@/lib/guidebookPass";
import { WAITING_LIST_ID } from "@/lib/waitingList";

const key = "waiting-list-pass";
export const storePass = (pass: string | null) => {
  try {
    if (pass) sessionStorage.setItem(key, pass);
    else sessionStorage.removeItem(key);
  } catch {
    /* keep only in memory */
  }
};
export function readAccess() {
  const { search, hash } = window.location;
  const session = new URLSearchParams(search).get("session_id");
  const fresh = passFromHash(hash);
  let pass = fresh;
  if (!fresh && !session && !hash) {
    try {
      const saved = sessionStorage.getItem(key);
      if (isPlausiblePass(saved)) pass = saved;
    } catch {
      /* storage disabled */
    }
  }
  return { session, pass };
}

export async function verifyPurchase(session: string) {
  const { data, error } = await supabase.functions.invoke("verify-payment", {
    body: { session_id: session },
  });
  if (!error && data?.pending) return { pending: true } as const;
  if (error || !data?.success || data.resource_id !== WAITING_LIST_ID)
    throw new Error("Could not confirm this payment.");
  if ("access_token" in data && !isPlausiblePass(data.access_token))
    throw new Error("Please use your emailed access link.");
  const emailSent = data.confirmation_email_accepted === true;
  const recipient = emailSent && typeof data.confirmation_email_recipient === "string"
    ? data.confirmation_email_recipient.trim() || undefined
    : undefined;
  return {
    pending: false,
    pass: data.access_token as string | undefined,
    receipt: { emailSent, recipient },
  } as const;
}

export class GuideAccessRequired extends Error {}

export async function authorize(asset: string, pass: string | null, download = false) {
  const { data, error } = await supabase.functions.invoke("generate-download-url", {
    body: {
      resource_id: WAITING_LIST_ID,
      asset,
      download,
      ...(pass ? { access_token: pass } : {}),
    },
  });
  if (error?.context?.status === 401 || error?.context?.status === 403)
    throw new GuideAccessRequired("Listening link or sign-in required");
  if (error || !data?.url)
    throw new Error("Could not open this file. Please check your access link and try again.");
  return { url: String(data.url), refreshAt: Date.now() + Math.max(1, Number(data.expires_in) - 60) * 1000 };
}
