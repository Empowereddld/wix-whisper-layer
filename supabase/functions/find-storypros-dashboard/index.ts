// Public inbox recovery must not reveal membership through response body or delivery timing.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { issueDashboardToken } from "../_shared/dashboardToken.ts";
import { claimPublicEmailLimits, recoveryLimits, recoveryReceipt, schedulePrivateEmail } from "../_shared/publicEmailSafety.ts";
declare const EdgeRuntime: { waitUntil(task: Promise<unknown>): void };

export async function recoverDashboard(req: Request, admin: any, send: typeof fetch = fetch) {
  const body = await req.json();
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
  if (!await claimPublicEmailLimits(admin, recoveryLimits(req, email))) return;
  const { data: user, error } = await admin.from("storybuilders_waitlist")
    .select("id,name,email,referral_code").eq("email", email).is("deleted_at", null).maybeSingle();
  if (error || !user?.email || !user.referral_code) return;
  const link = `https://www.empowereddld.com/storypros/dashboard?dt=${encodeURIComponent(await issueDashboardToken(user.id))}`;
  const r = await send(`${Deno.env.get("SUPABASE_URL")}/functions/v1/send-waitlist-email`, {
    method: "POST", headers: { Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ template: "dashboard_recovery", to: user.email,
      data: { name: (user.name || "").split(" ")[0] || "there", dashboard_link: link } }),
  });
  await r.text();
  if (!r.ok) console.error("Recovery email unavailable", { status: r.status });
}

export function handler(req: Request, schedule: (task: Promise<unknown>) => void, work: (req: Request) => Promise<unknown>) {
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  schedulePrivateEmail(schedule, () => work(req));
  return reply(recoveryReceipt());
}

if (import.meta.main) Deno.serve(req => handler(req, task => EdgeRuntime.waitUntil(task), request =>
  recoverDashboard(request, createClient(Deno.env.get("SUPABASE_URL") || "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""))));