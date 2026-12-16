import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { emailPersonText, claimPublicEmailLimits } from "../_shared/publicEmailSafety.ts";
import { clientIp } from "../_shared/rateLimit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

export async function handler(req: Request, dependencies: { admin?: any } = {}) {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const body = await req.json().catch(() => ({}));
    const name = emailPersonText(body?.name);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!name || name.includes("@") || name.length > 255 || !/^\S+@\S+\.\S+$/.test(email) || email.length > 320) {
      return json({ error: "Please enter your name and a valid email address." }, 400);
    }

    const admin = dependencies.admin ?? createClient(
      Deno.env.get("SUPABASE_URL") || "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "",
    );
    const allowed = await claimPublicEmailLimits(admin, [
      { bucket: "storypros-launch:ip", id: clientIp(req), max: 8, windowMin: 15 },
      { bucket: "storypros-launch:email", id: email, max: 3, windowMin: 1440 },
    ]);
    if (!allowed) return json({ success: false, error: "Please try again later." }, 429);

    const { error } = await admin.from("storypros_launch_notifications").insert({
      name,
      email,
      source: "storypros-closed-waitlist",
      consent_text_version: "storypros-launch-notify-v1",
    });

    // Repeated requests are intentionally indistinguishable from first-time
    // requests and do not overwrite the original consent record or name.
    if (error && error.code !== "23505") {
      console.error("Story Pros launch notification signup could not be saved");
      return json({ success: false, error: "We couldn't save your request just now. Please try again." }, 503);
    }

    return json({ success: true });
  } catch {
    console.error("Story Pros launch notification signup failed");
    return json({ success: false, error: "We couldn't save your request just now. Please try again." }, 503);
  }
}

if (import.meta.main) Deno.serve((req) => handler(req));
