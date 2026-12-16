import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { verifyDashboardToken } from "../_shared/dashboardToken.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function verifiedAdminRow(req: Request, referralCode: unknown): Promise<string | null> {
  if (typeof referralCode !== "string" || !referralCode) return null;
  const auth = req.headers.get("Authorization") ?? "";
  const jwt = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!jwt) return null;
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
  });
  const { data: u } = await anon.auth.getUser();
  if (!u?.user) return null;
  const svc = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: isAdmin } = await svc.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
  if (isAdmin !== true) return null;
  const { data: row } = await svc
    .from("storybuilders_waitlist").select("id")
    .eq("referral_code", referralCode).is("deleted_at", null).maybeSingle();
  return row?.id ?? null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const {
      dashboard_token,
      name,
      is_speech_professional,
      role,
      role_other,
      child_age,
      hopes,
      hopes_other,
      hear_about,
      complete_profile,
    } = body as {
      dashboard_token?: string;
      name?: string;
      is_speech_professional?: boolean;
      role?: string;
      role_other?: string | null;
      child_age?: number | null;
      hopes?: string[];
      hopes_other?: string | null;
      hear_about?: string | null;
      complete_profile?: boolean;
    };

    // Ownership is proven ONLY by a server-signed dashboard token. Points,
    // tiers, referral totals and rewards are never accepted from the caller.
    // Admins (verified session + admin role) may edit on a member's behalf.
    let waitlistId: string;
    if (typeof dashboard_token === "string" && dashboard_token) {
      const verified = await verifyDashboardToken(dashboard_token);
      if ("error" in verified) {
        return new Response(
          JSON.stringify({ error: verified.error }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      waitlistId = verified.id;
    } else {
      const adminId = await verifiedAdminRow(req, (body as any)?.referral_code);
      if (!adminId) {
        return new Response(
          JSON.stringify({ error: "invalid_token" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      waitlistId = adminId;
    }

    const updates: Record<string, unknown> = {};

    if (typeof name === "string") {
      const trimmed = name.trim();
      if (!trimmed) {
        return new Response(
          JSON.stringify({ error: "Name cannot be empty" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (trimmed.includes("@")) {
        return new Response(
          JSON.stringify({ error: "Please enter your name, not your email." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (trimmed.length > 100) {
        return new Response(
          JSON.stringify({ error: "Name must be 100 characters or fewer." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      updates.name = trimmed;
    }

    if (typeof is_speech_professional === "boolean") {
      // Self-claimed only — never auto-verifies, never awards the +50 bonus.
      // Admin must approve via the SLP verification queue to award points.
      if (is_speech_professional === true) {
        updates.is_speech_professional = true;
      }
    }

    // Role updates: validated against known codes. Picking Speech Professional
    // records a self-claim; an administrator must verify before any bonus.
    // Switching away from Other clears role_other; switching to Other requires it.
    const ALLOWED_ROLES = ["parent", "speech_pro", "other"];
    if (typeof role === "string") {
      if (!ALLOWED_ROLES.includes(role)) {
        return new Response(
          JSON.stringify({ error: "Invalid role" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      updates.role = role;
      if (role === "other") {
        const detail = typeof role_other === "string" ? role_other.trim() : "";
        if (!detail) {
          return new Response(
            JSON.stringify({ error: "Tell us a bit more about your role." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        if (detail.length > 60) {
          return new Response(
            JSON.stringify({ error: "Please keep it under 60 characters." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        updates.role_other = detail;
      } else {
        updates.role_other = null;
        if (role === "speech_pro") {
          // Self-claimed only — admin must verify to award the +50 bonus.
          updates.is_speech_professional = true;
        }
      }
    }

    // ----- New profile completion fields -----
    const ALLOWED_HOPES = [
      "understanding_stories",
      "retelling",
      "putting_events_in_order",
      "vocabulary",
      "confidence",
      "other",
    ];
    const ALLOWED_HEAR_ABOUT = [
      "facebook_group",
      "friend_or_family",
      "slp_recommendation",
      "social_media",
      "other",
    ];

    if (typeof child_age !== "undefined" && child_age !== null) {
      const ageNum = Number(child_age);
      if (!Number.isInteger(ageNum) || ageNum < 1 || ageNum > 25) {
        return new Response(
          JSON.stringify({ error: "Please enter an age between 1 and 25." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      updates.child_age = ageNum;
    }

    if (Array.isArray(hopes)) {
      const cleaned = Array.from(new Set(hopes.filter((h) => ALLOWED_HOPES.includes(h))));
      if (cleaned.length > 3) {
        return new Response(
          JSON.stringify({ error: "Pick up to 3." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      updates.hopes = cleaned;
      if (cleaned.includes("other")) {
        const detail = typeof hopes_other === "string" ? hopes_other.trim() : "";
        if (!detail) {
          return new Response(
            JSON.stringify({ error: "Please tell us a bit more about your 'Other' hope." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        if (detail.length > 200) {
          return new Response(
            JSON.stringify({ error: "Please keep it under 200 characters." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        updates.hopes_other = detail;
      } else {
        updates.hopes_other = null;
      }
    }

    if (typeof hear_about !== "undefined" && hear_about !== null) {
      if (!ALLOWED_HEAR_ABOUT.includes(hear_about)) {
        return new Response(
          JSON.stringify({ error: "Invalid 'how did you hear' value." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      updates.hear_about = hear_about;
    }

    if (Object.keys(updates).length === 0 && complete_profile !== true) {
      return new Response(
        JSON.stringify({ error: "No valid fields to update" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);

    // SLP +50 bonus is now admin-gated. Self-claims set is_speech_professional
    // but never speech_professional_verified — admins approve via the
    // verify_speech_professional RPC (SLP Verification Queue) to award points.

    // Validate profile completeness here, but award the optional campaign
    // points in one database RPC after saving. That RPC serializes with the
    // campaign cutoff, so a race can never turn a post-cutoff completion into
    // points or prevent the profile itself from being saved.
    if (complete_profile === true) {
      const { data: existing } = await supabase
        .from("storybuilders_waitlist")
        .select("profile_completed_at, child_age, hopes, hear_about")
        .eq("id", waitlistId)
        .is("deleted_at", null)
        .maybeSingle();

      if (existing && !existing.profile_completed_at) {
        const finalChildAge = (updates.child_age as number | undefined) ?? existing.child_age;
        const finalHopes =
          (updates.hopes as string[] | undefined) ?? (existing.hopes as string[] | undefined) ?? [];
        const finalHearAbout =
          (updates.hear_about as string | undefined) ?? existing.hear_about;
        if (finalChildAge && finalHopes.length > 0 && finalHearAbout) {
          // The RPC uses the saved profile values and claims completion once.
        } else {
          return new Response(
            JSON.stringify({ error: "Please fill in all profile fields before submitting." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }
    }

    // Snapshot the prior SLP flag so we can detect a fresh self-claim transition
    // (false/null -> true) and notify the admins. We avoid extra DB roundtrips
    // when the request is not touching the SLP fields.
    let priorIsSlp: boolean | null = null;
    const mayTransitionSlp =
      updates.is_speech_professional === true || updates.role === "speech_pro";
    if (mayTransitionSlp) {
      const { data: prior } = await supabase
        .from("storybuilders_waitlist")
        .select("is_speech_professional, speech_professional_verified")
        .eq("id", waitlistId)
        .is("deleted_at", null)
        .maybeSingle();
      priorIsSlp = prior?.is_speech_professional ?? null;
    }

    const { data, error } = await supabase
      .from("storybuilders_waitlist")
      .update(updates)
      .eq("id", waitlistId)
      .is("deleted_at", null)
      .select("id, name, email, referral_code, is_speech_professional, speech_professional_verified, role, role_other, child_age, hopes, hopes_other, hear_about, profile_completed_at, points")
      .maybeSingle();

    if (error || !data) {
      console.error("Update failed:", error);
      return new Response(
        JSON.stringify({ error: "This signup is no longer active or could not be updated." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let profileCompletion: { completed: boolean; points_awarded: number } | null = null;
    if (complete_profile === true) {
      const { data: completionRows, error: completionError } = await supabase.rpc(
        "complete_storypros_waitlist_profile",
        { p_waitlist_id: waitlistId },
      );
      const completion = Array.isArray(completionRows) ? completionRows[0] : completionRows;
      if (completionError || !completion?.completed) {
        console.error("Story Pros profile completion could not be finalized");
      } else {
        profileCompletion = {
          completed: true,
          points_awarded: Number(completion.points_awarded) || 0,
        };
        data.profile_completed_at = completion.completed_at;
        data.points = completion.new_points;
      }
    }

    // Fire admin alert on fresh SLP self-claim transition. Best-effort: failures
    // here must never block the profile update response.
    if (
      mayTransitionSlp &&
      !priorIsSlp &&
      data.is_speech_professional === true &&
      data.speech_professional_verified !== true
    ) {
      try {
        const cronSecret = Deno.env.get("CRON_SECRET") || "";
        await supabase.functions.invoke("send-waitlist-email", {
          body: {
            template: "slp_claim_admin_alert",
            to: "hello@empowereddld.com",
            data: {
              name: data.name,
              claimant_email: data.email,
              referral_code: data.referral_code,
              claimed_at: new Date().toISOString(),
              role_label:
                data.role === "speech_pro" ? "Speech Professional (role)" : "Speech Professional",
            },
          },
          headers: cronSecret ? { "x-cron-secret": cronSecret } : undefined,
        });
      } catch (notifyErr) {
        console.error("SLP admin alert send failed (non-blocking):", notifyErr);
      }
    }

    return new Response(
      JSON.stringify({ success: true, profile: data, profile_completion: profileCompletion }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Unexpected error:", err);
    return new Response(
      JSON.stringify({ error: "Unexpected error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
