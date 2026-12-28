import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import {
  claimPublicEmailLimits,
  recoveryLimits,
  schedulePrivateEmail,
} from "../_shared/publicEmailSafety.ts";
import { WAITING_LIST_ID, waitingListRecipient } from "../_shared/waitingList.ts";
import { issueAccessToken } from "../_shared/guidebookAccess.ts";
import { waitingListEmail } from "../_shared/guidebookEmail.ts";

declare const EdgeRuntime: { waitUntil(task: Promise<unknown>): void };

// Verify the stored checkout address first. Sandbox mail stays in the test inbox.
async function recover(req: Request, email: string) {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  if (!(await claimPublicEmailLimits(admin, recoveryLimits(req, email)))) return;
  const { data: order, error } = await admin
    .from("purchases")
    .select("id,customer_email,access_token_version")
    .eq("resource_id", WAITING_LIST_ID)
    .eq("status", "completed")
    .eq("access_status", "active")
    .is("user_id", null)
    .ilike("customer_email", email.replace(/[\\%_]/g, "\\$&"))
    .limit(1)
    .maybeSingle();
  if (error || !order || order.customer_email?.toLowerCase() !== email) return;
  const pass = await issueAccessToken(order.id, order.access_token_version);
  const res = await fetch("https://connector-gateway.lovable.dev/resend/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + Deno.env.get("LOVABLE_API_KEY"),
      "X-Connection-Api-Key": Deno.env.get("RESEND_API_KEY")!,
    },
    body: JSON.stringify({
      ...waitingListEmail(pass),
      to: [waitingListRecipient(order.customer_email)],
      from: "Empowered DLD <hello@mail.empowereddld.com>",
      reply_to: "hello@empowereddld.com",
    }),
  });
  if (!res.ok) console.error("Audio access recovery unavailable", res.status);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return new Response(null, { status: 405, headers: corsHeaders });
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    schedulePrivateEmail(
      (task) => EdgeRuntime.waitUntil(task),
      () => recover(req, email),
    );
  }
  return Response.json({ ok: true }, { headers: { ...corsHeaders, "Cache-Control": "no-store" } });
});
