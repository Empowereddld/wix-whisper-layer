import { clientIp } from "../_shared/rateLimit.ts";
import { claimPublicEmailLimits } from "../_shared/publicEmailSafety.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { campaignClosedResponse, readStoryProsCampaign } from "../_shared/storyProsCampaign.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Must mirror REPEATABLE_POINTS.CLICK and DAILY_CAPS.MAX_CLICK_POINTS
const POINTS_PER_CLICK = 3;
const DAILY_CAP_POINTS = 15;

export async function handler(req: Request, admin?: any) {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { referral_code } = await req.json();

    if (!referral_code || typeof referral_code !== "string" || !/^[A-Za-z0-9_-]{4,64}$/.test(referral_code)) {
      return new Response(JSON.stringify({ error: "referral_code is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = admin ?? createClient(
      Deno.env.get("SUPABASE_URL") || "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""
    );

    const campaign = await readStoryProsCampaign(supabase);
    if (!campaign.available) {
      return new Response(JSON.stringify({ error: "Campaign status is temporarily unavailable." }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (campaign.state?.closed) return campaignClosedResponse(corsHeaders);

    // Same trusted, edge-set address helper used by all rate limits.
    const ipAddress = clientIp(req);

    // One network may credit only a few different members per day, and only a
    // bounded number of clicks per hour. Point values and caps are unchanged.
    // All network gates are one atomic claim; failed or concurrent requests
    // cannot bypass any cap. The earning RPC and original point values stay intact.
    const networkOk = await claimPublicEmailLimits(supabase, [
      { bucket: "referral-click:ip", id: ipAddress, max: 20, windowMin: 60 },
      { bucket: "referral-click:ip-code", id: `${ipAddress}|${referral_code.toLowerCase()}`, max: 1, windowMin: 60 * 24 },
      { bucket: "referral-click:ip-members", id: ipAddress, max: 3, windowMin: 60 * 24 },
    ]);
    if (!networkOk) {
      return new Response(JSON.stringify({ success: true, awarded: false, reason: "Already counted" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data, error } = await supabase.rpc("record_referral_click", {
      p_referral_code: referral_code,
      p_ip_address: ipAddress,
      p_points: POINTS_PER_CLICK,
      p_daily_cap: DAILY_CAP_POINTS,
    });

    if (error) {
      console.error("record_referral_click RPC error:", error);
      return new Response(JSON.stringify({ error: "Failed to record click" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const row = Array.isArray(data) ? data[0] : data;
    return new Response(
      JSON.stringify({
        success: row?.success ?? false,
        awarded: row?.awarded ?? false,
        reason: row?.reason ?? "",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Unexpected error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}

if (import.meta.main) Deno.serve(req => handler(req));
