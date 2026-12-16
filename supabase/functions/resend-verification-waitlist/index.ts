import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { clientIp } from "../_shared/rateLimit.ts";
import { claimPublicEmailLimits } from "../_shared/publicEmailSafety.ts";
import { verifyDashboardToken } from "../_shared/dashboardToken.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const RATE_LIMIT_MINUTES = 2;
// Typed-in email requests (no dashboard pass) wait longer between sends, so a
// stranger cannot repeatedly email someone else's address.
const EMAIL_MODE_COOLDOWN_MINUTES = 15;

export async function handler(req: Request, dependencies: { admin?: any; send?: typeof fetch } = {}) {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({} as any));
    // Two modes: the member's dashboard pass, or a typed-in email (verify-link
    // error page). Email mode always answers generically so it never reveals
    // whether an address is on the list. Referral codes are not accepted.
    let memberId: string | undefined;
    if (typeof body?.dashboard_token === "string") {
      const v = await verifyDashboardToken(body.dashboard_token);
      if ("error" in v) {
        return new Response(JSON.stringify({ error: v.error }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      memberId = v.id;
    }
    const generic = () =>
      new Response(JSON.stringify({ success: true, message: "If that signup still needs verifying, we've sent a new link." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    const emailInput: string | undefined =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : undefined;

    if (!memberId && !emailInput) {
      return new Response(JSON.stringify({ error: "Email required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (emailInput && (emailInput.indexOf("@") < 1 || emailInput.length > 320)) {
      return new Response(JSON.stringify({ error: "Please enter a valid email address" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const supabase = dependencies.admin ?? createClient(supabaseUrl, serviceKey);

    const allowed = await claimPublicEmailLimits(supabase, [
      { bucket: "resend-verification:ip", id: clientIp(req), max: 10, windowMin: 60 },
      { bucket: "resend-verification:target", id: memberId || emailInput || "", max: 3, windowMin: 60 * 24 },
    ]);
    if (!allowed) {
      if (!memberId) return generic();
      return new Response(JSON.stringify({ error: "Too many requests. Please try again later." }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let query = supabase
      .from("storybuilders_waitlist")
      .select("id, name, email, email_verified, verification_token, verification_sent_at, deleted_at, created_at");

    if (memberId) {
      query = query.eq("id", memberId);
    } else if (emailInput) {
      query = query.ilike("email", emailInput.replace(/[\\%_]/g, c => `\\${c}`));
    }

    const { data: user, error } = await query.maybeSingle();

    if (error || !user || user.deleted_at) {
      if (!memberId) return generic();
      return new Response(JSON.stringify({ error: "not_found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (user.email_verified) {
      if (!memberId) return generic();
      return new Response(JSON.stringify({ already_verified: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (user.verification_sent_at) {
      const sentAt = new Date(user.verification_sent_at).getTime();
      const ageMin = (Date.now() - sentAt) / 60000;
      if (ageMin < (memberId ? RATE_LIMIT_MINUTES : EMAIL_MODE_COOLDOWN_MINUTES)) {
        if (!memberId) return generic();
        return new Response(
          JSON.stringify({
            error: "Please wait a couple of minutes before requesting another verification email.",
            retry_after_seconds: Math.ceil((RATE_LIMIT_MINUTES - ageMin) * 60),
          }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Claim the shared member allowance and cooldown together. Parallel requests
    // cannot race the sent-at lookup or exceed the daily cap, even across modes.
    const memberOk = await claimPublicEmailLimits(supabase, [
      { bucket: "resend-verification:member", id: user.id, max: 4, windowMin: 1440 },
      { bucket: "resend-verification:cooldown", id: user.id, max: 1, windowMin: memberId ? RATE_LIMIT_MINUTES : EMAIL_MODE_COOLDOWN_MINUTES },
    ]);
    if (!memberOk) {
      if (!memberId) return generic();
      return new Response(JSON.stringify({ error: "Too many requests. Please try again later." }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const verificationToken = crypto.randomUUID();
    const { error: tokenError } = await supabase
      .from("waitlist_verification_tokens")
      .insert({ waitlist_id: user.id, token: verificationToken });
    if (tokenError) {
      if (!memberId) return generic();
      return new Response(JSON.stringify({ error: "Please try again later." }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const { error: updateError } = await supabase
      .from("storybuilders_waitlist")
      .update({
        verification_token: verificationToken,
        verification_sent_at: new Date().toISOString(),
      })
      .eq("id", user.id);
    if (updateError) {
      if (!memberId) return generic();
      return new Response(JSON.stringify({ error: "Please try again later." }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const verificationLink = `https://empowereddld.com/storypros/verify?token=${verificationToken}`;

    await (dependencies.send ?? fetch)(`${supabaseUrl}/functions/v1/send-waitlist-email`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        template: "verification",
        to: user.email,
        data: {
          name: (user.name || "").split(" ")[0],
          verification_link: verificationLink,
        },
      }),
    });

    if (!memberId) return generic();
    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("resend-verification-waitlist error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}

if (import.meta.main) Deno.serve(req => handler(req));
