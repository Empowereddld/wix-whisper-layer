// Inactivity re-engagement email.
// Trigger: user verified 14+ days ago AND has earned no points beyond
// the verification bonus (points <= 15). Sent ONCE per user.
//
// Triggered by pg_cron (daily).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { readStoryProsCampaign } from "../_shared/storyProsCampaign.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const INACTIVITY_DAYS = 14;
const VERIFY_BONUS_POINTS = 15;
const BATCH_LIMIT = 200;


async function logCronAuthFailure(req: Request, functionName: string) {
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return;
    await fetch(`${url}/rest/v1/cron_auth_failures`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": key,
        "Authorization": `Bearer ${key}`,
        "Prefer": "return=minimal",
      },
      body: JSON.stringify({
        function_name: functionName,
        ip_address:
          req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
          req.headers.get("cf-connecting-ip") ??
          null,
        user_agent: req.headers.get("user-agent") ?? null,
      }),
    });
  } catch (_) {
    // never block the response on logging
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const cronSecret = Deno.env.get("CRON_SECRET");
  if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) {
    await logCronAuthFailure(req, "send-inactivity-emails");
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);

    const campaign = await readStoryProsCampaign(supabase);
    if (!campaign.available || campaign.state?.registration_closed) {
      return new Response(JSON.stringify({ success: true, skipped: true, reason: "founding_campaign_closed_or_unavailable" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const cutoff = new Date(Date.now() - INACTIVITY_DAYS * 86_400_000).toISOString();

    const { data: candidates, error } = await supabase
      .from("storybuilders_waitlist")
      .select("id, name, email, points, referral_code")
      .eq("email_verified", true)
      .is("deleted_at", null)
      .is("automated_email_hold_at", null)
      .is("inactivity_email_sent_at", null)
      .lte("points", VERIFY_BONUS_POINTS)
      .lte("verified_at", cutoff)
      .limit(BATCH_LIMIT);

    if (error) throw error;

    let sent = 0;
    let failed = 0;

    for (const u of candidates ?? []) {
      try {
        const firstName = u.name?.split(" ")[0] || "friend";
        const { error: sendError } = await supabase.functions.invoke("send-waitlist-email", {
          headers: { "x-cron-secret": cronSecret },
          body: {
            template: "inactivity_reengagement",
            to: u.email,
            data: { name: firstName, referral_code: u.referral_code },
          },
        });
        if (sendError) throw sendError;

        await supabase
          .from("storybuilders_waitlist")
          .update({ inactivity_email_sent_at: new Date().toISOString() })
          .eq("id", u.id);
        sent++;
      } catch (e) {
        console.error(`Inactivity failed for member ${u.id}:`, e);
        failed++;
      }
    }

    return new Response(
      JSON.stringify({ success: true, candidates: candidates?.length ?? 0, sent, failed }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("send-inactivity-emails error:", err);
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "unknown" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
